function propDiskDimensions(armMm, propInches, side = 85, front = 69.8) {
    const armInches = armMm / 25.4;
    // side and front give the arm's direction. The default is the Freestyle's squashed X: 85 mm sideways, 69.8 mm forward.
    const frontAngle = Math.atan2(side, front);
    const x = armInches * Math.sin(frontAngle);
    const z = armInches * Math.cos(frontAngle);
    const contactDiameter = 2 * Math.min(x, z);
    const clearanceMm = (contactDiameter - propInches) * 25.4;
    return { armMm, propRadius: propInches / 2, x, z, contactDiameter, clearanceMm };
}

function estimateLoad({ nominalVoltage, resistance, motorRating, ratio, efficiency, batteryAh }) {
    const motorCurrent = motorRating * ratio;
    const current = motorCurrent * 4;
    const predictedDrop = resistance * current;
    const inRange = predictedDrop < nominalVoltage;
    const drop = Math.min(predictedDrop, nominalVoltage);
    const voltage = nominalVoltage - drop;
    const power = voltage * motorCurrent;
    return { current, motorCurrent, inRange, drop, voltage, power, thrust: power * efficiency,
        minutes: inRange ? batteryAh / current * 60 : null };
}

function readLoadInputs(config) {
    const cells = Number(config.batS);
    return { nominalVoltage: cells * 3.7, resistance: Number(config.batRi) * cells / 1000,
        motorRating: Number(config.motorAmps), efficiency: Number(config.motorEff),
        batteryAh: Number(config.batCapacity) / 1000 };
}

function diskIntersectsPart(center, radius, halfHeight, { min, max }) {
    if (center.y + halfHeight < min.y || center.y - halfHeight > max.y) return false;
    const dx = Math.max(min.x - center.x, 0, center.x - max.x);
    const dz = Math.max(min.z - center.z, 0, center.z - max.z);
    return dx * dx + dz * dz <= radius * radius;
}

// These thresholds are rules of the estimator, not manufacturer limits.
const CHECK_RULES = {
    motor: { danger: 25, warn: 8, level: ({ rpm }) => rpm > 45000 ? 'danger' : rpm > 38000 ? 'warn' : 'ok' },
    prop: { danger: 20, warn: 6, level: ({ kv, kvMax }) => kv > kvMax * 1.15 ? 'danger' : kv > kvMax ? 'warn' : 'ok' },
    esc: { danger: 20, warn: 7, level: ({ escA, mAmps, reqEsc }) => escA < mAmps ? 'danger' : escA < reqEsc ? 'warn' : 'ok' },
    fc: { danger: 15, warn: 0, level: ({ batS, fcMaxS }) => batS > fcMaxS ? 'danger' : 'ok' },
    bat: { danger: 15, warn: 0, level: ({ maxDis, reqDis }) => maxDis < reqDis ? 'danger' : 'ok' },
    tw: { danger: 5, warn: 3, level: ({ twRatio }) => twRatio < 2 ? 'danger' : twRatio < 4 ? 'warn' : 'ok' },
    sag: { danger: 12, warn: 5, level: ({ sagPct }) => sagPct > 20 ? 'danger' : sagPct > 12 ? 'warn' : 'ok' }
};

function evaluateRules(input) {
    const levels = {};
    let score = 100;
    for (const [id, rule] of Object.entries(CHECK_RULES)) {
        const level = rule.level(input);
        levels[id] = level;
        score -= rule[level] ?? 0;
    }
    return { levels, score: Math.max(0, score) };
}

function calculatePerformance(config) {
    const { batS, customKV: kv, motorAmps: mAmps, escAmps: escA, batCapacity: cap,
        batC: cRate, droneWeight: weight, propPitch: pitch, fcMaxS } =
        Object.fromEntries(Object.entries(config).map(([key, value]) => [key, Number(value)]));
    const maxV   = batS * 4.2;
    const nomV   = batS * 3.7;
    const rpm    = maxV * kv;
    const batAh  = cap / 1000;
    const maxDis = batAh * cRate;
    const totA   = mAmps * 4;
    const reqDis = totA * 1.2;
    const reqEsc = mAmps * 1.2;

    const loadInput = readLoadInputs(config);
    const loadPercent = Number(config.loadPercent);
    const load = estimateLoad({ ...loadInput, ratio: loadPercent / 100 });
    const { drop: vsag, voltage: actualV, power: pwr, thrust: thr1 } = load;
    const sagPct  = (vsag / nomV) * 100;
    const totThr  = thr1 * 4;
    const twRatio = totThr / weight;
    const pf    = 1 + (pitch - 4.0) * 0.09;
    const kvMax = Math.round((43000 / maxV) / pf / 50) * 50;
    const kvMin = Math.round((23000 / maxV) / pf / 50) * 50;

    const { levels, score } = evaluateRules({ rpm, kv, kvMax, escA, mAmps, reqEsc, batS, fcMaxS, maxDis, reqDis, twRatio, sagPct });
    return { maxV, nomV, rpm, batAh, maxDis, totA, reqDis, reqEsc, loadInput, loadPercent,
        load, vsag, actualV, pwr, thr1, sagPct, totThr, twRatio, kvMax, kvMin, levels, score };
}
