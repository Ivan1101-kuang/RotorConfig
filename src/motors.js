// ===== REAL MOTORS =====
// Figures are the makers' own, from the linked product pages (read 2026-12-26). `size` is
// diameter × overall height in mm and `mount` the bolt circle. `shaft` is the length above the
// bell: published for the F40, F90, XING2 5"/7" and ECO II 2807, measured from photos otherwise.
const TH = 'https://www.t-hobby.com/products/', EU = 'https://shop.emax-usa.com/products/', IF = 'https://shop.iflight.com/';
const MOTOR_MODELS = {
    eco2004: { name: 'EMAX ECO II 2004', stator: [20, 4], size: [24.7, 19.2], shaft: 5.3, mount: 12, weight: '16.4 g，不含線', style: 'eco2',
        band: '#a9adb2', top: '#6e7277', edge: '#c9cdd2', base: '#8c9096', ink: '#f4f5f6', label: 'ECO II', url: EU + 'eco-ii-2004-brushless-motor-choose-kv' },
    f2004: { name: 'T-Motor F2004', stator: [20, 4], size: [24.3, 17.25], shaft: 4.7, mount: 12, weight: '16.4 g，含線', style: 'f2004',
        band: '#33363b', top: '#17191c', edge: '#2f8fe0', base: '#1b1d20', ink: '#e4e7ea', label: 'F2004', url: TH + 'cinewhoops-drones-fpv-brushless-motor-f2004' },
    xing1404: { name: 'iFlight XING2 1404', stator: [14, 4], size: [19.9, 18.4], shaft: 4.9, mount: 9, weight: '9.1 g，含線', style: 'xing2', arms: 7,
        band: '#2b3c61', top: '#3f9d98', edge: '#7fd0ca', base: '#273757', ink: '#f2f4f7', label: 'XING2', url: IF + 'xing2-1404-toothpick-ultralight-build-unibell-pro1482' },
    f1404: { name: 'T-Motor F1404', stator: [14, 4], size: [17.9, 16.6], shaft: 4.6, mount: 9, weight: '9.34 g，含線', style: 'f1404',
        band: '#1d1f22', top: '#1a1c1f', edge: '#d23a2a', base: '#1a1c1f', ink: '#e4e7ea', label: 'F1404', url: TH + 'f1404-micro-fpv-brushless-motor' },
    eco2306: { name: 'EMAX ECO II 2306', stator: [23, 6], size: [28, 31.6], shaft: 13, mount: 16, weight: '30.2–30.4 g，不含線', style: 'eco2',
        band: '#777b80', top: '#1c1d20', edge: '#8f9499', base: '#1e2023', ink: '#d9dcdf', label: 'ECO II', url: EU + 'eco-ii-2306-brushless-motor-1700kv-1900kv-2400kv' },
    f40: { name: 'T-Motor F40 Pro IV', stator: [23, 6], size: [27.9, 29.8], shaft: 12, mount: 16, weight: '30.6 g，含線', style: 'star',
        band: '#1c1e21', top: '#45494f', edge: '#e3e6e9', base: '#3a3d42', ink: '#f0f1f3', label: 'F40 PRO IV', url: TH + 'brushless-freestyle-racing-motor-f40pro-iv' },
    f60: { name: 'T-Motor F60 Pro V', stator: [22, 7.5], size: [26.8, 31.7], shaft: 13, mount: 16, weight: '33.9–34.3 g，含線', style: 'web',
        band: '#1a1b1e', top: '#3b3f45', edge: '#eceef0', base: '#4a4e54', ink: '#f0f1f3', label: 'F60 PRO V', url: TH + 'brushless-motor-for-fpv-drones-60pro-v-2207-5' },
    xing2207: { name: 'iFlight XING2 2207', stator: [22, 7], size: [29.08, 32.6], shaft: 13.5, mount: 16, weight: '31.6 g，含線', style: 'xing2', arms: 8,
        band: '#2b3c61', top: '#3f9d98', edge: '#7fd0ca', base: '#273757', ink: '#f2f4f7', label: 'XING2', url: IF + 'xing2-2207-4s-6s-fpv-motor-unibell-pro1464' },
    eco2807: { name: 'EMAX ECO II 2807', stator: [28, 7], size: [33.9, 34], shaft: 14, mount: 19, weight: '47.6 g，不含線', style: 'eco2',
        band: '#c6c9cd', top: '#1a1b1e', edge: '#8f9499', base: '#1e2023', ink: '#f7f8f9', label: 'ECO II', url: EU + 'eco-ii-2807-brushless-motor-1300kv-1500kv-1700kv' },
    f90: { name: 'T-Motor F90', stator: [28, 6.5], size: [33.4, 34.7], shaft: 15, mount: 19, weight: '', style: 'star',
        band: '#1c1e21', top: '#4a4e54', edge: '#a9aeb4', base: '#3a3d42', ink: '#f0f1f3', label: 'F90', url: TH + 'brushless-motor-x8-fpv-drones-f90-2806-5' },
    xing2806: { name: 'iFlight XING2 2806.5', stator: [28, 6.5], size: [35, 37.3], shaft: 15.5, mount: 19, weight: '54 g，含線', style: 'xing2', arms: 8,
        band: '#17181a', top: '#1b1c1f', edge: '#e6e8ea', base: '#17181a', ink: '#f4f5f6', label: 'XING2', url: IF + 'X2-2806.5-FPV-Cinelifiter-Motor-Pro2372' },
    // Read 2026-12-29. The RTF's height is its 27 mm body plus its 16 mm shaft. Colours of both are estimates.
    e3115: { name: 'EMAX E3 3115', stator: [31, 15], size: [38.8, 48.6], shaft: 16, mount: 19, weight: '108 g，不含線', grams: 108, style: 'eco2',
        band: '#1d1f23', top: '#26292e', edge: '#c9cdd2', base: '#1e2023', ink: '#f4f5f6', label: 'E3 3115', url: 'https://www.readymaderc.com/products/details/87281-emax-e3-3115-brushless-motor-900kv' },
    rtf3110: { name: 'Hobbywing RTF 3110', stator: [31, 10], size: [37.2, 43], shaft: 16, mount: 19, weight: '89 g', grams: 89, style: 'star',
        band: '#1b1d20', top: '#3a3d42', edge: '#b9bec5', base: '#1e2023', ink: '#f4f5f6', label: 'RTF 3110', url: 'https://www.hobbywing.com/en/products/rtf3110' },
    // Read 2026-12-30: drawing and test report as a dealer shows them; T-Motor's own shop has no page for it.
    v3115: { name: 'T-Motor V3115', stator: [31, 15], size: [37.2, 51.1], shaft: 17.5, mount: 19, weight: '113 g，含線', grams: 113, seconds: 10, style: 'velox',
        band: '#1b1c1f', top: '#c0262e', edge: '#17181a', base: '#17181a', ink: '#d9d3cc', label: 'V3115', url: 'https://www.fpvware.com/thobby-v3115-cinematic-fpv-motor.html' },
    // Read 2026-12-29. A flat motor: the propeller is clamped to its top by a cap with two screws.
    mn501: { name: 'T-Motor MN501-S', size: [55.6, 33.9], shaft: 4.9, mount: 25, weight: '170 g，含線', grams: 170, seconds: 180, style: 'flat',
        band: '#26282c', top: '#d3d7db', edge: '#d3d7db', base: '#c4c8cd', ink: '#e4e7ea', label: 'MN501-S', url: 'https://store.tmotor.com/product/mn501-s-kv240-motor-navigator-type.html' },
    // Read 2026-12-30 on T-Motor's LIGPOWER shop. Its weight counts 600 mm of 14 AWG leads.
    v4215: { name: 'T-Motor V4215', stator: [42, 15], size: [50.4, 44.8], shaft: 5.5, pin: 2, foot: 6, mount: 30, weight: '260–266 g，含線', grams: 263, seconds: 1, style: 'cine',
        band: '#1b1c1f', top: '#222327', edge: '#777b82', base: '#1b1c1f', ink: '#efebe5', label: 'V4215', url: 'https://www.ligpower.com/product/v4215-kv320-cinematic-motor.html' }
};
// One row per winding: KV, published peak current (to 0.1 A) and the battery cells it is rated or tested for.
const MOTOR_DB = [
    ['3.5 吋', 'eco2004', 2400, 25, 4, 6], ['3.5 吋', 'eco2004', 3000, 32, 3, 6], ['3.5 吋', 'f2004', 3000, 30.1, 4, 5],
    ['3.5 吋', 'xing1404', 3800, 15.8, 3, 4], ['3.5 吋', 'f1404', 3800, 19, 3, 4],
    ['5 吋，4S', 'eco2306', 2400, 44, 3, 4], ['5 吋，4S', 'f40', 2400, 42.9, 4, 4], ['5 吋，4S', 'xing2207', 2755, 40.4, 4, 4],
    ['5 吋，6S', 'eco2306', 1700, 36, 3, 6], ['5 吋，6S', 'eco2306', 1900, 46, 3, 6], ['5 吋，6S', 'xing2207', 1855, 35.1, 6, 6],
    ['5 吋，6S', 'f60', 1750, 40.5, 6, 6], ['5 吋，6S', 'f60', 1950, 49.3, 6, 6],
    ['7 吋', 'eco2807', 1300, 52, 3, 6], ['7 吋', 'f90', 1300, 45.1, 5, 6], ['7 吋', 'xing2806', 1400, 55.5, 6, 6],
    ['10 吋，6S', 'e3115', 900, 77, 4, 6], ['10 吋，6S', 'rtf3110', 900, 63, 4, 6], ['10 吋，6S', 'v3115', 900, 83, 4, 6],
    // The 400KV cell range is the one published for its ECO II 3115 twin; its peak is given at 12S.
    // The V3115's cells are those of its test report, from 16, 24 and 32 V up to 24, 32 and 48 V.
    ['10 吋，8S', 'e3115', 640, 59, 6, 8], ['10 吋，8S', 'v3115', 640, 62, 6, 8],
    ['10 吋，12S', 'e3115', 400, 36, 10, 12], ['10 吋，12S', 'v3115', 400, 41, 8, 12],
    // T-Motor rates its windings for 6S, 8S and 12S. The 420 and 320KV are also tested at 24 and 32 V.
    ['15 吋，6S', 'v4215', 600, 98, 6, 6], ['15 吋，8S', 'v4215', 420, 64, 6, 8],
    // Of the MN501-S's three windings only this one is made and tested for a 15" propeller.
    ['15 吋，12S', 'mn501', 240, 25, 6, 12],
    ['15 吋，12S', 'v4215', 320, 72, 8, 12]
].map(([cat, id, kv, mA, minS, maxS]) => ({ cat, id, kv, mA, minS, maxS, ...MOTOR_MODELS[id] }));

// KV and peak current together name one motor, so saved, shared and undone builds need no extra field.
const matchedMotor = (kv, amps, key) => MOTOR_DB.find(m => m.kv === Number(kv) && m.mA === Number(amps) && madeFor(m, key)) || null;
// A hexacopter only takes the motors of its own size. The other aircraft take any.
const madeFor = (m, key) => !isHexa({ selectedPreset: key }) || m.cat.startsWith(`${LIMITS[key].sizeType[0]} 吋`);
// A hexacopter also remembers which motor it had (`motorBase`), so that changing the KV or the peak current
// rewinds that motor and does not turn it into another one: this gives its nearest published winding.
function motorOf(config) {
    const exact = matchedMotor(config.customKV, config.motorAmps, config.selectedPreset);
    if (exact || !config.motorBase || !isHexa(config)) return exact;
    const away = m => Math.abs(Math.log(m.kv / Number(config.customKV)));
    return MOTOR_DB.filter(m => m.id === config.motorBase && madeFor(m, config.selectedPreset)).sort((a, b) => away(a) - away(b))[0] ?? null;
}

// ===== 3D =====
// Geometry is in mm with y up from the arm's motor seat, converted to inches at the end.
function motorSolids() {
    const positions = [], normals = [];
    const add = geometry => {
        const flat = geometry.index ? geometry.toNonIndexed() : geometry;
        for (const v of flat.attributes.position.array) positions.push(v / 25.4);
        for (const v of flat.attributes.normal.array) normals.push(v);
    };
    // Eight corners: four around the bottom, then the four above them.
    const block = corners => {
        const c = corners.map(p => new THREE.Vector3(...p));
        const middle = c.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / 8);
        const n = new THREE.Vector3(), side = new THREE.Vector3();
        for (const [i, j, k, l] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
            n.subVectors(c[j], c[i]).cross(side.subVectors(c[k], c[i])).normalize();
            const out = n.dot(side.subVectors(c[i], middle)) >= 0;
            if (!out) n.negate();
            for (const v of out ? [i, j, k, i, k, l] : [i, k, j, i, l, k]) {
                positions.push(c[v].x / 25.4, c[v].y / 25.4, c[v].z / 25.4);
                normals.push(n.x, n.y, n.z);
            }
        }
    };
    return {
        add, block,
        // Each piece of the profile is smooth; the joins between pieces stay crisp.
        turned: (...pieces) => pieces.forEach(piece => add(new THREE.LatheGeometry(piece.map(([r, y]) => new THREE.Vector2(r, y)), 48))),
        // Tapered bar between two polar points [radius, angle, top height, width].
        bar([r1, a1, y1, w1], [r2, a2, y2, w2], thick) {
            const p = [r1 * Math.cos(a1), r1 * Math.sin(a1)], q = [r2 * Math.cos(a2), r2 * Math.sin(a2)];
            const length = Math.hypot(q[0] - p[0], q[1] - p[1]), sx = -(q[1] - p[1]) / length / 2, sz = (q[0] - p[0]) / length / 2;
            const ring = drop => [[p, y1, w1], [p, y1, -w1], [q, y2, -w2], [q, y2, w2]].map(([o, y, w]) => [o[0] + sx * w, y - drop, o[1] + sz * w]);
            block([...ring(thick), ...ring(0)]);
        },
        geometry() {
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
            return geometry;
        }
    };
}

// Spokes seen from above, as bars between [radius share, angle in spoke pitches, width share].
// `lit` bars carry the machined bright edge.
const MOTOR_SPOKES = {
    // Two legs leave the hub and meet in one spoke to the rim
    eco2: { count: 5, bars: [[[0.28, -0.27, 0.06], [0.7, 0, 0.06], 'lit'], [[0.28, 0.27, 0.06], [0.7, 0, 0.06], 'lit'], [[0.66, 0, 0.1], [0.95, 0, 0.13]]] },
    // Broad star points, each with a thin brace to the rim
    star: { count: 5, bars: [[[0.24, 0, 0.27], [0.95, 0, 0.07], 'lit'], [[0.52, 0.02, 0.07], [0.95, 0.42, 0.07]]] },
    // Crossing thin braces
    web: { count: 6, bars: [[[0.2, 0, 0.08], [0.95, 0.42, 0.06], 'lit'], [[0.2, 0, 0.08], [0.95, -0.42, 0.06], 'lit'], [[0.55, 0.3, 0.06], [0.55, 0.7, 0.06], 'lit']] },
    // Honeycomb: short inner spokes fork and join their neighbours
    xing2: { count: 8, bars: [[[0.24, 0, 0.08], [0.55, 0, 0.07], 'lit'], [[0.55, 0, 0.07], [0.74, 0.5, 0.07], 'lit'], [[0.55, 0, 0.07], [0.74, -0.5, 0.07], 'lit'], [[0.72, 0.5, 0.08], [0.95, 0.5, 0.12], 'lit']] },
    // Tall thin fins around a wide knurled plate; they end above the rim
    velox: { count: 20, hub: 0.47, deep: 4.5, proud: 3, bars: [[[0.47, 0, 0.055], [0.97, 0, 0.055], 'lit']] },
    // Eight straight spokes running down from a wide flat top
    cine: { count: 8, hub: 0.46, deep: 3, bars: [[[0.46, 0, 0.1], [0.95, 0, 0.1], 'lit']] },
    f2004: { count: 7, bars: [[[0.3, 0, 0.12], [0.95, 0, 0.12], 'lit']] },
    f1404: { count: 5, bars: [[[0.36, 0, 0.26], [0.95, 0, 0.3]]] }
};
const MOTOR_RISE = { eco2: 1.8, star: 2.6, web: 2, xing2: 0.3, f2004: 0.6, f1404: 0.8, velox: 6.5, cine: 6 };   // hub above the rim

function motorLabel(model, kv, outer) {
    const canvas = document.createElement('canvas');
    canvas.width = 2048; canvas.height = 256;
    const ink = canvas.getContext('2d');
    ink.fillStyle = model.band; ink.fillRect(0, 0, 2048, 256);
    ink.fillStyle = model.ink; ink.textAlign = 'center';
    for (const x of [341, 1024, 1707]) {
        ink.font = 'italic 800 150px "IBM Plex Sans", Arial, sans-serif'; ink.fillText(model.label, x, 150, 480);
        ink.font = '600 62px "IBM Plex Sans", Arial, sans-serif'; ink.fillText(`KV${kv}`, x, 226);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    const material = new THREE.MeshStandardMaterial({ map: texture, metalness: 0.45, roughness: 0.42 });
    material.envMapIntensity = 0.8;
    material.addEventListener('dispose', () => texture.dispose());
    const points = outer.map(([r, y]) => new THREE.Vector2((r + 0.05) / 25.4, y / 25.4));
    return new THREE.Mesh(new THREE.LatheGeometry(points, 48), material);
}

function motorPart(name, parts) {
    const group = new THREE.Group();
    group.name = name;
    for (const [solids, look] of parts) group.add(new THREE.Mesh(solids.geometry(), kitMaterial(look)));
    return group;
}
function finishMotor(...halves) {
    for (const half of halves) half.traverse(mesh => { if (mesh.isMesh) { mesh.castShadow = mesh.receiveShadow = true; markOrig(mesh); } });
}

// A wide, low motor for a slow, large propeller, turned from the maker's outline.
function createFlatMotor(motor) {
    const [diameter, total] = motor.size, R = diameter / 2, top = total - motor.shaft, rim = top - 2;
    const foot = motorSolids(), copper = motorSolids(), band = motorSolids(), cap = motorSolids(), steel = motorSolids(), holes = motorSolids();
    const smooth = (solids, points) => points.slice(1).forEach((point, i) => solids.turned([points[i], point]));
    smooth(foot, [[0, 0], [14.6, 0], [R, 1.5], [R, 2.9], [R - 0.8, 2.9], [R - 0.8, 3.6], [R, 3.6], [R, 5.2], [4, 5.2], [4, 20]]);
    for (let i = 0; i < 24; i++) {   // one wound tooth
        const loop = new THREE.TorusGeometry(1, 0.42, 6, 12), r = 19.5, angle = (i + 0.5) / 24 * Math.PI * 2;
        loop.scale(1.9, 5.4, 4.2);
        loop.rotateY(Math.PI / 2);
        loop.translate(r, 12.5, 0);
        loop.rotateY(-angle);
        copper.add(loop);
    }
    smooth(band, [[R - 2.4, 6], [R, 6], [R, rim - 5.5]]);
    smooth(cap, [[R, rim - 5.5], [R - 0.8, rim - 5.5], [R - 0.8, rim - 4.8], [R, rim - 4.8], [R, rim - 3.2], [R - 0.8, rim - 3.2], [R - 0.8, rim - 2.5], [R, rim - 2.5],
        [R, rim - 0.6], [R - 0.6, rim], [12, rim], [12, top], [0, top]]);
    smooth(cap, [[0, rim - 3], [20, rim - 3], [R - 2.4, rim - 7], [R - 2.4, 6]]);
    // Two rings of M3 threads for the propeller
    for (const [ring, start] of [[6, Math.PI / 4], [9, 0]]) for (let i = 0; i < 4; i++) {
        const hole = new THREE.CylinderGeometry(1.5, 1.5, 0.1, 14), angle = start + i * Math.PI / 2;
        hole.translate(ring * Math.cos(angle), top + 0.02, ring * Math.sin(angle));
        holes.add(hole);
    }
    smooth(steel, [[2, 5.2], [2, total - 0.4], [1.6, total], [0, total]]);
    const base = motorPart('MOTOR_BASE', [[foot, `metal:${motor.base}`], [copper, 'copper:#b5652f']]);
    const bell = motorPart('MOTOR_BELL', [[band, `metal:${motor.band}`], [cap, `metal:${motor.top}`], [steel, 'metal:#8f959c'], [holes, 'plastic:#17181b']]);
    bell.add(motorLabel(motor, motor.kv, [[R, 6], [R, rim - 5.5]]));
    finishMotor(base, bell);
    return { base, bell, blade: top + 3.3, fit: { screwed: false, radius: R / 25.4, drop: 4.3 / 25.4 } };
}

// Four M4 screws seen from below a pad `under` mm thick, on the motor's own bolt circle; [0, 0, 0] is the motor seat.
function createMotorBolts(circle, under = 5) {
    const heads = motorSolids(), sockets = motorSolids();
    for (let i = 0; i < 4; i++) {
        const angle = Math.PI / 4 + i * Math.PI / 2;
        for (const [solids, radius, height, drop] of [[heads, 3.5, 2.2, 1.1], [sockets, 1.35, 0.1, 2.24]]) {
            const piece = new THREE.CylinderGeometry(radius, radius, height, 24);
            piece.translate(circle / 2 * Math.cos(angle), -under - drop, circle / 2 * Math.sin(angle));
            solids.add(piece);
        }
    }
    const bolts = motorPart('MOTOR_BOLTS', [[heads, 'metal:#3a3d42'], [sockets, 'plastic:#0f1012']]);
    finishMotor(bolts);
    return bolts;
}

// The fixed half (foot, windings, lead) and the turning half (bell, magnets, shaft) of one real motor.
function createRealMotor(motor) {
    if (motor.style === 'flat') return createFlatMotor(motor);
    const [statorD, statorH] = motor.stator, [diameter, total] = motor.size;
    const R = diameter / 2, Rs = statorD / 2, top = total - motor.shaft, small = motor.mount < 16;
    const poles = statorD < 20 ? [9, 12] : [12, 14];
    const rim = top - MOTOR_RISE[motor.style], bottom = Math.max(2.4, rim - statorH - (small ? 4.6 : 6));
    const cy = bottom + 1.4 + statorH / 2, thick = small ? 1.1 : 1.7;
    const foot = motorSolids(), copper = motorSolids(), iron = motorSolids(), lead = motorSolids();
    const band = motorSolids(), cap = motorSolids(), edge = motorSolids(), steel = motorSolids(), magnets = motorSolids();

    // Foot: four bosses on the bolt circle, tied to the bearing tube
    const boss = small ? 2.1 : motor.foot ? 4.4 : 3.3, footTop = motor.foot ?? bottom - 0.4;   // `foot` is a flat flange's thickness
    for (let i = 0; i < 4; i++) {
        const angle = Math.PI / 4 + i * Math.PI / 2, reach = motor.mount / 2;
        const pillar = new THREE.CylinderGeometry(boss, boss, footTop, 20);
        pillar.translate(reach * Math.cos(angle), footTop / 2, reach * Math.sin(angle));
        foot.add(pillar);
        foot.bar([0, angle, footTop, boss * 1.7], [reach, angle, footTop, boss * 1.5], footTop * 0.8);
    }
    foot.turned([[0, 0.2], [motor.mount * 0.3, 0.2]], [[motor.mount * 0.3, 0.2], [motor.mount * 0.3, bottom + 1]],
        [[motor.mount * 0.3, bottom + 1], [Rs * 0.4, cy + statorH / 2 + 1]]);

    // Windings: a stack of loops around every tooth
    for (let i = 0; i < poles[0]; i++) {
        const angle = (i + 0.5) / poles[0] * Math.PI * 2, loops = small ? 4 : 5, from = Rs * 0.46, to = Rs * 0.86, step = (to - from) / loops;
        for (let k = 0; k < loops; k++) {
            const r = from + step * (k + 0.5), loop = new THREE.TorusGeometry(1, 0.3, 5, 10);
            loop.scale(r * Math.PI / poles[0] * 0.72, statorH / 2 + 0.7, step * 1.75);
            loop.rotateY(Math.PI / 2);
            loop.translate(r, cy, 0);
            loop.rotateY(-angle);
            copper.add(loop);
        }
        const half = Math.PI / poles[0] * 0.86, at = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
        iron.block([-1, 1].flatMap(s => [at(Rs * 0.88, angle - half, cy + s * statorH / 2), at(Rs * 0.88, angle + half, cy + s * statorH / 2),
            at(Rs, angle + half, cy + s * statorH / 2), at(Rs, angle - half, cy + s * statorH / 2)]));
    }
    // The sleeved lead runs back along the arm to meet its wires
    lead.block([0.7, small ? 2 : 2.9].flatMap(y => [[-motor.mount * 0.3, y, -2.4], [-(motor.mount * 0.6 + 4.8), y, -2.4], [-(motor.mount * 0.6 + 4.8), y, 2.4], [-motor.mount * 0.3, y, 2.4]]));

    // Bell: iFlight's is barrel shaped, the others are straight with a chamfer
    const barrel = motor.style === 'xing2', chamfer = small ? 0.5 : 0.9, inner = Rs + 1.3, rimIn = R * 0.87;
    const outer = barrel ? Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1; return [R - R * 0.055 * t * t, bottom + (rim - bottom) * i / 8]; })
        : [[R, bottom], [R, rim - chamfer - 1.2]];
    const rimOut = barrel ? R * 0.945 : R - chamfer;
    band.turned([[inner, bottom], [outer[0][0], bottom]], outer);
    band.turned([[inner, rim - thick], [inner, bottom]]);
    if (!barrel) cap.turned([[R, rim - chamfer - 1.2], [R, rim - chamfer]], [[R, rim - chamfer], [rimOut, rim]]);
    cap.turned([[rimOut, rim], [rimIn, rim]], [[rimIn, rim], [rimIn, rim - thick]], [[rimIn, rim - thick], [inner, rim - thick]].reverse());
    if (motor.style === 'f1404' || motor.style === 'f2004') edge.turned([[rimIn + 0.7, rim + 0.03], [rimIn - 0.02, rim + 0.03]]);
    const spokes = MOTOR_SPOKES[motor.style], proud = spokes.proud ?? 0, hub = R * (spokes.hub ?? (small ? 0.34 : 0.3));
    cap.turned([[0, top - thick - 0.6], [hub, top - thick - 0.6]], [[hub, top - thick - 0.6], [hub, top - 0.3]], [[hub, top - 0.3], [hub - 0.3, top]], [[hub - 0.3, top], [0, top]]);

    const count = motor.arms || spokes.count, pitch = Math.PI * 2 / count;
    const heightAt = r => top - 0.1 - (top - rim - proud - 0.05) * THREE.MathUtils.clamp((r * R - hub) / (rimIn - hub), 0, 1);
    for (let i = 0; i < count; i++) {
        for (const [from, to, lit] of spokes.bars) {
            const [a, b] = [from, to].map(([r, turn, w]) => [r * R * 0.96, (i + turn) * pitch, heightAt(r), w * R]);
            cap.bar(a, b, spokes.deep ?? thick);
            if (!lit) continue;
            // A thin bright line along both upper edges
            const length = Math.hypot(b[0] * Math.cos(b[1]) - a[0] * Math.cos(a[1]), b[0] * Math.sin(b[1]) - a[0] * Math.sin(a[1])) || 1;
            for (const s of [-1, 1]) {
                const shift = ([r, angle, y, w]) => {
                    const dx = (b[0] * Math.cos(b[1]) - a[0] * Math.cos(a[1])) / length, dz = (b[0] * Math.sin(b[1]) - a[0] * Math.sin(a[1])) / length;
                    const x = r * Math.cos(angle) - dz * s * (w / 2 - 0.12), z = r * Math.sin(angle) + dx * s * (w / 2 - 0.12);
                    return [Math.hypot(x, z), Math.atan2(z, x), y + 0.05, 0.34];
                };
                edge.bar(shift(a), shift(b), 0.2);
            }
        }
    }
    for (let i = 0; i < poles[1]; i++) {
        const angle = i / poles[1] * Math.PI * 2, half = Math.PI / poles[1] * 0.84, at = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
        magnets.block([bottom + 0.15, bottom + statorH + 2].flatMap(y => [at(Rs + 0.35, angle - half, y), at(Rs + 0.35, angle + half, y), at(inner, angle + half, y), at(inner, angle - half, y)]));
    }
    // Shaft: M5 thread for a prop nut, or a plain pin for a screwed-on propeller
    if (motor.pin) steel.turned([[motor.pin, 0.4], [motor.pin, total - 0.4]], [[motor.pin, total - 0.4], [motor.pin - 0.4, total], [0, total]]);
    else if (small) steel.turned([[0.75, 0.4], [0.75, total - 0.2]], [[0.75, total - 0.2], [0.6, total], [0, total]]);
    else {
        const smooth = top + motor.shaft * 0.36, thread = [];
        for (let y = smooth; y < total - 0.9; y += 0.8) thread.push([2.5, y], [2.5, y + 0.2], [2.1, y + 0.45], [2.1, y + 0.6]);
        steel.turned([[2, 0.4], [2, top]], [[2.5, top], [2.5, smooth]], thread, [[2.3, total - 0.2], [2.1, total], [1.2, total]], [[1.2, total], [1.2, total - 3]]);
    }

    const base = motorPart('MOTOR_BASE', [[foot, `metal:${motor.base}`], [copper, 'copper:#b5652f'], [iron, 'metal:#5d625c'], [lead, 'rubber:#17181b']]);
    const bell = motorPart('MOTOR_BELL', [[band, `metal:${motor.band}`], [cap, `metal:${motor.top}`], [magnets, 'metal:#aeb4bc'], [steel, 'metal:#c3c8cf'],
        ...(edge.geometry().attributes.position.count ? [[edge, `metal:${motor.edge}`]] : [])]);
    bell.add(motorLabel(motor, motor.kv, outer));
    finishMotor(base, bell);
    // The propeller's middle sits half a hub above the bell
    // and its blade roots may drop no lower than just above the rim.
    return { base, bell, blade: top + 3.3, fit: { screwed: small, radius: R / 25.4, drop: (top - rim - proud + 3.3 - 1) / 25.4 } };
}
