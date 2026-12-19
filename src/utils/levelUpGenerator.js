const axios = require('axios');
const sharp = require('sharp');
const { render3DBackdrop, render3DBox, render3DRing } = require('./nora3dCardEngine');

/**
 * Generates a Level-Up card image buffer with custom image background & shape presets.
 * Member uploaded changes ALWAYS overwrite server settings.
 */
async function generateLevelUpCard({ 
    oldLevel, 
    newLevel, 
    avatarUrl, 
    showPfp = true, 
    bgColor = '#111217', 
    accentColor = '#7c3aed', 
    borderColor = '#23252e',
    // Member image & shape (takes priority)
    userCustomBg = null,
    userShape = null,
    // Server fallbacks
    serverCustomBg = null,
    serverShape = 'rounded-rect'
}) {
    // Member changes ALWAYS overwrite server changes
    const finalBgImage = userCustomBg || serverCustomBg || null;
    const rawShape = (userShape && userShape !== 'default') ? userShape : (serverShape || 'rounded-rect');
    const shape = ['rounded-rect', 'capsule', 'hexagon', 'diamond', 'classic'].includes(rawShape) ? rawShape : 'rounded-rect';

    let avatarBase64 = '';
    if (showPfp && avatarUrl) {
        try {
            const response = await axios.get(avatarUrl, { responseType: 'arraybuffer', timeout: 5000 });
            const pngBuffer = await sharp(response.data)
                .resize(80, 80)
                .png()
                .toBuffer();
            avatarBase64 = `data:image/png;base64,${pngBuffer.toString('base64')}`;
        } catch (e) {
            console.error('Error fetching/processing avatar for level up card:', e.message);
        }
    }

    let customBgBase64 = '';
    if (finalBgImage) {
        try {
            if (finalBgImage.startsWith('data:image')) {
                customBgBase64 = finalBgImage;
            } else {
                const response = await axios.get(finalBgImage, { responseType: 'arraybuffer', timeout: 7000 });
                const pngBuffer = await sharp(response.data)
                    .resize(400, 140, { fit: 'cover' })
                    .png()
                    .toBuffer();
                customBgBase64 = `data:image/png;base64,${pngBuffer.toString('base64')}`;
            }
        } catch (e) {
            console.error('Error processing custom level-up card background:', e.message);
        }
    }

    // Dynamic Shape Clips
    let rx = 16;
    let cardClipSvg = '<rect width="400" height="140" rx="16" fill="url(#bgPattern)" />';
    let borderSvg = '<rect x="0.75" y="0.75" width="398.5" height="138.5" rx="15.25" fill="none" stroke="' + borderColor + '" stroke-width="1.5" />';

    if (shape === 'capsule') {
        rx = 30;
        cardClipSvg = '<rect width="400" height="140" rx="30" fill="url(#bgPattern)" />';
        borderSvg = '<rect x="0.75" y="0.75" width="398.5" height="138.5" rx="29.25" fill="none" stroke="' + borderColor + '" stroke-width="1.5" />';
    } else if (shape === 'hexagon') {
        cardClipSvg = '<polygon points="25,0 375,0 400,70 375,140 25,140 0,70" fill="url(#bgPattern)" />';
        borderSvg = '<polygon points="25,0 375,0 400,70 375,140 25,140 0,70" fill="none" stroke="' + borderColor + '" stroke-width="1.5" />';
    } else if (shape === 'classic') {
        rx = 4;
        cardClipSvg = '<rect width="400" height="140" rx="4" fill="url(#bgPattern)" />';
        borderSvg = '<rect x="0.75" y="0.75" width="398.5" height="138.5" rx="3.25" fill="none" stroke="' + borderColor + '" stroke-width="1.5" />';
    } else if (shape === 'diamond') {
        rx = 20;
        cardClipSvg = '<rect width="400" height="140" rx="20" fill="url(#bgPattern)" />';
        borderSvg = '<rect x="0.75" y="0.75" width="398.5" height="138.5" rx="19.25" fill="none" stroke="' + borderColor + '" stroke-width="2" />';
    }

    const backdrop = render3DBackdrop({
        width: 400,
        height: 140,
        accent: accentColor || '#38bdf8',
        secondary: '#7c3aed',
        prefix: 'lvl3d',
        floorTilt: 0.58,
        stars: 16
    });
    const badgeCube = render3DBox({
        w: 36, h: 36, d: 36,
        rot: { rx: 0.52, ry: 0.72, rz: 0.25 },
        cam: { cx: 348, cy: 70, fov: 440, dist: 340 },
        baseColor: '#19223a',
        rimColor: accentColor || '#38bdf8',
        edgeOpacity: 0.65
    });
    const avatarHalo = render3DRing({
        radius: 44,
        thickness: 2,
        rot: { rx: 1.1, ry: 0.35, rz: 0.25 },
        cam: { cx: 60, cy: 70, fov: 460, dist: 360 },
        color: accentColor || '#38bdf8',
        glowOpacity: 0.7
    });

    const svgString = `
    <svg width="400" height="140" viewBox="0 0 400 140" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <clipPath id="avatarClip">
                <circle cx="60" cy="70" r="36" />
            </clipPath>

            <pattern id="bgPattern" width="400" height="140" patternUnits="userSpaceOnUse">
                ${backdrop.defs}
                ${backdrop.markup}
                ${customBgBase64 ? `<image href="${customBgBase64}" x="0" y="0" width="400" height="140" preserveAspectRatio="xMidYMid slice" /><rect width="400" height="140" fill="rgba(7, 9, 16, 0.5)" />` : ''}
            </pattern>
        </defs>

        <!-- Base Shape Fill with 3D Backdrop Pattern -->
        ${cardClipSvg}
        ${badgeCube}
        ${avatarHalo}

        <!-- Shape Outline -->
        ${borderSvg}

        <!-- Avatar border & image -->
        <circle cx="60" cy="70" r="40" fill="none" stroke="${borderColor}" stroke-width="2" />
        ${avatarBase64 ? `
        <image href="${avatarBase64}" x="24" y="34" width="72" height="72" clip-path="url(#avatarClip)" />
        ` : `
        <circle cx="60" cy="70" r="36" fill="${bgColor}" />
        <text x="60" y="76" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="bold" fill="${accentColor}" text-anchor="middle">@</text>
        `}

        <!-- Level-up Text details -->
        <text x="128" y="54" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="900" fill="#ffffff" letter-spacing="-0.4">Level-up!</text>

        <text x="128" y="96" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="800" fill="${accentColor}">
            ${oldLevel} <tspan fill="#cbd5e1" font-weight="400">&rarr;</tspan> ${newLevel}
        </text>
    </svg>
    `.trim();

    return await sharp(Buffer.from(svgString))
        .png()
        .toBuffer();
}

module.exports = {
    generateLevelUpCard
};
