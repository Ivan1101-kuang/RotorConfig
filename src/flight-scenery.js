// ===== TEST FLIGHT: SURROUNDINGS =====
// What the fields look like. Sizes and rules stay in flight-maps.js: everything solid there is
// dressed here at its exact size, and everything added here is flat, or outside the edge of the field.
// All pictures are drawn by the page, so nothing is downloaded and it also works from disk.

const FlightScenery = (() => {
    const TURN = Math.PI * 2;
    // At the horizon the sky, the hills and the fog share one colour. "mood" is what the sun does.
    const PLACES = {
        open: { sky: ['#3f78b8', '#82b0d8', '#c3d6e0'], haze: '#ccd8dc', near: 70, far: 420, hills: ['#a9bcc6', '#8aa39f'], clouds: 0.75, sun: 0xfff1d6, power: 1.25, fill: [0xd9e8ff, 0x59613f, 0.62] },
        tricks: { sky: ['#4a5f8e', '#c08a86', '#f3b47c'], haze: '#eec39a', near: 50, far: 300, hills: ['#cf9d8b', '#a97a76'], clouds: 0.85, sun: 0xffc890, power: 1.45, fill: [0xcfc4e4, 0x5c4a42, 0.6] },
        far: { sky: ['#2f6fb5', '#74aadb', '#bcd6e6'], haze: '#c6d9e2', near: 140, far: 760, hills: ['#a3bccb', '#7f9ca0'], clouds: 0.6, sun: 0xfff6e4, power: 1.3, fill: [0xd6e8ff, 0x5b6242, 0.62] },
        indoor: { sky: ['#dfe6ea', '#dfe6ea', '#dfe6ea'], haze: '#d9d4cc', near: 40, far: 90, hills: [], clouds: 0, sun: 0xfff0d8, power: 0.6, fill: [0xfffaf2, 0xd8cdbd, 0.86] },
        arena: { sky: ['#5a86ad', '#a0b9c8', '#d3dad9'], haze: '#d2d8d8', near: 60, far: 260, hills: [], clouds: 1, sun: 0xfff2dc, power: 1.05, fill: [0xdde8f2, 0x6a665e, 0.6] }
    };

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
    function glass(g, x, y, w, h, frame, next, panes = 2) {
        const sky = g.createLinearGradient(x, y, x + w * 0.4, y + h);
        sky.addColorStop(0, '#8fa9ba'); sky.addColorStop(0.45, '#4c606e'); sky.addColorStop(1, '#2c3840');
        g.fillStyle = frame; g.fillRect(x - 6, y - 6, w + 12, h + 12);
        g.fillStyle = sky; g.fillRect(x, y, w, h);
        for (let i = 0; i < panes; i++) { g.fillStyle = `rgba(16,20,26,${next() * 0.35})`; g.fillRect(x + i * w / panes, y, w / panes, h); }
        g.fillStyle = frame; for (let i = 1; i < panes; i++) g.fillRect(x + i * w / panes - 3, y, 6, h);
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
        const surface = SURFACES[name];
        return tinted[name + tint] ??= new THREE.MeshLambertMaterial({ map: made[name] ??= surface.draw(), color: linear(tint),
            ...(surface.clear ? { transparent: true, depthWrite: false, side: THREE.DoubleSide } : {}) });
    }

    // ----- Shapes with their pictures at true size -----
    const repeats = (length, size, whole, fit) => fit ? 1 : whole ? Math.max(1, Math.round(length / size)) : length / size;
    function boxOf(w, h, d, side, { tint, ends = side, endTint = tint, top = side, topTint = tint, shift = 0 } = {}) {
        const geometry = new THREE.BoxGeometry(w, h, d), uv = geometry.attributes.uv;
        // Faces come in the order +x, -x, +y, -y, +z, -z with four corners each.
        const faces = [[ends, d, h], [ends, d, h], [top, w, d], [top, w, d], [side, w, h], [side, w, h]];
        faces.forEach(([name, across, up], face) => {
            const { size, whole, fitU, fitV } = SURFACES[name];
            for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * repeats(across, size[0], whole, fitU) + shift, uv.getY(i) * repeats(up, size[1], whole, fitV));
        });
        const coats = [material(ends, endTint), material(top, topTint), material(side, tint)];
        if (coats[0] === coats[1] && coats[1] === coats[2]) return new THREE.Mesh(geometry, coats[0]);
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
    function plants(space, map, places, light) {
        if (!places.length) return;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5], 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
        geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
        const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide }), places.length);
        const at = new THREE.Object3D(), color = new THREE.Color();
        places.forEach(([x, z, wide, high, turn, tone], i) => {
            at.position.set(x, -0.03, z); at.rotation.y = turn; at.scale.set(wide, high, wide); at.updateMatrix();
            mesh.setMatrixAt(i, at.matrix);
            mesh.setColorAt(i, color.set(light).multiplyScalar(tone));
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
                        image.data[k] = lit; image.data[k + 1] = lit - 2; image.data[k + 2] = lit - 1; image.data[k + 3] = cover * clear * 235;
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

    // Things that stay in place and share a surface become one mesh, so a whole village costs a few draws.
    function join(space) {
        const piles = new Map(), done = [], spot = new THREE.Vector3(), turn = new THREE.Matrix3();
        space.updateMatrixWorld(true);
        space.traverse(mesh => {
            const coats = [mesh.material].flat();
            if (!mesh.isMesh || mesh.isInstancedMesh || mesh.renderOrder || coats.some(coat => coat.transparent)) return;
            const { attributes: { position, normal, uv }, index, groups } = mesh.geometry, count = index ? index.count : position.count;
            turn.getNormalMatrix(mesh.matrixWorld);
            for (const { start, count: long, materialIndex } of Array.isArray(mesh.material) ? groups : [{ start: 0, count, materialIndex: 0 }]) {
                const coat = coats[materialIndex], key = coat.uuid + mesh.receiveShadow;
                if (!piles.has(key)) piles.set(key, { coat, shaded: mesh.receiveShadow, position: [], normal: [], uv: [] });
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
        for (const { coat, shaded, ...lists } of piles.values()) {
            const geometry = new THREE.BufferGeometry();
            for (const [name, list] of Object.entries(lists)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, name === 'uv' ? 2 : 3));
            const mesh = new THREE.Mesh(geometry, coat);
            mesh.receiveShadow = shaded;
            space.add(mesh);
        }
    }

    // ----- The five places -----
    function dress(map, space) {
        const look = PLACES[map.name], inside = Boolean(map.ceiling), long = map.name === 'far', next = random(map.name.length * 97);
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
            mesh.receiveShadow = true;
            space.add(mesh);
            return mesh;
        };
        const sheet = (w, d, name, tint) => {
            const geometry = new THREE.PlaneGeometry(w, d), uv = geometry.attributes.uv, { size } = SURFACES[name];
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / size[0], uv.getY(i) * d / size[1]);
            return [geometry, material(name, tint).clone()];
        };
        // Uneven patch with soft edges
        const patch = (w, d, color, x, z, turn = 0, strength = 0.85, seed = 0) => lay(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ transparent: true, map: picture(128, 128, g => {
            const image = g.createImageData(128, 128), [r, b, l] = rgb(color);
            for (let j = 0, k = 0; j < 128; j++) for (let i = 0; i < 128; i++, k += 4) {
                const edge = Math.hypot(i - 63.5, j - 63.5) / 64, n = noise(i * 1.6 + seed * 37, j * 1.6 + seed * 11), tone = (n - 0.5) * 40;
                image.data.set([r + tone, b + tone, l + tone, 255 * strength * Math.max(0, Math.min(1, (1 - edge) * 2.6 - (1 - n) * 0.9))], k);
            }
            g.putImageData(image, 0, 0);
        }) }), x, z, turn);
        // Shadows of the things that stay in place: the sun is always on the same side.
        const LEAN = [-6 / 14, 5 / 14], shades = new THREE.MeshBasicMaterial({ color: map.name === 'tricks' ? 0x2a1d2c : 0x141a22, transparent: true, opacity: 0.4, depthWrite: false });
        const shadow = (corners, height, y = 0.03, low = 0) => {
            const tall = low ? height : Math.min(height, 14), points = corners.flatMap(([x, z]) => [[x + LEAN[0] * low, z + LEAN[1] * low], [x + LEAN[0] * tall, z + LEAN[1] * tall]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
            const turn = list => { const hull = []; for (const p of list) { while (hull.length > 1 && (hull.at(-1)[0] - hull.at(-2)[0]) * (p[1] - hull.at(-2)[1]) - (hull.at(-1)[1] - hull.at(-2)[1]) * (p[0] - hull.at(-2)[0]) <= 0) hull.pop(); hull.push(p); } hull.pop(); return hull; };
            const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([...turn(points), ...turn([...points].reverse())].map(([x, z]) => new THREE.Vector2(x, -z)))), shades);
            mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.renderOrder = -1;
            space.add(mesh);
        };
        const round = (x, z, r) => Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 12 * TURN) * r, z + Math.sin(i / 12 * TURN) * r]);
        const square = (x, z, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2, z + b * d / 2]);
        const paintOf = (hex, extra) => new THREE.MeshLambertMaterial({ color: linear(hex), ...extra });
        const white = paintOf('#efe9d8');
        // Flat tops are marked as a place to land.
        const mark = (x, y, z, size = 0.72) => { const ring = new THREE.Mesh(new THREE.RingGeometry(size * 0.86, size, 32), white); ring.rotation.x = -Math.PI / 2; add(ring, x, y + 0.012, z); };

        space.fog = new THREE.Fog(new THREE.Color(look.haze), look.near, look.far);
        const dome = skyOf(look);
        space.add(dome, new THREE.HemisphereLight(...look.fill));
        const sun = new THREE.DirectionalLight(look.sun, look.power);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 40 });
        sun.shadow.radius = 3; sun.shadow.normalBias = 0.01;
        space.add(sun, sun.target);

        if (inside) { home(); join(space); return { dome, sun }; }
        const wide = long ? 2400 : 1000, middle = long ? 400 : 0;
        lay(...sheet(wide, wide, map.name === 'tricks' ? 'asphalt' : map.name === 'arena' ? 'paving' : 'grass'), 0, middle);

        const blotch = (color, metres, strength, seed) => {
            const map = picture(256, 256, g => {
                const image = g.createImageData(256, 256), [r, b, l] = rgb(color);
                for (let j = 0, k = 0; j < 256; j++) for (let i = 0; i < 256; i++, k += 4) image.data.set([r, b, l, 255 * strength * Math.max(0, Math.min(1, (noise(i + seed * 71, j + seed * 29) - 0.35) * 2))], k);
                g.putImageData(image, 0, 0);
            });
            map.repeat.set(wide / metres, wide / metres);
            lay(new THREE.PlaneGeometry(wide, wide), new THREE.MeshLambertMaterial({ map, transparent: true }), 0, middle, seed);
        };
        const [first, second] = { tricks: ['#38373b', '#7d7263'], arena: ['#66635e', '#a29d92'] }[map.name] ?? ['#48562c', '#85834d'];
        blotch(first, 57, 0.6, 1); blotch(second, 83, 0.5, 2);
        const trees = [], oaks = [], pines = [], bushes = [], tufts = [];
        const plant = (x, z, big = 1) => {
            const kind = next(), high = (kind < 0.62 ? 9 + next() * 6 : 11 + next() * 8) * big;
            (kind < 0.34 ? trees : kind < 0.62 ? oaks : pines).push([x, z, high * (kind < 0.62 ? 0.85 + next() * 0.4 : 0.5), high, next() * 3, 0.66 + next() * 0.34]);
        };
        const house = (x, z, w, d, floors, tint, turn = 0, roofed = true) => {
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
        };

        if (map.name === 'open') country();
        else if (map.name === 'tricks') works();
        else if (long) valley();
        else court();
        join(space);
        plants(space, trees.length ? leaves('tree') : null, trees, look.sun);
        plants(space, oaks.length ? leaves('oak') : null, oaks, look.sun);
        plants(space, pines.length ? leaves('pine') : null, pines, look.sun);
        plants(space, bushes.length ? leaves('bush') : null, bushes, look.sun);
        plants(space, tufts.length ? tuft() : null, tufts, look.sun);
        return { dome, sun };

        // Containers and small silos on a meadow, with a farm road, woods and a village around it.
        function country() {
            for (let i = 0; i < 26; i++) { const turn = next() * TURN, far = 6 + next() * 70; patch(8 + next() * 16, 6 + next() * 12, i % 3 ? '#8d8a52' : '#4e5d33', Math.cos(turn) * far, Math.sin(turn) * far, next() * 3, 0.5, i); }
            // Flown and walked bare around the start
            patch(15, 12, '#8d7857', 0, -22, 0, 0.9, 3); patch(7, 34, '#8a7759', 1, -44, 0.05, 0.75, 5);
            lay(...sheet(7, 900, 'road'), 0, -96, Math.PI / 2);
            lay(new THREE.RingGeometry(map.field, map.field + 0.35, 128), paintOf('#efece0'), 0, 0);
            map.blocks.forEach(({ x, z, w, d, height }, i) => {
                const tint = ['#b5502f', '#2f6a8f', '#4d7a52', '#c79a35', '#8a8f94'][i % 5], along = w > d;
                add(boxOf(w, height, d, along ? 'container' : 'doors', { tint, ends: along ? 'doors' : 'container', top: 'container' }), x, height / 2, z);
                shadow(square(x, z, w, d), height); mark(x, height, z, 0.8);
            });
            map.pillars.forEach(({ x, z, radius, height }) => { add(tubeOf(radius, height, 'metal'), x, height / 2, z); shadow(round(x, z, radius), height); mark(x, height, z); });
            for (let i = 0; i < 620; i++) {
                const turn = next() * TURN, far = 92 + next() ** 1.4 * 170, x = Math.cos(turn) * far, z = Math.sin(turn) * far;
                if (Math.abs(z + 96) < 9 || Math.abs(turn - 0.9) < 0.22 && far < 150) continue;
                plant(x, z); if (i % 3 === 0) bushes.push([x * 0.97, z * 0.97, 4 + next() * 3, 2 + next() * 1.6, next() * 3, 0.8 + next() * 0.3]);
            }
            for (let i = 0; i < 9; i++) { const turn = 0.72 + i % 5 * 0.09, far = 100 + Math.floor(i / 5) * 24 + next() * 8; house(Math.cos(turn) * far, Math.sin(turn) * far, 9 + next() * 4, 7, 2, ['#f4e6cf', '#e8d6bd', '#efe9e0', '#d9c3a8'][i % 4], turn + next()); }
            grassTufts(6500, () => { const turn = next() * TURN, far = Math.sqrt(next()) * 84; return [Math.cos(turn) * far, Math.sin(turn) * far]; });
        }
        function grassTufts(count, where) {
            if (matchMedia('(pointer: coarse)').matches) count *= 0.4;      // phones and tablets draw less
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
            });
            const hall = (x, z, w, d, h, turn, name = 'works', tint = '#ffffff') => { const mesh = add(boxOf(w, h, d, name, { tint, top: 'roof', topTint: '#ffffff' }), x, h / 2, z); mesh.rotation.y = turn; };
            hall(0, 74, 70, 20, 13.6, 0, 'brickworks', '#f2e4da'); hall(-66, 34, 44, 18, 10.2, Math.PI / 2 + 0.05, 'brickworks'); hall(70, 26, 56, 20, 17, Math.PI / 2, 'works', '#d9b9a2'); hall(-60, -40, 30, 16, 6.8, 0.6); hall(56, -56, 34, 18, 10.2, -0.7, 'brickworks', '#e8d2c6'); hall(-6, -76, 48, 16, 10.2, 0.04, 'works', '#cfd3d6');
            for (const [x, z, h, r] of [[-34, 84, 34, 1.8], [30, 92, 42, 2.2], [-78, 66, 26, 1.5]]) add(tubeOf(r, h, 'brick', { top: 'roof' }), x, h / 2, z);
            for (const [x, z] of [[-44, 62], [-52, 60], [44, -78]]) add(tubeOf(4, 11, 'rust', { top: 'rust' }), x, 5.5, z);
            for (let i = 0; i < 60; i++) { const turn = next() * TURN, far = 100 + next() * 60; plant(Math.cos(turn) * far, Math.sin(turn) * far); }
            for (let i = 0; i < 46; i++) { const turn = next() * TURN, far = 52 + next() * 5; bushes.push([Math.cos(turn) * far, Math.sin(turn) * far, 2 + next() * 2, 1 + next(), next() * 3, 0.8 + next() * 0.2]); }
            grassTufts(900, () => { const turn = next() * TURN, far = Math.sqrt(next()) * 52, cell = v => Math.round(v / 6) * 6 + (next() - 0.5) * 0.5; return [cell(Math.cos(turn) * far), Math.sin(turn) * far]; });
        }
        // Sprayed words, on both sides of the walls
        function graffiti() {
            const art = seed => new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: picture(256, 160, g => {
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
            });
            towers();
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
            many(new THREE.CylinderGeometry(1, 1, 1, 10), new THREE.MeshLambertMaterial(), legs, one => [one[3], one[4], one[3]]);
            many(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), new THREE.MeshLambertMaterial(), hoops, one => [one[3], one[4], one[3]]);
            // Rungs are part of the picture; a ladder is one flat sheet close to the wall.
            const rungs = new THREE.PlaneGeometry(1, 1), uv = rungs.attributes.uv;
            for (let i = 0; i < 4; i++) uv.setY(i, uv.getY(i) * 24);
            many(rungs, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.4, map: picture(64, 64, g => {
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
            const tints = ['#f0dfc6', '#d9b79b', '#e7e4dd', '#c4d0d6', '#e5c9a4', '#d6d9cc'];
            for (let i = 0; i < 44; i++) {
                const ring = i < 20 ? 0 : 1, n = ring ? i - 20 : i, side = n % 4, along = (Math.floor(n / 4) - (ring ? 2.5 : 2)) * (ring ? 22 : 17), far = ring ? 84 : 60, floors = (ring ? 5 : 2) + Math.floor(next() * (ring ? 6 : 4));
                const [x, z] = [[along, far], [far, along], [along, -far], [-far, along]][side], w = 13 + next() * 3;
                if (ring) add(boxOf(w + 4, floors * 3.4, w, 'works', { tint: tints[i % 6], top: 'roof', topTint: '#ffffff' }), x, floors * 1.7, z);
                else house(x, z, w, 12, floors, tints[i % 6], side * Math.PI / 2, floors < 4);
            }
            for (let i = 0; i < 40; i++) { const side = i % 4, along = (Math.floor(i / 4) - 4.5) * 9 + next() * 3, far = 33 + next() * 5, [x, z] = [[along, far], [far, along], [along, -far], [-far, along]][side]; plant(x, z, 0.62); }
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
                if (Math.abs(z) > 5) lay(new THREE.PlaneGeometry(1.9, 2.4), light, x - 0.5, z - Math.sign(z) * 1.9, 0.14);
            }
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
                const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: picture(256, Math.round(256 * h / w / 4) * 4, draw) }));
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
            const throwOver = add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.3), new THREE.MeshLambertMaterial({ map: picture(128, 128, g => {
                grain(g, '#c79a55', '#d6ad69', { speck: 24 }); g.fillStyle = '#f0e4c8'; for (const y of [14, 26, 92, 104]) g.fillRect(0, y, 128, 6); g.fillStyle = '#8d4a35'; g.fillRect(0, 58, 128, 10);
            }) })), 0.6, 0.752, 4.62); throwOver.castShadow = false;
            // Television, clock, table runner, drawers and a switch at each door
            const screen = add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 1.5), paintOf('#17181b')), 2.88, 1.5, 0); screen.receiveShadow = false;
            flat(1.44, 0.8, g => {
                const { width: w, height: h } = g.canvas, glow = g.createLinearGradient(0, 0, w, h); glow.addColorStop(0, '#39424c'); glow.addColorStop(0.42, '#14171b'); glow.addColorStop(1, '#22282f');
                g.fillStyle = glow; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.42, 0); g.lineTo(w * 0.2, h); g.lineTo(0, h); g.lineTo(0, h * 0.4); g.fill();
            }, 2.858, 1.5, 0, -Math.PI / 2);
            const clock = add(new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), new THREE.MeshLambertMaterial({ map: picture(128, 128, g => {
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
            for (const [x, z, a, b] of [[-6.1, 3, '#71876f', '#8a9f86'], [6.1, 3, '#b98a62', '#cba077']]) lay(new THREE.CircleGeometry(1.15, 48), new THREE.MeshLambertMaterial({ map: picture(256, 256, g => {
                grain(g, a, b, { speck: 26 }); g.strokeStyle = '#efe5cfcc'; for (const [size, thick] of [[118, 9], [92, 3], [54, 5]]) { g.lineWidth = thick; g.beginPath(); g.arc(128, 128, size, 0, TURN); g.stroke(); }
            }) }), x, z);
            // Pictures and a rug
            [['#c98a5a', '#2f4f5e'], ['#8da08a', '#e0c38a']].forEach(([a, b], i) => {
                const art = new THREE.MeshLambertMaterial({ map: picture(128, 96, g => { g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 128, 96); g.fillStyle = a; g.fillRect(14, 14, 100, 68); g.fillStyle = b; g.beginPath(); g.arc(50 + i * 26, 60, 24, 0, TURN); g.fill(); g.strokeStyle = '#2d2620'; g.lineWidth = 7; g.strokeRect(0, 0, 128, 96); }) });
                const mesh = add(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.68), art), i ? 5.2 : -5.2, 1.75, -5.985); mesh.rotation.y = 0;
            });
            lay(new THREE.PlaneGeometry(3.4, 2.2), new THREE.MeshLambertMaterial({ map: picture(256, 160, g => {
                grain(g, '#8a4c40', '#a3604e', { speck: 26 }); g.strokeStyle = '#e4d3b4'; g.lineWidth = 6; g.strokeRect(12, 12, 232, 136); g.lineWidth = 2; g.strokeRect(24, 24, 208, 112);
                for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(48 + i * 40, 60); g.lineTo(66 + i * 40, 80); g.lineTo(48 + i * 40, 100); g.lineTo(30 + i * 40, 80); g.closePath(); g.stroke(); }
            }) }), 0, 1.6);
        }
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

    return { dress, courtFloor };
})();
