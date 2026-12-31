// ===== TEST FLIGHT: THE OPEN WORLD =====
// One piece of country, 1.6 km each way, for free flight. Metres; the ground of towns and roads is at 0.
// Made from fixed numbers, so it is the same for everybody. Everything listed here is solid.

const FlightWorld = (() => {
    const EDGE = 1000, CELL = 10, N = EDGE * 2 / CELL + 1, WATER = -5, REACH = 800;
    const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
    const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    const noise = (x, z) => {
        const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j);
        return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
    };
    const river = z => 230 + 70 * Math.sin(z / 210) + 25 * Math.sin(z / 90 + 1);
    const LAKE = { x: 170, z: -440, w: 150, d: 120 }, ISLE = { x: 190, z: -450, r: 34 };
    const BRIDGE = Math.round(river(90));
    // Main roads: x and z of the middle, length along x or z
    const ROADS = [{ x: 0, z: 90, long: 2000, side: false }, { x: -130, z: 0, long: 2000, side: true }, { x: -345, z: -300, long: 430, side: false }, { x: 420, z: 255, long: 330, side: true }, { x: -88, z: -440, long: 84, side: false }];
    const FLAT = [[-125, 125, -115, 95], [-525, -120, 85, 480], [385, 700, 60, 430], [-520, -120, -430, -130], [-125, 20, -500, -380], ...ROADS.map(({ x, z, long, side }) => side ? [x - 8, x + 8, z - long / 2, z + long / 2] : [x - long / 2, x + long / 2, z - 8, z + 8])];

    function shape(x, z) {
        const edge = Math.max(Math.abs(x), Math.abs(z)), stream = Math.abs(x - river(z));
        const lake = Math.hypot((x - LAKE.x) / LAKE.w, (z - LAKE.z) / LAKE.d), bank = Math.min(stream, Math.max(0, lake - 0.82) * 125);
        let wild = 1;
        for (const [a, b, c, d] of FLAT) wild = Math.min(wild, smooth(Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - d)) / 110));
        wild *= smooth((bank - 30) / 130);
        const rolling = 13 * noise(x / 130 + 9, z / 130) + 4 * noise(x / 45, z / 45 + 5);
        const rim = 78 * smooth((edge - 560) / 330) * (0.35 + 0.75 * noise(x / 170 + 3, z / 170 + 7)), peak = 78 * Math.exp(-(((x - 600) ** 2 + (z + 380) ** 2) / 150 ** 2));
        let y = wild * (rolling + rim + peak);
        const wet = 1 - smooth((bank - 14) / 30);
        y += (-9.5 - y) * wet;
        const isle = Math.hypot(x - ISLE.x, z - ISLE.z);
        return Math.max(y, isle < ISLE.r * 1.6 ? -9.5 + 9 * smooth((ISLE.r * 1.6 - isle) / ISLE.r) : -99);
    }

    function build() {
        const heights = new Float32Array(N * N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const y = shape(i * CELL - EDGE, j * CELL - EDGE); heights[j * N + i] = Math.abs(y) < 0.02 ? 0 : y; }
        // The same two triangles per square as in the picture
        const ground = (x, z) => {
            const u = Math.max(0, Math.min(N - 1.001, (x + EDGE) / CELL)), v = Math.max(0, Math.min(N - 1.001, (z + EDGE) / CELL)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, at = j * N + i;
            const a = heights[at], b = heights[at + 1], c = heights[at + N], d = heights[at + N + 1];
            return s + t < 1 ? a + (b - a) * s + (c - a) * t : d + (c - d) * (1 - s) + (b - d) * (1 - t);
        };
        const pillars = [], boxes = [], houses = [], trees = [], lamps = [], cars = [], fields = [], streets = [];
        const rand = (i, j = 0) => hash(i * 7 + 101, j * 13 + 57);
        const box = (x, z, w, d, y, height, kind = 'concrete', tint = 0) => boxes.push({ x, z, w, d, y, height, kind, tint });
        const pillar = (x, z, radius, height, kind = 'concrete', y = 0) => pillars.push({ x, z, radius, height, kind, ...(y ? { y } : {}) });
        const house = (x, z, w, d, floors, tint) => {
            const high = floors * 3, rise = d * 0.34;
            houses.push({ x, z, w, d, floors, tint });
            box(x, z, w, d, 0, high, 'house'); box(x, z, w, d * 0.62, high, high + rise * 0.5, 'house'); box(x, z, w, d * 0.24, high + rise * 0.5, high + rise, 'house'); box(x + w * 0.27, z + d * 0.12, 0.8, 0.8, high, high + rise + 0.9, 'brick');
        };
        // A hall with open ends, open roof strip and a row of columns
        const hall = (x, z, w, d, high, door, kind, tint, side) => {
            const put = (a, b, c, e, y, top, k = kind) => side ? box(x + b, z + a, e, c, y, top, k, tint) : box(x + a, z + b, c, e, y, top, k, tint);
            for (const s of [-1, 1]) {
                put(0, s * (d / 2 - 0.2), w, 0.4, 0, high);
                for (const q of [-1, 1]) put(s * (w / 2 - 0.2), q * (d / 4 + door / 4), 0.4, d / 2 - door / 2, 0, high);
                put(s * (w / 2 - 0.2), 0, 0.4, door, Math.min(high - 1.5, door * 0.75), high);
                put(0, s * (d / 4 + 1), w, d / 2 - 2, high, high + 0.35, 'roof');
            }
            for (let a = -w / 2 + 10; a < w / 2 - 5; a += 10) { put(a, 0, 0.35, d, high - 0.7, high, 'steel'); for (const s of [-1, 1]) put(a, s * d * 0.28, 0.4, 0.4, 0, high - 0.7, 'steel'); }
        };

        // Edge around a flat roof, and machines on it
        const roofed = (x, z, w, d, high, seed) => {
            for (const s of [-1, 1]) { box(x, z + s * (d / 2 - 0.05), w + 0.3, 0.4, high - 0.3, high + 0.5, 'cornice'); box(x + s * (w / 2 - 0.05), z, 0.4, d - 0.5, high - 0.3, high + 0.5, 'cornice'); }
            for (let n = 0; n < 3; n++) box(x + (rand(seed, n + 50) - 0.5) * (w - 7), z + (n - 1) * (d - 6) / 3, 1.7, 1.1, high, high + 0.9 + rand(seed, n + 60) * 0.5, 'duct');
        };
        // A box on a wall that looks towards [a, b]: "out" from the middle, "slide" along the wall
        const onWall = (x, z, [a, b], out, slide, long, deep, y, height, kind, tint = 0) => { box(x + a * out + (b ? slide : 0), z + b * out + (a ? slide : 0), a ? deep : long, a ? long : deep, y, height, kind, tint); boxes.at(-1).face = [a, b]; };
        const front = (x, z, w, d, high, face, flats, seed) => {
            const [a, b] = face, long = a ? d : w, half = (a ? w : d) / 2, right = b > 0 || a < 0 ? 1 : -1;      // the way to the right for somebody looking at it
            if (rand(seed, a * 3 + b + 80) < 0.62) { onWall(x, z, face, half + 0.12, 0, long - 1.6, 0.24, 0, 3.1, 'shop', seed); onWall(x, z, face, half + 0.8, 0, long - 1.8, 1.2, 2.72, 2.86, 'awning', seed); }
            if (!flats) return;
            const columns = Math.max(1, Math.round(long / 7)), step = high / Math.max(1, Math.round(high / 6)) / 2;
            for (let c = 0; c < columns; c++) for (let f = 1; f * step < high - 1; f++) {      // balconies in front of the wide windows of the picture
                const slide = right * (-long / 2 + (c + 0.758) * long / columns), y = f * step + 0.2;
                onWall(x, z, face, half + 0.55, slide, 2.7, 1.1, y, y + 0.14, 'slab'); onWall(x, z, face, half + 1.07, slide, 2.7, 0.06, y + 0.14, y + 1.1, 'rail');
                for (const s of [-1, 1]) onWall(x, z, face, half + 0.55, slide + s * 1.32, 0.06, 1.1, y + 0.14, y + 1.1, 'rail');
            }
        };
        const SIDES = [[0, -1], [0, 1], [-1, 0], [1, 0]];
        const pavement = (x, z, seed) => SIDES.forEach((side, k) => [-19, -9.5, 0, 9.5, 19].forEach((slide, n) => {
            const pick = rand(seed * 4 + k, n + 90), [a, b] = side, px = x + a * 29.3 + (b ? slide : 0), pz = z + b * 29.3 + (a ? slide : 0), put = (...rest) => onWall(x, z, side, ...rest);
            if (pick < 0.46) { put(29.3, slide, 1.3, 1.3, 0, 0.45, 'planter'); trees.push({ x: px, z: pz, high: 5.6 + rand(seed + k, n) * 1.4, kind: 0, tone: rand(seed, n + k) }); }
            else if (pick < 0.6) { put(29.2, slide, 1.9, 0.5, 0.36, 0.45, 'bench'); put(28.98, slide, 1.9, 0.07, 0.45, 0.9, 'bench'); for (const s of [-0.75, 0.75]) put(29.2, slide + s, 0.08, 0.45, 0, 0.36, 'steel'); }
            else if (pick < 0.7) pillar(px, pz, 0.27, 0.95, 'bin');
            else if (pick < 0.79) { put(29.3, slide, 3.8, 1.5, 2.4, 2.52, 'steel'); put(28.62, slide, 3.6, 0.06, 0.25, 2.3, 'pane'); put(29.0, slide - 1.8, 0.06, 0.8, 0.25, 2.3, 'pane'); for (const s of [-1.8, 1.8]) pillar(b ? x + slide + s : x + a * 29.95, a ? z + slide + s : z + b * 29.95, 0.05, 2.4, 'leg'); put(29.0, slide, 2.2, 0.4, 0.38, 0.46, 'bench'); }
            else put(29.3, slide, 2.6, 0.8, 0, 0.95, 'hedge');
        }));

        // ----- Town: 5 by 5 blocks of 70 m around a square -----
        for (let k = 0; k < 6; k++) { streets.push({ x: -305, z: 90 + k * 70, long: 350, side: false }); streets.push({ x: -130 - k * 70, z: 265, long: 350, side: true }); }
        for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
            const x = -165 - i * 70, z = 125 + j * 70, near = Math.max(Math.abs(i - 2), Math.abs(j - 2)), seed = i * 5 + j;
            for (const [a, b] of [[-28, -28], [28, 28], [-28, 28], [28, -28]]) lamps.push({ x: x + a, z: z + b, height: 6.5, turn: Math.atan2(a, b) });
            pavement(x, z, seed);
            if (!near) {      // the square, with a clock tower
                box(x, z, 7, 7, 0, 30, 'clock'); box(x, z, 9, 9, 0, 1, 'stone');
                for (let n = 0; n < 12; n++) { const t = n / 12 * Math.PI * 2; trees.push({ x: x + Math.cos(t) * 21, z: z + Math.sin(t) * 21, high: 7 + rand(n) * 2, kind: n % 2, tone: rand(n, 3) }); }
            } else if (i === 3 && j === 1) {      // car park to fly through
                for (let n = 1; n <= 5; n++) { box(x, z - 9, 44, 26, n * 4 - 0.35, n * 4); box(x - 14, z + 13, 16, 18, n * 4 - 0.35, n * 4); box(x + 14, z + 13, 16, 18, n * 4 - 0.35, n * 4); }
                for (const a of [-21, -7, 7, 21]) for (const b of [-21, -4, 21]) box(x + a, z + b, 0.7, 0.7, 0, 20);
            } else if (near === 1) {      // tall offices
                const high = 34 + Math.floor(rand(seed) * 11) * 3.4, twin = seed % 3 === 0;
                if (twin) {
                    box(x - 14, z, 20, 40, 0, high, 'glass', seed); box(x + 14, z, 18, 36, 0, high * 0.8, 'glass', seed + 1);
                    box(x, z - 6, 8.2, 5, 20, 24, 'glass', seed);
                } else { box(x, z, 46, 46, 0, 6.8, 'office', seed); box(x, z, 28, 28, 6.8, high, 'glass', seed); roofed(x, z, 28, 28, high, seed); for (const s of [-1, 1]) { box(x, z + s * 22.95, 46.3, 0.4, 6.5, 7.3, 'cornice'); box(x + s * 22.95, z, 0.4, 45.5, 6.5, 7.3, 'cornice'); } for (let n = 0; n < 8; n++) box(x + (n % 4 - 1.5) * 9, z + (n < 4 ? -18.5 : 18.5), 2.6, 1.8, 6.8, 7.7 + n % 3 * 0.3, 'duct'); box(x + 5, z - 4, 9, 7, high, high + 3, 'steel'); }
            } else {      // flats and shops around a yard
                [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], n) => {
                    const w = 19 + rand(seed, n) * 5, d = 19 + rand(seed, n + 9) * 5, floors = 3 + Math.floor(rand(seed, n + 20) * 5), high = floors * 3;
                    box(x + a * (27 - w / 2), z + b * (27 - d / 2), w, d, 0, high, n % 3 ? 'flats' : 'bricks', seed + n);
                    const mx = x + a * (27 - w / 2), mz = z + b * (27 - d / 2);
                    roofed(mx, mz, w, d, high, seed * 4 + n); front(mx, mz, w, d, high, [a, 0], n % 3, seed * 4 + n); front(mx, mz, w, d, high, [0, b], n % 3, seed * 4 + n);
                    if (n % 2) box(x + a * 15, z + b * 15, 4, 3, high, high + 2.2, 'steel');
                });
                trees.push({ x, z, high: 8, kind: seed % 2, tone: rand(seed) });
            }
        }
        for (let n = 0; n < 56; n++) { const along = n % 2, k = 1 + Math.floor(rand(n) * 5), off = 100 + rand(n, 2) * 330, x = along ? -130 - k * 70 + 3.55 : -130 - (off - 90), z = along ? off : 90 + k * 70 + 3.55;
            if (((along ? z - 90 : -130 - x) % 70 + 70) % 70 > 10 && ((along ? z - 90 : -130 - x) % 70 + 70) % 70 < 60) cars.push({ x, z, side: along, tint: n }); }

        // Amber lights that blink over the crossings
        for (let i = 1; i < 5; i++) for (let j = 1; j < 5; j++) for (const s of [-1, 1]) {
            const x = -130 - i * 70 + s * 5.4, z = 90 + j * 70 + s * 5.4;
            pillar(x, z, 0.09, 5.6, 'signal'); box(x - s * 1.9, z, 3.8, 0.1, 5.4, 5.5, 'steel'); box(x - s * 3.6, z, 0.34, 0.3, 4.5, 5.4, 'signal');
        }

        // ----- Bridge over the river, and the railway on arches -----
        box(BRIDGE, 90, 150, 12, -1, 0, 'concrete');
        for (const s of [-1, 1]) {
            box(BRIDGE, 90 + s * 5.9, 150, 0.2, 0, 1, 'steel');
            for (const q of [-1, 1]) box(BRIDGE + s * 34, 90 + q * 7, 2.4, 2, -9.5, 30, 'red');
            box(BRIDGE + s * 34, 90, 2, 12, 26, 28.5, 'red'); box(BRIDGE + s * 34, 90, 2, 12, 12, 13.5, 'red');
        }
        for (let x = -780; x <= 780; x += 40) {
            box(x, 560, 40, 6, 14.8, 16, 'stone');
            for (const s of [-1, 1]) box(x, 560 + s * 2.9, 40, 0.25, 16, 16.8, 'stone');
            const low = ground(x + 20, 560); if (low < 13 && x < 780) box(x + 20, 560, 3, 5, Math.min(low, 0) - 2, 14.8, 'stone');
        }

        // ----- Old works -----
        hall(520, 160, 64, 30, 12, 9, 'sheet', 1, false); hall(455, 235, 50, 24, 9, 8, 'brick', 2, true); hall(655, 130, 52, 26, 10, 8, 'sheet', 3, true);
        for (let n = 0; n < 5; n++) {      // concrete frame of an unfinished building
            const y = n * 4.2, top = y + 4.2;
            box(590 - 11, 225, 18, 26, top - 0.4, top); box(590 + 11, 225, 14, 26, top - 0.4, top); box(590 + 1, 225 - 8.5, 6, 9, top - 0.4, top); if (n % 2) box(590 + 1, 225 + 8.5, 6, 9, top - 0.4, top);
            for (const a of [-18, -6, 6, 17]) for (const b of [-12, 0, 12]) box(590 + a, 225 + b, 0.7, 0.7, y, top - 0.4);
            if (n < 4) box(590 + [-12, 12, -12, 12][n], 225 + [-12, 12, 12, -12][n], 11, 0.3, y, y + 2.4, 'brick');
        }
        pillar(670, 215, 2.6, 58, 'chimney'); pillar(684, 245, 2.2, 44, 'stripes');
        for (let n = 0; n < 6; n++) pillar(640 + n % 3 * 21, 290 + Math.floor(n / 3) * 22, 7.5, 9 + n % 2 * 3, 'tank');
        // Container yard under a gantry crane
        for (let row = 0; row < 5; row++) for (let n = 0; n < 7; n++) for (let level = 0; level < Math.floor(rand(row, n) * 4); level++) box(470 + n * 9, 318 + row * 9, 6.1, 2.44, level * 2.6, level * 2.6 + 2.6, 'container', row * 3 + n + level * 5);
        for (const s of [-1, 1]) { for (const q of [-1, 1]) box(497 + s * 38, 336 + q * 5, 1.1, 1.1, 0, 20, 'yellow'); box(497 + s * 38, 336, 1, 9, 9, 10, 'yellow'); }
        for (const q of [-1, 1]) box(497, 336 + q * 5, 80, 1.2, 20, 22, 'yellow');
        box(508, 336, 5, 12, 22, 24.5, 'steel');

        // Odds and ends about the yard
        for (let n = 0; n < 95; n++) {
            const x = 405 + rand(n, 70) * 280, z = 78 + rand(n, 71) * 335;
            if (Math.abs(x - 420) < 12 || Math.abs(z - 90) < 12 || boxes.some(b => Math.abs(x - b.x) < b.w / 2 + 5 && Math.abs(z - b.z) < b.d / 2 + 5) || pillars.some(p => Math.hypot(x - p.x, z - p.z) < p.radius + 7)) continue;
            if (n % 7 === 5) { cars.push({ x, z, side: n % 2, tint: n, kind: n % 3 ? 'truck' : 'van' }); continue; }
            if (n % 7 === 6) { pillar(x, z, 0.95, 1.2, 'spool'); pillar(x + 2.2, z + 0.4, 0.95, 1.2, 'spool'); continue; }
            if (n % 7 === 3) { for (let k = 0; k < 3; k++) box(x, z + k * 0.62, 7, 0.5, 0, 0.5, 'pipe', 1); box(x, z + 0.62, 7, 0.9, 0.5, 0.95, 'pipe', 1); continue; }
            if (n % 3 === 0) { const along = n % 2; box(x, z, along ? 6.1 : 2.44, along ? 2.44 : 6.1, 0, 2.6, along ? 'container' : 'containerside', n); }
            else if (n % 3 === 1) for (let k = 0; k < 3; k++) box(x + k * 1.6, z + k % 2, 1.2, 1, 0, 0.9 + k % 2 * 0.8, 'planks');
            else for (let k = 0; k < 4; k++) pillar(x + k % 2 * 0.7, z + Math.floor(k / 2) * 0.7, 0.3, 0.9, 'drum');
        }
        for (let n = 0; n < 34; n++) { const s = n % 2, x = s ? 397 : 412 + rand(n, 75) * 270, z = s ? 85 + rand(n, 76) * 325 : 417; if (Math.abs(z - 90) > 12 && Math.abs(x - 420) > 12) trees.push({ x, z, high: 7 + rand(n, 77) * 5, kind: n % 2, tone: rand(n, 78) }); }

        // Pipes on trestles, barriers and light masts
        for (const [x, z, long] of [[588, 186, 62], [612, 262, 78]]) {
            for (const s of [-0.8, 0, 0.8]) box(x, z + s, long, 0.5, 5, 5.5, 'pipe', s ? 1 : 0);
            for (let a = -long / 2 + 3; a < long / 2; a += 11) { box(x + a, z, 0.3, 2.6, 4.7, 5, 'steel'); for (const s of [-1.1, 1.1]) box(x + a, z + s, 0.25, 0.25, 0, 4.7, 'steel'); }
        }
        for (let n = 0; n < 14; n++) box(428, 100 + n * 5 + (n > 6 ? 30 : 0), 0.5, 3, 0, 0.85, 'barrier', n);
        for (let n = 0; n < 9; n++) pillar(480 + n % 3 * 2.3, 268 + Math.floor(n / 3) * 2.3, 0.95, 1.2, 'spool');
        for (const [x, z] of [[440, 120], [560, 280], [440, 390], [690, 180], [560, 390], [620, 100]]) pillar(x, z, 0.22, 17, 'mast');

        // ----- Farm -----
        hall(-300, -250, 34, 16, 7.5, 6, 'barn', 0, false); hall(-245, -345, 26, 14, 6.5, 5.5, 'barn', 0, true);
        house(-350, -210, 14, 9, 2, 0); house(-385, -235, 11, 8, 1, 1); house(-190, -262, 12, 9, 2, 2); house(-170, -345, 10, 8, 1, 3);
        for (let n = 0; n < 4; n++) pillar(-262 + n * 8, -228, 3, 11 + n % 2 * 4, 'silo');
        for (const [a, b] of [[-6, -6], [6, -6], [6, 6], [-6, 6]]) pillar(-405 + a * 0.5, -275 + b * 0.5, 0.2, 13, 'leg');
        pillar(-405, -275, 4.2, 19, 'water', 13);
        [[-450, -365, 120, 100], [-320, -375, 110, 90], [-460, -200, 100, 110], [-190, -190, 90, 70], [-180, -395, 80, 60]].forEach(([x, z, w, d], n) => {
            fields.push({ x, z, w, d, kind: n });
            if (n % 2 === 0) for (let k = 0; k < 9; k++) pillar(x + (rand(k, n) - 0.5) * w * 0.8, z + (rand(k, n + 5) - 0.5) * d * 0.8, 0.8, 1.3, 'hay');
        });

        // ----- Lake, landing stage and lighthouse -----
        for (const [x, z] of [[-60, -478], [-34, -478], [-60, -402], [-34, -402]]) house(x, z, 12, 9, 2, Math.abs(x + z) % 4);
        box(26, -440, 72, 3, -4.4, -4.1, 'planks'); box(60.5, -440, 3, 34, -4.4, -4.1, 'planks');
        for (let x = 0; x < 64; x += 12) for (const s of [-1, 1]) pillar(x, -440 + s * 1.3, 0.14, -4.4, 'post');
        for (let n = 0; n < 5; n++) { const x = 18 + n * 9, z = n % 2 ? -446.5 : -433.5; box(x, z, 2.2, 6, -5.4, -4.3, 'boat', n); box(x, z + 0.6, 1.5, 2, -4.3, -3.2, 'cabin', n); }
        pillar(ISLE.x, ISLE.z, 2.6, 24, 'lighthouse'); house(ISLE.x + 12, ISLE.z + 2, 8, 6, 1, 2);
        const top = ground(600, -380); pillar(600, -380, 0.7, top + 42, 'stripes'); box(607, -380, 6, 4, top - 4, top + 2.6, 'sheet', 2);

        // ----- Flying club, where the flight starts -----
        box(-30, 12, 14, 7, 0, 3.2, 'sheet', 1); box(-30, 22, 6.1, 2.44, 0, 2.6, 'container', 3); box(-22, 22, 6.1, 2.44, 0, 2.6, 'container', 1); box(-26, 22, 6.1, 2.44, 2.6, 5.2, 'container', 2);
        box(34, 30, 1.2, 1.2, 0, 7, 'yellow'); box(42, 30, 1.2, 1.2, 0, 7, 'yellow'); box(38, 30, 9.2, 1.2, 7, 8.2, 'yellow'); pillar(-12, 14, 0.12, 6, 'leg');
        cars.push({ x: -44, z: 14, side: 1, tint: 3 }, { x: -48, z: 14, side: 1, tint: 1 });
        // Race tents, tables and gear beside the start; "prop" names the model in flight-props.js.
        const prop = (name, x, z, w, d, height, turn = 0, tint = '#ffffff', y = 0) => boxes.push({ x, z, w, d, y, height, kind: 'prop', prop: name, turn, tint });
        [[-12.5, 15, '#6a3fc0'], [-8, 15.4, '#e9e6dc'], [9.5, 15, '#d8541f']].forEach(([x, z, tint]) => {
            prop('tent', x, z, 3.1, 3.1, 2.46, 0, tint, 2.02); boxes.push({ x, z, w: 1.7, d: 1.7, y: 2.46, height: 2.95, kind: 'prop' });
            for (const a of [-1.46, 1.46]) for (const b of [-1.46, 1.46]) pillars.push({ x: x + a, z: z + b, radius: 0.04, height: 2.3, kind: 'prop' });
            prop('table', x, z - 0.7, 1.8, 0.75, 0.94);
            prop('chair', x - 0.5, z + 0.35, 0.5, 0.5, 0.92, 2.9, '#2f6a8f'); prop('chair', x + 0.5, z + 0.4, 0.5, 0.5, 0.92, 3.3, '#2f6a8f');
        });
        prop('generator', 13.4, 15.6, 2.2, 1, 1.35, 0, '#e0a92e'); prop('crate', -4.9, 15.8, 1.2, 0.8, 0.97); prop('crate', -4.9, 16.9, 1.2, 0.8, 0.97); prop('pallets', 12.4, 18.3, 1.2, 0.8, 0.72);
        for (const x of [-13.4, -10.9, -8.4, -5.9, 6.1, 8.6, 11.1, 13.6]) box(x, 11.6, 2.4, 0.6, 0, 0.86, 'barrier');
        for (const [x, z] of [[14.8, 18.4], [15.5, 18.6], [15.1, 19.1]]) pillar(x, z, 0.3, 0.9, 'drum');
        for (const [x, z] of [[-15.3, 11.6], [-3.9, 11.6], [4.1, 11.6], [15.6, 11.6]]) pillars.push({ x, z, radius: 0.1, height: 3.6, kind: 'prop', prop: 'flag', tint: x % 2 > 0 ? '#e9e6dc' : '#6a3fc0' });

        // ----- Trees: woods where the noise is high, single ones elsewhere -----
        const outside = boxes.filter(b => b.x > -110 || b.x < -500 || b.z < 80 || b.z > 460);      // the town is flat land, which is left out anyway
        const taken = (x, z, room) => FLAT.some(([a, b, c, d], n) => x > a - room && x < b + room && z > c - room && z < d + room && n !== 3 && n !== 0) || Math.abs(z - 560) < 9
            || Math.hypot(x, z) < 60 || outside.some(b => Math.abs(x - b.x) < b.w / 2 + 6 && Math.abs(z - b.z) < b.d / 2 + 6) || pillars.some(p => Math.hypot(x - p.x, z - p.z) < p.radius + 6)
            || fields.some(f => Math.abs(x - f.x) < f.w / 2 + 3 && Math.abs(z - f.z) < f.d / 2 + 3) || Math.abs(z + 300) < 8 && x < -120 && x > -565;
        for (let n = 0; n < 9000 && trees.length < 2700; n++) {
            const x = (rand(n, 40) - 0.5) * 1760, z = (rand(n, 41) - 0.5) * 1760, thick = noise(x / 120 + 40, z / 120 + 11), y = ground(x, z);
            if (rand(n, 42) > smooth((thick - 0.42) * 5) * 0.97 + 0.03 || y < -1 || taken(x, z, 4)) continue;
            trees.push({ x, z, high: 8 + rand(n, 43) * 7, kind: y > 32 || noise(x / 200, z / 200 + 60) > 0.6 ? 2 : n % 2, tone: rand(n, 44) });
        }
        for (const tree of trees) {
            const pine = tree.kind === 2, y = tree.y = ground(tree.x, tree.z);
            pillars.push({ x: tree.x, z: tree.z, radius: 0.22, height: y + tree.high * 0.4, kind: 'tree' }, { x: tree.x, z: tree.z, radius: tree.high * (pine ? 0.13 : 0.3), y: y + tree.high * (pine ? 0.2 : 0.38), height: y + tree.high * 0.88, kind: 'tree' });
        }
        for (const { x, z, height } of lamps) pillars.push({ x, z, radius: 0.11, height, kind: 'lamp' });
        for (let s = -1; s < 2; s += 2) for (let n = -3; n <= 3; n++) lamps.push({ x: BRIDGE + n * 22, z: 90 + s * 5.5, height: 6.5, turn: s > 0 ? Math.PI : 0, late: true });
        for (const { x, z, height } of lamps) if (Math.abs(x - BRIDGE) < 80 && Math.abs(z - 90) < 7) pillars.push({ x, z, radius: 0.11, height, kind: 'lamp' });
        for (const { x, z, side, kind } of cars) {
            if (kind) { const [long, wide, high] = kind === 'van' ? [4.9, 1.95, 2.2] : [7.4, 2.3, 3]; boxes.push({ x, z, w: side ? wide : long, d: side ? long : wide, y: 0.25, height: high, kind: 'car' }); continue; }
            const put = (long, wide, y, height) => boxes.push({ x, z, w: side ? wide : long, d: side ? long : wide, y, height, kind: 'car' });
            put(4.3, 1.8, 0.25, 0.9); put(2.3, 1.6, 0.9, 1.45);
        }

        // ----- Only what is close is checked in each step -----
        const SIZE = 32, squares = new Map(), empty = { pillars: [], blocks: [], boxes: [] }, key = (i, j) => i * 4096 + j;
        const file = (list, thing, w, d) => {
            for (let i = Math.floor((thing.x - w - 3) / SIZE); i <= Math.floor((thing.x + w + 3) / SIZE); i++) for (let j = Math.floor((thing.z - d - 3) / SIZE); j <= Math.floor((thing.z + d + 3) / SIZE); j++) {
                if (!squares.has(key(i, j))) squares.set(key(i, j), { pillars: [], blocks: [], boxes: [] });
                squares.get(key(i, j))[list].push(thing);
            }
        };
        for (const thing of pillars) file('pillars', thing, thing.radius, thing.radius);
        for (const thing of boxes) file('boxes', thing, thing.w / 2, thing.d / 2);
        const near = (x, z) => squares.get(key(Math.floor(x / SIZE), Math.floor(z / SIZE))) ?? empty;

        // ----- Traffic. Where everything is depends only on the time, so nothing has to be remembered. -----
        const paths = [], movers = [], SHAPES = { car: [4.3, 1.8, 1.45], van: [4.9, 1.95, 2.2], truck: [7.4, 2.3, 3], bus: [10.4, 2.5, 3.1] };
        const loop = (x0, x1, z0, z1, back) => {      // on the right side of the road, both ways round
            const o = back ? 1.4 : -1.4, r = back ? 6 : 3.4, corner = [[x1 + o, z0 - o, 0], [x1 + o, z1 + o, 1], [x0 - o, z1 + o, 2], [x0 - o, z0 - o, 3]], line = [];
            for (const [x, z, n] of corner) { const cx = x + (n < 2 ? -r : r), cz = z + (n === 0 || n === 3 ? r : -r); for (let k = 0; k <= 8; k++) { const t = (n - 1 + k / 8) * Math.PI / 2; line.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } }
            line.push(line[0]);
            return back ? line.reverse() : line;
        };
        const path = line => {      // a point and a direction for every half metre
            const points = []; let left = 0, length = 0;
            for (let i = 1; i < line.length; i++) {
                const [ax, az] = line[i - 1], [bx, bz] = line[i], long = Math.hypot(bx - ax, bz - az), heading = Math.atan2(bx - ax, bz - az);
                for (let s = left; s < long; s += 0.5) points.push([ax + (bx - ax) * s / long, az + (bz - az) * s / long, heading]);
                left = (left + Math.ceil((long - left) / 0.5) * 0.5) - long; length += long;
            }
            paths.push(points); return points.length / 2;
        };
        const flow = (line, gap, speed, first, kinds) => {
            const length = path(line), many = Math.max(1, Math.floor(length / gap)), id = paths.length - 1;
            for (let n = 0; n < many; n++) movers.push({ path: id, at: (first + n * length / many) % length, speed, kind: kinds[Math.floor(rand(n, id + 120) * kinds.length)], tint: n * 5 + id });
        };
        const FAST = ['car', 'car', 'car', 'car', 'van', 'truck', 'bus'], SLOW = ['car', 'car', 'car', 'van'];
        // The two main roads cross at (-130, 90). Cars come there every 8 s, and those of the other road 4 s later.
        flow([[-1000, 92.1], [1000, 92.1]], 100, 12.5, 70, FAST); flow([[1000, 87.9], [-1000, 87.9]], 100, 12.5, 30, FAST);
        flow([[-127.9, 1000], [-127.9, -1000]], 100, 12.5, 60, FAST); flow([[-132.1, -1000], [-132.1, 1000]], 100, 12.5, 40, FAST);
        for (const back of [false, true]) { flow(loop(-410, -200, 160, 370, back), 62, 8, 10, SLOW); flow(loop(-340, -270, 230, 300, back), 88, 7, 30, SLOW); }
        const TRAIN = { speed: 28, coaches: 5, pitch: 20.2, z: 560, y: 16.15, reach: 1250 };
        let known = -1, moved = [];
        const traffic = time => {
            if (time === known) return moved;
            known = time;
            moved = movers.map(({ path, at, speed, kind, tint }) => {
                const points = paths[path], s = (at + speed * time) * 2 % points.length, i = Math.floor(s), [x, z, heading] = points[i], next = points[(i + 1) % points.length], f = Math.hypot(next[0] - x, next[1] - z) < 2 ? s - i : 0;
                return { x: x + (next[0] - x) * f, z: z + (next[1] - z) * f, y: 0, heading, speed, kind, tint };
            });
            const long = TRAIN.reach * 2 / TRAIN.speed, turn = (time + 26) % (long * 2), back = turn > long, lead = (back ? 1 : -1) * (TRAIN.reach - (turn % long) * TRAIN.speed);
            for (let n = 0; n < TRAIN.coaches; n++) moved.push({ x: lead + (back ? 1 : -1) * n * TRAIN.pitch, z: TRAIN.z, y: TRAIN.y, heading: back ? -Math.PI / 2 : Math.PI / 2, speed: TRAIN.speed, kind: 'train', tint: n });
            return moved;
        };
        const moving = (x, z, time) => {
            const out = [];
            for (const one of traffic(time)) {
                if (Math.abs(one.x - x) > 14 || Math.abs(one.z - z) > 14) continue;
                const [long, wide, high] = one.kind === 'train' ? [20, 2.9, 3.75] : SHAPES[one.kind], s = Math.sin(one.heading), c = Math.cos(one.heading), v = [s * one.speed, 0, c * one.speed];
                const put = (part, y, height, shift = 0) => out.push({ x: one.x + s * shift, z: one.z + c * shift, w: Math.abs(s) * part + Math.abs(c) * wide, d: Math.abs(c) * part + Math.abs(s) * wide, y: one.y + y, height: one.y + height, v, kind: one.kind === 'train' ? 'train' : 'traffic' });
                if (one.kind === 'car') { put(long, 0.2, 0.92); put(2.1, 0.92, high, -0.35); } else put(long, one.kind === 'train' ? 0 : 0.25, high);
            }
            return out;
        };

        const places = [['飛行俱樂部', 0, 0, 75], ['市中心', -305, 265, 185], ['鐘樓廣場', -305, 265, 32], ['舊工廠', 560, 190, 130], ['貨櫃場', 497, 336, 48], ['農場', -310, -280, 150], ['湖畔碼頭', -20, -440, 75],
            ['燈塔島', ISLE.x, ISLE.z, 45], ['紅色大橋', BRIDGE, 90, 70], ['高架鐵路', -130, 560, 70], ['山頂電塔', 600, -380, 70]].map(([name, x, z, r]) => ({ name, x, z, r }));
        return { name: 'free', wind: 1, bounds: { x: [-REACH, REACH], z: [-REACH, REACH] }, top: 130, cruise: 112, homePace: 20, water: WATER, start: { x: 0, y: 1.6, z: 0, heading: 0 }, gates: [], posts: [], laps: 0, blocks: [],
            pillars, boxes, near, ground, places, traffic, moving, scene: { heights, N, CELL, EDGE, houses, trees, lamps, cars, fields, streets, roads: ROADS, bridge: BRIDGE, river, lake: LAKE, noise } };
    }
    let made = null;
    return { get map() { return made ??= build(); } };      // only made when somebody flies there
})();
