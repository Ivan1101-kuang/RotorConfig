// ===== TEST FLIGHT: HARD SURFACES AND SET DRESSING =====
// Bevelled boxes, worn materials and the props that furnish the fields, for flight-scenery.js.
// Nothing here is solid: props stand outside the flying area, or lie flat, or hug something solid.

const FlightProps = ({ details, matte, linear, night, wearMap, fine }) => {
    const TURN = Math.PI * 2, { merge } = details;
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const rod = (r, long, sides = 8, r2 = r) => new THREE.CylinderGeometry(r2, r, long, sides);
    const pair = (geometry, x, y, z, color, options) => [-1, 1].map(s => [geometry, [s * x, y, z], color, options]);

    // ----- Bevelled boxes -----
    // Each face keeps its own flat light and the narrow strips between them bend it, so edges catch the sun.
    // The outside is exactly w x h x d. uvOf(face, across, up) gives the picture; faces are +x, -x, +y, -y, +z, -z.
    const FACES = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
    function softBox(w, h, d, soft, uvOf) {
        const half = [w / 2, h / 2, d / 2], position = [], normal = [], uv = [], index = [[], [], []];
        const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const put = (p, face, seen = face) => {
            const [n] = FACES[face], [, u, v] = FACES[seen], long = Math.abs(dot(half, u)) * 2, high = Math.abs(dot(half, v)) * 2;
            position.push(...p); normal.push(...n);
            uv.push(...uvOf(seen, dot(p, u) / long + 0.5, dot(p, v) / high + 0.5));
            return position.length / 3 - 1;
        };
        // Triangles that look outwards, whatever the order of the corners
        const tri = (pile, a, b, c) => {
            const at = i => position.slice(i * 3, i * 3 + 3), [p, q, r] = [at(a), at(b), at(c)], s = q.map((n, i) => n - p[i]), t = r.map((n, i) => n - p[i]);
            const out = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], mid = p.map((n, i) => (n + q[i] + r[i]) / 3 / half[i]);
            index[pile].push(...(dot(out, mid) > 0 ? [a, b, c] : [a, c, b]));
        };
        // The corner of a face with these signs, moved in along the other two axes
        const corner = (signs, axis) => signs.map((s, i) => s * (half[i] - (i === axis ? 0 : soft))), faceOf = (axis, sign) => axis * 2 + (sign < 0 ? 1 : 0);
        for (let axis = 0; axis < 3; axis++) for (const s of [1, -1]) {
            const [a, b] = [0, 1, 2].filter(i => i !== axis), face = faceOf(axis, s);
            const four = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const signs = [0, 0, 0]; signs[axis] = s; signs[a] = p; signs[b] = q; return put(corner(signs, axis), face); });
            tri(axis, four[0], four[1], four[2]); tri(axis, four[0], four[2], four[3]);
        }
        for (const [i, j, k] of [[0, 1, 2], [2, 1, 0], [2, 0, 1]]) for (const a of [1, -1]) for (const b of [1, -1]) {
            const four = [[1, i], [-1, i], [-1, j], [1, j]].map(([end, axis]) => { const signs = [0, 0, 0]; signs[i] = a; signs[j] = b; signs[k] = end; return put(corner(signs, axis), faceOf(axis, axis === i ? a : b), faceOf(i, a)); });
            tri(i, four[0], four[1], four[2]); tri(i, four[0], four[2], four[3]);
        }
        for (const a of [1, -1]) for (const b of [1, -1]) for (const c of [1, -1]) tri(0, ...[0, 1, 2].map(axis => put(corner([a, b, c], axis), faceOf(axis, [a, b, c][axis]), faceOf(0, a))));
        const geometry = new THREE.BufferGeometry();
        for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
        geometry.setIndex(index.flat());
        let from = 0;
        index.forEach((list, i) => { geometry.addGroup(from, list.length, i); from += list.length; });
        return geometry;
    }

    // ----- Wear -----
    // Painted metal rusts and chips, everything is dirtier near the ground, and no two spots shine alike.
    let worn = {};
    function coat() {
        if (worn[fine()]) return worn[fine()];
        const material = matte({ vertexColors: true, ...(fine() ? { envMapIntensity: 1 } : {}) });
        material.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, { night, wear: { value: wearMap() } });
            shader.vertexShader = 'attribute vec3 kind; varying vec3 vKind; varying vec3 vSpot; varying vec3 vFace;\n' + shader.vertexShader.replace('#include <color_vertex>', `vKind = kind; vColor = color; vSpot = position; vFace = normal;
                #ifdef USE_INSTANCING
                    vSpot.xz += instanceMatrix[3].xz * 0.37;
                #endif
                #ifdef USE_INSTANCING_COLOR
                    if (kind.x > 0.5) vColor *= instanceColor;
                #endif`);
            shader.fragmentShader = 'uniform float night; uniform sampler2D wear; varying vec3 vKind; varying vec3 vSpot; varying vec3 vFace;\n' + shader.fragmentShader
                .replace('#include <map_fragment>', `
                    vec3 facing = abs(vFace);
                    vec2 lie = facing.y > 0.6 ? vSpot.xz : facing.x > facing.z ? vSpot.zy : vSpot.xy;
                    float broad = texture2D(wear, lie * 0.31).g, close = texture2D(wear, lie * 1.7 + 0.37).g, fleck = texture2D(wear, lie * 6.3 + 0.71).g;
                    float rust = vKind.x * step(vKind.z, 0.7) * smoothstep(0.68, 0.73, broad * 0.5 + close * 0.35 + fleck * 0.15 + 0.05 * (1.0 - smoothstep(0.0, 0.5, vSpot.y)));`)
                .replace('#include <color_fragment>', `#include <color_fragment>
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.042, 0.018) * (0.55 + fleck), rust);
                    diffuseColor.rgb *= (0.9 + 0.08 * close + 0.12 * fleck) * mix(0.66, 1.0, smoothstep(0.0, 0.45, vSpot.y + (broad - 0.5) * 0.4));`)
                .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(vKind.z + (broad - 0.5) * 0.5, 0.92, rust), 0.06, 1.0);')
                .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = step(vKind.z, 0.45) * 0.45 * (1.0 - rust);')
                .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vKind.y * night;');
        };
        material.customProgramCacheKey = () => 'worn';
        return worn[fine()] = material;
    }

    // ----- Shipping containers -----
    // Folded steel between corner posts, with castings, doors, lock bars and hinges. Length runs along x, doors at +x.
    const DARK = '#1c1e22', STEEL = '#a7adb2', paint = { paint: 1, rough: 0.5 };
    function folds(long, high) {          // trapezoid folds, 28 cm apart, up to 36 mm deep; seen from +z
        const count = Math.max(2, Math.round(long / 0.28)), step = long / count, position = [], normal = [], line = [];
        for (let i = 0; i < count; i++) for (const [a, z] of [[0, 0], [0.32, 0], [0.5, -0.036], [0.82, -0.036]]) line.push([(i + a) * step - long / 2, z]);
        line.push([long / 2, 0]);
        for (let i = 0; i + 1 < line.length; i++) {
            const [[a, p], [b, q]] = [line[i], line[i + 1]], size = Math.hypot(b - a, q - p), n = [(p - q) / size, 0, (b - a) / size];
            for (const [x, y, z] of [[a, 0, p], [b, 0, q], [b, high, q], [a, 0, p], [b, high, q], [a, high, p]]) { position.push(x, y - high / 2, z); normal.push(...n); }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
        return geometry;
    }
    const cans = {};
    function container(l, w, h) {
        const key = [l, w, h].join();
        if (cans[key]) return cans[key];
        const a = l / 2, b = w / 2, sheet = h - 0.28, parts = [
            ...[-1, 1].flatMap(s => pair(box(0.16, h, 0.12), a - 0.08, h / 2, s * (b - 0.06), '#ffffff', paint)),
            ...[0.08, h - 0.06].flatMap(y => [-1, 1].flatMap(s => [[box(l - 0.3, y > 1 ? 0.12 : 0.16, 0.1), [0, y, s * (b - 0.05)], '#ffffff', paint], [box(0.12, y > 1 ? 0.12 : 0.16, w - 0.2), [s * (a - 0.06), y, 0], '#ffffff', paint]])),
            ...[0.06, h - 0.06].flatMap(y => [-1, 1].flatMap(s => [-1, 1].flatMap(t => [[box(0.2, 0.12, 0.18), [s * (a - 0.1), y, t * (b - 0.09)], '#8f9498', { rough: 0.6 }], [box(0.09, 0.055, 0.02), [s * (a - 0.11), y, t * (b - 0.009)], DARK]]))),
            [folds(l - 0.3, sheet), [0, h / 2 + 0.02, b - 0.03], '#ffffff', paint], [folds(l - 0.3, sheet), [0, h / 2 + 0.02, 0.03 - b], '#ffffff', { ...paint, turn: [0, Math.PI, 0] }],
            [folds(w - 0.2, sheet), [0.03 - a, h / 2 + 0.02, 0], '#ffffff', { ...paint, turn: [0, -Math.PI / 2, 0] }],
            [folds(l - 0.2, w - 0.16), [0, h - 0.012, 0], '#ffffff', { ...paint, turn: [-Math.PI / 2, 0, 0] }], [box(l - 0.1, 0.04, w - 0.1), [0, 0.1, 0], DARK],
            // Door leaves with their folds, the seal between them, hinges, bars, cams and handles
            ...pair(box(0.05, sheet, b - 0.17), 0, 0, 0, '#ffffff', paint).map(([g, , color, options], i) => [g, [a - 0.09, h / 2 + 0.02, (i ? 1 : -1) * (b / 2 - 0.05)], color, options]),
            [box(0.06, sheet, 0.035), [a - 0.085, h / 2 + 0.02, 0], DARK, { rough: 0.95 }],
            ...[0.3, 0.5, 0.7].flatMap(at => [-1, 1].map(s => [box(0.03, 0.05, b - 0.3), [a - 0.055, h * at, s * (b / 2 - 0.05)], '#ffffff', paint])),
            ...[0.14, 0.38, 0.62, 0.86].flatMap(at => [-1, 1].map(s => [box(0.05, 0.13, 0.07), [a - 0.035, h * at, s * (b - 0.15)], '#ffffff', paint])),
            ...[-0.74, -0.3, 0.3, 0.74].flatMap(at => [[rod(0.017, h - 0.2), [a - 0.022, h / 2, at * (b - 0.1)], STEEL, { rough: 0.35 }],
                ...[0.12, h - 0.12].map(y => [box(0.05, 0.08, 0.1), [a - 0.03, y, at * (b - 0.1)], '#6d7277', { rough: 0.5 }]), ...[0.35, 0.65].map(y => [box(0.045, 0.06, 0.08), [a - 0.03, h * y, at * (b - 0.1)], '#6d7277', { rough: 0.5 }]),
                [box(0.02, 0.03, 0.34), [a - 0.012, h * 0.44, at * (b - 0.1) - Math.sign(at) * 0.13], STEEL, { rough: 0.35 }]]),
            [box(0.01, 0.34, 0.28), [a - 0.06, h * 0.8, b * 0.52], '#e7e4da', { rough: 0.6 }], [box(0.01, 0.12, 0.4), [a - 0.06, h * 0.6, -b * 0.52], '#e7e4da', { rough: 0.6 }]
        ];
        return cans[key] = merge(parts);
    }

    // ----- Props -----
    // A side view as [across, up] points, made "long" along z
    function run(points, long) {
        const shape = new THREE.Shape(); points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: long - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelOffset: -0.02, bevelSegments: 1 });
        geometry.translate(0, 0, 0.02 - long / 2);
        return geometry;
    }
    const ring = (r, thick, sides = 20) => { const geometry = new THREE.TorusGeometry(r, thick, 6, sides); geometry.rotateX(Math.PI / 2); return geometry; };
    const WOOD = { rough: 0.9 }, CLOTH = { paint: 1, rough: 0.95 }, plastic = { rough: 0.72 }, hub = { turn: [0, 0, Math.PI / 2] };
    const tyre = y => [[ring(0.24, 0.1, 18), [0, y, 0], '#17181a', { rough: 0.95 }], [ring(0.31, 0.035, 18), [0, y + 0.05, 0], '#222326', { rough: 0.95 }], [ring(0.31, 0.035, 18), [0, y - 0.05, 0], '#222326', { rough: 0.95 }]];
    const pallet = y => [...[-0.5, -0.25, 0, 0.25, 0.5].map(x => [box(0.14, 0.022, 0.8), [x, y + 0.133, 0], '#b98f5e', WOOD]), ...[-0.35, 0, 0.35].flatMap(z => [[box(1.2, 0.022, 0.1), [0, y + 0.111, z], '#a67f52', WOOD], [box(1.2, 0.022, 0.1), [0, y + 0.011, z], '#a67f52', WOOD], ...[-0.53, 0, 0.53].map(x => [box(0.14, 0.078, 0.1), [x, y + 0.061, z], '#8f6b43', WOOD])])];
    // The thickness follows the radius, so wide tanks get thin ones
    const flange = (k, bolts) => [[rod(1 + 0.06 * k, 0.05, 48), [0, 0.025, 0], '#6d7277', { rough: 0.5 }], [rod(1 + 0.03 * k, 0.1, 48, 1), [0, 0.09, 0], '#8b9095', { rough: 0.5 }], ...Array.from({ length: bolts }, (_, i) => [rod(0.018 * k, 0.05, 6), [Math.sin(i / bolts * TURN) * (1 + 0.035 * k), 0.07, Math.cos(i / bolts * TURN) * (1 + 0.035 * k)], '#4b5055', { rough: 0.4 }])];
    const band = k => [[ring(1, 0.02 * k, 48), [0, 0, 0], '#7d8388', { rough: 0.5 }], [box(0.06 * k, 0.09 * k, 0.05 * k), [0, 0, 1 + 0.03 * k], '#5c6267']];
    const MODELS = {
        cone: () => [[box(0.36, 0.035, 0.36), [0, 0.018, 0], '#d4511f', plastic], [rod(0.135, 0.5, 16, 0.03), [0, 0.28, 0], '#e85a20', plastic], [rod(0.106, 0.1, 16, 0.083), [0, 0.28, 0], '#f1efe8', { rough: 0.4 }], [rod(0.071, 0.06, 16, 0.057), [0, 0.42, 0], '#f1efe8', { rough: 0.4 }]],
        barrier: () => [[run([[-0.3, 0], [0.3, 0], [0.3, 0.08], [0.15, 0.3], [0.09, 0.82], [-0.09, 0.82], [-0.15, 0.3], [-0.3, 0.08]], 2.4), [0, 0, 0], '#b7b2a8', { rough: 0.9 }], ...[-0.7, 0.7].map(z => [box(0.62, 0.07, 0.3), [0, 0.035, z], '#3a3836', { rough: 1 }]),
            ...[-0.6, 0.6].map(z => [box(0.05, 0.05, 0.12), [0, 0.835, z], '#6b7075']), ...[-0.8, 0, 0.8].flatMap(z => pair(box(0.012, 0.09, 0.16), 0.112, 0.7, z, '#e6a020', { lit: 0.3, rough: 0.3 }))],
        drum: () => [[rod(0.288, 0.88, 24), [0, 0.44, 0], '#ffffff', { paint: 1, rough: 0.45 }], ...[0.02, 0.3, 0.58, 0.87].map(y => [ring(0.288, 0.014, 24), [0, y, 0], '#ffffff', { paint: 1, rough: 0.4 }]), [rod(0.03, 0.03, 10), [0.17, 0.89, 0], STEEL, { rough: 0.35 }], [rod(0.02, 0.025, 10), [-0.19, 0.89, 0.05], STEEL, { rough: 0.35 }]],
        pallets: () => [0, 1, 2, 3, 4].flatMap(i => pallet(i * 0.144)),
        crate: () => [...pallet(0), [box(1.1, 0.82, 0.74), [0, 0.555, 0], '#ad8657', WOOD], ...[-0.52, 0, 0.52].flatMap(x => [-1, 1].map(s => [box(0.09, 0.84, 0.025), [x, 0.56, s * 0.382], '#c39c69', WOOD])), ...[0.19, 0.93].flatMap(y => [-1, 1].map(s => [box(1.13, 0.09, 0.03), [0, y, s * 0.385], '#c39c69', WOOD])), [box(0.03, 0.85, 0.78), [0.3, 0.555, 0], '#26282b'], [box(0.03, 0.85, 0.78), [-0.3, 0.555, 0], '#26282b']],
        tyres: () => [0.1, 0.3, 0.5, 0.7].flatMap(tyre),
        dumpster: () => [[run([[-0.62, 0.18], [0.62, 0.18], [0.78, 1.1], [0.78, 1.32], [-0.78, 1.12], [-0.78, 0.9]], 1.9), [0, 0, 0], '#ffffff', paint], [box(1.62, 0.06, 1.96), [0, 1.24, 0], '#25282b', { ...plastic, turn: [0, 0, 0.128] }], ...[-0.7, -0.35, 0, 0.35, 0.7].flatMap(z => [[box(0.05, 0.9, 0.06), [0.72, 0.66, z], '#ffffff', { ...paint, turn: [0, 0, -0.17] }]]),
            ...[-1, 1].flatMap(s => [[box(1.2, 0.1, 0.12), [0, 0.86, s * 0.98], '#ffffff', paint], ...pair(rod(0.09, 0.06, 12), 0.45, 0.09, s * 0.75, DARK, { ...hub, rough: 0.9 })])],
        generator: () => [[box(2.1, 1.05, 0.95), [0, 0.78, 0], '#ffffff', { paint: 1, rough: 0.4 }], [box(2.2, 0.16, 1.02), [0, 0.18, 0], '#2b2e32'], ...pair(box(0.16, 0.1, 0.9), 0.7, 0.05, 0, '#2b2e32'), ...[-1, 1].flatMap(s => [...Array.from({ length: 9 }, (_, i) => [box(0.6, 0.022, 0.03), [-0.62, 0.52 + i * 0.066, s * 0.48], '#1e2023', { turn: [s * 0.5, 0, 0] }]), [box(0.62, 0.8, 0.012), [0.1, 0.78, s * 0.478], '#ffffff', { paint: 1, rough: 0.4 }], [box(0.02, 0.1, 0.03), [0.34, 0.78, s * 0.495], DARK]]),
            [box(0.4, 0.28, 0.02), [0.72, 1.0, 0.482], '#1b1d20'], ...[0.62, 0.72, 0.82].map((x, i) => [box(0.05, 0.05, 0.02), [x, 1.02, 0.495], ['#3fd06a', '#ffb52e', '#e63a2a'][i], { lit: 1.4, rough: 0.3 }]), [rod(0.05, 0.36, 10), [-0.75, 1.48, 0.2], '#7a7f84', { rough: 0.4 }], [rod(0.02, 0.5, 6), [0, 1.33, 0], STEEL, hub]],
        cooler: () => [[box(1.5, 1.0, 1.1), [0, 0.6, 0], '#c9cdcf', { rough: 0.45 }], ...pair(box(0.1, 0.12, 1.15), 0.6, 0.06, 0, '#4a4f54'), [ring(0.4, 0.03, 24), [0, 1.11, 0], '#5c6267'], [rod(0.39, 0.02, 24), [0, 1.105, 0], DARK], [rod(0.1, 0.05, 12), [0, 1.12, 0], '#5c6267'], ...[0, 1, 2, 3].map(k => [box(0.78, 0.012, 0.02), [0, 1.13, 0], '#8d9398', { turn: [0, k * Math.PI / 4, 0] }]), ...[-1, 1].flatMap(s => Array.from({ length: 10 }, (_, i) => [box(1.36, 0.018, 0.02), [0, 0.2 + i * 0.088, s * 0.555], '#6b7176']))],
        vent: () => [[rod(0.18, 0.8, 14), [0, 0.4, 0], '#aab0b4', { rough: 0.4 }], [rod(0.34, 0.16, 16, 0.12), [0, 0.92, 0], '#b7bcc0', { rough: 0.4 }], [ring(0.19, 0.02, 14), [0, 0.62, 0], '#7d8388'], [rod(0.3, 0.04, 14), [0, 0.02, 0], '#4a4f54']],
        bench: () => [...[-0.16, 0, 0.16].map(z => [box(1.8, 0.045, 0.13), [0, 0.45, z], '#a7754a', WOOD]), ...[0.62, 0.8].map(y => [box(1.8, 0.13, 0.04), [0, y, -0.27], '#a7754a', { ...WOOD, turn: [-0.14, 0, 0] }]), ...pair(box(0.06, 0.44, 0.4), 0.7, 0.22, 0, '#33383c'), ...pair(box(0.06, 0.55, 0.05), 0.7, 0.68, -0.25, '#33383c', { turn: [-0.14, 0, 0] }), ...pair(box(0.05, 0.04, 0.42), 0.82, 0.64, -0.03, '#33383c')],
        bin: () => [[rod(0.21, 0.78, 16, 0.24), [0, 0.41, 0], '#ffffff', { paint: 1, rough: 0.55 }], [ring(0.24, 0.025, 18), [0, 0.8, 0], '#2b2e32'], [rod(0.2, 0.02, 16), [0, 0.78, 0], DARK], ...Array.from({ length: 12 }, (_, i) => [box(0.02, 0.7, 0.012), [Math.sin(i / 12 * TURN) * 0.232, 0.42, Math.cos(i / 12 * TURN) * 0.232], '#2b2e32', { turn: [0, i / 12 * TURN, 0] }])],
        // Race tent, 3 x 3 m: folding frame, roof cloth with a hanging edge, sand bags on the feet
        tent: () => {
            const roof = new THREE.ConeGeometry(2.19, 0.85, 4, 3, true); roof.rotateY(Math.PI / 4);
            return [[roof.toNonIndexed(), [0, 2.72, 0], '#ffffff', CLOTH], ...[0, 1, 2, 3].flatMap(k => { const t = k * Math.PI / 2, s = Math.sin(t), c = Math.cos(t); return [[box(3.1, 0.3, 0.02), [s * 1.55, 2.17, c * 1.55], '#ffffff', { ...CLOTH, turn: [0, t, 0] }], [box(3, 0.03, 0.03), [s * 1.48, 2.26, c * 1.48], STEEL, { rough: 0.35, turn: [0, t, 0] }],
                ...[-1, 1].map(q => [box(1.6, 0.025, 0.02), [s * 1.48 + c * q * 0.74, 2.02, c * 1.48 - s * q * 0.74], STEEL, { rough: 0.35, turn: [0, t, q * 0.28] }])]; }),
                ...[-1, 1].flatMap(s => pair(box(0.045, 2.3, 0.045), 1.46, 1.15, s * 1.46, STEEL, { rough: 0.35 }).concat(pair(box(0.16, 0.02, 0.16), 1.46, 0.01, s * 1.46, STEEL), pair(box(0.3, 0.14, 0.26), 1.4, 0.08, s * 1.4, '#4a4640', { rough: 1 })))];
        },
        // Table with two transmitter cases, a battery charger and goggles
        table: () => [[box(1.8, 0.04, 0.75), [0, 0.74, 0], '#e2dfd6', { rough: 0.5 }], [box(1.7, 0.05, 0.04), [0, 0.7, 0.33], '#6d7277'], [box(1.7, 0.05, 0.04), [0, 0.7, -0.33], '#6d7277'], ...[-1, 1].flatMap(s => [[box(0.035, 0.76, 0.035), [s * 0.75, 0.36, 0.2], '#6d7277', { turn: [0.35, 0, 0] }], [box(0.035, 0.76, 0.035), [s * 0.75, 0.36, -0.2], '#6d7277', { turn: [-0.35, 0, 0] }]]),
            [box(0.46, 0.17, 0.34), [-0.55, 0.85, 0], '#24272b', plastic], [box(0.47, 0.012, 0.35), [-0.55, 0.86, 0], '#5b6167'], [box(0.16, 0.03, 0.03), [-0.55, 0.86, 0.19], '#5b6167'], [box(0.2, 0.09, 0.16), [0, 0.805, 0.1], '#d2521f', plastic], [box(0.12, 0.045, 0.01), [0, 0.81, 0.182], '#9fe6ff', { lit: 1.2, rough: 0.2 }], [box(0.2, 0.1, 0.12), [0.42, 0.81, -0.08], '#17191c', plastic], [box(0.13, 0.035, 0.08), [0.7, 0.78, 0.14], '#7c4fd0', plastic]],
        chair: () => [[box(0.48, 0.02, 0.44), [0, 0.42, 0], '#ffffff', CLOTH], [box(0.48, 0.42, 0.02), [0, 0.72, -0.25], '#ffffff', { ...CLOTH, turn: [-0.18, 0, 0] }], ...pair(box(0.022, 0.62, 0.022), 0.25, 0.25, 0, '#33383c', { turn: [0.62, 0, 0] }), ...pair(box(0.022, 0.62, 0.022), 0.25, 0.25, 0, '#33383c', { turn: [-0.62, 0, 0] }), ...pair(box(0.022, 0.55, 0.022), 0.25, 0.7, -0.25, '#33383c', { turn: [-0.18, 0, 0] }), ...pair(box(0.05, 0.02, 0.46), 0.26, 0.62, -0.02, '#33383c')],
        // Banner on a bent pole
        flag: () => {
            const shape = new THREE.Shape(); [[0, 0.6], [0, 3.5], [0.14, 3.85], [0.4, 4], [0.62, 3.7], [0.66, 2.6], [0.6, 1]].forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
            const cloth = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
            return [[cloth, [0.02, 0, -0.006], '#ffffff', CLOTH], [box(0.42, 0.09, 0.016), [0.33, 2.9, 0], '#f4f1e8', { rough: 0.95 }], [box(0.42, 0.09, 0.016), [0.33, 2.7, 0], '#f4f1e8', { rough: 0.95 }], [rod(0.02, 3.6, 8, 0.012), [0, 1.8, 0], '#d8dadc', { rough: 0.4 }], [rod(0.3, 0.08, 16, 0.26), [0, 0.04, 0], '#2b2e32', plastic]];
        },
        flood: () => [[rod(0.09, 7, 10, 0.06), [0, 3.5, 0], '#747b81', { rough: 0.45 }], [box(0.5, 0.05, 0.5), [0, 0.03, 0], '#5a6066'], ...[-1, 1].flatMap(s => pair(rod(0.022, 0.06, 6), 0.19, 0.08, s * 0.19, STEEL, { rough: 0.35 })), [box(1.7, 0.08, 0.08), [0, 6.9, 0], '#747b81'], [box(0.26, 0.4, 0.14), [0.12, 1.2, 0], '#8f969b'], ...[-0.6, 0, 0.6].flatMap(x => [[box(0.46, 0.34, 0.14), [x, 7.1, 0.06], '#3b4045', { turn: [0.45, 0, 0] }], [box(0.4, 0.28, 0.02), [x, 7.07, 0.135], '#f3efdf', { lit: 1.8, rough: 0.12, turn: [0.45, 0, 0] }], ...[-0.1, 0, 0.1].map(q => [box(0.4, 0.03, 0.05), [x, 7.13 + q, -0.045 - q * 0.45], '#2b2e32', { turn: [0.45, 0, 0] }])])],
        // Basketball hoop
        hoop: () => [[rod(0.1, 3.2, 12), [0, 1.6, -1.1], '#4f6f86', { rough: 0.5 }], [box(0.12, 0.12, 1.25), [0, 3.1, -0.55], '#4f6f86', { rough: 0.5 }], [box(0.08, 0.08, 0.95), [0, 2.75, -0.72], '#4f6f86', { turn: [-0.75, 0, 0] }], [box(1.8, 1.05, 0.05), [0, 3.4, 0.05], '#eceae2', { rough: 0.35 }], ...[-1, 1].flatMap(s => [[box(0.05, 1.05, 0.06), [s * 0.88, 3.4, 0.055], '#c5402b'], [box(1.8, 0.05, 0.06), [0, 3.4 + s * 0.5, 0.055], '#c5402b']]), ...pair(box(0.04, 0.45, 0.06), 0.28, 3.27, 0.056, '#c5402b'), [box(0.6, 0.04, 0.06), [0, 3.49, 0.056], '#c5402b'], [box(0.6, 0.04, 0.06), [0, 3.05, 0.056], '#c5402b'], [ring(0.23, 0.012, 24), [0, 3.05, 0.34], '#e06425', { rough: 0.4 }], ...Array.from({ length: 12 }, (_, i) => [box(0.01, 0.42, 0.01), [Math.sin(i / 12 * TURN) * 0.19, 2.85, 0.34 + Math.cos(i / 12 * TURN) * 0.19], '#f1efe8', { turn: [Math.cos(i / 12 * TURN) * 0.2, 0, -Math.sin(i / 12 * TURN) * 0.2] }]), [box(0.5, 0.06, 0.5), [0, 0.03, -1.1], '#4a4f54']],
        rack: () => [[box(2.6, 0.05, 0.06), [0, 0.03, -0.2], '#7e858a'], [box(2.6, 0.05, 0.06), [0, 0.03, 0.2], '#7e858a'], ...[-1.1, -0.55, 0, 0.55, 1.1].flatMap(x => { const hoop = new THREE.TorusGeometry(0.28, 0.02, 6, 14, Math.PI); hoop.rotateY(Math.PI / 2); return [[hoop, [x, 0.42, 0], STEEL, { rough: 0.35 }], [rod(0.02, 0.42), [x, 0.21, 0.28], STEEL, { rough: 0.35 }], [rod(0.02, 0.42), [x, 0.21, -0.28], STEEL, { rough: 0.35 }]]; })],
        // Bicycle
        bike: () => {
            const wheel = new THREE.TorusGeometry(0.33, 0.02, 6, 24); wheel.rotateY(Math.PI / 2);
            const bar = (a, b, r = 0.016) => { const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), geometry = rod(r, from.distanceTo(to), 6); geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())); const mid = from.add(to).multiplyScalar(0.5); return [geometry, mid.toArray(), '#ffffff', { paint: 1, rough: 0.3 }]; };
            return [...[-0.52, 0.52].flatMap(z => [[wheel, [0, 0.35, z], '#17181a', { rough: 0.95 }], ...[0, 1, 2, 3].map(k => [box(0.006, 0.64, 0.006), [0, 0.35, z], STEEL, { rough: 0.3, turn: [k * Math.PI / 4, 0, 0] }])]), bar([0, 0.35, -0.52], [0, 0.33, -0.08]), bar([0, 0.35, -0.52], [0, 0.78, -0.2]), bar([0, 0.33, -0.08], [0, 0.85, -0.23]), bar([0, 0.33, -0.08], [0, 0.72, 0.36]), bar([0, 0.76, -0.2], [0, 0.8, 0.34]), bar([0, 0.35, 0.52], [0, 0.95, 0.31]), [box(0.13, 0.05, 0.25), [0, 0.89, -0.24], DARK], [box(0.52, 0.025, 0.03), [0, 0.96, 0.32], DARK], [rod(0.09, 0.02, 14), [0, 0.33, -0.08], '#3a3e42', hub]];
        },
        bollard: () => [[rod(0.09, 0.9, 14), [0, 0.45, 0], '#ffffff', { paint: 1, rough: 0.45 }], [new THREE.SphereGeometry(0.09, 14, 6, 0, TURN, 0, Math.PI / 2), [0, 0.9, 0], '#ffffff', { paint: 1, rough: 0.45 }], [rod(0.093, 0.09, 14), [0, 0.72, 0], '#f1efe8', { rough: 0.3 }], [rod(0.15, 0.03, 14), [0, 0.015, 0], '#4a4f54']],
        // Power pole with insulators, and a transformer on some
        pole: () => [[rod(0.17, 9, 10, 0.12), [0, 4.5, 0], '#6d5a45', WOOD], ...[8.3, 7.5].flatMap(y => [[box(2.1, 0.12, 0.1), [0, y, 0.12], '#5d4c3a', WOOD], ...[-0.95, -0.45, 0.45, 0.95].flatMap(x => [[rod(0.012, 0.14), [x, y + 0.12, 0.12], STEEL], [rod(0.045, 0.12, 10, 0.03), [x, y + 0.24, 0.12], '#7d4a34', { rough: 0.2 }]]), ...pair(box(0.8, 0.03, 0.03), 0.34, y - 0.24, 0.12, '#6b7075').map(([g, p, c], i) => [g, p, c, { turn: [0, 0, i ? 0.62 : -0.62] }])]), [rod(0.26, 0.8, 16), [0, 6.5, 0.42], '#8d9499', { rough: 0.5 }], [ring(0.27, 0.02, 16), [0, 6.85, 0.42], '#6b7075'], [ring(0.27, 0.02, 16), [0, 6.15, 0.42], '#6b7075']],
        // Chimney of a house, sill below a window, gutter, down pipe, front door with a roof over it, television aerial
        stack: () => [[box(0.7, 1.7, 0.55), [0, 0.85, 0], '#8c5a48', { rough: 0.95 }], [box(0.84, 0.12, 0.69), [0, 1.72, 0], '#a49c90', { rough: 0.9 }], ...pair(rod(0.11, 0.35, 10, 0.09), 0.17, 1.93, 0, '#a35f42', { rough: 0.85 })],
        sill: () => [[box(1.52, 0.08, 0.16), [0, 0, 0.06], '#d9d4c8', { rough: 0.8 }], [box(1.4, 0.035, 0.1), [0, 1.52, 0.04], '#d9d4c8', { rough: 0.8 }]],
        gutter: () => [[box(1, 0.1, 0.13), [0, 0, 0], '#7b8186', { rough: 0.45 }], [box(1, 0.02, 0.09), [0, 0.045, 0], DARK]],
        pipe: () => [[rod(0.045, 1, 10), [0, 0.5, 0.06], '#7b8186', { rough: 0.45 }]],
        porch: () => [[box(1.12, 2.15, 0.06), [0, 1.07, 0.03], '#e9e5da', { rough: 0.7 }], [box(0.92, 2.04, 0.05), [0, 1.02, 0.05], '#ffffff', { paint: 1, rough: 0.72 }], ...[[-0.21, 1.5], [0.21, 1.5], [-0.21, 0.62], [0.21, 0.62]].map(([x, y]) => [box(0.3, 0.6, 0.02), [x, y, 0.08], '#ffffff', { paint: 1, rough: 0.72 }]), [rod(0.025, 0.09, 8), [0.38, 1.02, 0.12], '#c9b06a', { rough: 0.25, turn: [Math.PI / 2, 0, 0] }], [box(1.6, 0.09, 0.95), [0, 2.4, 0.45], '#8c5a48', { rough: 0.9, turn: [0.16, 0, 0] }], ...pair(box(0.05, 0.05, 0.85), 0.66, 2.12, 0.36, '#6d5a45', { turn: [-0.6, 0, 0] }), [box(1.5, 0.16, 0.9), [0, 0.08, 0.45], '#a49c90', { rough: 0.9 }], [box(0.7, 0.02, 0.42), [0, 0.17, 0.4], '#4a4038', { rough: 1 }], [box(0.14, 0.2, 0.12), [0.72, 1.85, 0.08], '#ffe2ae', { lit: 1.6, rough: 0.3 }]],
        aerial: () => [[rod(0.02, 2.2, 6), [0, 1.1, 0], '#9aa0a5'], [rod(0.012, 1.3, 6), [0, 2.05, 0], '#9aa0a5', hub], ...[-0.55, -0.35, -0.15, 0.05, 0.25, 0.45].map((x, i) => [box(0.012, 0.012, 0.8 - i * 0.08), [x, 2.05, 0], '#9aa0a5'])],
        // Things on the ground: a manhole and a drain
        manhole: () => [[rod(0.42, 0.03, 28), [0, 0.012, 0], '#5b5e61', { rough: 0.5 }], [ring(0.4, 0.014, 28), [0, 0.028, 0], '#3e4144', { rough: 0.6 }], ...[-0.24, -0.12, 0, 0.12, 0.24].flatMap(x => [-1, 1].map(s => [box(0.03, 0.012, 0.2), [x, 0.03, s * 0.12], '#74787b', { rough: 0.35 }]))],
        drain: () => [[box(0.62, 0.02, 0.42), [0, 0.01, 0], '#1b1c1e', { rough: 1 }], ...Array.from({ length: 9 }, (_, i) => [box(0.028, 0.025, 0.4), [-0.26 + i * 0.065, 0.016, 0], '#6d7073', { rough: 0.4 }]), ...[-1, 1].map(s => [box(0.62, 0.028, 0.035), [0, 0.016, s * 0.2], '#6d7073', { rough: 0.45 }])],
        // For round things, 1 m in radius: a bolted flange, and a curb around the edge of a roof
        flange: () => flange(1, 16), wideflange: () => flange(0.2, 40),
        band: () => band(1), wideband: () => band(0.2),
        riser: () => [[rod(0.05, 1, 10), [0, 0.5, 0.1], '#a4a9ad', { rough: 0.4 }]],
        valve: () => [[rod(0.06, 0.3, 10), [0, 0.6, 0.1], '#8b9095', { rough: 0.45 }], ...[0.46, 0.74].map(y => [rod(0.1, 0.035, 14), [0, y, 0.1], '#6d7277', { rough: 0.45 }]), [ring(0.1, 0.014, 16), [0, 0.6, 0.2], '#c23a28', { rough: 0.45, turn: [Math.PI / 2, 0, 0] }], [rod(0.012, 0.12), [0, 0.6, 0.16], STEEL, { turn: [Math.PI / 2, 0, 0] }]],
        // Small box on a wall, light on a wall, radiator below a window
        panel: () => [[box(0.5, 0.7, 0.14), [0, 0, 0.07], '#8f969b', { rough: 0.5 }], [box(0.44, 0.64, 0.02), [0, 0, 0.145], '#a2a8ad', { rough: 0.45 }], [box(0.04, 0.1, 0.02), [0.17, 0, 0.16], DARK], [box(0.12, 0.1, 0.005), [-0.08, 0.16, 0.158], '#e8b52c', { rough: 0.6 }], [rod(0.02, 1.2, 8), [0.12, 0.95, 0.05], '#8f969b', { rough: 0.5 }]],
        lampbox: () => [[box(0.3, 0.12, 0.2), [0, 0, 0.1], '#33383c'], [box(0.24, 0.02, 0.15), [0, -0.065, 0.11], '#ffe2ae', { lit: 1.8, rough: 0.2 }]],
        radiator: () => [...Array.from({ length: 16 }, (_, i) => [box(0.055, 0.5, 0.07), [-0.56 + i * 0.075, 0.42, 0.05], '#f1eee6', { rough: 0.35 }]), ...[0.2, 0.64].map(y => [box(1.24, 0.035, 0.05), [0, y, 0.05], '#e9e6dd', { rough: 0.35 }]), [rod(0.02, 0.2), [0.62, 0.1, 0.05], '#c9ccce', { rough: 0.3 }], [rod(0.035, 0.07, 12), [0.66, 0.22, 0.05], '#f7f5ee', hub]],
        books: () => [['#7d3b32', 0.3, 0.05, 0.22, 0.05], ['#2f5468', 0.27, 0.035, 0.2, -0.12], ['#c79a4a', 0.24, 0.03, 0.17, 0.2]].reduce((all, [hex, w, h, d, turn]) => { const y = all.y; all.y += h; all.push([box(w, h, d), [0, y + h / 2, 0], hex, { rough: 0.7, turn: [0, turn, 0] }], [box(w - 0.012, h - 0.012, d + 0.004), [0.004, y + h / 2, 0], '#efe8d6', { rough: 0.95, turn: [0, turn, 0] }]); return all; }, Object.assign([], { y: 0 })),
        plate: () => [[rod(0.1, 0.012, 24, 0.13), [0, 0.006, 0], '#f3f1ea', { rough: 0.2 }], [ring(0.125, 0.005, 24), [0, 0.013, 0], '#6d8ea0', { rough: 0.2 }], [rod(0.03, 0.09, 16, 0.036), [0.2, 0.045, 0.04], '#c7673f', { rough: 0.25 }]]
    };
    const models = {};

    // Collects the props of a field, and draws each kind at once.
    function crew(space) {
        const piles = new Map(), at = new THREE.Object3D();
        const pile = (key, geometry) => { if (!piles.has(key)) piles.set(key, { geometry, list: [] }); return piles.get(key).list; };
        return {
            put: (kind, x, y, z, turn = 0, tint = '#ffffff', size = 1) => { pile(kind, () => models[kind] ??= merge(MODELS[kind]())).push([x, y, z, turn, tint, [size].flat()]); },
            can: ({ x, z, w, d, y = 0, height }, tint, turned = false) => {
                const l = Math.max(w, d), b = Math.min(w, d), h = height - y;
                pile(`can${l},${b},${h}`, () => container(l, b, h)).push([x, y, z, (w > d ? 0 : Math.PI / 2) + (turned ? Math.PI : 0), tint, [1]]);
            },
            done: () => {
                for (const { geometry, list } of piles.values()) {
                    const mesh = new THREE.InstancedMesh(geometry(), coat(), list.length);
                    list.forEach(([x, y, z, turn, tint, [a, b = a, c = a]], i) => { at.position.set(x, y, z); at.rotation.set(0, turn, 0); at.scale.set(a, b, c); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); mesh.setColorAt(i, linear(tint)); });
                    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = fine();
                    space.add(mesh);
                }
                piles.clear();
            }
        };
    }

    return { softBox, crew, kinds: Object.keys(MODELS) };
};
