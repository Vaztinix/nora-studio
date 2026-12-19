/**
 * Nora 5.0 Smooth Rounded 3D Spatial Projection & Lighting Engine (Node.js / SVG / Sharp)
 * Renders organic beveled 3D rounded pedestals, glossy spherical orbital cores,
 * multi-color aurora gradients, and rounded capsule waveform arrays (zero sharp boxes).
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
    const clean = String(hex || '#2dd4bf').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16) || 0x2dd4bf;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function shadeHex(hex, factor, rimBoost = 0, rimColor = '#38bdf8') {
    const base = hexToRgb(hex);
    const rim = hexToRgb(rimColor);
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    return `rgb(${clamp(base.r * factor + rim.r * rimBoost)},${clamp(base.g * factor + rim.g * rimBoost)},${clamp(base.b * factor + rim.b * rimBoost)})`;
}

function transformPoint(pt, rot, cam = { cx: 0, cy: 0, fov: 680, dist: 520 }) {
    let { x, y, z } = pt;
    const { rx = 0, ry = 0, rz = 0 } = rot || {};

    if (rx) {
        const c = Math.cos(rx), s = Math.sin(rx);
        const ny = y * c - z * s;
        const nz = y * s + z * c;
        y = ny; z = nz;
    }
    if (ry) {
        const c = Math.cos(ry), s = Math.sin(ry);
        const nx = x * c + z * s;
        const nz = -x * s + z * c;
        x = nx; z = nz;
    }
    if (rz) {
        const c = Math.cos(rz), s = Math.sin(rz);
        const nx = x * c - y * s;
        const ny = x * s + y * c;
        x = nx; y = ny;
    }

    const depth = Math.max(60, cam.dist - z);
    const scale = cam.fov / depth;
    return { sx: cam.cx + x * scale, sy: cam.cy + y * scale, x, y, z, scale };
}

/**
 * Smooth rounded extruded 3D pedestal/slab (aliased as render3DBox for backward caller compatibility).
 */
function render3DBox({ w, h, d = 24, center = { x: 0, y: 0, z: 0 }, rot, cam, baseColor = '#151b2c', rimColor = '#2dd4bf', edgeOpacity = 0.42, faceOpacity = 0.94 }) {
    const p = transformPoint(center, rot, cam);
    const pw = Math.max(12, w * p.scale);
    const ph = Math.max(12, h * p.scale);
    const extrudeX = ((rot?.ry || 0) >= 0 ? 1 : -1) * Math.min(18, Math.max(6, d * p.scale * 0.28));
    const extrudeY = Math.min(16, Math.max(6, d * p.scale * 0.24));
    const rx = Math.min(pw, ph) * 0.22;
    const x = p.sx - pw / 2;
    const y = p.sy - ph / 2;
    const uid = `b${Math.round(Math.abs(p.sx * 13 + p.sy * 7 + pw))}`;

    return `
    <g opacity="${faceOpacity}">
        <defs>
            <linearGradient id="${uid}-face" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="${shadeHex(baseColor, 1.35, 0.16, rimColor)}"/>
                <stop offset="100%" stop-color="${shadeHex(baseColor, 0.72, 0.04, rimColor)}"/>
            </linearGradient>
        </defs>
        <rect x="${(x + extrudeX).toFixed(1)}" y="${(y + extrudeY).toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${shadeHex(baseColor, 0.46, 0.08, rimColor)}" stroke="${rimColor}" stroke-opacity="${(edgeOpacity * 0.45).toFixed(2)}" stroke-width="1"/>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="${rx.toFixed(1)}" fill="url(#${uid}-face)" stroke="${rimColor}" stroke-opacity="${edgeOpacity}" stroke-width="1.35"/>
        <rect x="${(x + 2).toFixed(1)}" y="${(y + 1.5).toFixed(1)}" width="${Math.max(4, pw - 4).toFixed(1)}" height="${Math.max(3, ph * 0.18).toFixed(1)}" rx="${(rx * 0.7).toFixed(1)}" fill="#ffffff" fill-opacity="0.06"/>
    </g>`;
}

/**
 * Smooth sculpted 3D orbital ellipse halo in tilted perspective space.
 */
function render3DRing({ radius = 140, thickness = 3.2, segments = 64, rot, cam, color = '#2dd4bf', glowOpacity = 0.72 }) {
    const frontPts = [];
    const allPts = [];
    for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const p = transformPoint({ x: Math.cos(a) * radius, y: 0, z: Math.sin(a) * radius }, rot, cam);
        allPts.push(p);
        if (p.z >= 0) frontPts.push(p);
    }
    const baseD = allPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`).join(' ') + ' Z';
    let frontD = '';
    if (frontPts.length >= 2) {
        frontD = frontPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`).join(' ');
    }
    return `<path d="${baseD}" fill="none" stroke="${color}" stroke-opacity="${(glowOpacity * 0.25).toFixed(2)}" stroke-width="${thickness * 2.6}" stroke-linecap="round"/>`
        + `<path d="${baseD}" fill="none" stroke="${color}" stroke-opacity="${glowOpacity}" stroke-width="${thickness}" stroke-linecap="round"/>`
        + (frontD ? `<path d="${frontD}" fill="none" stroke="#ffffff" stroke-opacity="${Math.min(0.85, glowOpacity + 0.1).toFixed(2)}" stroke-width="${Math.max(1.2, thickness * 0.55)}" stroke-linecap="round"/>` : '');
}

/**
 * Generates smooth multi-color aurora gradients, starry depth, and soft flowing spline horizon curves.
 */
function render3DBackdrop({ width, height, accent = '#2dd4bf', secondary = '#f472b6', gold = '#fbbf24', prefix = 'n3d', stars = 32 }) {
    const starNodes = [];
    const orbPalette = ['#ffffff', '#bae6fd', '#fde68a', '#fbcfe8'];
    for (let i = 0; i < stars; i++) {
        const px = ((i * 197 + 43) % 1000) / 1000 * width;
        const py = ((i * 313 + 71) % 1000) / 1000 * (height * 0.85);
        const r = 0.9 + (i % 3) * 0.65;
        const op = 0.18 + (i % 4) * 0.12;
        starNodes.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r}" fill="${orbPalette[i % 4]}" fill-opacity="${op.toFixed(2)}"/>`);
    }

    const wave1 = `M -20 ${(height * 0.78).toFixed(1)} C ${(width * 0.3).toFixed(1)} ${(height * 0.62).toFixed(1)}, ${(width * 0.65).toFixed(1)} ${(height * 0.92).toFixed(1)}, ${(width + 20).toFixed(1)} ${(height * 0.7).toFixed(1)}`;
    const wave2 = `M -20 ${(height * 0.84).toFixed(1)} C ${(width * 0.35).toFixed(1)} ${(height * 0.96).toFixed(1)}, ${(width * 0.72).toFixed(1)} ${(height * 0.68).toFixed(1)}, ${(width + 20).toFixed(1)} ${(height * 0.8).toFixed(1)}`;

    return {
        defs: `
        <defs>
            <linearGradient id="${prefix}-space-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#080c17"/>
                <stop offset="52%" stop-color="#10172b"/>
                <stop offset="100%" stop-color="#0b1020"/>
            </linearGradient>
            <radialGradient id="${prefix}-rim-primary" cx="78%" cy="18%" r="58%">
                <stop offset="0%" stop-color="${accent}" stop-opacity="0.28"/>
                <stop offset="55%" stop-color="${accent}" stop-opacity="0.06"/>
                <stop offset="100%" stop-color="#080c17" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="${prefix}-rim-secondary" cx="16%" cy="84%" r="56%">
                <stop offset="0%" stop-color="${secondary}" stop-opacity="0.24"/>
                <stop offset="100%" stop-color="#080c17" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="${prefix}-rim-gold" cx="50%" cy="50%" r="48%">
                <stop offset="0%" stop-color="${gold}" stop-opacity="0.1"/>
                <stop offset="100%" stop-color="#080c17" stop-opacity="0"/>
            </radialGradient>
        </defs>`,
        markup: `
        <rect width="${width}" height="${height}" fill="url(#${prefix}-space-bg)"/>
        <rect width="${width}" height="${height}" fill="url(#${prefix}-rim-primary)"/>
        <rect width="${width}" height="${height}" fill="url(#${prefix}-rim-secondary)"/>
        <rect width="${width}" height="${height}" fill="url(#${prefix}-rim-gold)"/>
        ${starNodes.join('')}
        <path d="${wave1}" fill="none" stroke="${accent}" stroke-opacity="0.22" stroke-width="2.2" stroke-linecap="round"/>
        <path d="${wave2}" fill="none" stroke="${secondary}" stroke-opacity="0.18" stroke-width="1.8" stroke-linecap="round"/>`
    };
}

/**
 * Smooth 3D orbital constellation sculpture (glossy specular sphere + tilted halo ribbons + orbiting pearl nodes).
 */
function render3DConstellation({ cx, cy, scale = 1, rotOffset = 0, accent = '#2dd4bf', secondary = '#f472b6' }) {
    const cam = { cx, cy, fov: 560 * scale, dist: 420 };
    const ring1 = render3DRing({ radius: 96, thickness: 2.6, rot: { rx: 1.05, ry: 0.35 + rotOffset, rz: 0.25 }, cam, color: accent, glowOpacity: 0.78 });
    const ring2 = render3DRing({ radius: 74, thickness: 2.2, rot: { rx: 0.55, ry: -0.6 + rotOffset, rz: -0.4 }, cam, color: secondary, glowOpacity: 0.72 });
    const ring3 = render3DRing({ radius: 120, thickness: 1.5, rot: { rx: 1.25, ry: -0.25 + rotOffset, rz: 0.52 }, cam, color: '#fbbf24', glowOpacity: 0.42 });

    const r = 34 * scale;
    const uid = `sph${Math.round(cx + cy * 3)}`;
    const sphere = `
    <defs>
        <radialGradient id="${uid}" cx="34%" cy="30%" r="72%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="35%" stop-color="${accent}"/>
            <stop offset="85%" stop-color="${secondary}"/>
            <stop offset="100%" stop-color="#0f172a"/>
        </radialGradient>
    </defs>
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="url(#${uid})" stroke="#ffffff" stroke-opacity="0.32" stroke-width="1.2"/>`;

    return `${ring3}${ring1}${sphere}${ring2}`;
}

/**
 * Generates smooth rounded capsule equalizer bars in curved 3D perspective for Voice AI & telemetry cards.
 */
function render3DWaveformBars({ cx, cy, bars = 15, heights = [], accent = '#2dd4bf', secondary = '#f472b6', yaw = -0.34, pitch = 0.28 }) {
    const cam = { cx, cy, fov: 620, dist: 480 };
    const rot = { rx: pitch, ry: yaw, rz: 0 };
    const capsules = [];
    const span = bars * 18;
    const palette = [accent, secondary, '#fbbf24'];
    for (let i = 0; i < bars; i++) {
        const h = heights[i] || (26 + Math.abs(Math.sin(i * 0.75)) * 78);
        const bx = -span / 2 + i * 18 + 9;
        const bz = Math.sin((i / bars) * Math.PI) * -45;
        const p = transformPoint({ x: bx, y: 0, z: bz }, rot, cam);
        const cw = Math.max(8, 12 * p.scale);
        const ch = Math.max(16, h * p.scale);
        const col = palette[i % palette.length];
        capsules.push({
            z: bz,
            svg: `<rect x="${(p.sx - cw / 2).toFixed(1)}" y="${(p.sy - ch / 2).toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" rx="${(cw / 2).toFixed(1)}" fill="${col}" fill-opacity="0.88" stroke="#ffffff" stroke-opacity="0.28" stroke-width="1"/>`
        });
    }
    return capsules.sort((a, b) => a.z - b.z).map(b => b.svg).join('');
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
