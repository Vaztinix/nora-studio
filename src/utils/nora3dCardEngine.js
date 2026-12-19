/**
 * Nora 3D Spatial Projection & Lighting Engine (Node.js / SVG / Sharp)
 * Projects genuine 3D vertices, multi-angle orbital rings, faceted crystalline cores,
 * lit extruded bevel prisms, and spherical particle constellations with directional + rim lighting.
 */

const fs = require('fs');
const path = require('path');

let _noraLogoB64 = null;
function getNoraLogoDataUri() {
    if (_noraLogoB64) return _noraLogoB64;
    try {
        const p = path.join(__dirname, '..', 'web', 'nora.png');
        if (fs.existsSync(p)) {
            _noraLogoB64 = 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
        }
    } catch (_) {}
    return _noraLogoB64 || '';
}

function escXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function hexToRgb(hex) {
    const clean = String(hex || '#5e6ad2').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16) || 0x5e6ad2;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function shadeHex(hex, factor, rimBoost = 0, rimColor = '#38bdf8') {
    const base = hexToRgb(hex);
    const rim = hexToRgb(rimColor);
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    const r = clamp(base.r * factor + rim.r * rimBoost);
    const g = clamp(base.g * factor + rim.g * rimBoost);
    const b = clamp(base.b * factor + rim.b * rimBoost);
    return `rgb(${r},${g},${b})`;
}

/**
 * Rotate a 3D vector around X, Y, Z axes and perspective-project onto 2D canvas coordinates.
 */
function transformPoint(pt, rot, cam = { cx: 0, cy: 0, fov: 680, dist: 520 }) {
    let { x, y, z } = pt;
    const { rx = 0, ry = 0, rz = 0 } = rot || {};

    // Rotate X
    if (rx) {
        const c = Math.cos(rx), s = Math.sin(rx);
        const ny = y * c - z * s;
        const nz = y * s + z * c;
        y = ny; z = nz;
    }
    // Rotate Y
    if (ry) {
        const c = Math.cos(ry), s = Math.sin(ry);
        const nx = x * c + z * s;
        const nz = -x * s + z * c;
        x = nx; z = nz;
    }
    // Rotate Z
    if (rz) {
        const c = Math.cos(rz), s = Math.sin(rz);
        const nx = x * c - y * s;
        const ny = x * s + y * c;
        x = nx; y = ny;
    }

    const depth = Math.max(60, cam.dist - z);
    const scale = cam.fov / depth;
    return {
        sx: cam.cx + x * scale,
        sy: cam.cy + y * scale,
        x, y, z,
        scale
    };
}

function normalize3(v) {
    const len = Math.hypot(v.x, v.y, v.z) || 1;
    return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function dot3(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

/**
 * Renders an extruded, multi-angle 3D box/monolith/pillar sorted back-to-front via painter's algorithm
 * with key directional light + cool cyan rim light.
 */
function render3DBox({ w, h, d, center = { x: 0, y: 0, z: 0 }, rot, cam, baseColor = '#171c2b', rimColor = '#38bdf8', edgeOpacity = 0.28, faceOpacity = 0.94 }) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const localVerts = [
        { x: -hw, y: -hh, z: -hd }, { x: hw, y: -hh, z: -hd }, { x: hw, y: hh, z: -hd }, { x: -hw, y: hh, z: -hd },
        { x: -hw, y: -hh, z: hd },  { x: hw, y: -hh, z: hd },  { x: hw, y: hh, z: hd },  { x: -hw, y: hh, z: hd }
    ];
    const verts = localVerts.map(v => transformPoint(
        { x: v.x + center.x, y: v.y + center.y, z: v.z + center.z },
        rot, cam
    ));

    const faces = [
        [0, 1, 2, 3], // back
        [4, 5, 6, 7], // front
        [0, 4, 7, 3], // left
        [1, 5, 6, 2], // right
        [0, 1, 5, 4], // top
        [3, 2, 6, 7]  // bottom
    ];

    const keyLight = normalize3({ x: -0.45, y: -0.72, z: 0.52 });
    const rimLight = normalize3({ x: 0.72, y: -0.25, z: -0.45 });

    const sortable = faces.map(idx => {
        const pts = idx.map(i => verts[i]);
        const avgZ = pts.reduce((a, p) => a + p.z, 0) / 4;
        const e1 = { x: pts[1].x - pts[0].x, y: pts[1].y - pts[0].y, z: pts[1].z - pts[0].z };
        const e2 = { x: pts[3].x - pts[0].x, y: pts[3].y - pts[0].y, z: pts[3].z - pts[0].z };
        // Cross product in view space
        let nx = e1.y * e2.z - e1.z * e2.y;
        let ny = e1.z * e2.x - e1.x * e2.z;
        let nz = e1.x * e2.y - e1.y * e2.x;
        const cen = pts.reduce((a, p) => ({ x: a.x + p.x / 4, y: a.y + p.y / 4, z: a.z + p.z / 4 }), { x: 0, y: 0, z: 0 });
        const boxCenter = transformPoint(center, rot, cam);
        const outDir = { x: cen.x - boxCenter.x, y: cen.y - boxCenter.y, z: cen.z - boxCenter.z };
        if (dot3({ x: nx, y: ny, z: nz }, outDir) < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const n = normalize3({ x: nx, y: ny, z: nz });
        const kd = Math.max(0.22, 0.42 + Math.max(0, dot3(n, keyLight)) * 0.85);
        const kr = Math.pow(Math.max(0, dot3(n, rimLight)), 2) * 0.34;
        return { pts, avgZ, nz: n.z, fill: shadeHex(baseColor, kd, kr, rimColor) };
    }).sort((a, b) => a.avgZ - b.avgZ);

    return sortable.map(f => {
        const dStr = f.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`).join(' ') + ' Z';
        return `<path d="${dStr}" fill="${f.fill}" fill-opacity="${faceOpacity}" stroke="${rimColor}" stroke-opacity="${edgeOpacity}" stroke-width="1.2" stroke-linejoin="round"/>`;
    }).join('');
}

/**
 * Renders a sculpted 3D orbital ellipse/ring in tilted perspective space with front/back depth split.
 */
function render3DRing({ radius = 140, thickness = 3, segments = 64, rot, cam, color = '#38bdf8', glowOpacity = 0.65 }) {
    const frontPts = [];
    const backPts = [];
    for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const p = transformPoint({ x: Math.cos(a) * radius, y: 0, z: Math.sin(a) * radius }, rot, cam);
        if (p.z >= 0) frontPts.push(p);
        else backPts.push(p);
    }
    const toPath = (list, op, sw) => {
        if (list.length < 2) return '';
        let d = '';
        for (let i = 0; i < list.length; i++) {
            d += `${i === 0 ? 'M' : 'L'} ${list[i].sx.toFixed(1)} ${list[i].sy.toFixed(1)} `;
        }
        return `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${op}" stroke-width="${sw}" stroke-linecap="round"/>`;
    };
    // Continuous projected ring for clean ellipse continuity plus bright foreground highlight
    const allPts = [];
    for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        allPts.push(transformPoint({ x: Math.cos(a) * radius, y: 0, z: Math.sin(a) * radius }, rot, cam));
    }
    const baseD = allPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`).join(' ') + ' Z';
    return `<path d="${baseD}" fill="none" stroke="${color}" stroke-opacity="${(glowOpacity * 0.32).toFixed(2)}" stroke-width="${thickness * 2.2}"/>`
        + `<path d="${baseD}" fill="none" stroke="${color}" stroke-opacity="${glowOpacity}" stroke-width="${thickness}"/>`
        + toPath(frontPts, Math.min(1, glowOpacity + 0.25), thickness * 1.15);
}

/**
 * Generates deep cosmic / obsidian architectural ambient lighting + 3D perspective floor grid SVG defs & backdrop.
 */
function render3DBackdrop({ width, height, accent = '#38bdf8', secondary = '#5e6ad2', prefix = 'n3d', floorTilt = 0.62, stars = 36 }) {
    const cam = { cx: width * 0.56, cy: height * 0.78, fov: 540, dist: 500 };
    const rot = { rx: floorTilt, ry: 0.24, rz: -0.06 };
    const gridLines = [];
    for (let gx = -560; gx <= 560; gx += 70) {
        const p1 = transformPoint({ x: gx, y: 80, z: -420 }, rot, cam);
        const p2 = transformPoint({ x: gx, y: 80, z: 320 }, rot, cam);
        gridLines.push(`<line x1="${p1.sx.toFixed(1)}" y1="${p1.sy.toFixed(1)}" x2="${p2.sx.toFixed(1)}" y2="${p2.sy.toFixed(1)}" stroke="${accent}" stroke-opacity="0.09" stroke-width="1"/>`);
    }
    for (let gz = -420; gz <= 320; gz += 70) {
        const p1 = transformPoint({ x: -560, y: 80, z: gz }, rot, cam);
        const p2 = transformPoint({ x: 560, y: 80, z: gz }, rot, cam);
        gridLines.push(`<line x1="${p1.sx.toFixed(1)}" y1="${p1.sy.toFixed(1)}" x2="${p2.sx.toFixed(1)}" y2="${p2.sy.toFixed(1)}" stroke="${secondary}" stroke-opacity="0.075" stroke-width="1"/>`);
    }

    // Deterministic volumetric cosmic star nodes
    const starNodes = [];
    for (let i = 0; i < stars; i++) {
        const px = ((i * 197 + 43) % 1000) / 1000 * width;
        const py = ((i * 313 + 71) % 1000) / 1000 * (height * 0.72);
        const r = 0.8 + (i % 3) * 0.65;
        const op = 0.14 + (i % 4) * 0.1;
        starNodes.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r}" fill="#ffffff" fill-opacity="${op.toFixed(2)}"/>`);
    }

    return {
        defs: `
        <defs>
            <linearGradient id="${prefix}-space-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#05070c"/>
                <stop offset="52%" stop-color="#0a0e19"/>
                <stop offset="100%" stop-color="#06080f"/>
            </linearGradient>
            <radialGradient id="${prefix}-rim-primary" cx="76%" cy="22%" r="60%">
                <stop offset="0%" stop-color="${accent}" stop-opacity="0.24"/>
                <stop offset="60%" stop-color="${accent}" stop-opacity="0.04"/>
                <stop offset="100%" stop-color="#05070c" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="${prefix}-rim-secondary" cx="18%" cy="85%" r="55%">
                <stop offset="0%" stop-color="${secondary}" stop-opacity="0.22"/>
                <stop offset="100%" stop-color="#05070c" stop-opacity="0"/>
            </radialGradient>
        </defs>`,
        markup: `
        <rect width="${width}" height="${height}" fill="url(#${prefix}-space-bg)"/>
        <rect width="${width}" height="${height}" fill="url(#${prefix}-rim-primary)"/>
        <rect width="${width}" height="${height}" fill="url(#${prefix}-rim-secondary)"/>
        ${starNodes.join('')}
        ${gridLines.join('')}`
    };
}

/**
 * Renders a 3D orbital constellation sculpture (faceted core + tilted multi-rings + orbiting nodes)
 * positioned anywhere on a Discord status, telemetry, or welcome card.
 */
function render3DConstellation({ cx, cy, scale = 1, rotOffset = 0, accent = '#38bdf8', secondary = '#5e6ad2' }) {
    const cam = { cx, cy, fov: 560 * scale, dist: 420 };
    const ring1 = render3DRing({ radius: 96, thickness: 2.2, rot: { rx: 1.05, ry: 0.35 + rotOffset, rz: 0.25 }, cam, color: accent, glowOpacity: 0.72 });
    const ring2 = render3DRing({ radius: 72, thickness: 1.8, rot: { rx: 0.55, ry: -0.6 + rotOffset, rz: -0.4 }, cam, color: secondary, glowOpacity: 0.65 });
    const ring3 = render3DRing({ radius: 122, thickness: 1.2, rot: { rx: 1.25, ry: -0.25 + rotOffset, rz: 0.52 }, cam, color: '#ffffff', glowOpacity: 0.22 });

    const prism = render3DBox({
        w: 44, h: 44, d: 44,
        rot: { rx: 0.52, ry: 0.78 + rotOffset, rz: 0.22 },
        cam,
        baseColor: '#1b2540',
        rimColor: accent,
        edgeOpacity: 0.55,
        faceOpacity: 0.92
    });

    return `${ring3}${ring1}${prism}${ring2}`;
}

/**
 * Generates an extruded 3D waveform cluster for Discord Voice AI / telemetry cards.
 */
function render3DWaveformBars({ cx, cy, bars = 15, heights = [], accent = '#38bdf8', secondary = '#5e6ad2', yaw = -0.34, pitch = 0.28 }) {
    const cam = { cx, cy, fov: 620, dist: 480 };
    const rot = { rx: pitch, ry: yaw, rz: 0 };
    const boxes = [];
    const span = bars * 18;
    for (let i = 0; i < bars; i++) {
        const h = heights[i] || (26 + Math.abs(Math.sin(i * 0.75)) * 78);
        const bx = -span / 2 + i * 18 + 9;
        const bz = Math.sin((i / bars) * Math.PI) * -45;
        boxes.push({
            z: bz,
            svg: render3DBox({
                w: 11, h, d: 11,
                center: { x: bx, y: 0, z: bz },
                rot, cam,
                baseColor: i % 2 === 0 ? '#182c42' : '#1d2240',
                rimColor: i % 2 === 0 ? accent : secondary,
                edgeOpacity: 0.65,
                faceOpacity: 0.95
            })
        });
    }
    return boxes.sort((a, b) => a.z - b.z).map(b => b.svg).join('');
}

module.exports = {
    getNoraLogoDataUri,
    escXml,
    shadeHex,
    transformPoint,
    render3DBox,
    render3DRing,
    render3DBackdrop,
    render3DConstellation,
    render3DWaveformBars
};
