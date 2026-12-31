// ===== TEST FLIGHT: SURROUNDINGS =====
// What the fields look like. Sizes and rules stay in flight-maps.js: everything solid there is
// dressed here at its exact size, and everything added here is flat, or outside the edge of the field.
// All pictures are drawn by the page, so nothing is downloaded and it also works from disk.

const FlightScenery = (() => {
    const TURN = Math.PI * 2;
    // At the horizon the sky, the hills and the fog share one colour. "mood" is what the sun does.
    const PLACES = {
        open: { sky: ['#3f78b8', '#82b0d8', '#c3d6e0'], haze: '#ccd8dc', near: 70, far: 420, hills: ['#a9bcc6', '#8aa39f'], clouds: 0.75, sun: 0xfff1d6, power: 1.25, fill: [0xd9e8ff, 0x59613f, 0.62] },
        free: { sky: ['#3a76ba', '#7fb0da', '#c6d8e2'], haze: '#c9d6dc', near: 160, far: 860, hills: ['#a9bcc8', '#8fa5aa'], clouds: 0.7, sun: 0xfff3dc, power: 1.3, fill: [0xd8e8ff, 0x5b6048, 0.62] },
        tricks: { sky: ['#4a5f8e', '#c08a86', '#f3b47c'], haze: '#eec39a', near: 50, far: 300, hills: ['#cf9d8b', '#a97a76'], clouds: 0.85, sun: 0xffc890, power: 1.45, fill: [0xcfc4e4, 0x5c4a42, 0.6] },
        far: { sky: ['#2f6fb5', '#74aadb', '#bcd6e6'], haze: '#c6d9e2', near: 140, far: 760, hills: ['#a3bccb', '#7f9ca0'], clouds: 0.6, sun: 0xfff6e4, power: 1.3, fill: [0xd6e8ff, 0x5b6242, 0.62] },
        indoor: { sky: ['#dfe6ea', '#dfe6ea', '#dfe6ea'], haze: '#d9d4cc', near: 40, far: 90, hills: [], clouds: 0, sun: 0xfff0d8, power: 0.6, fill: [0xfffaf2, 0xd8cdbd, 0.86] },
        arena: { sky: ['#5a86ad', '#a0b9c8', '#d3dad9'], haze: '#d2d8d8', near: 60, far: 260, hills: [], clouds: 1, sun: 0xfff2dc, power: 1.05, fill: [0xdde8f2, 0x6a665e, 0.6] }
    };

    // The open world at other times of the day. "from" is where the light comes from, "glow" how much the lamps shine, "flora" how bright plain pictures of plants are.
    const TIMES = {
        day: { disc: ['#fff6dc', 13, 150] },
        dusk: { sky: ['#3d5288', '#bd8686', '#ffc07c'], haze: '#e3b392', hills: ['#b98f8d', '#8f7078'], sun: 0xffa765, power: 1.55, fill: [0xb6b6e2, 0x6b5648, 0.6], from: [9, 4.6, -7.5], disc: ['#ffd49a', 17, 260], cloudy: [1, 0.8, 0.7], glow: 0.55, flora: 0.8, shade: 0.24 },
        night: { sky: ['#060a1a', '#0f1938', '#23304f'], haze: '#1b2640', hills: ['#17223b', '#101a2d'], clouds: 0.5, sun: 0x9fb9ff, power: 0.5, fill: [0x6480c4, 0x222a3a, 0.62], from: [6, 10, -5], disc: ['#c8d8ff', 13, 130], cloudy: [0.2, 0.24, 0.36], stars: true, glow: 1, flora: 0.32, shade: 0.3 }
    };
    const looksAt = {};

    // Phones draw plain colours; everything else gets relief, reflections and real shadows.
    let FINE = true;
    const matte = options => FINE ? new THREE.MeshStandardMaterial({ roughness: 0.86, envMapIntensity: 0.55, ...options }) : new THREE.MeshLambertMaterial(options);
    // How rough and how metallic, and how deep the relief is. Windows of "glow" surfaces shine and are lit at night, in cells of the picture.
    const FEEL = { land: [0.95, 0, 1.2], grass: [0.95, 0, 1.2], asphalt: [0.9, 0, 1.1], road: [0.82, 0, 1], concrete: [0.88, 0, 1.1], paving: [0.85, 0, 1.3], brick: [0.9, 0, 2], stone: [0.9, 0, 2], container: [0.5, 0.3, 1.6], doors: [0.5, 0.3, 1.6],
        metal: [0.38, 0.65, 1.4], rust: [0.8, 0.3, 1.4], steel: [0.42, 0.3, 0.7], roof: [0.95, 0, 0.8], tiles: [0.75, 0, 2.2], boards: [0.42, 0, 0.6], wood: [0.5, 0, 0.6], planks: [0.8, 0, 1.4], boards2: [0.8, 0, 1.4], card: [0.9, 0, 0.8], cloth: [0.98, 0, 1.2], soot: [1, 0, 1],
        plaster: [0.9, 0, 0.8], works: [0.88, 0, 0.8], brickworks: [0.9, 0, 1.8], flats: [0.88, 0, 0.8], glass: [0.3, 0.2, 0.5], shop: [0.6, 0, 0.8], train: [0.4, 0.3, 0.6] };
    const GLOW = { glass: [4, 4], flats: [2, 2], works: [4, 1], brickworks: [1, 1], plaster: [1, 1], shop: [1, 1], train: [1, 1] };
    const night = { value: 0 }, centre = { value: { x: 0, y: 0, z: 0 } }, clock = { value: 0 };
    const details = FlightDetails({ matte, linear: hex => linear(hex), picture: (...rest) => picture(...rest), random: seed => random(seed), night, centre, clock, fine: () => FINE });
    const props = FlightProps({ details, matte, linear: hex => linear(hex), night, wearMap: () => wearMap(), fine: () => FINE });
    let panes = null;      // collects the windows while a picture is drawn

    // ----- Drawing tools -----
    function random(seed) {
        return () => {
            seed = seed + 0x6D2B79F5 | 0;
            let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    // Soft noise from 0 to 1 that repeats every 256 steps.
    let cloud = null;
    function noise(x, y) {
        if (!cloud) {
            const next = random(7);
            cloud = new Float32Array(65536);
            for (let cells = 4, weight = 0.5; cells <= 128; cells *= 2, weight /= 2) {
                const grid = Float32Array.from({ length: cells * cells }, next), step = 256 / cells;
                for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
                    const u = i / step, v = j / step, a = Math.floor(u), b = Math.floor(v), s = (u - a) ** 2 * (3 - 2 * (u - a)), t = (v - b) ** 2 * (3 - 2 * (v - b));
                    const at = (p, q) => grid[(q % cells) * cells + p % cells];
                    cloud[j * 256 + i] += weight * ((at(a, b) * (1 - s) + at(a + 1, b) * s) * (1 - t) + (at(a, b + 1) * (1 - s) + at(a + 1, b + 1) * s) * t);
                }
            }
            const low = cloud.reduce((a, b) => Math.min(a, b)), high = cloud.reduce((a, b) => Math.max(a, b));
            cloud = cloud.map(v => (v - low) / (high - low));
        }
        return cloud[(Math.floor(y) & 255) * 256 + (Math.floor(x) & 255)];
    }
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const linear = hex => new THREE.Color(hex).convertSRGBToLinear();

    // Fills a picture with two colours mixed by the noise, and fine grain on top.
    function grain(g, from, to, { step = 1, speck = 14, seed = 1 } = {}) {
        const { width: w, height: h } = g.canvas, image = g.createImageData(w, h), a = rgb(from), b = rgb(to), next = random(seed);
        for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
            const mix = noise(x * step + seed * 31, y * step), fine = (next() - 0.5) * speck;
            for (let i = 0; i < 3; i++) image.data[k + i] = a[i] + (b[i] - a[i]) * mix + fine;
            image.data[k + 3] = 255;
        }
        g.putImageData(image, 0, 0);
    }
    function picture(w, h, draw) {
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        draw(canvas.getContext('2d'));
        const texture = new THREE.CanvasTexture(canvas);
        texture.encoding = THREE.sRGBEncoding;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        return texture;
    }
    // Relief from the light and dark of a picture: dark is low.
    function relief(texture, depth) {
        const from = texture.image, w = from.width, h = from.height, data = from.getContext('2d').getImageData(0, 0, w, h).data, high = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) high[i] = (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255;
        const map = picture(w, h, g => {
            const image = g.createImageData(w, h), out = image.data;
            for (let y = 0, k = 0; y < h; y++) {
                const up = (y + h - 1) % h * w, down = (y + 1) % h * w, row = y * w;
                for (let x = 0; x < w; x++, k += 4) {
                    const a = (high[row + (x + w - 1) % w] - high[row + (x + 1) % w]) * depth * 2, b = (high[down + x] - high[up + x]) * depth * 2, size = 127 / Math.sqrt(a * a + b * b + 1);
                    out[k] = 128 + a * size; out[k + 1] = 128 + b * size; out[k + 2] = 128 + size; out[k + 3] = 255;
                }
            }
            g.putImageData(image, 0, 0);
        });
        map.encoding = THREE.LinearEncoding;
        return map;
    }
    // Soft patches for wear and dirt, shared by everything
    let patches = null;
    const wearMap = () => {
        if (patches) return patches;
        patches = picture(256, 256, g => { const image = g.createImageData(256, 256); for (let j = 0, k = 0; j < 256; j++) for (let i = 0; i < 256; i++, k += 4) image.data.fill(noise(i, j) * 255, k, k + 3), image.data[k + 3] = 255; g.putImageData(image, 0, 0); });
        patches.encoding = THREE.LinearEncoding;
        return patches;
    };
    // How rough and how metallic each spot is (green and blue): cracks, joints and dirt are dull, trodden and wiped places shine, rust is no metal.
    function polish(texture, rough, metal) {
        const from = texture.image, w = 256, h = Math.max(4, Math.round(256 * from.height / from.width));
        const map = picture(w, h, g => {
            g.drawImage(from, 0, 0, w, h);
            const image = g.getImageData(0, 0, w, h), { data } = image;
            let mean = 0;
            for (let i = 0; i < data.length; i += 4) mean += data[i + 1];
            mean /= data.length / 4;
            for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
                const dirt = (mean - data[k + 1]) / 255, brown = Math.min(1, Math.max(0, (data[k] - data[k + 2] - 24) / 60));
                data[k + 1] = 255 * Math.max(0.05, Math.min(1, rough + dirt * 0.8 + (noise(x * 2 + 90, y * 2) - 0.5) * 0.3 + brown * metal * 0.5));
                data[k + 2] = 255 * metal * (1 - brown);
            }
            g.putImageData(image, 0, 0);
        });
        map.encoding = THREE.LinearEncoding;
        return map;
    }
    // Patches many metres wide, laid over the repeating pictures, and walls that are dirtier near the ground.
    const HOMELY = ['boards', 'wood', 'wall', 'card', 'cloth', 'books'];
    function weather(coat) {
        coat.onBeforeCompile = shader => {
            shader.uniforms.wear = { value: wearMap() };
            shader.vertexShader = 'varying vec3 place; varying float level;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
                place = (modelMatrix * vec4(position, 1.0)).xyz; level = abs(normalize(mat3(modelMatrix) * normal).y);`);
            shader.fragmentShader = 'uniform sampler2D wear; varying vec3 place; varying float level;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                vec2 across = level > 0.6 ? place.xz : vec2(place.x + place.z, place.y);
                float wide = texture2D(wear, across * 0.021).g, near = texture2D(wear, across * 0.12 + 0.3).g;
                diffuseColor.rgb *= 0.8 + 0.4 * mix(wide, near, 0.45);
                if (level < 0.5 && place.y > -0.5) diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 1.0, place.y + (near - 0.5) * 1.3));`)
                .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (near - 0.5) * 0.45, 0.08, 1.0);');
        };
        coat.customProgramCacheKey = () => 'weather';
        return coat;
    }
    // A copy that keeps its shader, which clone() leaves out
    const copyOf = coat => Object.assign(coat.clone(), { onBeforeCompile: coat.onBeforeCompile, customProgramCacheKey: coat.customProgramCacheKey });
    // Where the windows are, as light at night or as smooth glass (green is rough, blue is metal).
    function windowMap(list, back, front) {
        const map = picture(256, 256, g => { g.fillStyle = back; g.fillRect(0, 0, 256, 256); g.fillStyle = front; for (const [x, y, w, h] of list) g.fillRect(x * 256, y * 256, w * 256, h * 256); });
        return map;
    }
    function cracks(g, count, color, next, width = 1.4) {
        const { width: w, height: h } = g.canvas;
        g.strokeStyle = color; g.lineWidth = width;
        for (let i = 0; i < count; i++) {
            let x = next() * w, y = next() * h, turn = next() * TURN;
            g.beginPath(); g.moveTo(x, y);
            for (let n = 0; n < 14; n++) { turn += (next() - 0.5) * 1.3; x += Math.cos(turn) * 12; y += Math.sin(turn) * 12; g.lineTo(x, y); }
            g.stroke();
        }
    }
    // Dirt that runs down from the top edge.
    function streaks(g, count, color, next, length = 0.5) {
        const { width: w, height: h } = g.canvas;
        for (let i = 0; i < count; i++) {
            const x = next() * w, long = h * length * (0.3 + next() * 0.7), fade = g.createLinearGradient(0, 0, 0, long);
            fade.addColorStop(0, color); fade.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = fade; g.fillRect(x, 0, 2 + next() * 8, long);
        }
    }

    // ----- Surfaces. Each covers the given number of metres and repeats. -----
    const SURFACES = {
        grass: { size: [9, 9], draw: () => picture(512, 512, g => {
            const next = random(3);
            grain(g, '#536033', '#626e3b', { speck: 24, step: 0.5 });
            for (let i = 0; i < 12000; i++) {
                const x = next() * 512, y = next() * 512, shade = next();
                g.strokeStyle = shade < 0.4 ? '#3c4a2655' : shade < 0.8 ? '#7f8b4a66' : '#a39c6055';
                g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (next() - 0.5) * 7, y - 3 - next() * 8); g.stroke();
            }
        }) },
        asphalt: { size: [9, 9], draw: () => picture(512, 512, g => {
            const next = random(4);
            grain(g, '#4d4d4f', '#59585a', { speck: 34, seed: 2, step: 0.5 });
            cracks(g, 5, '#36363888', next);
        }) },
        paving: { size: [6, 6], draw: () => picture(512, 512, g => {
            const next = random(19);
            grain(g, '#85827b', '#918e86', { speck: 16, step: 0.5, seed: 4 });
            cracks(g, 3, '#6b686266', next);
            g.strokeStyle = '#66635d88'; g.lineWidth = 3;
            for (const at of [0, 256]) { g.beginPath(); g.moveTo(at + 1, 0); g.lineTo(at + 1, 512); g.moveTo(0, at + 1); g.lineTo(512, at + 1); g.stroke(); }
        }) },
        road: { size: [8, 8], draw: () => picture(256, 256, g => {
            grain(g, '#4b4c4f', '#5f5f60', { speck: 26, seed: 5 });
            g.fillStyle = '#d9d6cc'; g.fillRect(9, 0, 5, 256); g.fillRect(242, 0, 5, 256);
            g.fillStyle = '#d8b13d'; g.fillRect(125, 20, 6, 118);
        }) },
        concrete: { size: [3, 3], draw: () => picture(512, 512, g => {
            const next = random(6);
            grain(g, '#8a867e', '#9d988f', { speck: 16, seed: 3, step: 0.5 });
            streaks(g, 16, 'rgba(62,52,42,.35)', next, 0.8);
            cracks(g, 4, '#5a554f88', next);
            g.strokeStyle = '#6d696299'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512);
            g.fillStyle = '#6d6962'; for (const x of [90, 422]) for (const y of [90, 422]) { g.beginPath(); g.arc(x, y, 6, 0, TURN); g.fill(); }
        }) },
        brick: { size: [1.92, 1.92], draw: () => picture(512, 512, g => bricks(g, 21.33, random(8))) },
        brickworks: { size: [4, 3.4], whole: true, draw: () => picture(512, 436, g => {
            const next = random(20);
            bricks(g, 10.9, next);
            g.fillStyle = '#8f8a80'; g.fillRect(66, 88, 380, 14); g.fillRect(56, 312, 400, 16);
            glass(g, 76, 108, 360, 200, '#4c4f50', next, 6);
            for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(12,14,16,.8)'; g.fillRect(80 + Math.floor(next() * 6) * 60, next() < 0.5 ? 110 : 194, 54, next() < 0.5 ? 72 : 108); }
        }) },
        // Light, to be tinted
        container: { size: [2, 2.6], fitV: true, draw: () => picture(512, 512, g => {
            const next = random(9);
            grain(g, '#d6d6d6', '#f2f2f2', { speck: 10 });
            for (let i = 0; i < 8; i++) {
                const rib = g.createLinearGradient(i * 64, 0, i * 64 + 64, 0);
                for (const [at, tone] of [[0, 'rgba(0,0,0,.42)'], [0.14, 'rgba(0,0,0,.05)'], [0.5, 'rgba(255,255,255,.12)'], [0.62, 'rgba(0,0,0,.34)'], [0.76, 'rgba(0,0,0,.3)'], [1, 'rgba(0,0,0,.42)']]) rib.addColorStop(at, tone);
                g.fillStyle = rib; g.fillRect(i * 64, 0, 64, 512);
            }
            streaks(g, 18, 'rgba(108,56,24,.6)', next, 0.55);
            g.fillStyle = 'rgba(30,26,24,.62)'; g.fillRect(0, 0, 512, 22); g.fillRect(0, 488, 512, 24);
            g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 22, 512, 4);
        }) },
        doors: { size: [2.6, 2.6], fitU: true, fitV: true, draw: () => picture(512, 512, g => {
            const next = random(10);
            grain(g, '#d2d2d2', '#eeeeee', { speck: 10 });
            streaks(g, 14, 'rgba(108,56,24,.6)', next, 0.6);
            g.strokeStyle = 'rgba(20,18,18,.7)'; g.lineWidth = 12; g.strokeRect(8, 8, 496, 496);
            g.lineWidth = 6; g.beginPath(); g.moveTo(256, 10); g.lineTo(256, 502); g.stroke();
            for (const x of [90, 190, 322, 422]) {
                g.fillStyle = 'rgba(30,30,32,.5)'; g.fillRect(x + 4, 20, 9, 472);
                g.fillStyle = '#c9ccd0'; g.fillRect(x, 20, 8, 472);
                g.fillStyle = '#777b80'; g.fillRect(x - 6, 300, 40, 9);
            }
        }) },
        metal: { size: [2.4, 1.2], draw: () => picture(512, 256, g => {
            const next = random(11);
            grain(g, '#969c9f', '#aeb2b2', { speck: 12, step: 0.5 });
            for (let i = 0; i < 16; i++) {
                const wave = g.createLinearGradient(0, i * 16, 0, i * 16 + 16);
                wave.addColorStop(0, 'rgba(0,0,0,.34)'); wave.addColorStop(0.5, 'rgba(255,255,255,.22)'); wave.addColorStop(1, 'rgba(0,0,0,.34)');
                g.fillStyle = wave; g.fillRect(0, i * 16, 512, 16);
            }
            streaks(g, 9, 'rgba(120,70,34,.4)', next, 1);
            g.fillStyle = 'rgba(40,42,46,.55)'; g.fillRect(0, 0, 3, 256); g.fillRect(256, 0, 3, 256);
            for (let i = 0; i < 16; i++) { g.fillRect(8, i * 16 + 6, 3, 3); g.fillRect(264, i * 16 + 6, 3, 3); }
        }) },
        // Ground of the open world: only light and dark, the colour comes from the land
        land: { size: [9, 9], draw: () => picture(512, 512, g => {
            const next = random(33);
            grain(g, '#d0d0ca', '#dadad3', { speck: 36, step: 0.5 });
            for (let i = 0; i < 9000; i++) { const x = next() * 512, y = next() * 512; g.strokeStyle = next() < 0.5 ? 'rgba(70,74,50,.22)' : 'rgba(255,255,240,.24)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (next() - 0.5) * 7, y - 3 - next() * 7); g.stroke(); }
        }) },
        glass: { size: [6, 6.8], whole: true, draw: () => picture(256, 256, g => {
            const next = random(34), sky = g.createLinearGradient(0, 0, 256, 256);
            sky.addColorStop(0, '#93aebf'); sky.addColorStop(0.5, '#6d8798'); sky.addColorStop(1, '#8ba6b6');
            g.fillStyle = sky; g.fillRect(0, 0, 256, 256);
            for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `rgba(${next() < 0.18 ? '236,222,180' : '22,34,46'},${next() * 0.34})`; g.fillRect(i * 64, j * 64, 64, 46); }
            if (panes) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) panes.push([i / 4 + 0.03, j / 4, 0.21, 0.17]);
            for (let j = 0; j < 4; j++) { g.fillStyle = '#59656e'; g.fillRect(0, j * 64 + 46, 256, 18); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, j * 64 + 46, 256, 2); }
            g.fillStyle = '#c3cbd0'; for (let i = 0; i < 4; i++) g.fillRect(i * 64, 0, 5, 256);
        }) },
        flats: { size: [7, 6], whole: true, draw: () => picture(512, 440, g => {
            const next = random(35);
            grain(g, '#d2ccc0', '#e8e3d8', { speck: 12 });
            streaks(g, 12, 'rgba(80,72,60,.22)', next, 1);
            for (const y of [40, 260]) {
                for (const x of [40, 170]) { glass(g, x, y, 78, 110, '#f1efe8', next); g.fillStyle = '#aea89c'; g.fillRect(x - 10, y + 116, 98, 8); }
                glass(g, 318, y, 140, 140, '#e9e6de', next, 3);
                g.fillStyle = '#8b8f92'; g.fillRect(298, y + 96, 180, 58); g.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 18; i++) g.fillRect(302 + i * 10, y + 100, 2, 50);
                g.fillStyle = 'rgba(40,36,30,.3)'; g.fillRect(298, y + 154, 180, 9);
            }
        }) },
        boards2: { size: [3, 3], draw: () => picture(256, 256, g => { const next = random(36); for (let i = 0; i < 8; i++) plank(g, 0, i * 32, 256, 32, ['#a6462f', '#9c3f2a', '#ad4e36'][Math.floor(next() * 3)], next, 5); }) },
        planks: { size: [2, 2], draw: () => picture(256, 256, g => { const next = random(37); for (let i = 0; i < 8; i++) plank(g, 0, i * 32, 256, 32, ['#8f8371', '#9b8f7c', '#877b69'][Math.floor(next() * 3)], next, 5); }) },
        stone: { size: [3, 3], draw: () => picture(256, 256, g => {
            const next = random(38); grain(g, '#8a8172', '#a09684', { speck: 20 });
            for (let row = 0; row < 6; row++) for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(${next() < 0.5 ? '255,250,235' : '40,34,26'},${next() * 0.14})`; g.fillRect((i * 64 + row % 2 * 32) % 256, row * 43, 62, 41); g.strokeStyle = 'rgba(50,44,36,.45)'; g.lineWidth = 2; g.strokeRect(i * 64 + row % 2 * 32, row * 43, 64, 43); }
        }) },
        // Smooth painted plates
        steel: { size: [3, 2.4], draw: () => picture(256, 256, g => {
            const next = random(26);
            grain(g, '#c9cbca', '#dcdcd9', { speck: 8 });
            streaks(g, 9, 'rgba(120,74,40,.32)', next, 0.8);
            g.fillStyle = 'rgba(60,64,68,.35)'; g.fillRect(0, 0, 256, 2); g.fillRect(0, 0, 2, 128); g.fillRect(128, 128, 2, 128); g.fillRect(0, 128, 256, 2);
        }) },
        soot: { size: [4, 4], draw: () => picture(64, 64, g => grain(g, '#3a3736', '#55504c', { speck: 20 })) },
        rust: { size: [2.4, 2.4], draw: () => picture(256, 256, g => {
            const next = random(12);
            grain(g, '#74452c', '#8d5c3a', { speck: 40 });
            streaks(g, 20, 'rgba(50,26,16,.5)', next, 1);
            g.fillStyle = 'rgba(30,18,14,.5)'; g.fillRect(0, 0, 256, 5); for (let i = 0; i < 16; i++) g.fillRect(i * 16 + 6, 12, 4, 4);
        }) },
        // A shop window with its sign, looked at from the street
        shop: { size: [4, 3.1], whole: true, fitV: true, draw: () => picture(512, 400, g => {
            const next = random(51);
            g.fillStyle = '#4a4f55'; g.fillRect(0, 0, 512, 400); g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 512, 52);
            g.fillStyle = '#5b5046'; for (let x = 40; x < 460;) { const w = 14 + next() * 30; g.fillRect(x, 18, w, 18); x += w + 8 + (next() < 0.25 ? 30 : 0); }
            glass(g, 16, 66, 300, 262, '#30353a', next, 2); glass(g, 344, 66, 150, 318, '#30353a', next, 1);
            for (let i = 0; i < 16; i++) { const h = 24 + next() * 74; g.fillStyle = ['#b5653c', '#d8b25a', '#5f8a7c', '#d9d2c2', '#7d4b5c'][Math.floor(next() * 5)]; g.globalAlpha = 0.6; g.fillRect(26 + next() * 260, 326 - h, 16 + next() * 24, h); } g.globalAlpha = 1;
            g.fillStyle = '#d6d2c6'; g.fillRect(470, 210, 8, 60); g.fillStyle = '#6a5f54'; g.fillRect(10, 338, 314, 50);
        }) },
        awning: { size: [1.2, 1.2], draw: () => picture(128, 128, g => { grain(g, '#dcd8cd', '#ebe7dc', { speck: 10 }); g.fillStyle = 'rgba(150,40,28,.88)'; for (let i = 0; i < 2; i++) g.fillRect(i * 64, 0, 32, 128); }) },
        zebra: { size: [1.1, 9], fitV: true, draw: () => picture(128, 512, g => { grain(g, '#4d4d4f', '#59585a', { speck: 30, seed: 2 }); g.fillStyle = 'rgba(238,234,222,.9)'; g.fillRect(28, 0, 72, 512); }) },
        hedge: { size: [1.2, 1.2], draw: () => picture(256, 256, g => { const next = random(52); g.fillStyle = '#26331c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const t = 0.5 + next() * 0.8; g.fillStyle = `rgb(${72 * t},${98 * t},${44 * t})`; g.beginPath(); g.ellipse(next() * 256, next() * 256, 5, 3, next() * 3, 0, TURN); g.fill(); } }) },
        // Machine on a roof, with slats
        duct: { size: [1.7, 1.1], whole: true, draw: () => picture(256, 176, g => { grain(g, '#b9bdbe', '#c9cccc', { speck: 8 }); g.fillStyle = '#5d6468'; g.fillRect(18, 20, 140, 132); g.fillStyle = '#9aa1a4'; for (let i = 0; i < 9; i++) g.fillRect(18, 24 + i * 15, 140, 8); g.strokeStyle = '#747b7f'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 172); g.strokeRect(176, 34, 60, 96); }) },
        // One floor of a house with one window
        plaster: { size: [3, 3], whole: true, draw: () => picture(256, 256, g => {
            const next = random(13);
            grain(g, '#d8d3c8', '#efebe2', { speck: 12 });
            streaks(g, 7, 'rgba(80,72,60,.22)', next, 0.9);
            glass(g, 74, 58, 108, 122, '#f3f1ea', next);
            g.fillStyle = '#b8b2a6'; g.fillRect(66, 184, 124, 9); g.fillStyle = 'rgba(50,46,40,.3)'; g.fillRect(66, 193, 124, 5);
            g.fillStyle = 'rgba(60,56,48,.22)'; g.fillRect(0, 252, 256, 4);
        }) },
        // One floor of an office or a factory: a row of windows
        works: { size: [4, 3.4], whole: true, draw: () => picture(256, 256, g => {
            const next = random(14);
            grain(g, '#b7b0a4', '#cdc7bb', { speck: 14 });
            streaks(g, 12, 'rgba(66,56,46,.32)', next, 1);
            glass(g, 16, 66, 224, 112, '#6c7073', next, 4);
            g.fillStyle = 'rgba(50,46,42,.35)'; g.fillRect(0, 246, 256, 10);
        }) },
        roof: { size: [4, 4], draw: () => picture(256, 256, g => { grain(g, '#66625d', '#87827a', { speck: 30 }); g.strokeStyle = '#4e4b4799'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); }) },
        tiles: { size: [2, 2], draw: () => picture(256, 256, g => {
            const next = random(15);
            for (let row = 0; row < 8; row++) for (let i = 0; i < 8; i++) {
                const tone = next() * 34; g.fillStyle = `rgb(${120 + tone},${62 + tone * 0.6},${46 + tone * 0.5})`; g.fillRect(i * 32, row * 32, 32, 32);
                g.fillStyle = 'rgba(30,14,10,.45)'; g.fillRect(i * 32, row * 32 + 26, 32, 6); g.fillRect(i * 32, row * 32, 3, 32);
            }
        }) },
        // Indoors
        boards: { size: [2.4, 1.2], draw: () => picture(1024, 512, g => {
            const next = random(16);
            for (let i = 0; i < 8; i++) for (const part of [0, 1]) plank(g, (part * 512 + i * 197) % 1024, i * 64, 512, 64, ['#8f6b4a', '#987351', '#866343', '#9f7a57'][Math.floor(next() * 4)], next);
        }) },
        wood: { size: [1.2, 0.6], draw: () => picture(512, 256, g => plank(g, 0, 0, 512, 256, '#8a5d38', random(17), 40)) },
        wall: { size: [3, 3], draw: () => picture(256, 256, g => grain(g, '#e3dccf', '#ede7dc', { speck: 7 })) },
        card: { size: [1.1, 1], whole: true, draw: () => picture(256, 256, g => {
            grain(g, '#b08a5c', '#c39c6b', { speck: 12 });
            g.fillStyle = 'rgba(226,205,160,.75)'; g.fillRect(0, 112, 256, 30);
            g.strokeStyle = 'rgba(80,56,30,.65)'; g.lineWidth = 5; g.strokeRect(0, 0, 256, 256);
            g.fillStyle = 'rgba(60,40,24,.7)';
            for (const x of [178, 208]) { g.beginPath(); g.moveTo(x, 186); g.lineTo(x + 11, 202); g.lineTo(x - 11, 202); g.fill(); g.fillRect(x - 3, 200, 6, 22); }
            g.fillStyle = '#eee7d6'; g.fillRect(22, 176, 70, 46); g.fillStyle = '#7d7467'; for (let i = 0; i < 4; i++) g.fillRect(30, 184 + i * 9, 54 - i * 7, 3);
        }) },
        cloth: { size: [0.6, 0.6], draw: () => picture(128, 128, g => {
            grain(g, '#566b7c', '#5f7586', { speck: 20 });
            g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 128; i += 4) { g.fillRect(i, 0, 2, 128); g.fillRect(0, i, 128, 2); }
        }) },
        books: { size: [1.6, 2.3], fitV: true, draw: () => picture(512, 736, g => {
            const next = random(18), colors = ['#7a3b34', '#31506b', '#486246', '#b08a42', '#d8cfbd', '#5a4470', '#2f3338', '#a0583a'];
            plank(g, 0, 0, 512, 736, '#7a5231', next);
            for (let row = 0; row < 5; row++) {
                const top = 18 + row * 143;
                g.fillStyle = '#2b1d13'; g.fillRect(12, top, 488, 124);
                for (let x = 16; x < 470;) {
                    const w = 12 + next() * 22, h = 74 + next() * 42;
                    if (next() < 0.09) { x += 34; continue; }
                    g.fillStyle = colors[Math.floor(next() * 8)]; g.fillRect(x, top + 124 - h, w, h);
                    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 3, top + 124 - h + 12, w - 6, 4);
                    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + w - 3, top + 124 - h, 3, h);
                    x += w + 1;
                }
            }
        }) },
        fence: { size: [1, 1], clear: true, draw: () => picture(128, 128, g => {
            g.strokeStyle = '#8b9196'; g.lineWidth = 3;
            for (let i = -128; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); }
        }) }
    };
    function bricks(g, high, next) {
        const { width: w, height: h } = g.canvas, long = high * 3;
        grain(g, '#94897c', '#a59a8b', { speck: 18 });
        for (let row = 0; row * high < h; row++) for (let i = -1; i * long < w; i++) {
            const tone = next() * 30;
            g.fillStyle = `rgb(${112 + tone},${62 + tone * 0.7},${48 + tone * 0.5})`;
            g.fillRect(i * long + row % 2 * long / 2 + high * 0.07, row * high + high * 0.07, long - high * 0.14, high * 0.86);
        }
        streaks(g, 10, 'rgba(40,30,28,.3)', next, 0.9);
    }
    function glass(g, x, y, w, h, frame, next, parts = 2) {
        if (panes) panes.push([x / g.canvas.width, y / g.canvas.height, w / g.canvas.width, h / g.canvas.height]);
        const sky = g.createLinearGradient(x, y, x + w * 0.4, y + h);
        sky.addColorStop(0, '#8fa9ba'); sky.addColorStop(0.45, '#4c606e'); sky.addColorStop(1, '#2c3840');
        g.fillStyle = frame; g.fillRect(x - 6, y - 6, w + 12, h + 12);
        g.fillStyle = sky; g.fillRect(x, y, w, h);
        for (let i = 0; i < parts; i++) { g.fillStyle = `rgba(16,20,26,${next() * 0.35})`; g.fillRect(x + i * w / parts, y, w / parts, h); }
        g.fillStyle = frame; for (let i = 1; i < parts; i++) g.fillRect(x + i * w / parts - 3, y, 6, h);
        g.fillRect(x, y + h * 0.4, w, 5);
    }
    function plank(g, x, y, w, h, color, next, lines = 12) {
        for (const at of [x, x - g.canvas.width]) {
            const seed = random(Math.floor(x * 7 + y * 13) + 1);
            g.save(); g.beginPath(); g.rect(at, y, w, h); g.clip();
            g.fillStyle = color; g.fillRect(at, y, w, h);
            for (let i = 0; i < lines; i++) {
                const line = y + seed() * h, bend = (seed() - 0.5) * 12;
                g.strokeStyle = seed() < 0.5 ? 'rgba(60,34,16,.26)' : 'rgba(240,206,160,.16)'; g.lineWidth = 1 + seed() * 2.5;
                g.beginPath(); g.moveTo(at, line); g.bezierCurveTo(at + w * 0.3, line + bend, at + w * 0.7, line - bend, at + w, line); g.stroke();
            }
            g.fillStyle = 'rgba(40,22,12,.55)'; g.fillRect(at, y, w, 2); g.fillRect(at, y, 2, h);
            g.restore();
        }
    }
    const made = {}, tinted = {};
    function material(name, tint = '#ffffff') {
        if (tinted[name + tint]) return tinted[name + tint];
        const surface = SURFACES[name];
        if (!made[name]) {
            panes = GLOW[name] ? [] : null;
            const map = surface.draw(), list = panes, [rough, metal, depth] = FEEL[name] ?? [0.85, 0, 0.8];
            panes = null;
            made[name] = { map, rough, metal };
            if (FINE && !surface.clear) { made[name].normalMap = relief(map, depth); if (!list) made[name].shine = polish(map, rough, metal); }
            if (list) {
                made[name].emissiveMap = windowMap(list, '#000', '#fff');
                if (FINE) { const level = v => Math.round(v * 255), shine = made[name].shine = windowMap(list, `rgb(0,${level(rough)},${level(metal)})`, 'rgb(0,34,110)'); shine.encoding = THREE.LinearEncoding; }
            }
        }
        const { map, normalMap, emissiveMap, shine, rough, metal } = made[name];
        const coat = tinted[name + tint] = matte({ map, color: linear(tint), ...(surface.clear ? { transparent: true, depthWrite: false, side: THREE.DoubleSide } : {}),
            ...(FINE ? { roughness: shine ? 1 : rough, metalness: shine ? 1 : metal, ...(normalMap ? { normalMap } : {}), ...(shine ? { roughnessMap: shine, metalnessMap: shine, envMapIntensity: emissiveMap || metal ? 0.9 : 0.6 } : {}) } : {}),
            ...(emissiveMap ? { emissiveMap, emissive: new THREE.Color(1, 1, 1) } : {}) });
        if (emissiveMap) {
            const [across, up] = GLOW[name];
            coat.onBeforeCompile = shader => {
                shader.uniforms.night = night;
                shader.fragmentShader = 'uniform float night;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
                    vec2 cell = floor(vUv * vec2(${across}.0, ${up}.0));
                    float lot = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
                    float lamp = step(lot, ${name === 'shop' || name === 'train' ? '0.9' : name === 'glass' ? '0.3' : '0.46'}) * (0.35 + 0.65 * fract(lot * 91.7));
                    vec2 room = fract(vUv * vec2(${across}.0, ${up}.0));
                    float seenIn = dot(texture2D(map, vUv).rgb, vec3(0.4)), blind = step(fract(lot * 53.1) * 1.3, room.y) * 0.35;      // things inside, and a blind that is half down
                    lamp *= (0.34 + 0.5 * smoothstep(0.1, 0.95, room.y) + seenIn * ${name === 'shop' ? '1.9' : '0.8'}) * (1.0 - blind * ${name === 'shop' ? '0.0' : '1.0'});
                    totalEmissiveRadiance = texture2D(emissiveMap, vUv).rgb * mix(vec3(1.0, 0.62, 0.27), vec3(0.85, 0.9, 1.0), step(0.86, fract(lot * 37.3))) * lamp * night * ${name === 'glass' ? '0.7' : '1.0'};`);
            };
            coat.customProgramCacheKey = () => 'windows' + name;
        } else if (FINE && !surface.clear && !HOMELY.includes(name)) weather(coat);
        return coat;
    }

    // ----- Shapes with their pictures at true size -----
    const repeats = (length, size, whole, fit) => fit ? 1 : whole ? Math.max(1, Math.round(length / size)) : length / size;
    let lot = 1;
    function boxOf(w, h, d, side, { tint, ends = side, endTint = tint, top = side, topTint = tint, shift = 0 } = {}) {
        const least = Math.min(w, h, d), coats = [material(ends, endTint), material(top, topTint), material(side, tint)], single = coats[0] === coats[1] && coats[1] === coats[2];
        if (FINE && least >= 0.25) {
            lot = (lot * 5 + 3) % 64;
            const looks = [ends, ends, top, top, side, side], spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
            const geometry = props.softBox(w, h, d, Math.min(0.06, least * 0.1), (face, across, up) => { const { size, whole, fitU, fitV } = SURFACES[looks[face]], [long, high] = spans[face]; return [across * repeats(long, size[0], whole, fitU) + shift + lot, up * repeats(high, size[1], whole, fitV)]; });
            if (single) geometry.clearGroups();
            return new THREE.Mesh(geometry, single ? coats[0] : coats);
        }
        const geometry = new THREE.BoxGeometry(w, h, d), uv = geometry.attributes.uv;
        // Faces come in the order +x, -x, +y, -y, +z, -z with four corners each.
        const faces = [[ends, d, h], [ends, d, h], [top, w, d], [top, w, d], [side, w, h], [side, w, h]];
        faces.forEach(([name, across, up], face) => {
            const { size, whole, fitU, fitV } = SURFACES[name];
            for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * repeats(across, size[0], whole, fitU) + shift, uv.getY(i) * repeats(up, size[1], whole, fitV));
        });
        lot = (lot * 5 + 3) % 64;      // whole pictures aside: the same wall, but other windows lit at night
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + lot);
        if (single) return new THREE.Mesh(geometry, coats[0]);
        geometry.clearGroups();
        coats.forEach((_, i) => geometry.addGroup(i * 12, 12, i));
        return new THREE.Mesh(geometry, coats);
    }
    function tubeOf(radius, height, side, { tint, top = 'metal', topTint = tint, sides = 28 } = {}) {
        const geometry = new THREE.CylinderGeometry(radius, radius, height, sides), uv = geometry.attributes.uv, { size } = SURFACES[side];
        const round = Math.max(1, Math.round(TURN * radius / size[0])), wall = (sides + 1) * 2;
        for (let i = 0; i < uv.count; i++) {
            if (i < wall) uv.setXY(i, uv.getX(i) * round, uv.getY(i) * height / size[1]);
            else uv.setXY(i, uv.getX(i) * radius * 2 / SURFACES[top].size[0], uv.getY(i) * radius * 2 / SURFACES[top].size[1]);
        }
        return new THREE.Mesh(geometry, [material(side, tint), material(top, topTint), material(top, topTint)]);
    }

    function leaves(kind) {
        return picture(256, 256, g => {
            const pine = kind === 'pine', bush = kind === 'bush', next = random({ pine: 21, bush: 22, tree: 23, oak: 29 }[kind]);
            g.fillStyle = pine ? 'rgba(48,70,50,.1)' : 'rgba(78,98,46,.1)'; g.fillRect(0, 0, 256, 256);
            const clumps = Array.from({ length: 11 }, (_, i) => { const t = i / 11 * TURN, far = i % 3 ? 52 : 16; return [128 + Math.cos(t) * far * 1.25, 92 + Math.sin(t) * far, 24 + next() * 20]; });
            if (!bush) {
                g.strokeStyle = '#4d3c2c'; g.lineCap = 'round'; g.lineWidth = pine ? 9 : 13;
                g.beginPath(); g.moveTo(128, 256); g.lineTo(128, pine ? 60 : 130); g.stroke();
                if (!pine) { g.lineWidth = 6; for (const [x, y] of [[82, 112], [176, 104], [108, 78], [152, 70]]) { g.beginPath(); g.moveTo(128, 180); g.lineTo(x, y); g.stroke(); } }
            }
            const spots = [];
            for (let i = 0; i < (pine ? 1500 : 2300); i++) {
                if (pine) { const down = next() ** 0.7, wide = (8 + down * 72) * (0.72 + 0.28 * Math.abs(Math.sin(down * 26))); spots.push([128 + (next() * 2 - 1) * wide, 14 + down * 208]); }
                else {
                    const [cx, cy, r] = bush ? [[80, 190, 58], [150, 176, 66], [196, 206, 46]][Math.floor(next() * 3)] : clumps[Math.floor(next() * 11)];
                    const turn = next() * TURN, far = Math.sqrt(next()) * r;
                    spots.push([cx + Math.cos(turn) * far, cy + Math.sin(turn) * far * 0.86]);
                }
            }
            // Dark ones first; the light comes from the upper left.
            spots.map(([x, y]) => [x, y, (256 - y) * 0.5 + (200 - x) * 0.3 + next() * 130]).sort((a, b) => a[2] - b[2]).forEach(([x, y, light]) => {
                const t = Math.max(0.2, Math.min(1, light / 270));
                g.fillStyle = pine ? `rgb(${26 + t * 52},${46 + t * 62},${36 + t * 34})` : `rgb(${38 + t * 88},${56 + t * 84},${28 + t * 38})`;
                g.beginPath(); g.ellipse(x, y, 2.6 + next() * 3, 1.8 + next() * 2, next() * 3, 0, TURN); g.fill();
            });
        });
    }
    function tuft() {
        return picture(64, 64, g => {
            const next = random(24);
            g.fillStyle = 'rgba(104,116,62,.1)'; g.fillRect(0, 0, 64, 64);
            for (let i = 0; i < 34; i++) {
                const x = 14 + next() * 36, lean = (next() - 0.5) * 30, t = next();
                g.strokeStyle = `rgb(${82 + t * 44},${95 + t * 38},${50 + t * 24})`; g.lineWidth = 2;
                g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x, 34, x + lean, 8 + next() * 24); g.stroke();
            }
        });
    }
    // Two upright pictures crossing each other, many at once.
    function plants(space, map, places, light, flora = 1) {
        if (!places.length) return;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5], 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
        geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
        const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide }), places.length);
        const at = new THREE.Object3D(), color = new THREE.Color();
        places.forEach(([x, z, wide, high, turn, tone, y = 0], i) => {
            at.position.set(x, y - 0.03, z); at.rotation.y = turn; at.scale.set(wide, high, wide); at.updateMatrix();
            mesh.setMatrixAt(i, at.matrix);
            mesh.setColorAt(i, color.set(light).multiplyScalar(tone * flora));
        });
        mesh.frustumCulled = false;
        space.add(mesh);
    }

    // ----- Sky -----
    function skyOf(look) {
        const W = 2048, H = 1024, half = H / 2;
        const map = picture(W, H, g => {
            const fade = g.createLinearGradient(0, 0, 0, H);
            [[0, 0], [0.3, 1], [0.44, 2]].forEach(([at, i]) => fade.addColorStop(at, look.sky[i]));
            fade.addColorStop(0.497, look.haze); fade.addColorStop(1, look.haze);
            g.fillStyle = fade; g.fillRect(0, 0, W, H);
            // Sun or moon with its glow, where the light comes from
            const [dx, dy, dz] = look.from ?? [6, 14, -5], far = Math.hypot(dx, dy, dz), sx = ((Math.atan2(dz, -dx) / TURN + 1) % 1) * W, sy = Math.acos(dy / far) / Math.PI * H;
            if (look.stars) { const next = random(77); for (let i = 0; i < 1500; i++) { const up = next(), y = Math.acos(up) / Math.PI * H; g.fillStyle = `rgba(235,240,255,${(0.25 + next() * 0.75) * Math.min(1, up * 4)})`; const size = 0.45 + next() ** 9 * 1.1; g.fillRect(next() * W, y, size / Math.max(0.3, Math.sin(y / H * Math.PI)), size); } }
            if (look.disc) for (const at of [sx, sx - W, sx + W]) {
                const [glow, size, wide] = look.disc, halo = g.createRadialGradient(at, sy, 2, at, sy, wide);
                halo.addColorStop(0, glow + 'cc'); halo.addColorStop(0.25, glow + '55'); halo.addColorStop(1, glow + '00');
                g.fillStyle = halo; g.fillRect(at - wide, sy - wide, wide * 2, wide * 2);
                g.fillStyle = look.stars ? '#eef2ff' : '#fffaf0'; g.beginPath(); g.arc(at, sy, size, 0, TURN); g.fill();
                if (look.stars) { g.fillStyle = 'rgba(150,162,196,.5)'; for (const [a, b, c] of [[-3, -2, 3], [3, 2, 2.4], [0, 5, 2]]) { g.beginPath(); g.arc(at + a, sy + b, c, 0, TURN); g.fill(); } }
            }
            if (look.clouds) {
                // Flat layer of clouds, seen from below: they get smaller towards the horizon.
                const small = document.createElement('canvas'); small.width = 1024; small.height = 256;
                const s = small.getContext('2d'), image = s.createImageData(1024, 256);
                for (let y = 0, k = 0; y < 256; y++) {
                    const up = (256 - y) / 256 * Math.PI / 2, reach = 34 / Math.max(0.05, Math.tan(up)), clear = Math.min(1, Math.max(0, (up - 0.05) * 6));
                    for (let x = 0; x < 1024; x++, k += 4) {
                        const turn = x / 1024 * TURN, u = Math.cos(turn) * reach + 128, v = Math.sin(turn) * reach + 128;
                        const thick = noise(u, v) * 0.72 + noise(u * 3 + 40, v * 3) * 0.28, cover = Math.max(0, Math.min(1, (thick - 0.98 + look.clouds * 0.5) * 3.6));
                        const lit = 236 + 19 * Math.min(1, thick * 1.3) - cover * 26;
                        const [cr, cg, cb] = look.cloudy ?? [1, 1, 1]; image.data[k] = lit * cr; image.data[k + 1] = (lit - 2) * cg; image.data[k + 2] = (lit - 1) * cb; image.data[k + 3] = cover * clear * 235;
                    }
                }
                s.putImageData(image, 0, 0);
                g.imageSmoothingQuality = 'high';
                g.drawImage(small, 0, 0, W, half);
            }
            // Far hills: sums of waves, so both ends of the picture meet.
            look.hills.forEach((color, layer) => {
                g.fillStyle = color; g.beginPath(); g.moveTo(0, half + 2);
                for (let x = 0; x <= W; x += 4) {
                    const t = x / W * TURN, wave = Math.sin(t * 3 + layer * 2) * 0.35 + Math.sin(t * 7 + layer * 5 + 1) * 0.28 + Math.sin(t * 17 + layer) * 0.14 + Math.sin(t * 41 + 2) * 0.05 + Math.sin(t * 97) * 0.02;
                    g.lineTo(x, half - (layer ? 11 : 26) - (layer ? 11 : 24) * wave);
                }
                g.lineTo(W, half + 2); g.fill();
            });
            const mist = g.createLinearGradient(0, half - 40, 0, half + 2);
            mist.addColorStop(0, look.haze + '00'); mist.addColorStop(1, look.haze);
            g.fillStyle = mist; g.fillRect(0, half - 40, W, 44);
        });
        // Follows the camera and is drawn first, so far things are never behind it.
        const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
        dome.renderOrder = -10;
        return dome;
    }

    // What metal and paint reflect: this sky, the ground below, and a bright sun.
    const mirrors = new Map();
    function mirrorOf(look, dome, below) {
        if (mirrors.has(look)) return mirrors.get(look);
        const stage = new THREE.Scene(), sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.MeshBasicMaterial({ map: dome.material.map, side: THREE.BackSide }));
        const land = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: linear(below) })), from = new THREE.Vector3(...look.from ?? [6, 14, -5]).normalize();
        land.rotation.x = -Math.PI / 2; land.position.y = -1.5;
        const strong = look.stars ? 3 : 26, light = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(look.sun).multiplyScalar(strong) }));
        light.position.copy(from).multiplyScalar(44);
        stage.add(sky, land, light);
        const maker = new THREE.PMREMGenerator(renderer), texture = maker.fromScene(stage, 0.02).texture;
        maker.dispose();
        mirrors.set(look, texture);
        return texture;
    }

    // Things that stay in place and share a surface become one mesh, so a whole village costs a few draws.
    function join(space, casts = FINE) {
        const piles = new Map(), done = [], spot = new THREE.Vector3(), turn = new THREE.Matrix3();
        space.updateMatrixWorld(true);
        space.traverse(mesh => {
            const coats = [mesh.material].flat();
            if (!mesh.isMesh || mesh.isInstancedMesh || mesh.renderOrder || mesh.userData.own || coats.some(coat => coat.transparent)) return;
            const { attributes: { position, normal, uv }, index, groups } = mesh.geometry, count = index ? index.count : position.count;
            turn.getNormalMatrix(mesh.matrixWorld);
            for (const { start, count: long, materialIndex } of Array.isArray(mesh.material) ? groups : [{ start: 0, count, materialIndex: 0 }]) {
                const coat = coats[materialIndex], key = coat.uuid + mesh.receiveShadow + (mesh.userData.flat ?? '');
                if (!piles.has(key)) piles.set(key, { coat, shaded: mesh.receiveShadow, level: Boolean(mesh.userData.flat), position: [], normal: [], uv: [] });
                const pile = piles.get(key);
                for (let i = start; i < start + long; i++) {
                    const n = index ? index.getX(i) : i;
                    pile.position.push(...spot.fromBufferAttribute(position, n).applyMatrix4(mesh.matrixWorld).toArray());
                    pile.normal.push(...spot.fromBufferAttribute(normal, n).applyMatrix3(turn).normalize().toArray());
                    pile.uv.push(uv.getX(n), uv.getY(n));
                }
            }
            done.push(mesh);
        });
        for (const mesh of done) { mesh.geometry.dispose(); mesh.removeFromParent(); }
        for (const { coat, shaded, level, ...lists } of piles.values()) {
            const geometry = new THREE.BufferGeometry();
            for (const [name, list] of Object.entries(lists)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, name === 'uv' ? 2 : 3));
            const mesh = new THREE.Mesh(geometry, coat);
            mesh.userData.mine = true;
            mesh.receiveShadow = shaded;
            mesh.castShadow = casts && !level;
            space.add(mesh);
        }
    }

    // Painted shadows are for the distance only: close to the aircraft the real ones take over.
    const SHARP = 78;
    function fade(coat) {
        if (!FINE) return coat;
        coat.onBeforeCompile = shader => {
            shader.uniforms.centre = centre;
            shader.vertexShader = 'varying vec3 place;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
                vec4 stood = vec4(position, 1.0);
                #ifdef USE_INSTANCING
                    stood = instanceMatrix * stood;
                #endif
                place = (modelMatrix * stood).xyz;`);
            shader.fragmentShader = 'uniform vec3 centre; varying vec3 place;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
                diffuseColor.a *= smoothstep(${SHARP - 14}.0, ${SHARP - 2}.0, distance(place.xz, centre.xz));`);
        };
        coat.customProgramCacheKey = () => 'faded';
        return coat;
    }

    // ----- The five places -----
    function dress(map, space, time = 'day') {
        FINE = !matchMedia('(pointer: coarse)').matches;
        const look = map.scene ? looksAt[time] ??= { ...PLACES.free, ...TIMES[time] } : PLACES[map.name], flora = look.flora ?? 1, inside = Boolean(map.ceiling), long = map.name === 'far', next = random(map.name.length * 97);
        const yard = props.crew(space);
        const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.receiveShadow = true; space.add(mesh); return mesh; };
        // Flat things are drawn in this order without depth, so that they never flicker, not even far away.
        let order = -9;
        const lay = (geometry, coat, x, z, turn = 0) => {
            const mesh = new THREE.Mesh(geometry, coat);
            coat.depthWrite = false;
            coat.transparent = true;
            mesh.rotation.set(-Math.PI / 2, 0, turn);
            mesh.position.set(x, 0, z);
            mesh.renderOrder = order += 0.01;
            mesh.castShadow = false;
            mesh.receiveShadow = true;
            space.add(mesh);
            return mesh;
        };
        const sheet = (w, d, name, tint) => {
            const geometry = new THREE.PlaneGeometry(w, d), uv = geometry.attributes.uv, { size } = SURFACES[name];
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / size[0], uv.getY(i) * d / size[1]);
            return [geometry, copyOf(material(name, tint))];
        };
        // Uneven patch with soft edges
        const patch = (w, d, color, x, z, turn = 0, strength = 0.85, seed = 0) => lay(new THREE.PlaneGeometry(w, d), matte({ transparent: true, map: picture(128, 128, g => {
            const image = g.createImageData(128, 128), [r, b, l] = rgb(color);
            for (let j = 0, k = 0; j < 128; j++) for (let i = 0; i < 128; i++, k += 4) {
                const edge = Math.hypot(i - 63.5, j - 63.5) / 64, n = noise(i * 1.6 + seed * 37, j * 1.6 + seed * 11), tone = (n - 0.5) * 40;
                image.data.set([r + tone, b + tone, l + tone, 255 * strength * Math.max(0, Math.min(1, (1 - edge) * 2.6 - (1 - n) * 0.9))], k);
            }
            g.putImageData(image, 0, 0);
        }) }), x, z, turn);
        // Shadows of the things that stay in place: the sun is always on the same side.
        night.value = look.glow ?? 0;
        const aimed = look.from ?? [6, 14, -5], LEAN = [-aimed[0] / aimed[1], -aimed[2] / aimed[1]], shades = new THREE.MeshBasicMaterial({ color: map.name === 'tricks' ? 0x2a1d2c : 0x141a22, transparent: true, opacity: 0.4, depthWrite: false });
        fade(shades);
        const shadow = (corners, height, y = 0.03, low = 0) => {
            const tall = low ? height : Math.min(height, 14), points = corners.flatMap(([x, z]) => [[x + LEAN[0] * low, z + LEAN[1] * low], [x + LEAN[0] * tall, z + LEAN[1] * tall]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
            const turn = list => { const hull = []; for (const p of list) { while (hull.length > 1 && (hull.at(-1)[0] - hull.at(-2)[0]) * (p[1] - hull.at(-2)[1]) - (hull.at(-1)[1] - hull.at(-2)[1]) * (p[0] - hull.at(-2)[0]) <= 0) hull.pop(); hull.push(p); } hull.pop(); return hull; };
            const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([...turn(points), ...turn([...points].reverse())].map(([x, z]) => new THREE.Vector2(x, -z)))), shades);
            mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.renderOrder = -1;
            space.add(mesh);
        };
        const round = (x, z, r) => Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 12 * TURN) * r, z + Math.sin(i / 12 * TURN) * r]);
        const square = (x, z, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2, z + b * d / 2]);
        const paintOf = (hex, extra) => matte({ color: linear(hex), ...extra });
        const white = paintOf('#efe9d8');
        // Flat tops are marked as a place to land.
        const mark = (x, y, z, size = 0.72) => { const ring = new THREE.Mesh(new THREE.RingGeometry(size * 0.86, size, 32), white); ring.rotation.x = -Math.PI / 2; add(ring, x, y + 0.012, z); };

        space.fog = new THREE.Fog(new THREE.Color(look.haze), look.near, look.far);
        const dome = skyOf(look);
        const fill = new THREE.HemisphereLight(look.fill[0], look.fill[1], look.fill[2] * (FINE ? inside ? 0.8 : 0.5 : 1));
        space.add(dome, fill);
        if (FINE) space.environment = mirrorOf(look, dome, inside ? '#8f7a62' : map.name === 'tricks' ? '#4c4644' : map.name === 'arena' ? '#8a867e' : look.stars ? '#0d1218' : look.glow ? '#5a5040' : '#5d6a3c');
        const sun = new THREE.DirectionalLight(look.sun, look.power);
        // Outdoors the real shadows reach as far as the painted ones begin.
        const wideShadow = FINE && !inside, reach = wideShadow ? SHARP : 4, grid = wideShadow ? 2048 : 1024;
        sun.castShadow = FINE;
        sun.shadow.mapSize.set(grid, grid);
        Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: wideShadow ? 420 : 40 });
        sun.shadow.radius = wideShadow ? 1.6 : 3; sun.shadow.normalBias = wideShadow ? 0.06 : 0.01; sun.shadow.bias = wideShadow ? -0.0004 : 0;
        const from = new THREE.Vector3(...aimed).normalize(), light = { from, inside, wideShadow, step: reach * 2 / grid };
        space.add(sun, sun.target);

        // Bands, bolts, a pipe and a valve on a tank or a silo; all of it closer than a hand to the wall
        const fittings = (x, z, radius, height, y = 0, bands = 2.2) => {
            if (!FINE) return;
            const wide = radius > 2.4 ? 'wide' : '', ring = radius + 0.012;
            yard.put(wide + 'flange', x, y, z, 0, '#ffffff', [radius, 1, radius]);
            for (let at = y + bands; at < height - 0.4; at += bands) yard.put(wide + 'band', x, at, z, 0.7, '#ffffff', [ring, wide ? ring : 1, ring]);
            const turn = 2.2, a = x + Math.sin(turn) * radius, b = z + Math.cos(turn) * radius;
            if (y === 0) { yard.put('riser', a, 0, b, turn, '#ffffff', [1, height, 1]); yard.put('valve', a, 0.4, b, turn); }
        };
        // Power lines between poles, hanging a little
        const lines = (poles, turn) => {
            const points = [], c = Math.cos(turn), s = Math.sin(turn);
            poles.forEach(([x, z], n) => {
                yard.put('pole', x, 0, z, turn);
                if (!n) return;
                const [u, v] = poles[n - 1];
                for (const y of [8.6, 7.8]) for (const off of [-0.95, -0.45, 0.45, 0.95]) for (let i = 0; i < 8; i++) for (const t of [i / 8, (i + 1) / 8]) points.push(u + (x - u) * t + off * c, y - Math.sin(t * Math.PI) * 0.9, v + (z - v) * t - off * s);
            });
            const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
            const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: linear('#2a2c30') })); mesh.frustumCulled = false; mesh.userData.mine = true; space.add(mesh);
        };
        const parked = (kind, list) => { const cars = details.fleet(space, kind, list.length); list.forEach(([x, z, turn, tint], i) => { cars.put(i, x, 0, z, turn); cars.paint(i, tint); }); cars.mesh.instanceMatrix.needsUpdate = true; };

        // "bare" houses can be flown up to: they get nothing that sticks out.
        const house = (x, z, w, d, floors, tint, turn = 0, roofed = true, bare = false) => {
            const group = new THREE.Group(), h = floors * 3;
            const walls = boxOf(w, h, d, 'plaster', { tint, top: 'roof', topTint: '#ffffff' }); walls.position.y = h / 2; group.add(walls);
            if (roofed) {
                const rise = d * 0.34, geometry = new THREE.BufferGeometry(), a = w / 2 + 0.4, b = d / 2 + 0.5, k = w / 2, n = Math.hypot(b, rise) / 2;
                geometry.setAttribute('position', new THREE.Float32BufferAttribute([-a, 0, b, a, 0, b, a, rise, 0, -a, rise, 0, a, 0, -b, -a, 0, -b, -a, rise, 0, a, rise, 0, k, 0, d / 2, k, 0, -d / 2, k, rise, 0, -k, 0, -d / 2, -k, 0, d / 2, -k, rise, 0], 3));
                geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, a, 0, a, n, 0, n, 0, 0, a, 0, a, n, 0, n, 0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1], 2));
                geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 11, 12, 13]);
                geometry.computeVertexNormals();
                geometry.addGroup(0, 12, 0); geometry.addGroup(12, 6, 1);
                const roof = new THREE.Mesh(geometry, [material('tiles', next() < 0.5 ? '#ffffff' : '#a7a3a4'), material('wall', tint)]);
                roof.position.y = h; group.add(roof);
            }
            group.rotation.y = turn;
            add(group, x, 0, z);
            if (!FINE) return;
            const c = Math.cos(turn), s = Math.sin(turn), put = (kind, a, y, b, side, color, size) => yard.put(kind, x + a * c + b * s, y, z - a * s + b * c, turn + side, color, size);
            for (const [long, deep, side] of [[w, d / 2, 0], [w, d / 2, Math.PI], [d, w / 2, Math.PI / 2], [d, w / 2, -Math.PI / 2]]) {
                const count = Math.max(1, Math.round(long / 3)), p = Math.cos(side), q = Math.sin(side), door = !bare && side === 0 ? Math.floor(count / 2) : -1;
                for (let i = 0; i < count; i++) for (let floor = 0; floor < floors; floor++) {
                    const off = -long / 2 + (i + 0.5) * long / count;
                    if (i === door && floor === 0) put('porch', off * p + deep * q, 0, -off * q + deep * p, side, ['#5a3b2a', '#33553f', '#2f4a63', '#7a2f28'][Math.floor(w * 7) % 4]);
                    else put('sill', off * p + deep * q, floor * 3 + 0.78, -off * q + deep * p, side, undefined, [Math.min(1, long / count / 3), 1, 1]);
                }
            }
            for (const s2 of [-1, 1]) { put('pipe', (w / 2 - 0.2) * s2, 0, d / 2, 0, undefined, [1, h, 1]); if (roofed) put('gutter', 0, h - 0.02, s2 * (d / 2 + 0.5), 0, undefined, [w + 0.8, 1, 1]); }
            if (roofed && !bare) { put('stack', w * 0.27, h + d * 0.1, -d * 0.14, 0); if (floors > 1) put('aerial', -w * 0.3, h + d * 0.33, 0, 0.6); }
        };

        if (inside) { home(); yard.done(); join(space, false); return { dome, sun, light }; }
        if (map.scene) { country2(); yard.done(); join(space); return { dome, sun, light, live: liveWorld() }; }
        const wide = long ? 2400 : 1000, middle = long ? 400 : 0;
        lay(...sheet(wide, wide, map.name === 'tricks' ? 'asphalt' : map.name === 'arena' ? 'paving' : 'grass'), 0, middle);

        const blotch = (color, metres, strength, seed) => {
            const map = picture(256, 256, g => {
                const image = g.createImageData(256, 256), [r, b, l] = rgb(color);
                for (let j = 0, k = 0; j < 256; j++) for (let i = 0; i < 256; i++, k += 4) image.data.set([r, b, l, 255 * strength * Math.max(0, Math.min(1, (noise(i + seed * 71, j + seed * 29) - 0.35) * 2))], k);
                g.putImageData(image, 0, 0);
            });
            map.repeat.set(wide / metres, wide / metres);
            lay(new THREE.PlaneGeometry(wide, wide), matte({ map, transparent: true }), 0, middle, seed);
        };
        const [first, second] = { tricks: ['#38373b', '#7d7263'], arena: ['#66635e', '#a29d92'] }[map.name] ?? ['#48562c', '#85834d'];
        blotch(first, 57, 0.6, 1); blotch(second, 83, 0.5, 2);
        const trees = [], oaks = [], pines = [], bushes = [], tufts = [];
        const plant = (x, z, big = 1) => {
            const kind = next(), high = (kind < 0.62 ? 9 + next() * 6 : 11 + next() * 8) * big;
            (kind < 0.34 ? trees : kind < 0.62 ? oaks : pines).push([x, z, high * (kind < 0.62 ? 0.85 + next() * 0.4 : 0.5), high, next() * 3, 0.66 + next() * 0.34]);
        };

        if (map.name === 'open') country();
        else if (map.name === 'tricks') works();
        else if (long) valley();
        else court();
        yard.done();
        join(space);
        if (FINE) {
            const { crowns, coats } = details.treeKit(), bark = new THREE.CylinderGeometry(0.014, 0.026, 0.72, 8, 1, true), at = new THREE.Object3D(), tone = new THREE.Color(); bark.translate(0, 0.34, 0);
            [trees, oaks, pines].forEach((list, kind) => {
                if (!list.length) return;
                const crown = details.dressTree(new THREE.InstancedMesh(crowns[kind], coats[kind].material, list.length), kind), trunk = new THREE.InstancedMesh(bark, paintOf('#54442f'), list.length);
                list.forEach(([x, z, , high, turn, shade, y = 0], i) => { at.position.set(x, y - 0.05, z); at.rotation.y = turn; at.scale.setScalar(high); at.updateMatrix(); crown.setMatrixAt(i, at.matrix); trunk.setMatrixAt(i, at.matrix); crown.setColorAt(i, tone.setScalar(shade * 1.15)); });
                for (const mesh of [crown, trunk]) { mesh.frustumCulled = false; space.add(mesh); }
                trunk.castShadow = true;
            });
        } else [[trees, 'tree'], [oaks, 'oak'], [pines, 'pine']].forEach(([list, kind]) => plants(space, list.length ? leaves(kind) : null, list, look.sun));
        plants(space, bushes.length ? leaves('bush') : null, bushes, look.sun);
        plants(space, tufts.length ? tuft() : null, tufts, look.sun);
        let live = null;
        const bareInValley = (x, z) => Math.abs(x) < 4.6 || [118, 306, 498, 694].some(road => Math.abs(road - z) < 3.6) || map.pads.some(pad => Math.abs(x - pad.x) < 4.6 && Math.abs(z - pad.z) < 4.6);
        if (FINE && ['open', 'far'].includes(map.name)) {
            const green = linear('#66743c'), dry = linear('#8a8650'), tone = new THREE.Color(), solid = [...map.blocks, ...map.boxes];
            const grow = details.meadow(space, (x, z) => Math.hypot(x - map.start.x, z - map.start.z) < 2.2 || solid.some(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) || map.pillars.some(p => Math.hypot(x - p.x, z - p.z) < p.radius)
                || (map.name === 'open' ? Math.abs(z + 96) < 5 || Math.abs(x) < 4 && z < -14 && z > -62 : bareInValley(x, z)) ? null : tone.copy(green).lerp(dry, noise(x * 2, z * 2) * 0.7), () => 0);
            live = { update: ({ x, y, z, time: now }) => { clock.value = now; grow(x, y, z); } };
        }
        return { dome, sun, light, live };

        // The open world of flight-world.js
        var water, grow;
        function country2() {
            const { heights, N, CELL, EDGE, houses, trees: woods, lamps, cars, fields, streets, roads, bridge, noise: rough, river } = map.scene;
            // Land in pieces, so that what is behind the camera costs nothing
            const land = copyOf(material('land')); land.vertexColors = true;
            const tones = Object.fromEntries(Object.entries({ grass: '#6f7f42', dry: '#868a4c', wood: '#4d5c31', rock: '#8a8272', sand: '#b7a67c', mud: '#6b6650' }).map(([name, hex]) => [name, linear(hex)]));
            const tone = new THREE.Color(), PIECE = 25, H = (i, j) => heights[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))];
            for (let pj = 0; pj < N - 1; pj += PIECE) for (let pi = 0; pi < N - 1; pi += PIECE) {
                const position = [], normal = [], uv = [], color = [], index = [];
                for (let j = pj; j <= pj + PIECE; j++) for (let i = pi; i <= pi + PIECE; i++) {
                    const x = i * CELL - EDGE, z = j * CELL - EDGE, y = H(i, j), a = (H(i + 1, j) - H(i - 1, j)) / (2 * CELL), b = (H(i, j + 1) - H(i, j - 1)) / (2 * CELL), size = Math.hypot(a, 1, b), steep = Math.hypot(a, b);
                    position.push(x, y, z); normal.push(-a / size, 1 / size, -b / size); uv.push(x / 9, z / 9);
                    tone.copy(tones.grass).lerp(tones.dry, Math.max(0, Math.min(1, (rough(x / 70 + 21, z / 70) - 0.42) * 2.4))).lerp(tones.wood, Math.max(0, Math.min(1, (rough(x / 120 + 40, z / 120 + 11) - 0.45) * 4)) * (y > 0.5 ? 0.85 : 0.3))
                        .lerp(tones.rock, Math.max(0, Math.min(1, (steep - 0.42) * 3.5))).lerp(tones.sand, y < -1 ? Math.min(1, (-1 - y) / 2.4) : 0).lerp(tones.mud, y < -6 ? 1 : 0).multiplyScalar(0.9 + rough(x / 24, z / 24) * 0.25);
                    color.push(tone.r, tone.g, tone.b);
                }
                const w = PIECE + 1;
                for (let j = 0; j < PIECE; j++) for (let i = 0; i < PIECE; i++) { const n = j * w + i; index.push(n, n + w, n + 1, n + 1, n + w, n + w + 1); }
                const geometry = new THREE.BufferGeometry();
                for (const [name, list, count] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, count));
                geometry.setIndex(index);
                const mesh = new THREE.InstancedMesh(geometry, land, 1); mesh.setMatrixAt(0, new THREE.Matrix4()); mesh.receiveShadow = true; space.add(mesh);
            }
            const lake = water = new THREE.Mesh(new THREE.PlaneGeometry(EDGE * 2, EDGE * 2), FINE ? new THREE.MeshStandardMaterial({ color: linear(look.stars ? '#16283a' : '#2c5a6c'), roughness: 0.13, metalness: 0.25, envMapIntensity: 1.1, transparent: true, opacity: 0.9, normalMap: ripples(), normalScale: new THREE.Vector2(0.28, 0.28) }) : new THREE.MeshPhongMaterial({ color: linear(look.stars ? '#152639' : '#3f6f86'), specular: look.stars ? 0x39465c : 0x8899a0, shininess: 70, transparent: true, opacity: 0.86, normalMap: ripples(), normalScale: new THREE.Vector2(0.35, 0.35) }));
            lake.rotation.x = -Math.PI / 2; lake.position.y = map.water; space.add(lake);

            // Flat things on the ground are pulled towards the camera, the higher layer more, so they never flicker.
            const layers = new Map();
            const cover = (w, d, name, tint, x, z, layer, turn = 0) => {
                const [geometry] = sheet(w, d, name), id = name + tint + layer;
                if (!layers.has(id)) { const coat = copyOf(material(name, tint)); Object.assign(coat, { polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer * 6 }); layers.set(id, coat); }
                const mesh = new THREE.Mesh(geometry, layers.get(id)); mesh.rotation.set(-Math.PI / 2, 0, turn); add(mesh, x, 0.012 * layer, z);
            };
            cover(362, 362, 'paving', '#ffffff', -305, 265, 1); cover(300, 350, 'asphalt', '#d8d2c8', 545, 245, 1); cover(100, 90, 'paving', '#e0d3bb', -47, -440, 1); cover(34, 24, 'concrete', '#ffffff', -34, 17, 1); cover(10, 10, 'concrete', '#ffffff', 0, 0, 1);
            for (const [x, z, w, d] of [[520, 160, 78, 44], [595, 225, 50, 40], [497, 336, 88, 56], [661, 301, 64, 48], [455, 235, 36, 60], [655, 130, 38, 62]]) cover(w, d, 'concrete', '#e2ded6', x, z, 2);
            for (let i = 0; i < 16; i++) cover(6 + next() * 16, 5 + next() * 14, i % 2 ? 'land' : 'asphalt', i % 2 ? '#8b8a5a' : '#9a958e', 412 + next() * 260, 80 + next() * 325, 1.5);
            fields.forEach(({ x, z, w, d, kind }) => cover(w, d, 'land', ['#c4ac5c', '#7d9a4a', '#a88a5e', '#8fae55', '#c9b56a'][kind], x, z, 1));
            for (const { x, z, long, side } of [...roads, ...streets]) cover(9, long, 'road', '#ffffff', x, z, side ? 3 : 2, side ? 0 : Math.PI / 2);
            for (const a of roads) for (const b of roads) if (a.side && !b.side && Math.abs(a.x - b.x) < b.long / 2 + 5 && Math.abs(a.z - b.z) < a.long / 2 + 5) cover(9, 9, 'asphalt', '#e6e2da', a.x, b.z, 4);
            for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) cover(9, 9, 'asphalt', '#e6e2da', -130 - i * 70, 90 + j * 70, 4);

            // Lanes, bays and old stains in the works yard
            for (const [x, z, w, d] of [[545, 197, 230, 0.16], [545, 203, 230, 0.16], [545, 300, 240, 0.16], [432, 245, 0.16, 300], [625, 245, 0.16, 110], [631, 245, 0.16, 110]]) cover(w, d, 'concrete', '#e8d9a0', x, z, 3);
            for (let i = 0; i < 22; i++) cover(0.12, 6, 'concrete', '#efece0', 484 + i * 3.4, 191, 3);
            for (let i = 0; i < 46; i++) patch(5 + next() * 15, 4 + next() * 12, i % 3 ? '#38373a' : '#8c8069', 405 + next() * 280, 78 + next() * 330, next() * 3, 0.5, i % 6).position.y = 0.035;

            // Crossings for people, and kerbs
            for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) for (const s of [-1, 1]) { cover(3, 8.4, 'zebra', '#ffffff', -130 - i * 70 + s * 6.4, 90 + j * 70, 4); cover(3, 8.4, 'zebra', '#ffffff', -130 - i * 70, 90 + j * 70 + s * 6.4, 4, Math.PI / 2); }
            for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) for (const s of [-1, 1]) { cover(0.3, 58, 'concrete', '#cfcac0', -165 - i * 70 + s * 30.35, 125 + j * 70, 4.5); cover(58, 0.3, 'concrete', '#cfcac0', -165 - i * 70, 125 + j * 70 + s * 30.35, 4.5); }

            // Shadows of everything on level ground, as one piece
            const corners3 = [], hull = points => { const list = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = all => { const out = []; for (const p of all) { while (out.length > 1 && (out.at(-1)[0] - out.at(-2)[0]) * (p[1] - out.at(-2)[1]) - (out.at(-1)[1] - out.at(-2)[1]) * (p[0] - out.at(-2)[0]) <= 0) out.pop(); out.push(p); } out.pop(); return out; }; return [...half(list), ...half([...list].reverse())]; };
            const cast = (outline, low, height) => { const ring = hull(outline.flatMap(([x, z]) => [low, height].map(y => [x + LEAN[0] * y, z + LEAN[1] * y]))); for (let i = 1; i < ring.length - 1; i++) for (const [x, z] of [ring[0], ring[i + 1], ring[i]]) corners3.push(x, 0.06, z); };

            // Corners where walls meet the ground are a little darker
            const rims = [], contact = (x, z, w, d) => {
                const ring = o => square(x, z, w + o * 2, d + o * 2), a = ring(-0.1), b = ring(2.2);
                for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [p, dark] of [[a[i], 1], [a[j], 1], [b[i], 0], [b[i], 0], [a[j], 1], [b[j], 0]]) rims.push(p[0], p[1], dark); }
            };

            // Buildings and everything square
            const PAINTS = ['#b5502f', '#2f6a8f', '#4d7a52', '#c79a35', '#8a8f94', '#7c4a6a'], WALLS = ['#f2e6d2', '#e2cdb4', '#d9dedd', '#e8c9ae', '#cfd8c8'], TOWERS = ['#ffffff', '#cfe0ea', '#e8dcc8', '#bcd0cc'];
            const looks = {
                concrete: () => ['concrete'], stone: () => ['stone'], steel: () => ['steel', { tint: '#8d959b' }], roof: () => ['container', { tint: '#8f9698' }], planks: () => ['planks'],
                sheet: n => ['container', { tint: ['#d8d4c8', '#9fb0b5', '#c8c4b8', '#b58a72'][n % 4] }], brick: () => ['brick', { top: 'roof' }], bricks: () => ['brickworks', { top: 'roof' }], containerside: n => ['doors', { tint: PAINTS[n % 6], ends: 'container', top: 'container' }], barn: () => ['boards2'],
                red: () => ['steel', { tint: '#c2402c' }], yellow: () => ['steel', { tint: '#e0a92e' }], container: n => ['container', { tint: PAINTS[n % 6], ends: 'doors' }],
                glass: n => ['glass', { tint: TOWERS[n % 4], top: 'roof', topTint: '#ffffff' }], office: n => ['works', { tint: WALLS[n % 5], top: 'roof', topTint: '#ffffff' }], flats: n => ['flats', { tint: WALLS[n % 5], top: 'roof', topTint: '#ffffff' }],
                clock: () => ['brick', { tint: '#f0dcc4', top: 'roof', topTint: '#ffffff' }], boat: n => ['steel', { tint: ['#f4f2ea', '#c2402c', '#2f6a8f'][n % 3] }], cabin: () => ['steel', { tint: '#e9e4d6' }],
                shop: (n, face) => [face[0] ? 'steel' : 'shop', { ends: face[0] ? 'shop' : 'steel', tint: face[0] ? '#6d7276' : '#ffffff', endTint: face[0] ? '#ffffff' : '#6d7276', top: 'steel' }], awning: n => ['awning', { tint: ['#ffffff', '#c9e0d6', '#f3dfb4'][n % 3] }],
                slab: () => ['concrete', { tint: '#e9e5db' }], rail: () => ['steel', { tint: '#6d757b' }], cornice: () => ['concrete', { tint: '#f1ece0' }], duct: () => ['duct', { top: 'steel', topTint: '#b9bdbe' }], planter: () => ['stone', { top: 'land', topTint: '#6a5138' }],
                bench: () => ['planks', { tint: '#d9a877' }], pane: () => ['steel', { tint: '#9fc0cc' }], hedge: () => ['hedge'], signal: () => ['steel', { tint: '#24282c' }], pipe: n => ['steel', { tint: n ? '#b7bcbe' : '#d0982f' }], barrier: n => ['concrete', { tint: n % 2 ? '#e8e2d4' : '#d98a4a' }]
            };
            for (const { x, z, w, d, y, height, kind, tint, face } of map.boxes) {
                if (kind === 'house' || kind === 'car') { if (kind === 'house' && y === 0) { contact(x, z, w, d); cast(square(x, z, w, d), 0, height + d * 0.2); } continue; }
                if (FINE && (kind === 'container' || kind === 'containerside')) { yard.can({ x, z, w, d, y, height }, PAINTS[tint % 6], (x + z) % 2 > 1); if (y === 0) cast(square(x, z, w, d), y, height); continue; }
                if (kind === 'prop') continue;
                if (kind === 'barrier') { const long = Math.max(w, d); yard.put('barrier', x, y, z, w > d ? Math.PI / 2 : 0, '#ffffff', [Math.min(w, d) / 0.6, (height - y) / 0.86, long / 2.4]); continue; }
                const [name, options] = looks[kind](tint, face);
                if (kind === 'pipe' && FINE) { const pipe = tubeOf(w > d ? d / 2 : w / 2, Math.max(w, d), 'steel', { tint: options.tint, sides: 16 }); if (w > d) pipe.rotation.z = Math.PI / 2; else pipe.rotation.x = Math.PI / 2; add(pipe, x, (y + height) / 2, z); }
                else add(boxOf(w, height - y, d, name, options), x, (y + height) / 2, z);
                if (y === 0 && Math.min(w, d) > 6 && height > 3) contact(x, z, w, d);
                if (y >= 0 && (height - y > 2 || w * d > 20) && (x < bridge - 80 || x > bridge + 80 || Math.abs(z - 90) > 20) && map.ground(x, z) === 0) cast(square(x, z, w, d), y, height);
            }
            for (const { x, z, prop, turn = 0, tint } of [...map.boxes, ...map.pillars]) if (prop) yard.put(prop, x, 0, z, turn, tint);
            houses.forEach(({ x, z, w, d, floors, tint }) => house(x, z, w, d, floors, WALLS[tint], 0, true, true));
            // Clock faces
            const face = matte({ map: picture(128, 128, g => {
                g.fillStyle = '#3b342c'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#f6f1e4'; g.beginPath(); g.arc(64, 64, 57, 0, TURN); g.fill(); g.strokeStyle = '#2a2622'; g.lineCap = 'round';
                for (let i = 0; i < 12; i++) { const t = i / 12 * TURN; g.lineWidth = 5; g.beginPath(); g.moveTo(64 + Math.cos(t) * 46, 64 + Math.sin(t) * 46); g.lineTo(64 + Math.cos(t) * 52, 64 + Math.sin(t) * 52); g.stroke(); }
                for (const [t, long, thick] of [[-2.6, 26, 8], [-0.55, 42, 5]]) { g.lineWidth = thick; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(t) * long, 64 + Math.sin(t) * long); g.stroke(); }
            }) });
            for (let i = 0; i < 4; i++) { const turn = i * Math.PI / 2, one = add(new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), face), -305 + Math.sin(turn) * 3.52, 26, 265 + Math.cos(turn) * 3.52); one.rotation.y = turn; }

            // Round things
            const sticks = [], hoops = [], stick = (x, y, z, r, high, color) => sticks.push([x, y, z, r, high, color]), hoop = (x, y, z, r, high, color) => hoops.push([x, y, z, r, high, color]);
            for (const { x, z, radius, height, y = 0, kind } of map.pillars) {
                if (kind === 'tree' || kind === 'prop') continue;
                const base = kind === 'post' ? -9 : y || Math.min(0, map.ground(x, z)) || map.ground(x, z), high = height - base, middle2 = (height + base) / 2;
                if (kind === 'lamp') continue;
                if (kind === 'signal') { stick(x, middle2, z, radius, high, '#3f464b'); continue; }
                if (kind === 'mast') { stick(x, middle2, z, 0.16, high, '#8b9298'); for (const s of [-1, 1]) for (const q of [-1, 1]) stick(x + s * 0.5, height - 0.3, z + q * 0.4, 0.28, 0.3, '#e9e4d2'); stick(x, height - 0.5, z, 0.9, 0.08, '#5a6167'); continue; }
                if (kind === 'leg' || kind === 'post') { stick(x, middle2, z, radius, high, kind === 'post' ? '#6d6252' : '#8b9298'); continue; }
                if (FINE && kind === 'drum') { yard.put('drum', x, base, z, x, ['#4f7f94', '#b5502f', '#c79a35', '#4d7a52'][Math.floor(Math.abs(x * 3 + z)) % 4], [radius / 0.302, high / 0.905, radius / 0.302]); continue; }
                if (['tank', 'silo', 'water', 'stripes'].includes(kind)) fittings(x, z, radius, height, base, kind === 'stripes' ? 8 : 2.6);
                const [side, tint, top] = { chimney: ['brick', '#ffffff', 'soot'], stripes: ['steel', '#f0efea', 'steel'], tank: ['steel', '#e4e3db', 'steel'], silo: ['metal', '#ffffff', 'metal'], water: ['steel', '#cfe0e6', 'steel'], lighthouse: ['steel', '#f4f2ea', 'steel'], drum: ['steel', '#4f7f94', 'steel'], hay: ['land', '#d3b45e', 'land'], bin: ['steel', '#3f5a4c', 'steel'], spool: ['planks', '#d8b98e', 'planks'] }[kind] ?? ['concrete', '#ffffff', 'concrete'];
                add(tubeOf(radius, high, side, { tint, top }), x, middle2, z);
                if (kind === 'stripes' || kind === 'lighthouse') for (let at = base + 6; at < height - 2; at += 8) hoop(x, at, z, radius + 0.012, 4, '#c2402c');
                if (kind === 'tank' || kind === 'water') { hoop(x, height - 0.15, z, radius + 0.04, 0.16, '#6d747a'); hoop(x, base + high * 0.6, z, radius + 0.012, 0.8, kind === 'tank' ? '#c98a2c' : '#2f6a8f'); }
                if (kind === 'chimney') { hoop(x, height - 0.3, z, radius + 0.05, 0.6, '#8e877c'); hoop(x, height * 0.5, z, radius + 0.03, 0.2, '#4c4a49'); }
                if (kind === 'lighthouse') { hoop(x, height - 1, z, radius + 0.06, 1.4, '#ffe9a8'); hoop(x, height - 0.1, z, radius + 0.08, 0.3, '#3d4146'); }
                if (map.ground(x, z) === 0) cast(round(x, z, radius), y, height);
            }
            const many = (geometry, list, coat = matte()) => {
                const mesh = new THREE.InstancedMesh(geometry, coat, list.length), at = new THREE.Object3D();
                list.forEach(([x, y, z, r, high, color], i) => { at.position.set(x, y, z); at.scale.set(r, high, r); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); mesh.setColorAt(i, linear(color)); });
                mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = FINE; space.add(mesh);
            };
            many(new THREE.CylinderGeometry(1, 1, 1, 8), sticks); many(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), hoops);
            cars.forEach(({ x, z, side, kind }) => { if (!kind) cast(square(x, z, side ? 1.8 : 4.3, side ? 4.3 : 1.8), 0, 1.2); });
            // Lamps, and what shines after dark
            const posts = new THREE.InstancedMesh(details.lampModel(), details.partCoat(), lamps.length), post = new THREE.Object3D(), shining = [];
            posts.frustumCulled = false; posts.castShadow = true; space.add(posts);
            const pool = look.glow ? details.pools(space, lamps.length + 6, '#ffb866', 0.42) : null;
            lamps.forEach(({ x, z, turn }, i) => { post.position.set(x, 0, z); post.rotation.y = turn; post.updateMatrix(); posts.setMatrixAt(i, post.matrix); const a = x + Math.sin(turn) * 1.5, b = z + Math.cos(turn) * 1.5; shining.push([a, 6.35, b, '#ffca80', 1.5]); pool?.put(i, a, 0.09, b, 17, 17); });
            if (look.glow) {
                let n = lamps.length;
                for (const p of map.pillars) {
                    if (p.kind === 'mast') { shining.push([p.x, p.height, p.z, '#dfeaff', 4]); pool.put(n++, p.x, 0.09, p.z, 46, 46); }
                    if (p.kind === 'chimney' || p.kind === 'stripes') for (const up of [1, 0.55]) shining.push([p.x, p.height * up + (up === 1 ? 0.5 : 0), p.z, '#ff2a1a', 2.6, 0.7]);
                    if (p.kind === 'lighthouse') shining.push([p.x, p.height - 1, p.z, '#fff0b8', 9, 0.35], [p.x, p.height - 1, p.z, '#fff0b8', 4]);
                }
                for (const b of map.boxes) {
                    if (b.kind === 'signal') shining.push([b.x, b.y + 0.45, b.z, '#ffa21f', 1.6, 0.9]);
                    if (b.kind === 'glass' && b.height > 50) shining.push([b.x, b.height + 1, b.z, '#ff2a1a', 2.4, 0.6]);
                    if (b.kind === 'red' && b.y < 0) for (const up of [8, 16, 24, 30.5]) shining.push([b.x, up, b.z, up > 30 ? '#ff2a1a' : '#ffb35c', 1.8]);
                    if (b.kind === 'yellow' && b.height > 21) for (const s of [-36, -12, 12, 36]) if (b.w > 40) shining.push([b.x + s, 19.6, b.z, '#e6f0ff', 2.4]);
                }
                for (const { x, z, w, d } of houses) shining.push([x + w / 2 + 0.2, 2.4 + map.ground(x, z), z + d * 0.2, '#ffc27a', 1.3]);
                details.glows(space, shining);
            }
            if (rims.length) {
                const geometry = new THREE.BufferGeometry(), places = [], tones = [];
                for (let i = 0; i < rims.length; i += 3) { places.push(rims[i], 0.055, rims[i + 1]); tones.push(0.03, 0.035, 0.05, rims[i + 2] * 0.42); }
                geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(tones, 4));
                const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -45 }));
                mesh.renderOrder = 1; space.add(mesh);
            }
            // Rails and sleepers on the viaduct
            const rails = []; for (const s of [-0.72, 0.72]) rails.push([details.box(1600, 0.14, 0.07), [0, 16.13, 560 + s], '#8d8580', { rough: 0.35 }]); for (let x = -799; x < 800; x += 1.4) rails.push([details.box(0.28, 0.1, 2.5), [x, 16.04, 560], '#5b5148', { rough: 0.95 }]);
            const track = new THREE.Mesh(details.merge(rails), details.partCoat()); track.userData.own = true; track.receiveShadow = true; space.add(track);

            const dark = new THREE.BufferGeometry(); dark.setAttribute('position', new THREE.Float32BufferAttribute(corners3, 3));
            Object.assign(shades, { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -40, opacity: look.shade ?? 0.34 });
            const shadow3 = new THREE.Mesh(dark, shades); shadow3.renderOrder = 1; shadow3.frustumCulled = false; space.add(shadow3);

            // Woods in squares of 250 m. Three upright pictures and a level one, around a real trunk.
            const card = new THREE.BufferGeometry(), places = [], uvs = [], order = [];
            for (let i = 0; i < 3; i++) { const t = i / 3 * Math.PI, a = Math.cos(t) / 2, b = Math.sin(t) / 2, n = places.length / 3; places.push(-a, 0, -b, a, 0, b, a, 1, b, -a, 1, -b); uvs.push(0, 0, 1, 0, 1, 1, 0, 1); order.push(n, n + 1, n + 2, n, n + 2, n + 3); }
            const level = [...places, -0.42, 0.6, -0.42, 0.42, 0.6, -0.42, 0.42, 0.6, 0.42, -0.42, 0.6, 0.42];
            card.setAttribute('position', new THREE.Float32BufferAttribute(level, 3)); card.setAttribute('uv', new THREE.Float32BufferAttribute([...uvs, 0.12, 0.42, 0.88, 0.42, 0.88, 0.96, 0.12, 0.96], 2)); card.setIndex([...order, 12, 13, 14, 12, 14, 15]);
            const slim = card.clone(); slim.setIndex(order);      // pines have no level picture, it would show as a line
            const kit = FINE ? details.treeKit() : null;
            const trunk = new THREE.CylinderGeometry(0.5, 0.8, 1, 7, 1, true); trunk.translate(0, 0.5, 0);
            const bark = paintOf('#54442f'), coats = ['tree', 'oak', 'pine'].map(kind => new THREE.MeshBasicMaterial({ map: leaves(kind), alphaTest: 0.4, side: THREE.DoubleSide }));
            const shade2 = new THREE.MeshBasicMaterial({ map: blob(), color: 0x10160c, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -30 }), disc = new THREE.PlaneGeometry(1, 1); disc.rotateX(-Math.PI / 2);
            const groups = new Map();
            for (const tree of woods) { const id = `${Math.floor(tree.x / 250)},${Math.floor(tree.z / 250)}`; if (!groups.has(id)) groups.set(id, []); groups.get(id).push(tree); }
            const at = new THREE.Object3D(), tint = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3();
            for (const [id, group] of groups) {
                const [cx, cz] = id.split(',').map(n => (Number(n) + 0.5) * 250), ys = group.map(tree => tree.y), bounds = new THREE.Sphere(new THREE.Vector3(cx, (Math.min(...ys) + Math.max(...ys)) / 2 + 7, cz), 190 + (Math.max(...ys) - Math.min(...ys)) / 2);
                const put = (geometry, coat, list, set) => { if (!list.length) return; const own = new THREE.BufferGeometry().copy(geometry); own.boundingSphere = bounds; const mesh = new THREE.InstancedMesh(own, coat, list.length); list.forEach((tree, i) => { at.rotation.set(0, 0, 0); set(tree, i, mesh); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); }); space.add(mesh); return mesh; };
                if (kit) kit.coats.forEach(({ material: coat }, kind) => { const mesh = put(kit.crowns[kind], coat, group.filter(tree => tree.kind === kind), (tree, i, mesh) => { at.position.set(tree.x, tree.y - 0.1, tree.z); at.rotation.y = tree.tone * 9; at.scale.set(tree.high * (kind === 2 ? 0.62 : 1), tree.high, tree.high * (kind === 2 ? 0.62 : 1)); mesh.setColorAt(i, tint.setScalar(0.85 + tree.tone * 0.4)); }); if (mesh) details.dressTree(mesh, kind); });
                else coats.forEach((coat, kind) => put(kind === 2 ? slim : card, coat, group.filter(tree => tree.kind === kind), (tree, i, mesh) => { const wide = tree.high * (kind === 2 ? 0.52 : 0.98); at.position.set(tree.x, tree.y - 0.1, tree.z); at.rotation.y = tree.tone * 9; at.scale.set(wide, tree.high, wide); mesh.setColorAt(i, tint.set(look.sun).multiplyScalar((0.68 + tree.tone * 0.34) * flora)); }));
                put(trunk, bark, group, tree => { at.position.set(tree.x, tree.y - 0.6, tree.z); at.scale.set(0.34, tree.high * 0.5 + 0.6, 0.34); });
                const lying = put(disc, shade2, group, tree => {
                    const d = 1, a = map.ground(tree.x + d, tree.z) - map.ground(tree.x - d, tree.z), b = map.ground(tree.x, tree.z + d) - map.ground(tree.x, tree.z - d);
                    at.quaternion.setFromUnitVectors(UP, slope.set(-a / 2, 1, -b / 2).normalize()); at.position.set(tree.x - tree.high * 0.2, map.ground(tree.x - tree.high * 0.2, tree.z + tree.high * 0.17) + 0.08, tree.z + tree.high * 0.17); const wide = tree.high * (tree.kind === 2 ? 0.55 : 0.85); at.scale.set(wide, 1, wide);
                });
                if (lying) lying.renderOrder = 1;
            }
            const count = FINE ? 0 : 900;
            const grassy = [];
            for (let i = 0; i < count; i++) {
                const farm = i % 3 === 0, x = farm ? -500 + next() * 370 : (next() - 0.5) * 300, z = farm ? -430 + next() * 290 : -150 + next() * 225;
                if (Math.hypot(x, z) < 6 || Math.abs(x + 130) < 7 || Math.abs(z - 90) < 7 || Math.abs(z + 300) < 7 || map.ground(x, z) < -0.5 || map.near(x, z).boxes.some(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) || x < -17 && x > -52 && z > 4 && z < 30) continue;
                const size = 0.18 + next() ** 2 * 0.4; grassy.push([x, z, size * 1.4, size, next() * 3, 0.95 + next() * 0.3, map.ground(x, z)]);
            }
            plants(space, tuft(), grassy, look.sun, flora);
            if (!FINE) return;
            // Real blades near the aircraft, in the colour of the land
            const paved = [[-305, 265, 366, 366], [545, 245, 304, 354], [-47, -440, 104, 94], [-34, 17, 36, 26], [0, 0, 5, 5], ...fields.map(({ x, z, w, d }) => [x, z, w, d]), ...roads.map(({ x, z, long, side }) => side ? [x, z, 10, long] : [x, z, long, 10])];
            grow = details.meadow(space, (x, z) => {
                const y = map.ground(x, z);
                if (y < -1.4 || paved.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 && Math.abs(z - b) < d / 2) || map.near(x, z).boxes.some(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2)) return null;
                const slope = Math.hypot(map.ground(x + 3, z) - y, map.ground(x, z + 3) - y) / 3;
                if (slope > 0.62) return null;
                return tone.copy(tones.grass).lerp(tones.dry, Math.max(0, Math.min(1, (rough(x / 70 + 21, z / 70) - 0.42) * 2.4))).lerp(tones.wood, Math.max(0, Math.min(1, (rough(x / 120 + 40, z / 120 + 11) - 0.45) * 4)) * (y > 0.5 ? 0.85 : 0.3));
            }, map.ground);
        }
        // What moves in the open world: vehicles, water, grass, and the lamp of the aircraft at night
        function liveWorld() {
            const all = map.traffic(0), still = map.scene.cars.map(({ x, z, side, tint, kind = 'car' }) => ({ x, y: 0, z, tint, kind, heading: (side ? 0 : Math.PI / 2) + (tint % 2 ? Math.PI : 0) })), SEEN = FINE ? 360 : 220;
            const groups = Object.fromEntries([...new Set([...all, ...still].map(one => one.kind))].map(kind => [kind, details.fleet(space, kind, [...all, ...still].filter(one => one.kind === kind).length)]));
            for (const { mesh, paint } of Object.values(groups)) paint(0, 0);
            const beams = look.glow ? details.pools(space, all.length, '#fff0c8', 0.5) : null;
            let torch = null;
            if (look.stars) { torch = new THREE.SpotLight(0xf2f6ff, 1.5, 60, 0.62, 0.7, 1); space.add(torch, torch.target); }
            return { update: ({ x, y, z, heading, time: now }) => {
                const list = map.traffic(now);
                clock.value = now;
                // Only vehicles that are near enough to be made out
                for (const { mesh } of Object.values(groups)) mesh.count = 0;
                for (const one of [...list, ...still]) if (one.kind === 'train' || Math.abs(one.x - x) < SEEN && Math.abs(one.z - z) < SEEN) { const group = groups[one.kind], i = group.mesh.count++; group.put(i, one.x, one.y, one.z, one.heading); group.paint(i, one.tint); }
                for (const { mesh } of Object.values(groups)) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
                if (beams) { list.forEach((one, i) => { const far = one.kind === 'train' ? 0 : 7; beams.put(i, one.x + Math.sin(one.heading) * far, one.kind === 'train' ? -50 : 0.1, one.z + Math.cos(one.heading) * far, 5, 12, one.heading); }); beams.mesh.instanceMatrix.needsUpdate = true; }
                if (torch) { torch.position.set(x, y + 0.05, z); torch.target.position.set(x + Math.sin(heading) * 6, y - 1.1, z + Math.cos(heading) * 6); }
                water.material.normalMap.offset.set(now * 0.012 % 1, now * 0.007 % 1);
                grow?.(x, y, z);
            } };
        }

        // Containers and small silos on a meadow, with a farm road, woods and a village around it.
        function country() {
            for (let i = 0; i < 26; i++) { const turn = next() * TURN, far = 6 + next() * 70; patch(8 + next() * 16, 6 + next() * 12, i % 3 ? '#8d8a52' : '#4e5d33', Math.cos(turn) * far, Math.sin(turn) * far, next() * 3, 0.5, i); }
            // Flown and walked bare around the start
            patch(15, 12, '#8d7857', 0, -22, 0, 0.9, 3); patch(7, 34, '#8a7759', 1, -44, 0.05, 0.75, 5);
            lay(...sheet(7, 900, 'road'), 0, -96, Math.PI / 2);
            lay(new THREE.RingGeometry(map.field, map.field + 0.35, 128), paintOf('#efece0'), 0, 0);
            map.blocks.forEach(({ x, z, w, d, height }, i) => {
                const tint = ['#b5502f', '#2f6a8f', '#4d7a52', '#c79a35', '#8a8f94'][i % 5], along = w > d;
                if (FINE) yard.can({ x, z, w, d, height }, tint, i % 2 === 1);
                else add(boxOf(w, height, d, along ? 'container' : 'doors', { tint, ends: along ? 'doors' : 'container', top: 'container' }), x, height / 2, z);
                shadow(square(x, z, w, d), height); mark(x, height, z, 0.8);
            });
            map.pillars.forEach(({ x, z, radius, height }) => { add(tubeOf(radius, height, 'metal'), x, height / 2, z); shadow(round(x, z, radius), height); mark(x, height, z); fittings(x, z, radius, height, 0, 1.75); });
            for (const { x, z } of map.posts) yard.put('flange', x, 0, z, 0, '#ffffff', [0.3, 0.8, 0.3]);
            paddock();
            for (let i = 0; i < 620; i++) {
                const turn = next() * TURN, far = 92 + next() ** 1.4 * 170, x = Math.cos(turn) * far, z = Math.sin(turn) * far;
                if (Math.abs(z + 96) < 9 || Math.abs(z + 103) < 5 || Math.abs(turn - 0.9) < 0.22 && far < 150 || Math.abs(x) < 38 && z > 80 && z < 116) continue;
                plant(x, z); if (i % 3 === 0) bushes.push([x * 0.97, z * 0.97, 4 + next() * 3, 2 + next() * 1.6, next() * 3, 0.8 + next() * 0.3]);
            }
            for (let i = 0; i < 9; i++) { const turn = 0.72 + i % 5 * 0.09, far = 100 + Math.floor(i / 5) * 24 + next() * 8; house(Math.cos(turn) * far, Math.sin(turn) * far, 9 + next() * 4, 7, 2, ['#f4e6cf', '#e8d6bd', '#efe9e0', '#d9c3a8'][i % 4], turn + next()); }
            grassTufts(6500, () => { const turn = next() * TURN, far = Math.sqrt(next()) * 84; return [Math.cos(turn) * far, Math.sin(turn) * far]; });
        }
        // Behind the edge of the field: race tents, tables, vans, flags and a line of power poles along the road.
        function paddock() {
            patch(78, 30, '#8d7857', 0, 97, 0, 0.75, 7);
            const TINTS = ['#6a3fc0', '#e9e6dc', '#d8541f', '#2f6a8f'];
            [-26, -19.5, -13, 13, 19.5, 26].forEach((x, i) => {
                yard.put('tent', x, 0, 92, 0, TINTS[i % 4]); yard.put('table', x, 0, 91.2, 0); yard.put('table', x + 0.9, 0, 93.1, Math.PI / 2);
                for (const off of [-0.6, 0.35]) yard.put('chair', x + off, 0, 92.3, 2.9 + off, TINTS[(i + 2) % 4]);
                if (i % 2) yard.put('crate', x - 0.9, 0, 93, 0.2);
            });
            yard.put('generator', -32, 0, 93, 0.2, '#e0a92e'); yard.put('generator', 32.5, 0, 94, -0.1, '#e0a92e');
            for (const x of [-34, 34]) { yard.put('flood', x, 0, 88, Math.PI); yard.put('bin', x * 0.93, 0, 89.5, 0, '#3f5a4c'); }
            for (let i = 0; i < 22; i++) if (Math.abs(i - 10.5) > 2) yard.put('barrier', (i - 10.5) * 3.1, 0, 86.5, Math.PI / 2);
            for (let i = 0; i < 9; i++) yard.put('tyres', -5 + i * 0.86 + (i > 4 ? 3 : 0), 0, 86.6, i);
            for (let i = 0; i < 7; i++) yard.put('cone', -7 + i * 2.3, 0, 89 + i % 2 * 0.4, i);
            for (let i = 0; i < 30; i++) { const turn = i / 30 * TURN, x = Math.cos(turn) * 84.5, z = Math.sin(turn) * 84.5; if (Math.abs(z + 96) > 8 && z < 82) yard.put('flag', x, 0, z, -turn + 0.4, TINTS[i % 3 === 1 ? 1 : i % 3]); }
            parked('van', [[-24, 101, 0.1, 0], [-10, 102, -0.08, 1], [9, 101, Math.PI, 2], [27, 102, 0.05, 3]]); parked('car', [[-31, 101, 0.1, 1], [-17, 102, Math.PI, 0], [-4, 101.5, 0, 3], [2, 101, 0.1, 6], [16, 101.5, Math.PI, 5], [21, 102, 0, 2], [33, 101, 0.06, 4]]);
            lines(Array.from({ length: 13 }, (_, i) => [-240 + i * 40, -103]), Math.PI / 2);
        }
        function grassTufts(count, where) {
            if (FINE && ['open', 'far'].includes(map.name)) return;      // blades grow around the aircraft instead
            if (!FINE) count *= 0.4;      // phones and tablets draw less
            for (let i = 0; i < count; i++) {
                const [x, z] = where(), size = 0.16 + next() ** 2 * 0.36;
                if (Math.hypot(x - map.start.x, z - map.start.z) < 5 || map.blocks.some(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2)) continue;
                tufts.push([x, z, size * 1.4, size, next() * 3, 0.98 + next() * 0.3]);
            }
        }

        // An old factory yard at sunset.
        function works() {
            for (let i = 0; i < 16; i++) patch(5 + next() * 12, 4 + next() * 9, i % 2 ? '#3a393c' : '#7a6f62', (next() - 0.5) * 84, (next() - 0.5) * 84, next() * 3, 0.6, i);
            for (const x of [-34, -31, -28, 28, 31, 34]) lay(new THREE.PlaneGeometry(0.14, 6), paintOf('#d8d2c2'), x, -30);
            lay(new THREE.RingGeometry(map.field, map.field + 0.35, 96), paintOf('#d9b44a'), 0, 0);
            map.boxes.forEach(({ x, z, w, d, y, height }) => {
                add(boxOf(w, height - y, d, 'concrete', { tint: ['#ffffff', '#efe6da', '#e4e2de'][Math.abs(x) % 3] }), x, (y + height) / 2, z);
                if (y === 0) shadow(square(x, z, w, d), height);
            });
            graffiti();
            map.pillars.forEach(({ x, z, radius, height }) => {
                const pole = radius < 0.8;
                add(tubeOf(radius, height, pole ? 'concrete' : 'rust', { tint: pole ? '#d5cfc6' : '#ffffff', top: 'rust' }), x, height / 2, z);
                shadow(round(x, z, radius), height); if (!pole) mark(x, height, z);
                fittings(x, z, radius, pole ? 0.5 : height, 0, 1.6);
            });
            scrap();
            const hall = (x, z, w, d, h, turn, name = 'works', tint = '#ffffff') => { const mesh = add(boxOf(w, h, d, name, { tint, top: 'roof', topTint: '#ffffff' }), x, h / 2, z); mesh.rotation.y = turn; };
            hall(0, 74, 70, 20, 13.6, 0, 'brickworks', '#f2e4da'); hall(-66, 34, 44, 18, 10.2, Math.PI / 2 + 0.05, 'brickworks'); hall(70, 26, 56, 20, 17, Math.PI / 2, 'works', '#d9b9a2'); hall(-60, -40, 30, 16, 6.8, 0.6); hall(56, -56, 34, 18, 10.2, -0.7, 'brickworks', '#e8d2c6'); hall(-6, -76, 48, 16, 10.2, 0.04, 'works', '#cfd3d6');
            for (const [x, z, h, r] of [[-34, 84, 34, 1.8], [30, 92, 42, 2.2], [-78, 66, 26, 1.5]]) add(tubeOf(r, h, 'brick', { top: 'roof' }), x, h / 2, z);
            for (const [x, z] of [[-44, 62], [-52, 60], [44, -78]]) add(tubeOf(4, 11, 'rust', { top: 'rust' }), x, 5.5, z);
            for (let i = 0; i < 60; i++) { const turn = next() * TURN, far = 100 + next() * 60; plant(Math.cos(turn) * far, Math.sin(turn) * far); }
            for (let i = 0; i < 46; i++) { const turn = next() * TURN, far = 52 + next() * 5; bushes.push([Math.cos(turn) * far, Math.sin(turn) * far, 2 + next() * 2, 1 + next(), next() * 3, 0.8 + next() * 0.2]); }
            grassTufts(900, () => { const turn = next() * TURN, far = Math.sqrt(next()) * 52, cell = v => Math.round(v / 6) * 6 + (next() - 0.5) * 0.5; return [cell(Math.cos(turn) * far), Math.sin(turn) * far]; });
        }
        // Rain that stayed, and what an old factory leaves behind its fence
        function scrap() {
            for (const [x, z] of [[-5, -10], [14, -6], [-16, -2], [6, 24], [-20, 28], [26, 22]]) yard.put(x % 2 ? 'manhole' : 'drain', x, 0, z, x);
            if (FINE) {
                const wet = picture(512, 512, g => { const image = g.createImageData(512, 512); for (let j = 0, k = 0; j < 512; j++) for (let i = 0; i < 512; i++, k += 4) { const deep = noise(i / 2 + 40, j / 2 + 9) * 0.8 + noise(i * 2, j * 2) * 0.2; image.data.set([24, 23, 26, 255 * Math.max(0, Math.min(1, (0.37 - deep) * 11)) * 0.93], k); } g.putImageData(image, 0, 0); });
                wet.repeat.set(3, 3);
                lay(new THREE.PlaneGeometry(150, 150), matte({ map: wet, transparent: true, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.25 }), 0, 0);
            }
            const TINTS = ['#b5502f', '#2f6a8f', '#4d7a52', '#c79a35', '#8a8f94'], round2 = (turn, far) => [Math.sin(turn) * far, Math.cos(turn) * far];
            [[-0.75, 54], [-0.62, 55], [0.66, 55], [1.9, 55], [-1.75, 54], [2.6, 56], [-2.5, 55]].forEach(([turn, far], i) => { const [x, z] = round2(turn, far), can = { x, z, w: i % 2 ? 6.1 : 2.44, d: i % 2 ? 2.44 : 6.1, height: 2.6 }; yard.can(can, TINTS[i % 5], i % 3 === 0); if (i % 3 === 1) yard.can({ ...can, y: 2.6, height: 5.2 }, TINTS[(i + 2) % 5]); shadow(square(x, z, can.w, can.d), can.height); });
            for (let i = 0; i < 40; i++) { const turn = -0.42 + i * 0.022; if (Math.abs(turn) < 0.05) continue; const [x, z] = round2(turn, 50.5); if (i % 3 === 0) yard.put('barrier', x, 0, z, turn + Math.PI / 2); }
            for (let i = 0; i < 26; i++) {      // small heaps: drums, pallets, crates and tyres
                const turn = i / 26 * TURN + next() * 0.12, [x, z] = round2(turn, 50.5 + next() * 3), kind = ['drum', 'pallets', 'crate', 'tyres', 'dumpster'][i % 5];
                yard.put(kind, x, 0, z, next() * 6, TINTS[i % 5]);
                if (i % 5 < 4) for (let k = 0; k < 3; k++) yard.put(kind, x + (next() - 0.5) * 3.6, 0, z + (next() - 0.5) * 3, next() * 6, TINTS[(i + k) % 5], 0.96 + next() * 0.08);
            }
            for (const turn of [0.5, -0.5, 2.3, -2.3]) { const [x, z] = round2(turn, 51); yard.put('flood', x, 0, z, turn + Math.PI); }
            yard.put('generator', -8, 0, 53, 0.1, '#e0a92e');
            // On the hall behind: roof machines, boxes and lights on the wall
            for (let i = 0; i < 8; i++) { yard.put(i % 3 ? 'vent' : 'cooler', -29 + i * 8.2, 13.6, 68 + i % 2 * 5, i, '#ffffff', 1.5); if (i % 2) yard.put('panel', -31 + i * 8, 1.5, 64, Math.PI); yard.put('lampbox', -27 + i * 8, 4.2, 64, Math.PI, '#ffffff', 1.4); yard.put('pipe', -34.4 + i * 9.8, 0, 64, Math.PI, '#ffffff', [2, 13.6, 2]); }
        }
        // Sprayed words, on both sides of the walls
        function graffiti() {
            const art = seed => matte({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: picture(256, 160, g => {
                const spray = random(seed), word = ['FPV', 'ROTOR', 'FLIP', 'GAP', 'R/C'][seed % 5], colors = [['#d2ff38', '#5a34b0'], ['#ff9a55', '#1f4468'], ['#7fdbe6', '#8d2a55']][seed % 3];
                g.translate(128, 76); g.rotate(-0.07); g.transform(1, 0, -0.18, 1, 0, 0);
                g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
                g.font = `900 ${word.length > 4 ? 74 : 92}px Impact, "Arial Black", sans-serif`;
                g.strokeStyle = '#17151c'; g.lineWidth = 20; g.strokeText(word, 4, 4, 210);
                g.strokeStyle = colors[1]; g.lineWidth = 14; g.strokeText(word, 0, 0, 210);
                const fade = g.createLinearGradient(0, -40, 0, 40); fade.addColorStop(0, '#f6f3ea'); fade.addColorStop(0.45, colors[0]); fade.addColorStop(1, colors[0]);
                g.fillStyle = fade; g.fillText(word, 0, 0, 210);
                g.setTransform(1, 0, 0, 1, 0, 0);
                g.fillStyle = colors[1]; for (let i = 0; i < 7; i++) g.fillRect(44 + spray() * 165, 112, 2.5, 10 + spray() * 34);
                for (let i = 0; i < 80; i++) { g.globalAlpha = 0.45; g.beginPath(); g.arc(spray() * 256, spray() * 160, 0.8 + spray() * 1.6, 0, TURN); g.fill(); }
            }) });
            map.boxes.filter(box => box.y === 0 && box.height > 2.5).forEach((box, i) => {
                const side = box.d > box.w, length = Math.max(box.w, box.d), w = Math.min(2.5, length * 0.85), thick = Math.min(box.w, box.d) / 2 + 0.012, one = art(i);
                for (const face of [1, -1]) {
                    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.62), one);
                    mesh.rotation.y = (side ? Math.PI / 2 : 0) + (face < 0 ? Math.PI : 0);
                    add(mesh, box.x + (side ? thick * face : 0), 1.15, box.z + (side ? 0 : thick * face));
                }
            });
        }

        // A road through a valley: houses, silos and chimneys, with fields and woods beside them.
        function valley() {
            for (let i = 0; i < 64; i++) {
                const side = i % 2 ? 1 : -1, x = side * (125 + i % 4 * 62), z = -160 + Math.floor(i / 8) * 150 + (i % 8) * 4;
                lay(...sheet(58, 140, 'grass', ['#d9c98a', '#b6c47c', '#8f9e63', '#c8a878'][(i * 7 + (i >> 3)) % 4]), x, z);
            }
            for (let i = 0; i < 60; i++) patch(12 + next() * 18, 10 + next() * 16, i % 3 ? '#8f8c54' : '#516136', (next() - 0.5) * 150, -40 + i * 15, next() * 3, 0.55, i);
            lay(...sheet(8, 1700, 'road'), 0, 400);
            for (const z of [118, 306, 498, 694]) lay(...sheet(6, 420, 'road', '#d7d2c8'), 0, z, Math.PI / 2);
            for (const { x, z } of [map.start, ...map.pads]) lay(...sheet(9, 9, 'concrete'), x, z);
            map.blocks.forEach(({ x, z, w, d, height }, i) => {
                const tint = ['#f4e4cb', '#e9d3b8', '#eeeae2', '#cfd8dc', '#dfb99a'][i % 5];
                add(boxOf(w, height, d, i % 4 === 3 ? 'works' : 'plaster', { tint, top: 'roof', topTint: '#ffffff' }), x, height / 2, z);
                shadow(square(x, z, w, d), height); mark(x, height, z, 0.8);
                if (FINE) for (const s of [-1, 1]) { yard.put('pipe', x + s * (w / 2 - 0.2), 0, z + d / 2, 0, '#ffffff', [1, height, 1]); yard.put('lampbox', x, Math.min(2.5, height - 0.3), z + s * d / 2, s < 0 ? Math.PI : 0); }
            });
            towers();
            for (const s of [-1, 1]) lines(Array.from({ length: 24 }, (_, i) => [s * 81, -60 + i * 42]), 0);
            for (let i = 0; i < 26; i++) yard.put(i % 3 ? 'drain' : 'manhole', i % 3 ? 3.6 : 1.4, 0.004, 14 + i * 32, i % 3 ? Math.PI / 2 : 0);
            for (const s of [-1, 1]) for (let i = 0; i < 12; i++) yard.put('barrier', s * 4 * (0.2 + i % 6 * 0.62), 0, i < 6 ? 868 : -53, Math.PI / 2);
            for (let i = 0; i < 1000; i++) {
                const side = next() < 0.5 ? -1 : 1, x = side * (88 + next() ** 1.7 * 190), z = -110 + next() * 1100;
                if ([118, 306, 498, 694].some(road => Math.abs(road - z) < 8)) continue;
                plant(x, z, 0.95); if (i % 4 === 0) bushes.push([side * (86 + next() * 5), z, 4 + next() * 3, 2 + next() * 1.4, next() * 3, 0.8 + next() * 0.3]);
            }
            for (let i = 0; i < 70; i++) plant((next() - 0.5) * 220, (i % 2 ? -88 - next() * 60 : 905 + next() * 90));
            for (let i = 0; i < 36; i++) { const side = i % 2 ? 1 : -1; house(side * (94 + next() * 16), 100 + Math.floor(i / 2) * 41 + next() * 8, 9 + next() * 5, 7 + next() * 2, 1 + i % 3, ['#f4e6cf', '#e8d6bd', '#efe9e0', '#d9c3a8', '#cdd6d8'][i % 5], next() * 3); }
            grassTufts(7000, () => { const side = next() < 0.5 ? -1 : 1; return [side * (5 + next() * 60), -20 + next() ** 1.3 * 820]; });
        }

        // Water towers on legs, chimneys, grain silos and storage tanks, each as big as what can be hit.
        function towers() {
            const legs = [], hoops = [], ladders = [];
            const hoop = (x, y, z, radius, high, color) => hoops.push([x, y, z, radius, high, color]);
            map.pillars.forEach(({ x, z, radius, height, y = 0, kind }, i) => {
                if (kind === 'leg') { legs.push([x, height / 2, z, radius, height, '#8b9298']); shadow(round(x, z, radius), height); return; }
                const tube = (side, options) => add(tubeOf(radius, height - y, side, options), x, (y + height) / 2, z), pick = (...list) => list[Math.floor(z / 18) % list.length];
                if (kind === 'water') {
                    const paint = pick('#cfe0e6', '#e6dcc8', '#b9cbb8');
                    tube('steel', { tint: paint, top: 'steel' });
                    hoop(x, y + 0.12, z, radius + 0.05, 0.24, '#5d656c'); hoop(x, height - 0.1, z, radius + 0.04, 0.2, '#5d656c');
                    hoop(x, (y + height) / 2, z, radius + 0.012, radius * 0.4, pick('#a8432f', '#2f6a8f', '#3f6b4a'));
                } else if (kind === 'chimney') {
                    const striped = i % 2, step = height / 7;
                    tube(striped ? 'concrete' : 'brick', { top: 'soot' });
                    if (striped) for (const n of [6, 4]) hoop(x, step * (n + 0.5), z, radius + 0.012, step, '#b23a2c');
                    else for (const at of [height - 0.25, height - 1.5, height * 0.5]) hoop(x, at, z, radius + 0.05, at > height - 1 ? 0.5 : 0.18, at > height - 1 ? '#8e877c' : '#4c4a49');
                    hoop(x, 0.3, z, radius + 0.06, 0.6, '#8e877c');
                } else if (kind === 'tank') {
                    tube('steel', { tint: pick('#e9e7df', '#d9e0e2'), top: 'steel' });
                    hoop(x, height - 0.15, z, radius + 0.05, 0.14, '#6d747a'); hoop(x, height * 0.62, z, radius + 0.012, 0.5, pick('#c98a2c', '#3c7a86')); hoop(x, 0.2, z, radius + 0.06, 0.4, '#8e877c');
                } else {
                    tube('metal', { top: 'metal' });
                    for (let at = 1.5; at < height; at += 2.4) hoop(x, at, z, radius + 0.03, 0.1, '#6d747a');
                    hoop(x, 0.25, z, radius + 0.06, 0.5, '#8e877c');
                }
                if (kind !== 'chimney') fittings(x, z, radius, height, y, kind === 'water' ? 1.3 : 3);
                ladders.push([x, (kind === 'water' ? y + height : height) / 2, z - radius - 0.07, 0.5, kind === 'water' ? height - y : height]);
                if (y) shadow(round(x, z, radius), height, 0.03, y); else shadow(round(x, z, radius), height);
                mark(x, height, z);
            });
            const many = (geometry, coat, list, size) => {
                const mesh = new THREE.InstancedMesh(geometry, coat, list.length), at = new THREE.Object3D();
                list.forEach((one, i) => { at.position.set(one[0], one[1], one[2]); at.scale.set(...size(one)); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); if (one[5]) mesh.setColorAt(i, linear(one[5])); });
                mesh.frustumCulled = false; mesh.receiveShadow = true;
                space.add(mesh);
            };
            many(new THREE.CylinderGeometry(1, 1, 1, 10), matte(), legs, one => [one[3], one[4], one[3]]);
            many(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), matte(), hoops, one => [one[3], one[4], one[3]]);
            // Rungs are part of the picture; a ladder is one flat sheet close to the wall.
            const rungs = new THREE.PlaneGeometry(1, 1), uv = rungs.attributes.uv;
            for (let i = 0; i < 4; i++) uv.setY(i, uv.getY(i) * 24);
            many(rungs, matte({ side: THREE.DoubleSide, alphaTest: 0.4, map: picture(64, 64, g => {
                g.fillStyle = 'rgba(70,76,82,.1)'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#6b737a'; g.fillRect(4, 0, 8, 64); g.fillRect(52, 0, 8, 64); g.fillRect(4, 26, 56, 9);
            }) }), ladders, one => [one[3], one[4], 1]);
        }

        // A concrete ball court between houses.
        function court() {
            lay(...sheet(9, 200, 'road'), 0, -48, Math.PI / 2); lay(...sheet(9, 200, 'road'), -48, 0);
            const edge = 25, posts = paintOf('#7e858a');
            for (const [x, z, turn] of [[0, -edge, 0], [0, edge, 0], [-edge, 0, Math.PI / 2], [edge, 0, Math.PI / 2]]) {
                const [geometry] = sheet(edge * 2, 4, 'fence'), net = add(new THREE.Mesh(geometry, material('fence')), x, 2, z); net.rotation.y = turn;
                for (const y of [0.05, 4]) { const bar = add(new THREE.Mesh(new THREE.BoxGeometry(edge * 2, 0.07, 0.07), posts), x, y, z); bar.rotation.y = turn; }
                for (let i = -5; i <= 5; i++) add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 8), posts), x + (turn ? 0 : i * 5), 2, z + (turn ? i * 5 : 0));
            }
            map.blocks.forEach(({ x, z, w, d, height }) => { add(boxOf(w, height, d, 'brick', { top: 'concrete' }), x, height / 2, z); shadow(square(x, z, w, d), height, 0.05); mark(x, height, z, 0.8); });
            map.pillars.forEach(({ x, z, radius, height }) => { add(tubeOf(radius, height, 'concrete', { top: 'concrete' }), x, height / 2, z); shadow(round(x, z, radius), height, 0.05); mark(x, height, z, Math.min(0.72, radius * 0.8)); });
            sidelines();
            const tints = ['#f0dfc6', '#d9b79b', '#e7e4dd', '#c4d0d6', '#e5c9a4', '#d6d9cc'];
            for (let i = 0; i < 44; i++) {
                const ring = i < 20 ? 0 : 1, n = ring ? i - 20 : i, side = n % 4, along = (Math.floor(n / 4) - (ring ? 2.5 : 2)) * (ring ? 22 : 17), far = ring ? 84 : 60, floors = (ring ? 5 : 2) + Math.floor(next() * (ring ? 6 : 4));
                const [x, z] = [[along, far], [far, along], [along, -far], [-far, along]][side], w = 13 + next() * 3;
                if (ring) add(boxOf(w + 4, floors * 3.4, w, 'works', { tint: tints[i % 6], top: 'roof', topTint: '#ffffff' }), x, floors * 1.7, z), [[-4, -3], [3, 2], [5, -4], [-3, 4]].forEach(([a, b], k) => yard.put(k % 2 ? 'cooler' : 'vent', x + a, floors * 3.4, z + b, k, '#ffffff', 1.4));
                else house(x, z, w, 12, floors, tints[i % 6], side * Math.PI / 2, floors < 4);
            }
            for (let i = 0; i < 40; i++) { const side = i % 4, along = (Math.floor(i / 4) - 4.5) * 9 + next() * 3, far = 33 + next() * 5, [x, z] = [[along, far], [far, along], [along, -far], [-far, along]][side]; plant(x, z, 0.62); }
        }

        // Beside the court: hoops, benches, bins, bicycles, lamps, and cars in the streets around it
        function sidelines() {
            const TINTS = ['#a82a1c', '#1f4f77', '#d8a02c', '#3d5a45', '#e8e6df'];
            yard.put('hoop', 0, 0, -22.4, 0); yard.put('hoop', 0, 0, 22.4, Math.PI);
            for (const s of [-1, 1]) {
                for (const z of [-14, -9, 7, 12]) yard.put('bench', s * 23.6, 0, z, -s * Math.PI / 2);
                for (const x of [-16, -8, 8, 16]) yard.put('bench', x, 0, s * 23.6, s > 0 ? Math.PI : 0);
                for (const z of [-11.5, 9.5]) yard.put('bin', s * 23.7, 0, z, 0, '#3f5a4c');
                for (const z of [-1, 1]) yard.put('flood', s * 24.2, 0, z * 24.2, Math.atan2(-s, -z));
            }
            for (const x of [-20.5, 20.5]) { yard.put('rack', x, 0, 23.4, 0); for (const [k, off] of [-0.82, -0.27, 0.27, 0.82].entries()) if ((k + (x > 0)) % 3) yard.put('bike', x + off, 0, 23.4, k % 2 ? 0 : Math.PI, TINTS[(k + (x > 0 ? 2 : 0)) % 5]); }
            for (let i = 0; i < 14; i++) yard.put('bollard', -39 + i * 6, 0, -42.6, 0, '#33383c');
            for (let i = 0; i < 6; i++) { yard.put('manhole', -30 + i * 14, 0.004, -46.5); yard.put('drain', -26 + i * 13, 0.004, -43.8); }
            parked('car', [[-30, -44.8, 1.57, 0], [-18, -44.8, 1.57, 1], [-6, -44.7, 1.57, 3], [7, -44.8, 1.57, 5], [24, -44.8, 1.57, 6], [36, -44.8, 1.57, 2], [-14, -51.2, -1.57, 4], [12, -51.2, -1.57, 7], [-44.8, -20, 0, 2], [-44.8, -8, 0, 6], [-44.8, 12, 0, 0], [-44.8, 26, 0, 1], [-51.2, 3, Math.PI, 3]]);
            parked('van', [[-24, -51.2, -1.57, 1], [30, -51.2, -1.57, 2], [-51.2, 18, Math.PI, 0]]);
        }

        // Three rooms of a home.
        function home() {
            const floor = lay(...sheet(24, 24, 'boards'), 0, 0), top = map.ceiling;
            floor.receiveShadow = true;
            const names = ['wall', 'wood', 'card', 'cloth', 'books', 'wood'], small = box => box.height - box.y < 0.6;
            for (const box of map.boxes) {
                const { x, z, w, d, y, height, look: kind } = box, h = height - y, name = kind === 4 && small(box) ? 'wood' : names[kind];
                // The rooms differ in the colour of their walls only at the dividers.
                add(boxOf(w, h, d, name, { ends: kind === 4 ? 'wood' : name, top: kind === 4 ? 'wood' : name, tint: kind === 5 ? '#b08a6c' : '#ffffff' }), x, (y + height) / 2, z);
                if (y === 0 && kind) { const rim = lay(new THREE.PlaneGeometry(w + 0.5, d + 0.5), new THREE.MeshBasicMaterial({ map: soft(), transparent: true, color: 0x000000, opacity: 0.55 }), x, z); rim.receiveShadow = false; }
                if (kind || y) continue;
                const board = add(boxOf(w + 0.03, 0.1, d + 0.03, 'wall', { tint: '#ffffff' }), x, 0.05, z); board.material = paintOf('#f6f3ec');
            }
            const roof = new THREE.Mesh(new THREE.PlaneGeometry(19, 13), paintOf('#f4f1ea'));
            roof.rotation.x = Math.PI / 2; add(roof, 0, top, 0);
            for (const x of [-6, 0, 6]) {
                const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 28), new THREE.MeshBasicMaterial({ color: 0xfff6e2, toneMapped: false }));
                add(lamp, x, top - 0.03, 0);
                const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 8, 32), paintOf('#8d8a84')); rim.rotation.x = Math.PI / 2; add(rim, x, top - 0.03, 0);
            }
            // Door frames
            const frame = paintOf('#f3efe6');
            for (const x of [-3, 3]) for (const z of [-4, 4]) {
                for (const side of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.05), frame), x, 1.1, z + side * 0.72);
                add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 1.5), frame), x, 2.23, z);
            }
            // Windows with a garden outside, and the light they throw on the floor
            const view = new THREE.MeshBasicMaterial({ toneMapped: false, map: picture(256, 224, g => {
                const spray = random(31), sky = g.createLinearGradient(0, 0, 0, 150); sky.addColorStop(0, '#8fbce0'); sky.addColorStop(1, '#e4eef0');
                g.fillStyle = sky; g.fillRect(0, 0, 256, 224);
                for (let i = 0; i < 900; i++) { const t = spray(); g.fillStyle = `rgb(${70 + t * 90},${100 + t * 80},${54 + t * 40})`; g.beginPath(); g.arc(spray() * 256, 128 + spray() * 60 - Math.sin(i) * 26, 3 + spray() * 7, 0, TURN); g.fill(); }
                g.fillStyle = '#8ea25a'; g.fillRect(0, 186, 256, 38);
                g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, 256, 10); g.fillRect(0, 214, 256, 10); g.fillRect(0, 0, 10, 224); g.fillRect(246, 0, 10, 224); g.fillRect(123, 0, 10, 224); g.fillRect(0, 78, 256, 7);
            }) });
            const light = new THREE.MeshBasicMaterial({ color: 0xffe9bd, transparent: true, opacity: 0.4, depthWrite: false, map: soft() });
            const WINDOWS = [[-6, 5.985, Math.PI], [0, 5.985, Math.PI], [6, 5.985, Math.PI], [0, -5.985, 0], [8.985, -2.6, -Math.PI / 2], [-8.985, 2.6, Math.PI / 2]];
            for (const [x, z, turn] of WINDOWS) {
                const pane = add(new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.4), view), x, 1.75, z); pane.rotation.y = turn;
                const sill = add(new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.05, 0.1), frame), x, 1.03, z); sill.rotation.y = turn;
                yard.put('radiator', x, 0.02, z, turn);
                if (Math.abs(z) > 5) lay(new THREE.PlaneGeometry(1.9, 2.4), light, x - 0.5, z - Math.sign(z) * 1.9, 0.14);
            }
            for (const [x, z, turn] of [[-0.55, -4.9, 0.2], [0.6, -3.1, 1.7]]) yard.put('books', x, 1.4, z, turn);
            for (const [x, z] of [[0.5, -4.6], [-0.45, -3.6]]) yard.put('plate', x, 1.4, z, x);
            yard.put('books', -8.45, 0.7, 5.35, 0.5);
            // Curtains hang close to the wall, beside each window.
            const fold = new THREE.PlaneGeometry(0.44, 2.5, 22, 1), wave = fold.attributes.position;
            for (let i = 0; i < wave.count; i++) wave.setZ(i, Math.sin(wave.getX(i) * 62) * 0.022);
            fold.computeVertexNormals();
            const linen = paintOf('#c9bfa9', { side: THREE.DoubleSide }), green = paintOf('#7f9484', { side: THREE.DoubleSide }), rail = paintOf('#4d443c');
            for (const [x, z, turn] of WINDOWS) {
                const group = new THREE.Group();
                for (const side of [-1, 1]) { const cloth = new THREE.Mesh(fold, Math.abs(x) > 5 ? green : linen); cloth.position.set(side * 1.07, 1.33, 0.045); group.add(cloth); }
                const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.75, 8), rail); rod.rotation.z = Math.PI / 2; rod.position.set(0, 2.6, 0.045); group.add(rod);
                group.rotation.y = turn; add(group, x, 0, z);
            }
            // Flat pictures on walls and furniture: size, place, turn to the side, lying or not
            const flat = (w, h, draw, x, y, z, turn = 0, lying = false) => {
                const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), matte({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: picture(256, Math.round(256 * h / w / 4) * 4, draw) }));
                if (lying) mesh.rotation.x = -Math.PI / 2; else mesh.rotation.y = turn;
                return add(mesh, x, y, z);
            };
            // One coloured wall in each outer room
            for (const [side, tint] of [[-1, '#a9b8a4'], [1, '#d3a98c']]) {
                const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, top), material('wall', tint)); wall.rotation.y = -side * Math.PI / 2;
                add(wall, side * 8.995, top / 2, 0);
            }
            // Sofa: three cushions on the seat and on the back, and a blanket over the back
            const cushions = count => g => {
                const { width: w, height: h } = g.canvas; grain(g, '#5c7183', '#677e90', { speck: 18 });
                for (let i = 0; i < count; i++) {
                    const x = i * w / count, puff = g.createRadialGradient(x + w / count / 2, h / 2, 4, x + w / count / 2, h / 2, w / count * 0.72);
                    puff.addColorStop(0, 'rgba(255,255,255,.05)'); puff.addColorStop(0.6, 'rgba(255,255,255,.02)'); puff.addColorStop(1, 'rgba(14,22,32,.42)');
                    g.fillStyle = puff; g.fillRect(x, 0, w / count, h);
                    g.strokeStyle = 'rgba(18,26,36,.7)'; g.lineWidth = 3; g.strokeRect(x, 0, w / count, h);
                }
            };
            flat(2.2, 1, cushions(3), 0, 0.553, 4, 0, true);
            flat(2.2, 0.4, cushions(3), 0, 0.75, 4.497, Math.PI);
            flat(2.2, 0.3, cushions(3), 0, 0.38, 3.497, Math.PI);
            const throwOver = add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.3), matte({ map: picture(128, 128, g => {
                grain(g, '#c79a55', '#d6ad69', { speck: 24 }); g.fillStyle = '#f0e4c8'; for (const y of [14, 26, 92, 104]) g.fillRect(0, y, 128, 6); g.fillStyle = '#8d4a35'; g.fillRect(0, 58, 128, 10);
            }) })), 0.6, 0.752, 4.62); throwOver.castShadow = false;
            // Television, clock, table runner, drawers and a switch at each door
            const screen = add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 1.5), paintOf('#17181b')), 2.88, 1.5, 0); screen.receiveShadow = false;
            flat(1.44, 0.8, g => {
                const { width: w, height: h } = g.canvas, glow = g.createLinearGradient(0, 0, w, h); glow.addColorStop(0, '#39424c'); glow.addColorStop(0.42, '#14171b'); glow.addColorStop(1, '#22282f');
                g.fillStyle = glow; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.42, 0); g.lineTo(w * 0.2, h); g.lineTo(0, h); g.lineTo(0, h * 0.4); g.fill();
            }, 2.858, 1.5, 0, -Math.PI / 2);
            const clock = add(new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), matte({ map: picture(128, 128, g => {
                g.fillStyle = '#2f2a26'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#f5f1e8'; g.beginPath(); g.arc(64, 64, 55, 0, TURN); g.fill();
                g.strokeStyle = '#2f2a26'; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const t = i / 12 * TURN; g.lineWidth = i % 3 ? 2 : 5; g.beginPath(); g.moveTo(64 + Math.cos(t) * 44, 64 + Math.sin(t) * 44); g.lineTo(64 + Math.cos(t) * 50, 64 + Math.sin(t) * 50); g.stroke(); }
                for (const [t, long, thick] of [[-2.6, 24, 6], [-0.55, 38, 4]]) { g.lineWidth = thick; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(t) * long, 64 + Math.sin(t) * long); g.stroke(); }
            }) })), -2.89, 1.95, 0); clock.rotation.y = Math.PI / 2;
            flat(0.5, 2.3, g => { grain(g, '#d9cdb4', '#e8dec8', { speck: 16 }); g.fillStyle = '#7f9484'; const { width: w, height: h } = g.canvas; for (const y of [30, 50, h - 56, h - 36]) g.fillRect(0, y, w, 8); }, 0, 1.404, -4, 0, true);
            flat(1.06, 0.62, g => {
                const { width: w, height: h } = g.canvas; plank(g, 0, 0, w, h, '#8a5d38', random(27), 20);
                for (const y of [6, h / 2 + 3]) { g.strokeStyle = 'rgba(34,18,8,.8)'; g.lineWidth = 4; g.strokeRect(8, y, w - 16, h / 2 - 10); g.fillStyle = '#d5c08a'; g.fillRect(w / 2 - 22, y + h / 4 - 8, 44, 7); }
            }, -8.3, 0.35, 4.647, Math.PI);
            for (const [x, turn] of [[-3.104, -Math.PI / 2], [2.896, -Math.PI / 2], [-2.896, Math.PI / 2], [3.104, Math.PI / 2]]) flat(0.09, 0.13, g => { g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, 256, 400); g.strokeStyle = '#b9b4a8'; g.lineWidth = 14; g.strokeRect(0, 0, g.canvas.width, g.canvas.height); g.strokeRect(80, 110, 96, 150); }, x, 1.15, -3.05, turn);
            // Round rugs in the outer rooms
            for (const [x, z, a, b] of [[-6.1, 3, '#71876f', '#8a9f86'], [6.1, 3, '#b98a62', '#cba077']]) lay(new THREE.CircleGeometry(1.15, 48), matte({ map: picture(256, 256, g => {
                grain(g, a, b, { speck: 26 }); g.strokeStyle = '#efe5cfcc'; for (const [size, thick] of [[118, 9], [92, 3], [54, 5]]) { g.lineWidth = thick; g.beginPath(); g.arc(128, 128, size, 0, TURN); g.stroke(); }
            }) }), x, z);
            // Pictures and a rug
            [['#c98a5a', '#2f4f5e'], ['#8da08a', '#e0c38a']].forEach(([a, b], i) => {
                const art = matte({ map: picture(128, 96, g => { g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 128, 96); g.fillStyle = a; g.fillRect(14, 14, 100, 68); g.fillStyle = b; g.beginPath(); g.arc(50 + i * 26, 60, 24, 0, TURN); g.fill(); g.strokeStyle = '#2d2620'; g.lineWidth = 7; g.strokeRect(0, 0, 128, 96); }) });
                const mesh = add(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.68), art), i ? 5.2 : -5.2, 1.75, -5.985); mesh.rotation.y = 0;
            });
            lay(new THREE.PlaneGeometry(3.4, 2.2), matte({ map: picture(256, 160, g => {
                grain(g, '#8a4c40', '#a3604e', { speck: 26 }); g.strokeStyle = '#e4d3b4'; g.lineWidth = 6; g.strokeRect(12, 12, 232, 136); g.lineWidth = 2; g.strokeRect(24, 24, 208, 112);
                for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(48 + i * 40, 60); g.lineTo(66 + i * 40, 80); g.lineTo(48 + i * 40, 100); g.lineTo(30 + i * 40, 80); g.closePath(); g.stroke(); }
            }) }), 0, 1.6);
        }
    }
    // Round soft spot, and small waves for the water
    const blob = () => picture(64, 64, g => { const fade = g.createRadialGradient(32, 32, 4, 32, 32, 31); fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.55, 'rgba(255,255,255,.75)'); fade.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = fade; g.fillRect(0, 0, 64, 64); });
    function ripples() {
        const map = picture(256, 256, g => {
            const image = g.createImageData(256, 256), wave = (x, y) => noise(x * 2, y * 4) + noise(x * 5, y * 7 + 30) * 0.4;
            for (let j = 0, k = 0; j < 256; j++) for (let i = 0; i < 256; i++, k += 4) image.data.set([128 + (wave(i, j) - wave(i + 1, j)) * 260, 128 + (wave(i, j) - wave(i, j + 1)) * 260, 235, 255], k);
            g.putImageData(image, 0, 0);
        });
        map.encoding = THREE.LinearEncoding; map.repeat.set(130, 130);
        return map;
    }

    // The land from above, for the small map: x to the right and z down.
    function plan(map) {
        const { heights, N, EDGE, CELL, trees, roads, streets, fields, cars } = map.scene, size = 1000, canvas = document.createElement('canvas'), k = size / (EDGE * 2);
        canvas.width = canvas.height = size;
        const g = canvas.getContext('2d'), small = document.createElement('canvas'); small.width = small.height = N;
        const s = small.getContext('2d'), image = s.createImageData(N, N);
        for (let n = 0; n < N * N; n++) {
            const y = heights[n], light = 1 + Math.max(-0.3, Math.min(0.3, (y - (heights[n + 1] ?? y)) / CELL * 0.5)), color = y < map.water ? [70, 122, 150] : y < -1 ? [176, 162, 124] : [104 + y * 0.6, 122 + y * 0.35, 78 + y * 0.6];
            image.data.set([color[0] * light, color[1] * light, color[2] * light, 255], n * 4);
        }
        s.putImageData(image, 0, 0);
        g.drawImage(small, 0, 0, size, size);
        g.translate(size / 2, size / 2); g.scale(k, k);
        const rect = (x, z, w, d, color) => { g.fillStyle = color; g.fillRect(x - w / 2, z - d / 2, w, d); };
        rect(-305, 265, 362, 362, '#8d8a84'); rect(545, 245, 300, 350, '#7b7872');
        for (const { x, z, w, d, kind } of fields) rect(x, z, w, d, ['#b7a35c', '#7f9850', '#a08a62', '#8fa85a', '#bcab68'][kind]);
        g.fillStyle = '#46582f'; for (const { x, z, high } of trees) { g.beginPath(); g.arc(x, z, high * 0.42, 0, TURN); g.fill(); }
        for (const { x, z, long, side } of [...roads, ...streets]) rect(x, z, side ? 10 : long, side ? long : 10, '#e6dfcd');
        for (const { x, z, w, d, kind } of map.boxes) if (kind !== 'car' && Math.max(w, d) > 4.2 && Math.min(w, d) > 0.3) rect(x, z, Math.max(w, 2), Math.max(d, 2), kind === 'red' ? '#c2402c' : kind === 'house' ? '#a55a45' : '#4b4658');
        for (const { x, z, radius, kind } of map.pillars) if (radius > 1.5 && kind !== 'tree') { g.fillStyle = '#4b4658'; g.beginPath(); g.arc(x, z, radius, 0, TURN); g.fill(); }
        return canvas;
    }

    let blur = null;
    const soft = () => blur ??= picture(64, 64, g => {
        const image = g.createImageData(64, 64);
        for (let j = 0, k = 0; j < 64; j++) for (let i = 0; i < 64; i++, k += 4) {
            const rim = Math.min(i, j, 63 - i, 63 - j) / 12;
            image.data.set([255, 255, 255, 255 * Math.min(1, rim)], k);
        }
        g.putImageData(image, 0, 0);
    });

    // The clean floor of the paint game: worn concrete with the lines of a ball court.
    function courtFloor(g) {
        const { width: size } = g.canvas, next = random(41);
        grain(g, '#8f8c85', '#a19d95', { speck: 12, step: 0.25 });
        cracks(g, 9, '#7c797366', next);
        g.strokeStyle = '#77747088'; g.lineWidth = 2;
        for (let i = 0; i <= 9; i++) { const at = i * size / 9; g.beginPath(); g.moveTo(at, 0); g.lineTo(at, size); g.moveTo(0, at); g.lineTo(size, at); g.stroke(); }
        g.strokeStyle = '#f1eee4bb'; g.lineWidth = 5;
        const pad = size * 0.08, mid = size / 2;
        g.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
        g.beginPath(); g.moveTo(pad, mid); g.lineTo(size - pad, mid); g.moveTo(mid + 100, mid); g.arc(mid, mid, 100, 0, TURN); g.stroke();
        for (const y of [pad, size - pad * 3.2]) g.strokeRect(mid - 130, y, 260, pad * 2.2);
    }

    // Keeps the shadow picture around the aircraft, moved in whole dots so that edges do not swim.
    let across, along, aim;
    function followSun({ sun, light }, x, y, z) {
        aim ??= (across = new THREE.Vector3(), along = new THREE.Vector3(), new THREE.Vector3());
        Object.assign(centre.value, { x, y, z });
        aim.set(x, y, z);
        if (light.wideShadow) {
            across.set(0, 1, 0).cross(light.from).normalize(); along.crossVectors(light.from, across);
            const a = aim.dot(across), b = aim.dot(along);
            aim.addScaledVector(across, Math.round(a / light.step) * light.step - a).addScaledVector(along, Math.round(b / light.step) * light.step - b);
        }
        sun.target.position.copy(aim);
        sun.position.copy(aim).addScaledVector(light.from, light.wideShadow ? 220 : 16);
    }

    // Frees what was made for one time of the day only.
    function drop({ scene: space, dome }) {
        space.traverse(mesh => { if (mesh.userData.mine) mesh.geometry.dispose(); if (mesh.isInstancedMesh) mesh.dispose(); if (mesh.isLight) mesh.shadow?.map?.dispose(); });
        dome.material.dispose(); dome.geometry.dispose();
    }

    return { dress, drop, courtFloor, plan, followSun };
})();
