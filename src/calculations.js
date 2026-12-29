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

// Motor speed and propeller set thrust and current. At full throttle the loaded speed is taken as a fixed
// share of KV x volts, so thrust grows with speed squared x diameter^4 and shaft power with speed cubed x
// diameter^5. The scale and the pitch exponents come from the three EMAX ECO II 2306 bench tests in
// BENCH_REFERENCES, which this reproduces within 4%. The blade exponents are assumptions.
const BENCH_BASE = { kv: 2400, inches: 5.5, pitch: 4, blades: 3, volts: 16.8, amps: 39.8, grams: 1620 };
// Full-throttle g/W of each aircraft's own motor and propeller in this model. The efficiency field is
// judged against it, so entering a better figure raises thrust in proportion.
const STOCK_EFFICIENCY = { race6s: 2.9, freestyle4s: 2.8, cine7s: 3.2, tiny35: 3.6, hexa10: 3.3, hexa15: 4.7 };

// Mission hexacopters. They have six motors, fly gently and carry a gimbal camera, so they are measured
// against their own figures. `bench` holds the published full-throttle point of each E3 3115 winding with
// a 10x5x3 propeller, on the battery that winding is made for: a large propeller is not scaled up from a
// 5" one, nor a 12S motor from a 6S one. A KV in between is interpolated. `need` is the thrust ratio that
// is too low and the one that is enough. The rest are the estimator's assumptions, like FLIGHT below.
// The 15" has one published point, T-Motor's MN501-S KV240 with its 15x5 propeller; other KVs are scaled
// from it. Its hover efficiency is what the same table gives at half throttle (1605 g from 258 W).
// A motor of another make has its own points in `others`, under its id in MOTOR_MODELS.
// T-Motor's V3115 turns the same 10x5x3 propeller faster and draws more; its volts are watts over amps.
// `parts` are the weights of the stock pack, ESC and motor in the droneWeight field; see partsWeight().
const HEXAS = {
    hexa10: { parts: { wattHours: 177.6, pack: 1080, escAmps: 60, esc: 22, motor: 108 },
         bench: [{ kv: 400, volts: 48, amps: 36, grams: 4630 }, { kv: 640, volts: 32, amps: 58.2, grams: 4760 },
        { kv: 900, volts: 25, amps: 73.4, grams: 4580 }].map(point => ({ inches: 10, pitch: 5, blades: 3, ...point })),
        others: { v3115: [{ kv: 400, volts: 47.4, amps: 41.12, grams: 4781 }, { kv: 640, volts: 31.18, amps: 60.77, grams: 4693 },
            { kv: 900, volts: 22.76, amps: 82.99, grams: 4605 }].map(point => ({ inches: 10, pitch: 5, blades: 3, ...point })) },
        need: [1.5, 2], flight: { electronics: 20, normal: 1.5 } },
    hexa15: { parts: { wattHours: 444, pack: 2800, escAmps: 60, esc: 73, motor: 170 },
        bench: [{ kv: 240, volts: 48.52, amps: 23.11, grams: 4660, inches: 15, pitch: 5, blades: 2 }], kvStep: 10,
        // T-Motor's V4215 with the same P15x5, on 12S, 8S and 6S; `hover` follows from each one's half throttle.
        others: { v4215: [{ kv: 320, volts: 47.03, amps: 39.52, grams: 6755, hover: 0.52 }, { kv: 420, volts: 31.07, amps: 42.37, grams: 5444, hover: 0.5 },
            { kv: 600, volts: 22.49, amps: 63.05, grams: 5450, hover: 0.48 }].map(point => ({ inches: 15, pitch: 5, blades: 2, ...point })) },
        need: [1.5, 2], flight: { electronics: 20, normal: 1.5, efficiency: 0.46 } }
};
const isHexa = config => Object.hasOwn(HEXAS, config.selectedPreset);
const motorCount = config => isHexa(config) ? 6 : 4;

// Full-throttle amps and grams per motor, each per volt squared.
function propLoad({ kv, inches, pitch, blades }, bench = BENCH_BASE) {
    const { volts, amps, grams, ...base } = bench;
    const speed = kv / base.kv, size = inches / base.inches, count = blades / base.blades;
    const angle = pitch / inches / (base.pitch / base.inches);
    return { draw: amps / volts ** 2 * speed ** 3 * size ** 5 * angle ** 1.5 * count ** 0.7,
        lift: grams / volts ** 2 * speed ** 2 * size ** 4 * angle ** 0.75 * count ** 0.6 };
}

// The bench point to scale from at this KV: the end ones beyond the list, a blend of two neighbours between.
function benchAt(points, kv) {
    const next = points.findIndex(point => point.kv >= kv);
    if (next < 1) return next ? points.at(-1) : points[0];
    const low = points[next - 1], high = points[next], share = Math.log(kv / low.kv) / Math.log(high.kv / low.kv);
    const blend = value => value(low) ** (1 - share) * value(high) ** share;
    return { ...low, kv, volts: 1, amps: blend(p => p.amps / p.volts ** 2), grams: blend(p => p.grams / p.volts ** 2), ...(low.hover && { hover: blend(p => p.hover) }) };
}

function benchPoints(config) {
    const hexa = HEXAS[config.selectedPreset];
    return hexa?.others?.[motorOf(config)?.id] ?? hexa?.bench;
}

// Motors drawing draw x V^2 each pull the pack down to V.
function fullThrottle({ nominalVoltage, resistance, draw, lift, motors = 4 }) {
    const k = 2 * motors * resistance * draw;
    const voltage = k > 0 ? (Math.sqrt(1 + 2 * k * nominalVoltage) - 1) / k : nominalVoltage;
    return { voltage, amps: draw * voltage ** 2, thrust: lift * voltage ** 2 };
}

// The load is a share of the full-throttle current. Thrust follows power to the 2/3.
function estimateLoad({ nominalVoltage, resistance, draw, lift, ratio, motors = 4 }) {
    const full = fullThrottle({ nominalVoltage, resistance, draw, lift, motors });
    const motorCurrent = full.amps * ratio, current = motorCurrent * motors;
    const drop = resistance * current, voltage = nominalVoltage - drop, power = voltage * motorCurrent;
    // Past half the voltage the pack is not a source this estimate can describe.
    const inRange = drop < nominalVoltage / 2;
    return { current, motorCurrent, inRange, drop, voltage, power, fullCurrent: full.amps,
        thrust: full.thrust * (power / (full.voltage * full.amps)) ** (2 / 3) };
}

// Flight time. Level flight needs power set by weight and rotor area (momentum theory), whatever
// the motor could draw at most; only hard flying is taken as a share of the full-throttle current.
// These are the estimator's assumptions, not measurements.
const FLIGHT = {
    airDensity: 1.225,   // kg/m³, sea level
    efficiency: 0.4,     // battery to air: propeller, motor and ESC together
    electronics: 8,      // W for flight controller, camera, video and receiver
    usable: 0.8,         // share of the pack used before landing
    cruise: 1.2,         // × hover power
    normal: 2.5,
    hardShare: 0.3       // average share of full-throttle current when racing or hard freestyling
};

const flightFigures = config => {
    const points = benchPoints(config), hover = points && benchAt(points, Number(config.customKV)).hover;   // a motor with its own table also has its own hover efficiency
    return { ...FLIGHT, ...HEXAS[config.selectedPreset]?.flight, ...(hover && { efficiency: hover }) };
};

function estimateEndurance(config) {
    const figures = flightFigures(config), motors = motorCount(config);
    const inputs = readLoadInputs(config), { nominalVoltage, resistance, batteryAh } = inputs;
    const diameter = Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter) * 0.0254;
    const force = totalWeight(config) / 1000 * 9.81, area = Math.PI * diameter * diameter * (motors / 4);   // all the disks
    const hoverPower = Math.sqrt(force ** 3 / (2 * figures.airDensity * area)) / figures.efficiency;
    // Without thrust to lift the craft at full load there is no flight to time.
    const full = estimateLoad({ ...inputs, ratio: 1 }), peak = full.current;
    const flies = full.inRange && full.thrust * motors > totalWeight(config);
    const timed = current => flies && current > 0 && current <= peak
        ? { current, minutes: batteryAh * figures.usable / current * 60 } : { current: null, minutes: null };
    // The pack sags under load, so solve power = (V - R·I)·I for the current.
    const drawing = power => {
        const root = nominalVoltage ** 2 - 4 * resistance * power;
        return root < 0 ? NaN : 2 * power / (nominalVoltage + Math.sqrt(root));
    };
    const cruise = timed(drawing(hoverPower * figures.cruise + figures.electronics));
    const normal = timed(drawing(hoverPower * figures.normal + figures.electronics));
    const hard = timed(Math.max(peak * figures.hardShare, normal.current ?? peak));
    return { hoverPower, cruise, normal, hard };
}
const flightMinutes = ({ minutes }) => minutes === null ? '—' : `${minutes.toFixed(1)} 分`;

// Optional propeller guards: one frame per aircraft with all four hoops joined, designed in 3D Builds.
// It is our own design, not a product. Sizes in mm, heights from the top of the arms. Each frame is
// made for one propeller, and its weight is its volume in printed PA12 nylon.
const GUARDS = {
    freestyle4s: { frame: 'freestyle5', prop: 5, inner: 66.5, outer: 68.1, low: 15, high: 22.5, volume: 66.58 },
    tiny35: { frame: 'tiny35', prop: 3.5, inner: 47.45, outer: 49.05, low: 10.5, high: 17.5, volume: 39.31 }
};
const GUARD_DENSITY = 1.01;   // g/cm3

function guardSpec(config) {
    const guard = config.propGuard === true && GUARDS[config.selectedPreset];
    if (!guard) return null;
    const diameter = Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter);
    return { ...guard, tipGap: guard.inner - diameter * 12.7, weight: Math.round(guard.volume * GUARD_DENSITY) };
}
// Optional GPS. The 7" and the hexacopters' weights already include one, so taking it off makes them lighter.
const GPS_WEIGHT = 10;   // g for a small module with its cable, an estimate
const GPS_STOCK = { cine7s: true, hexa10: true, hexa15: true };
const gpsStock = key => GPS_STOCK[key] === true;
const hasGps = config => config.gps ?? gpsStock(config.selectedPreset);
const gpsWeight = config => (hasGps(config) - gpsStock(config.selectedPreset)) * GPS_WEIGHT;

// Hexacopters only: what a changed pack, ESCs and motors add to or take off the weight field. A pack grows
// a little slower than its energy: shops list 6S 8000 mAh packs at 990-1231 g and 22000 mAh ones at
// 2490-2650 g, with no clear effect of the C rating. An ESC goes by its rated current, which is an
// estimate; a motor by the maker's weight. A motor that is not in the list counts as the stock one.
function partsWeight(config) {
    const parts = HEXAS[config.selectedPreset]?.parts;
    if (!parts) return 0;
    const wattHours = Number(config.batCapacity) / 1000 * Number(config.batS) * 3.7;
    const pack = parts.pack * ((wattHours / parts.wattHours) ** 0.86 - 1), esc = parts.esc * (Number(config.escAmps) / parts.escAmps - 1);
    const motor = (motorOf(config)?.grams ?? parts.motor) - parts.motor;
    return Math.round(pack + (esc + motor) * 6);
}

// Options of a hexacopter. DJI's H20 (zoom and wide) weighs 678 g and the H20T, which adds a thermal camera,
// 828 g; the wide camera's 80 g is an estimate. Aluminium folding joints for a 16 mm tube are listed at 40 to
// 50 g each; the 60 g for the 15" frame's 25 mm tube is an estimate.
const CAMERAS = {
    single: { label: '單光', weight: 0, info: '可見光變焦鏡頭，一般空拍用。' },
    dual: { label: '雙光', weight: 150, info: '可見光變焦加熱像，適合巡檢和搜救。' },
    triple: { label: '三光', weight: 230, info: '可見光變焦、廣角加熱像，看全景和細節不用換鏡頭。' }
};
const FOLD_WEIGHT = { hexa10: 45 * 6, hexa15: 60 * 6 };
const cameraOf = config => Object.hasOwn(CAMERAS, config.camera ?? '') ? config.camera : 'single';
const canFold = config => config.folding === true && Object.hasOwn(FOLD_WEIGHT, config.selectedPreset);
const gearWeight = config => !isHexa(config) ? 0 : CAMERAS[cameraOf(config)].weight + (canFold(config) ? FOLD_WEIGHT[config.selectedPreset] : 0);

// The weight field is the aircraft as delivered, without guards.
const totalWeight = config => Number(config.droneWeight) + (guardSpec(config)?.weight ?? 0) + gpsWeight(config) + partsWeight(config) + gearWeight(config)
    + (isHexa(config) ? Number(config.payload) || 0 : 0);

function readLoadInputs(config, points = benchPoints(config)) {
    const cells = Number(config.batS), stock = STOCK_EFFICIENCY[config.selectedPreset];
    const { draw, lift } = propLoad({ kv: Number(config.customKV), pitch: Number(config.propPitch), blades: Number(config.bladeCount),
        inches: Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter) }, points && benchAt(points, Number(config.customKV)));
    return { motors: motorCount(config), nominalVoltage: cells * 3.7, resistance: Number(config.batRi) * cells / 1000,
        draw, lift: lift * Number(config.motorEff) / stock, batteryAh: Number(config.batCapacity) / 1000 };
}

// Hexacopters only: what matters on a mission. Thrust grows with about the 1.6th power of the throttle: this
// gives the 40 to 70% rows of T-Motor's V4215 and MN501-S tables within 3 points. When one motor stops, the
// opposite one has to stop as well or the aircraft tips over, so four of the six are left to carry it.
const THROTTLE_POWER = 1.6, LEFT_AFTER_LOSS = 4 / 6;
function missionFigures(config, { full, twRatio, need } = calculatePerformance(config)) {
    if (!isHexa(config) || !full.inRange) return null;
    const throttle = ratio => ratio > 1 ? ratio ** (-1 / THROTTLE_POWER) * 100 : null, loss = twRatio * LEFT_AFTER_LOSS;
    return { hover: throttle(twRatio), spare: Math.floor(totalWeight(config) * (twRatio / need[1] - 1) / 10) * 10,
        loss, lossHover: throttle(loss), lossLevel: loss <= 1 ? 'danger' : loss < 1.3 ? 'warn' : 'ok' };
}

function diskIntersectsPart(center, radius, halfHeight, { min, max }) {
    if (center.y + halfHeight < min.y || center.y - halfHeight > max.y) return false;
    const dx = Math.max(min.x - center.x, 0, center.x - max.x);
    const dz = Math.max(min.z - center.z, 0, center.z - max.z);
    return dx * dx + dz * dz <= radius * radius;
}

// These thresholds are rules of the estimator, not manufacturer limits. Motor speed is judged by how
// fast the blade tips would move at no load, so a small propeller may turn faster than a large one.
// A hexacopter's large propeller holds its motor at about 0.7 of that speed (0.67 to 0.73 in the V3115 and
// V4215 test reports), so its warning comes where the loaded tips reach some 240 m/s, Mach 0.7.
const TIP_SPEED = { warn: 320, danger: 380, hexaWarn: 340 };   // m/s
const CHECK_RULES = {
    motor: { danger: 25, warn: 8, level: ({ tipSpeed, tipWarn = TIP_SPEED.warn }) => tipSpeed > TIP_SPEED.danger ? 'danger' : tipSpeed > tipWarn ? 'warn' : 'ok' },
    // Hexacopters only: whether the motor's holes match the frame.
    mount: { danger: 20, warn: 0, level: ({ bolted = true }) => bolted ? 'ok' : 'danger' },
    prop: { danger: 20, warn: 6, level: ({ motorLoad }) => motorLoad > 1.2 ? 'danger' : motorLoad > 1 ? 'warn' : 'ok' },
    esc: { danger: 20, warn: 7, level: ({ escA, peakA, reqEsc, bursts }) => (bursts ? bursts.escPeak < peakA || escA < bursts.reqRated : escA < peakA) ? 'danger'
        : (bursts?.escPeak ?? escA) < reqEsc ? 'warn' : 'ok' },
    fc: { danger: 15, warn: 0, level: ({ batS, fcMaxS }) => batS > fcMaxS ? 'danger' : 'ok' },
    bat: { danger: 15, warn: 5, level: ({ maxDis, reqDis, totA, bursts }) => !bursts ? (maxDis < reqDis ? 'danger' : 'ok')
        : bursts.packPeak < totA || maxDis < bursts.reqPack ? 'danger' : bursts.packPeak < reqDis ? 'warn' : 'ok' },
    tw: { danger: 5, warn: 3, level: ({ twRatio, need = [2, 4] }) => twRatio < need[0] ? 'danger' : twRatio < need[1] ? 'warn' : 'ok' },
    sag: { danger: 12, warn: 5, level: ({ sagPct }) => sagPct > 20 ? 'danger' : sagPct > 12 ? 'warn' : 'ok' }
};

function evaluateRules(input) {
    const levels = {};
    let score = 100;
    for (const [id, rule] of Object.entries(CHECK_RULES)) {
        if (id === 'mount' && input.bolted === undefined) continue;
        const level = rule.level(input);
        levels[id] = level;
        score -= rule[level] ?? 0;
    }
    return { levels, score: Math.max(0, score) };
}

// A mission hexacopter flies at a small part of full throttle, so its ESCs and pack are judged twice: the
// continuous ratings against ordinary flight, the short-time ones against full throttle on a full pack.
// A peak entered below the continuous rating counts as that rating.
function burstRatings(config, fullAmps, motors) {
    if (!isHexa(config)) return undefined;
    const flying = estimateEndurance(config).normal.current ?? fullAmps * motors, ampHours = Number(config.batCapacity) / 1000;
    return { flying, each: flying / motors, reqPack: flying * 1.2, reqRated: flying / motors * 1.2,
        escPeak: Math.max(Number(config.escPeak) || 0, Number(config.escAmps)),
        packPeak: ampHours * Math.max(Number(config.batPeakC) || 0, Number(config.batC)) };
}

function calculatePerformance(config) {
    const { batS, customKV: kv, motorAmps: mAmps, escAmps: escA, batCapacity: cap,
        batC: cRate, fcMaxS } =
        Object.fromEntries(Object.entries(config).map(([key, value]) => [key, Number(value)]));
    const weight = totalWeight(config);
    const maxV   = batS * 4.2;
    const nomV   = batS * 3.7;
    const rpm    = maxV * kv;
    const tipCircle = Math.PI * Number(config.propDiameter === 'auto' ? config.sizeType : config.propDiameter) * 0.0254;
    const tipSpeed = rpm / 60 * tipCircle, tipKv = Math.floor(TIP_SPEED.danger * 60 / tipCircle / maxV / 50) * 50;
    const batAh  = cap / 1000;
    const maxDis = batAh * cRate;
    const loadInput = readLoadInputs(config), { motors } = loadInput, need = HEXAS[config.selectedPreset]?.need ?? [2, 4];
    // A full pack turns the motors fastest. The ESC and battery must carry the motor's published peak,
    // or this build's own full-throttle current when that is higher. A hexacopter's large motors turn a
    // light propeller far below their peak, so there only the build's own current counts.
    const charged = { ...loadInput, nominalVoltage: maxV }, chargedA = fullThrottle(charged).amps;
    const motorLoad = chargedA / mAmps, peakA = Math.round((isHexa(config) ? chargedA : Math.max(mAmps, chargedA)) * 10) / 10;
    const totA   = Math.round(peakA * 10 * motors) / 10;
    const reqDis = totA * 1.2;
    const reqEsc = peakA * (isHexa(config) ? 1.1 : 1.2);   // a hexacopter's is judged against the ESC's peak
    const bursts = burstRatings(config, chargedA, motors);

    const loadPercent = Number(config.loadPercent);
    const load = estimateLoad({ ...loadInput, ratio: loadPercent / 100 });
    const { drop: vsag, voltage: actualV, power: pwr, thrust: thr1 } = load;
    const sagPct  = (vsag / nomV) * 100;
    const totThr  = thr1 * motors;
    // The checks go by full throttle, whichever load is on view.
    const full = estimateLoad({ ...loadInput, ratio: 1 }), fullSagPct = full.drop / nomV * 100;
    const twRatio = full.thrust * motors / weight;
    const motor = isHexa(config) ? motorOf(config) : null, bolted = motor ? boltsOn(motor, config.selectedPreset) : undefined;
    // Highest KV that stays within the motor's current and the tip-speed limit, and lowest that lifts enough times the weight.
    const heldV = Math.max(maxV - loadInput.resistance * mAmps * motors, maxV / 2);
    // The same build with another winding. A hexacopter's windings each have their own bench point.
    const rewound = other => isHexa(config) ? readLoadInputs({ ...config, customKV: other }, benchPoints(config))
        : { ...loadInput, draw: loadInput.draw * (other / kv) ** 3, lift: loadInput.lift * (other / kv) ** 2 };
    const step = HEXAS[config.selectedPreset]?.kvStep ?? 50;   // slow motors need finer steps
    const tipWarn = isHexa(config) ? TIP_SPEED.hexaWarn : TIP_SPEED.warn, quietKv = tipWarn * 60 / tipCircle / maxV;
    let loadKv = kv * (mAmps / heldV ** 2 / loadInput.draw) ** (1 / 3);
    if (isHexa(config)) for (loadKv = Math.floor(quietKv / step) * step; loadKv > 100 && rewound(loadKv).draw * heldV ** 2 > mAmps;) loadKv -= step;
    const kvMax = Math.max(100, Math.floor(Math.min(loadKv, quietKv) / step) * step);
    let kvMin = 100;
    while (kvMin < kvMax && fullThrottle(rewound(kvMin)).thrust * motors < weight * need[1]) kvMin += step;

    const { levels, score } = evaluateRules({ tipSpeed, tipWarn, motorLoad, escA, peakA, reqEsc, batS, fcMaxS, maxDis, reqDis, totA, twRatio, sagPct: fullSagPct, need, bursts, bolted });
    return { motors, need, maxV, nomV, rpm, tipSpeed, tipKv, batAh, maxDis, totA, peakA, chargedA, reqDis, reqEsc, loadInput, loadPercent,
        load, vsag, actualV, pwr, thr1, sagPct, totThr, full, fullSagPct, twRatio, kvMax, kvMin, levels, score, ...(bursts && { bursts }) };
}
