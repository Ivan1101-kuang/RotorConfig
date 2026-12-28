// ===== TEST FLIGHT: DETAILED THINGS =====
// Vehicles, trees, grass and lights for flight-scenery.js, which hands over its drawing tools.

const FlightDetails = ({ matte, linear, picture, random, night, centre, clock, fine }) => {
    const TURN = Math.PI * 2;

    // ----- Models out of many parts, drawn as one -----
    // A part is [geometry, [x, y, z], color, { turn, paint, lit, rough }]: paint takes the colour of the vehicle, lit shines at night.
    function merge(parts) {
        const position = [], normal = [], color = [], kind = [], spot = new THREE.Vector3(), at = new THREE.Object3D(), turn = new THREE.Matrix3();
        for (const [geometry, [x, y, z], hex, { turn: [a, b, c] = [0, 0, 0], paint = 0, lit = 0, rough = 0.6 } = {}] of parts) {
            const { attributes: { position: p, normal: n }, index } = geometry, tone = linear(hex);
            at.position.set(x, y, z); at.rotation.set(a, b, c); at.updateMatrix(); turn.getNormalMatrix(at.matrix);
            for (let i = 0; i < (index ? index.count : p.count); i++) {
                const k = index ? index.getX(i) : i;
                position.push(...spot.fromBufferAttribute(p, k).applyMatrix4(at.matrix).toArray());
                normal.push(...spot.fromBufferAttribute(n, k).applyMatrix3(turn).normalize().toArray());
                color.push(tone.r, tone.g, tone.b); kind.push(paint, lit, rough);
            }
        }
        const geometry = new THREE.BufferGeometry();
        for (const [name, list] of Object.entries({ position, normal, color, kind })) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
        return geometry;
    }
    function coat() {
        const material = matte({ vertexColors: true, envMapIntensity: 1 });
        material.onBeforeCompile = shader => {
            shader.uniforms.night = night;
            shader.vertexShader = 'attribute vec3 kind; varying vec3 vKind;\n' + shader.vertexShader.replace('#include <color_vertex>', `vKind = kind; vColor = color;
                #ifdef USE_INSTANCING_COLOR
                    if (kind.x > 0.5) vColor *= instanceColor;
                #endif`);
            shader.fragmentShader = 'uniform float night; varying vec3 vKind;\n' + shader.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vKind.z;')
                .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vKind.x * 0.35;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vKind.y * night;');
        };
        material.customProgramCacheKey = () => 'parts';
        return material;
    }

    // Soft light over edges that bend less than about 50 degrees
    function rounded(geometry) {
        const { position: p, normal: n } = geometry.attributes, points = new Map(), sum = new THREE.Vector3(), own = new THREE.Vector3(), other = new THREE.Vector3(), out = [];
        const key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
        for (let i = 0; i < p.count; i++) { const k = key(i); if (!points.has(k)) points.set(k, []); points.get(k).push(i); }
        for (let i = 0; i < p.count; i++) { own.fromBufferAttribute(n, i); sum.set(0, 0, 0); for (const k of points.get(key(i))) if (other.fromBufferAttribute(n, k).dot(own) > 0.64) sum.add(other); out.push(...sum.normalize().toArray()); }
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3));
        return geometry;
    }
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    // A side view, as [along, up] points, made "wide" across. Along is forward (+z).
    function slab(points, wide, soft = 0.05, arches = []) {
        const shape = new THREE.Shape();
        points.forEach(([a, b], i) => i ? shape.lineTo(a, b) : shape.moveTo(a, b));
        for (const [at, radius, base] of arches) { shape.lineTo(at + radius, base); shape.absarc(at, base, radius, 0, Math.PI, false); }
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: wide - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 2, curveSegments: 7 });
        geometry.translate(0, 0, soft - wide / 2); geometry.rotateY(-Math.PI / 2);
        return rounded(geometry);
    }
    const DARK = '#15171b', GLASS = '#121a21', PLATE = '#d9d6cc', RIM = '#aeb4b9', TRIM = '#2b2e33', LAMP = '#fff1cf', TAIL = '#ff2412';
    const shiny = { paint: 1, rough: 0.28 }, pane = { rough: 0.06 }, rubber = { rough: 0.95 };
    function wheels(rows, out, radius) {
        const parts = [], tyre = new THREE.CylinderGeometry(radius, radius, 0.24, 20), rim = new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, 0.25, 16), hub = new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 0.27, 8), flat = { turn: [0, 0, Math.PI / 2] };
        for (const z of rows) for (const s of [-1, 1]) {
            parts.push([tyre, [s * out, radius, z], DARK, { ...flat, ...rubber }], [rim, [s * out, radius, z], RIM, { ...flat, rough: 0.3 }], [hub, [s * out, radius, z], TRIM, flat]);
            for (let k = 0; k < 5; k++) parts.push([box(0.02, radius * 0.4, 0.05), [s * (out + 0.125), radius + Math.cos(k * TURN / 5) * radius * 0.4, z + Math.sin(k * TURN / 5) * radius * 0.4], TRIM, { turn: [k * TURN / 5, 0, 0] }]);
        }
        return parts;
    }
    const pair = (geometry, x, y, z, color, options) => [-1, 1].map(s => [geometry, [s * x, y, z], color, options]);
    const MODELS = {
        car: () => [
            [slab([[-1.7, 0.25], [-2.05, 0.3], [-2.14, 0.5], [-2.1, 0.84], [-1.6, 0.92], [0.95, 0.91], [1.7, 0.8], [2.08, 0.64], [2.14, 0.42], [2.06, 0.27]], 1.78, 0.07, [[1.32, 0.38, 0.27], [-1.32, 0.38, 0.27]]), [0, 0, 0], '#ffffff', shiny],
            [slab([[-1.68, 0.88], [-1.08, 1.37], [0.22, 1.39], [1.0, 0.88]], 1.48, 0.06), [0, 0, 0], GLASS, pane],
            [slab([[-1.12, 1.33], [-0.98, 1.42], [0.18, 1.44], [0.32, 1.35]], 1.5, 0.04), [0, 0, 0], '#ffffff', shiny],
            ...pair(box(0.05, 0.05, 0.95), 0.725, 1.13, 0.62, '#ffffff', { ...shiny, turn: [0.57, 0, 0] }), ...pair(box(0.05, 0.07, 0.8), 0.725, 1.13, -1.38, '#ffffff', { ...shiny, turn: [-0.69, 0, 0] }), ...pair(box(0.05, 0.5, 0.08), 0.735, 1.13, -0.4, '#ffffff', shiny),
            ...pair(box(0.36, 0.13, 0.1), 0.62, 0.66, 2.06, LAMP, { lit: 1.6, rough: 0.1 }), ...pair(box(0.34, 0.13, 0.08), 0.66, 0.72, -2.1, TAIL, { lit: 1.3, rough: 0.2 }), ...pair(box(0.2, 0.1, 0.1), 0.94, 0.97, 0.62, '#ffffff', shiny),
            [box(0.9, 0.16, 0.06), [0, 0.45, 2.12], DARK], [box(0.46, 0.11, 0.04), [0, 0.47, -2.14], PLATE], [box(1.6, 0.09, 0.08), [0, 0.3, 2.07], TRIM], [box(1.6, 0.1, 0.08), [0, 0.32, -2.07], TRIM],
            ...[-0.42, 0.62, -1.22].flatMap(z => pair(box(0.012, 0.46, 0.014), 0.888, 0.63, z, DARK)), ...pair(box(0.02, 0.03, 0.14), 0.895, 0.78, -0.2, TRIM), ...pair(box(0.03, 0.08, 1.8), 0.875, 0.3, 0, TRIM), ...wheels([1.32, -1.32], 0.8, 0.33)
        ],
        van: () => [
            [slab([[-2.1, 0.28], [-2.4, 0.34], [-2.44, 2.0], [-2.25, 2.16], [0.95, 2.18], [1.62, 1.28], [2.28, 1.05], [2.42, 0.6], [2.36, 0.3]], 1.94, 0.07, [[1.55, 0.4, 0.3], [-1.5, 0.4, 0.3]]), [0, 0, 0], '#ffffff', shiny],
            [box(1.62, 1.0, 0.04), [0, 1.72, 1.32], GLASS, { ...pane, turn: [-0.64, 0, 0] }], ...pair(box(0.03, 0.55, 0.95), 0.965, 1.62, 0.55, GLASS, pane), ...pair(box(0.6, 0.55, 0.03), 0.42, 1.6, -2.43, GLASS, pane),
            ...pair(box(0.34, 0.2, 0.1), 0.7, 0.92, 2.32, LAMP, { lit: 1.6, rough: 0.1 }), ...pair(box(0.14, 0.5, 0.06), 0.86, 1.0, -2.43, TAIL, { lit: 1.2 }), [box(1.8, 0.2, 0.1), [0, 0.42, 2.38], TRIM], [box(1.8, 0.16, 0.1), [0, 0.4, -2.42], TRIM],
            ...[1.08, 0.02, -1.4].flatMap(z => pair(box(0.012, 1.5, 0.016), 0.968, 1.2, z, DARK)), ...pair(box(0.24, 0.24, 0.1), 1.06, 1.42, 1.12, TRIM), ...wheels([1.55, -1.5], 0.86, 0.35)
        ],
        truck: () => [
            [slab([[1.6, 0.5], [1.6, 2.5], [3.1, 2.5], [3.6, 1.5], [3.66, 0.5]], 2.2, 0.08), [0, 0, 0], '#ffffff', shiny], [box(1.9, 1.0, 0.04), [0, 1.98, 3.34], GLASS, { ...pane, turn: [-0.46, 0, 0] }], ...pair(box(0.03, 0.75, 0.9), 1.1, 1.9, 2.5, GLASS, pane),
            [box(2.3, 2.3, 5.2), [0, 1.85, -1.1], '#e9e7e0', { rough: 0.5 }], [box(0.9, 0.22, 7), [0, 0.6, 0], TRIM], ...[-3.5, -2.3, -1.1, 0.1, 1.3].flatMap(z => pair(box(0.03, 2.2, 0.06), 1.16, 1.85, z, '#b9b7b0')), [box(2.32, 0.4, 5.22), [0, 1.2, -1.1], '#ffffff', shiny],
            ...pair(box(0.3, 0.2, 0.08), 0.8, 0.85, 3.66, LAMP, { lit: 1.6 }), ...pair(box(0.3, 0.14, 0.06), 0.9, 0.62, -3.72, TAIL, { lit: 1.2 }), [box(2.2, 0.25, 0.1), [0, 0.5, 3.66], TRIM], ...wheels([2.6, -1.9, -2.9], 0.98, 0.46)
        ],
        bus: () => [
            [slab([[-5.1, 0.35], [-5.18, 2.8], [-4.95, 3.05], [4.95, 3.05], [5.16, 2.7], [5.2, 0.35]], 2.5, 0.12, [[3.4, 0.52, 0.35], [-2.9, 0.52, 0.35]]), [0, 0, 0], '#ffffff', shiny],
            ...pair(box(0.04, 1.0, 9.4), 1.245, 1.95, -0.1, GLASS, pane), ...pair(box(0.03, 0.7, 9), 1.262, 1.95, -0.1, '#6b5a35', { lit: 0.8, rough: 0.08 }), [box(2.2, 1.35, 0.05), [0, 1.95, 5.18], GLASS, pane], [box(2, 0.8, 0.05), [0, 2.05, -5.17], GLASS, pane], [box(1.6, 0.26, 0.05), [0, 2.78, 5.13], '#ffb02e', { lit: 1.4 }],
            ...[-4, -2.5, -1, 0.5, 2, 3.5].flatMap(z => pair(box(0.05, 1.0, 0.1), 1.262, 1.95, z, TRIM)), [box(0.05, 2.1, 1.2), [-1.255, 1.5, 4.3], GLASS, pane], [box(0.05, 2.1, 1.2), [-1.255, 1.5, 0], GLASS, pane], [box(1.8, 0.25, 3), [0, 3.12, -1.5], '#d8d6ce'],
            ...pair(box(0.36, 0.2, 0.06), 0.9, 0.75, 5.2, LAMP, { lit: 1.7 }), ...pair(box(0.16, 0.5, 0.06), 1.08, 1.0, -5.18, TAIL, { lit: 1.2 }), ...pair(box(0.12, 0.5, 0.2), 1.38, 2.2, 5.05, TRIM), ...wheels([3.4, -2.9], 1.08, 0.48)
        ],
        train: () => {
            const cross = new THREE.Shape(); [[-1.4, 0.35], [-1.45, 1.4], [-1.4, 3.0], [-1.0, 3.55], [1.0, 3.55], [1.4, 3.0], [1.45, 1.4], [1.4, 0.35]].forEach(([a, b], i) => i ? cross.lineTo(a, b) : cross.moveTo(a, b));
            const hull = new THREE.ExtrudeGeometry(cross, { depth: 19.4, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 2 }); hull.translate(0, 0, -9.7);
            return [
                [hull, [0, 0, 0], '#e6e8ea', { rough: 0.3 }], ...pair(box(0.05, 0.9, 18.4), 1.41, 2.2, 0, GLASS, pane), ...pair(box(0.05, 0.42, 19.5), 1.44, 1.35, 0, '#1f7a5c', { rough: 0.35 }), ...pair(box(0.05, 0.12, 19.5), 1.45, 1.05, 0, '#f0b63a', { rough: 0.35 }),
                ...Array.from({ length: 9 }, (_, i) => pair(box(0.05, 0.66, 1.4), 1.43, 2.2, -8 + i * 2, '#7a6a44', { lit: 0.95, rough: 0.08 })).flat(), ...[-5.9, 6.1].flatMap(z => pair(box(0.06, 2.2, 1.3), 1.42, 1.65, z, '#c9cdd1', { rough: 0.35 })), ...[-5.9, 6.1].flatMap(z => pair(box(0.07, 0.8, 0.9), 1.43, 2.2, z, GLASS, pane)),
                ...[-1, 1].flatMap(s => [[box(2.1, 0.95, 0.06), [0, 2.35, s * 9.81], GLASS, pane], ...pair(box(0.34, 0.2, 0.06), 0.95, 1.2, s * 9.82, LAMP, { lit: 1.4 }), [box(2.5, 0.35, 0.06), [0, 0.75, s * 9.8], TRIM]]),
                ...[-5, 0, 5].map(z => [box(1.6, 0.26, 2.6), [0, 3.66, z], '#a9aeb2']), [box(2.2, 0.3, 15), [0, 0.3, 0], TRIM], ...[-7.4, -5.6, 5.6, 7.4].flatMap(z => pair(new THREE.CylinderGeometry(0.4, 0.4, 0.14, 16), 0.72, 0.4, z, DARK, { turn: [0, 0, Math.PI / 2] }))
            ];
        }
    };
    const PAINTS = { car: ['#a82a1c', '#e8e6df', '#23282e', '#1f4f77', '#8d9398', '#c08f24', '#3d5a45', '#d9d4c7'], van: ['#eceae4', '#2c5f86', '#d8a02c', '#d5d8da'], truck: ['#b03a26', '#25506e', '#d9d6cd'], bus: ['#2f7d62', '#c2402c', '#e0a92e'], train: ['#ffffff'] };
    const models = {};
    // Vehicles of one kind. Forward is the heading: 0 is +z and 90 degrees is +x.
    function fleet(space, kind, count) {
        const mesh = new THREE.InstancedMesh(models[kind] ??= merge(MODELS[kind]()), models.coat ??= {}, count), at = new THREE.Object3D(), tone = new THREE.Color();
        mesh.material = models.coat[fine()] ??= coat();
        mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
        space.add(mesh);
        return {
            mesh, paint: (i, tint) => mesh.setColorAt(i, tone.copy(linear(PAINTS[kind][tint % PAINTS[kind].length]))),
            put: (i, x, y, z, heading) => { at.position.set(x, y, z); at.rotation.y = heading; at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); }
        };
    }
    // Street lamp: post, arm and a head that shines. Forward is where the arm points.
    const lampModel = () => models.lamp ??= merge([[new THREE.CylinderGeometry(0.055, 0.09, 6.5, 10), [0, 3.25, 0], '#4a5157', { rough: 0.45 }], [new THREE.CylinderGeometry(0.14, 0.17, 0.7, 10), [0, 0.35, 0], '#3d4348'], [box(0.07, 0.07, 1.5), [0, 6.46, 0.7], '#4a5157'],
        [box(0.3, 0.11, 0.62), [0, 6.46, 1.5], '#4a5157', { rough: 0.4 }], [box(0.24, 0.03, 0.5), [0, 6.39, 1.5], '#ffe2ae', { lit: 1.8 }]]);

    // ----- Trees with leaves in clusters around a crown -----
    const cluster = pine => picture(256, 256, g => {
        const next = random(pine ? 91 : 92), leaf = pine ? [44, 74, 42] : [84, 108, 46];
        g.fillStyle = `rgba(${leaf},.02)`; g.fillRect(0, 0, 256, 256);
        if (pine) {      // one branch hanging from the top edge
            for (let i = 0; i < 1500; i++) {
                const down = next(), half = (1 - Math.abs(down - 0.42) * 1.5) * 96, x = 128 + (next() * 2 - 1) * half, y = 12 + down * 226, t = 0.5 + next() * 0.75;
                g.strokeStyle = `rgb(${leaf.map(v => v * t)})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - 128) * 0.16, y + 9 + next() * 12); g.stroke();
            }
            return;
        }
        g.strokeStyle = '#4b3c28'; g.lineWidth = 4;
        for (let i = 0; i < 7; i++) { const t = next() * TURN; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(t) * 80, 128 + Math.sin(t) * 80); g.stroke(); }
        for (let i = 0; i < 520; i++) {
            const t = next() * TURN, far = Math.sqrt(next()) * 112 * (0.82 + 0.18 * Math.sin(t * 5 + 1)), light = 0.55 + next() * 0.75, x = 128 + Math.cos(t) * far, y = 128 + Math.sin(t) * far, turn = next() * TURN;
            g.fillStyle = `rgb(${leaf.map(v => Math.min(255, v * light))})`; g.beginPath(); g.ellipse(x, y, 8 + next() * 5, 4 + next() * 2.4, turn, 0, TURN); g.fill();
            g.strokeStyle = 'rgba(210,225,140,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - Math.cos(turn) * 7, y - Math.sin(turn) * 7); g.lineTo(x + Math.cos(turn) * 7, y + Math.sin(turn) * 7); g.stroke();
        }
    });
    // One tree is 1 high and 1 wide; pines are narrower through their size.
    function crown(kind) {
        const next = random(60 + kind), position = [], normal = [], uv = [], color = [], index = [], at = new THREE.Object3D(), v = new THREE.Vector3(), c = new THREE.Vector3(), out = new THREE.Vector3();
        const card = (x, y, z, size, tall, look, tone, heart, hang = false) => {
            at.position.set(x, y, z); at.lookAt(...look); at.rotateZ(hang ? 0 : next() * TURN); at.updateMatrix();
            const n = position.length / 3;
            for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
                v.set(a * size, b * tall, 0).applyMatrix4(at.matrix); position.push(v.x, v.y, v.z); uv.push(a + 0.5, b + 0.5);
                out.copy(v).sub(c.set(0, heart, 0)); out.y = out.y * 0.8 + 0.12; out.normalize(); normal.push(out.x, out.y, out.z);
                const deep = tone * (0.62 + 0.42 * Math.max(0, Math.min(1, (v.y - heart) * 1.6 + 0.5))); color.push(deep, deep, deep);
            }
            index.push(n, n + 1, n + 2, n, n + 2, n + 3);
        };
        if (kind === 2) for (let tier = 0; tier < 8; tier++) {
            const y = 0.24 + tier * 0.092, r = 0.46 * (1 - tier / 8.6), many = tier > 5 ? 4 : 6;
            for (let k = 0; k < many; k++) { const t = (k + tier * 0.37) / many * TURN, x = Math.cos(t) * r * 0.52, z = Math.sin(t) * r * 0.52; card(x, y, z, r * 1.25, r * 0.62 + 0.13, [x * 3, y + 0.75 * r, z * 3], 0.85 + next() * 0.3, y - 0.14, true); }
        } else {
            const lumps = kind ? [[0, 0.67, 0, 0.36, 0.27, 24], [0.17, 0.56, 0.08, 0.2, 0.15, 9], [-0.18, 0.6, -0.06, 0.2, 0.16, 9]] : [[0, 0.66, 0, 0.29, 0.31, 28], [0.1, 0.52, -0.13, 0.19, 0.14, 7], [-0.1, 0.55, 0.12, 0.19, 0.14, 7]];
            for (const [cx, cy, cz, r, h, many] of lumps) for (let i = 0; i < many; i++) {
                const up = 1 - (i + 0.5) / many * 1.85, t = i * 2.39996, flat = Math.sqrt(Math.max(0, 1 - up * up)), far = 0.72 + next() * 0.3, x = cx + Math.cos(t) * flat * r * far, y = cy + up * h * far, z = cz + Math.sin(t) * flat * r * far;
                card(x, y, z, 0.29, 0.29, [x + (x - cx) + (next() - 0.5) * 0.35, y + (y - cy) + 0.1 + next() * 0.2, z + (z - cz) + (next() - 0.5) * 0.35], 0.82 + next() * 0.36, cy);
            }
        }
        const geometry = new THREE.BufferGeometry();
        for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
        geometry.setIndex(index);
        return geometry;
    }
    // Leaves are lit as the round crown they belong to, from both sides, and move a little in the wind.
    const leafy = (material, extra = '', key = 'leafy') => {
        material.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, { clock, centre });
            shader.vertexShader = 'uniform float clock; uniform vec3 centre;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
                #ifdef USE_INSTANCING
                    vec3 root = instanceMatrix[3].xyz;
                    transformed.xz += vec2(sin(clock * 1.7 + root.x * 0.37 + position.y * 3.0), cos(clock * 1.3 + root.z * 0.41)) * 0.011 * position.y;
                    ${extra}
                #endif`);
            shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); geometryNormal = normal;');
        };
        material.customProgramCacheKey = () => key;
        return material;
    };
    let forest = null;
    function treeKit() {
        return forest ??= { crowns: [0, 1, 2].map(crown), coats: [false, false, true].map((pine, kind) => {
            const map = kind === 1 ? forest0 : cluster(pine); if (!kind) forest0 = map;
            const material = leafy(matte({ map, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true, roughness: 0.95, envMapIntensity: 0.35 }));
            return { material, depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.35, side: THREE.DoubleSide }) };
        }) };
    }
    let forest0 = null;
    const dressTree = (mesh, kind) => { mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = treeKit().coats[kind].depth; return mesh; };

    // ----- Grass that is always around the aircraft -----
    const blades = () => picture(128, 128, g => {
        const next = random(93);
        g.fillStyle = 'rgba(150,170,95,.02)'; g.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 46; i++) {
            const x = 18 + next() * 92, lean = (next() - 0.5) * 54, high = 128 - (50 + next() * 74), t = 0.62 + next() * 0.62, wide = 1.8 + next() * 2;
            g.fillStyle = `rgb(${[178 * t, 186 * t, 148 * t].map(v => Math.min(255, v))})`;
            g.beginPath(); g.moveTo(x - wide, 128); g.quadraticCurveTo(x - wide * 0.4, 84, x + lean, high); g.quadraticCurveTo(x + wide, 84, x + wide, 128); g.fill();
        }
    });
    // toneAt(x, z) gives the colour of the land, or null where nothing grows
    function meadow(space, toneAt, groundAt, count = 8000, tile = 46) {
        const geometry = new THREE.BufferGeometry(), places = [], uv = [], normal = [], index = [], next = random(94);
        for (let i = 0; i < 3; i++) { const t = i / 3 * Math.PI, a = Math.cos(t) / 2, b = Math.sin(t) / 2, n = i * 4; places.push(-a, 0, -b, a, 0, b, a, 1, b, -a, 1, -b); uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 4; k++) normal.push(0, 1, 0); index.push(n, n + 1, n + 2, n, n + 2, n + 3); }
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); geometry.setIndex(index);
        const coat = leafy(matte({ map: blades(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.3 }), `transformed *= 1.0 - smoothstep(${tile * 0.32}, ${tile * 0.49}, distance(root.xz, centre.xz)); transformed.x += sin(clock * 2.3 + root.x) * 0.06 * position.y;`, 'grass');
        const mesh = new THREE.InstancedMesh(geometry, coat, count), at = new THREE.Object3D(), spots = Array.from({ length: count }, () => ({ a: next() * tile, b: next() * tile, x: NaN, z: NaN, size: 0.1 + next() ** 2.5 * 0.26, turn: next() * 3, light: 0.9 + next() * 0.35 }));
        const tone = new THREE.Color();
        mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.setColorAt(0, tone); space.add(mesh);
        return (cx, cy, cz) => {
            mesh.visible = cy - groundAt(cx, cz) < 30;
            if (!mesh.visible) return;
            let changed = false;
            spots.forEach((spot, i) => {
                const x = spot.a + tile * Math.round((cx - spot.a) / tile), z = spot.b + tile * Math.round((cz - spot.b) / tile);
                if (x === spot.x && z === spot.z) return;
                spot.x = x; spot.z = z; changed = true;
                const color = toneAt(x, z), size = color ? spot.size : 0;
                at.position.set(x, groundAt(x, z) - 0.02, z); at.rotation.y = spot.turn; at.scale.set(size * 1.5, size, size * 1.5); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix);
                if (color) mesh.setColorAt(i, tone.copy(color).multiplyScalar(spot.light * 1.5));
            });
            if (changed) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
        };
    }

    // ----- Lights after dark -----
    // Points that glow: [x, y, z, color, size in metres, blinks per second]
    function glows(space, list) {
        const geometry = new THREE.BufferGeometry(), tones = list.flatMap(([, , , hex]) => { const c = linear(hex); return [c.r, c.g, c.b]; });
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(one => one.slice(0, 3)), 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3)); geometry.setAttribute('shape', new THREE.Float32BufferAttribute(list.flatMap(one => [one[4], one[5] ?? 0]), 2));
        const mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({
            uniforms: { night, clock, high: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: `attribute vec3 color; attribute vec2 shape; uniform float clock, high; varying vec3 tone;
                void main() { vec4 seen = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * seen; float far = max(0.5, -seen.z);
                    gl_PointSize = clamp(shape.x * high / far, 1.5, 160.0); tone = color * (shape.y > 0.0 ? step(0.5, fract(clock * shape.y + position.x * 0.13)) : 1.0) * (1.0 - smoothstep(500.0, 900.0, far)); }`,
            fragmentShader: `uniform float night; varying vec3 tone; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.4) + 0.8 * smoothstep(0.22, 0.05, r); gl_FragColor = vec4(tone * a * night, 1.0); }`
        }));
        mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.onBeforeRender = target => { mesh.material.uniforms.high.value = target.domElement.height; };
        space.add(mesh);
        return mesh;
    }
    // Soft light on the ground, under lamps and in front of cars
    function pools(space, count, hex, strength) {
        const map = picture(64, 64, g => { const fade = g.createRadialGradient(32, 32, 1, 32, 32, 31); fade.addColorStop(0, '#fff'); fade.addColorStop(0.4, '#777'); fade.addColorStop(1, '#000'); g.fillStyle = fade; g.fillRect(0, 0, 64, 64); });
        const geometry = new THREE.PlaneGeometry(1, 1); geometry.rotateX(-Math.PI / 2);
        const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map, color: linear(hex).multiplyScalar(strength * night.value), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -60 }), count), at = new THREE.Object3D();
        mesh.frustumCulled = false; mesh.renderOrder = 2; space.add(mesh);
        return { mesh, put: (i, x, y, z, w, d, heading = 0) => { at.position.set(x, y, z); at.rotation.y = heading; at.scale.set(w, 1, d); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); } };
    }

    return { merge, coat, box, fleet, lampModel, partCoat: () => (models.coat ??= {})[fine()] ??= coat(), treeKit, dressTree, meadow, glows, pools };
};
