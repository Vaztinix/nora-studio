const sharp = require('sharp');
const { getTotalXPForLevel } = require('./noraLeveling');
const { render3DBackdrop, render3DBox, render3DRing } = require('./nora3dCardEngine');

function escXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Fast non-blocking image buffer fetcher using native fetch and AbortController.
 */
async function fetchImageBuffer(url, timeoutMs = 1500) {
    if (!url || typeof url !== 'string') return null;
    if (url.startsWith('data:image')) {
        try {
            const base64Data = url.split(',')[1];
            return Buffer.from(base64Data, 'base64');
        } catch (e) {
            return null;
        }
    }
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        const res = await fetch(url, {
            signal: controller.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
        });
        clearTimeout(timeoutId);
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();
        return Buffer.from(arrayBuf);
    } catch (e) {
        return null;
    }
}

async function buildCircleAvatarDataUri(avatarUrl, size) {
    if (!avatarUrl) return '';
    try {
        const rawAvatar = await fetchImageBuffer(avatarUrl, 1500);
        if (!rawAvatar) return '';
        const half = Math.round(size / 2);
        const circleMask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${half}" cy="${half}" r="${half}" fill="#ffffff"/></svg>`);
        const resized = await sharp(rawAvatar).resize(size, size).png().toBuffer();
        const avatarPng = await sharp(resized).composite([{ input: circleMask, blend: 'dest-in' }]).png().toBuffer();
        return `data:image/png;base64,${avatarPng.toString('base64')}`;
    } catch (_) {
        return '';
    }
}

function renderPodiumSlot(user, xCenter, yBase, pillarHeight, pillarWidth, avatarSize, ringColor, badgeBg, labelText, avatarBase64, lang = 'en') {
    if (!user) return '';
    const I18n = require('./i18n');
    const fontFam = I18n.getSvgFontFamily();
    const rHalf = Math.round(avatarSize / 2);
    const avTop = yBase - pillarHeight - avatarSize - 18;
    const avLeft = Math.round(xCenter - rHalf);
    const pillarY = yBase - pillarHeight;
    const safeName = escXml(String(user.username || 'User').slice(0, 16));
    const safeXp = Number(user.totalXp || 0).toLocaleString();
    const lvlLabel = escXml(I18n.tImage(lang, 'img_lvl_short', { level: user.level || 0 }));

    // Sculpted 3D extruded monolith pedestal rendered via 3D perspective engine
    const cam3d = { cx: xCenter, cy: pillarY + pillarHeight * 0.52, fov: 620, dist: 500 };
    const monolithSvg = render3DBox({
        w: pillarWidth - 28,
        h: pillarHeight - 10,
        d: 68,
        center: { x: 0, y: 0, z: 0 },
        rot: { rx: 0.14, ry: user.rank === 2 ? 0.24 : (user.rank === 3 ? -0.24 : 0.08), rz: 0 },
        cam: cam3d,
        baseColor: user.rank === 1 ? '#1e2136' : '#141928',
        rimColor: ringColor,
        edgeOpacity: 0.65,
        faceOpacity: 0.96
    });
    const haloRing = render3DRing({
        radius: avatarSize * 0.68,
        thickness: 1.8,
        rot: { rx: 1.18, ry: user.rank === 2 ? 0.35 : -0.35, rz: 0.1 },
        cam: { cx: xCenter, cy: avTop + rHalf, fov: 560, dist: 420 },
        color: ringColor,
        glowOpacity: 0.65
    });

    return `
    <g>
        <!-- True 3D Extruded Pedestal Monolith -->
        ${monolithSvg}
        ${haloRing}

        <!-- Avatar & Illuminated Ring -->
        ${avatarBase64 ? `
        <image href="${avatarBase64}" x="${avLeft}" y="${avTop}" width="${avatarSize}" height="${avatarSize}" />
        ` : `
        <circle cx="${xCenter}" cy="${avTop + rHalf}" r="${rHalf}" fill="#171c2b" />
        <text x="${xCenter}" y="${avTop + rHalf + 7}" font-family="${fontFam}" font-size="20" font-weight="800" fill="${ringColor}" text-anchor="middle">#${user.rank}</text>
        `}
        <circle cx="${xCenter}" cy="${avTop + rHalf}" r="${rHalf}" fill="none" stroke="${ringColor}" stroke-width="2.6" />

        <!-- Floating Rank Crest Above Monolith -->
        <rect x="${xCenter - 48}" y="${pillarY - 12}" width="96" height="22" rx="11" fill="#090c14" stroke="${ringColor}" stroke-width="1.4"/>
        <text x="${xCenter}" y="${pillarY + 3}" font-family="${fontFam}" font-size="10.5" font-weight="800" fill="${ringColor}" text-anchor="middle">${escXml(labelText)}</text>

        <!-- Clean Scannable Identity Readout -->
        <text x="${xCenter}" y="${pillarY + 34}" font-family="${fontFam}" font-size="15.5" font-weight="800" fill="#f8fafc" text-anchor="middle">@${safeName}</text>
        <text x="${xCenter}" y="${pillarY + 54}" font-family="${fontFam}" font-size="12" font-weight="700" fill="${ringColor}" text-anchor="middle">${lvlLabel}</text>
        <text x="${xCenter}" y="${pillarY + 73}" font-family="${fontFam}" font-size="12" font-weight="600" fill="#cbd5e1" text-anchor="middle">${safeXp} XP</text>
    </g>
    `;
}

/**
 * Generates a leaderboard card PNG highlighting the Top 3 Champions on a pedestal on Page 1,
 * with remaining users stacked cleanly below and paginated across subsequent pages.
 */
async function generateLeaderboard({ guildName, page, totalPages, users, bgColor = '#090a10', accentColor = '#6366f1', borderColor = '#232538', lang = 'en' }) {
    const I18n = require('./i18n');
    const fontFam = I18n.getSvgFontFamily();
    const safeUsers = Array.isArray(users) ? users : [];
    const showPodium = page === 1 && safeUsers.some(u => u.rank <= 3);
    const podiumUsers = showPodium ? safeUsers.filter(u => u.rank <= 3) : [];
    const listUsers = showPodium ? safeUsers.filter(u => u.rank > 3) : safeUsers;

    const avatarEntries = await Promise.all(safeUsers.map(async (u) => {
        const size = (showPodium && u.rank <= 3) ? (u.rank === 1 ? 76 : 64) : 50;
        const b64 = await buildCircleAvatarDataUri(u.avatarUrl, size);
        return [u.userId, b64];
    }));
    const avatarMap = new Map(avatarEntries);

    const width = 860;
    const headerHeight = 98;
    const podiumHeight = showPodium ? 248 : 0;
    const listSectionTitleH = showPodium && listUsers.length > 0 ? 32 : 0;
    const rowHeight = 72;
    const footerHeight = 42;
    const totalHeight = Math.max(300, headerHeight + podiumHeight + listSectionTitleH + (listUsers.length * rowHeight) + footerHeight);

    let podiumSvg = '';
    if (showPodium) {
        const u1 = podiumUsers.find(u => u.rank === 1) || null;
        const u2 = podiumUsers.find(u => u.rank === 2) || null;
        const u3 = podiumUsers.find(u => u.rank === 3) || null;
        const yBase = headerHeight + podiumHeight - 12;

        podiumSvg = `
            <!-- Champions Podium Frame -->
            <rect x="36" y="${headerHeight}" width="788" height="${podiumHeight - 10}" rx="14" fill="#0d0f15" stroke="#1f2330" stroke-width="1"/>
            <text x="54" y="${headerHeight + 24}" font-family="${fontFam}" font-size="11" font-weight="700" fill="#8a8f98" letter-spacing="1">${escXml(I18n.tImage(lang, 'img_lb_podium'))}</text>
            ${u2 ? renderPodiumSlot(u2, 185, yBase, 102, 210, 64, '#cbd5e1', '#181c24', I18n.tImage(lang, 'img_lb_silver'), avatarMap.get(u2.userId), lang) : ''}
            ${u1 ? renderPodiumSlot(u1, 430, yBase, 126, 232, 76, '#fbbf24', '#231d0d', I18n.tImage(lang, 'img_lb_gold'), avatarMap.get(u1.userId), lang) : ''}
            ${u3 ? renderPodiumSlot(u3, 675, yBase, 88, 210, 64, '#f59e0b', '#23170b', I18n.tImage(lang, 'img_lb_bronze'), avatarMap.get(u3.userId), lang) : ''}
        `;
    }

    const rowsStartY = headerHeight + podiumHeight + listSectionTitleH;
    const contendersRange = listUsers[0]?.rank ? ` (#${listUsers[0].rank} – #${listUsers[listUsers.length - 1].rank})` : '';
    let svgRows = listSectionTitleH > 0
        ? `<text x="40" y="${headerHeight + podiumHeight + 20}" font-family="${fontFam}" font-size="11" font-weight="700" fill="#8a8f98" letter-spacing="1">${escXml(I18n.tImage(lang, 'img_lb_contenders'))}${escXml(contendersRange)}</text>`
        : '';

    listUsers.forEach((u, index) => {
        const yOffset = rowsStartY + (index * rowHeight);
        const avatarBase64 = avatarMap.get(u.userId);
        const currentLevel = u.level || 0;
        const totalXpRaw = u.totalXp || 0;
        const xpFloor = getTotalXPForLevel(currentLevel);
        const xpGoal = getTotalXPForLevel(currentLevel + 1);
        const xpProgress = Math.max(0, totalXpRaw - xpFloor);
        const xpStep = Math.max(1, xpGoal - xpFloor);
        const progressPercent = Math.min(100, Math.max(0, (xpProgress / xpStep) * 100));
        const fillW = Math.min(540, Math.round((progressPercent / 100) * 540));

        const rankColor = '#cbd5e1';
        const safeUsername = escXml(u.username || 'User');
        const rowLvlLabel = escXml(I18n.tImage(lang, 'img_lvl_short', { level: u.level }));

        svgRows += `
        <g transform="translate(36, ${yOffset})">
            <rect width="788" height="62" rx="12" fill="#12141c" stroke="#222532" stroke-width="1"/>
            <rect x="14" y="14" width="48" height="34" rx="8" fill="#1a1d27" stroke="#2c3040" stroke-width="1"/>
            <text x="38" y="36" font-family="${fontFam}" font-size="13" font-weight="800" fill="${rankColor}" text-anchor="middle">#${u.rank}</text>

            ${avatarBase64 ? `
            <image href="${avatarBase64}" x="74" y="6" width="50" height="50" />
            ` : `
            <circle cx="99" cy="31" r="25" fill="#181a28" />
            <text x="99" y="37" font-family="${fontFam}" font-size="16" font-weight="800" fill="${escXml(accentColor)}" text-anchor="middle">@</text>
            `}
            <circle cx="99" cy="31" r="25" fill="none" stroke="#2e3344" stroke-width="1.2" />

            <text x="140" y="29" font-family="${fontFam}" font-size="15" font-weight="700" fill="#f7f8f8">@${safeUsername}</text>
            <rect x="140" y="37" width="66" height="17" rx="8.5" fill="#1a1d2a" stroke="${escXml(accentColor)}" stroke-opacity="0.45" stroke-width="1"/>
            <text x="173" y="49" font-family="${fontFam}" font-size="9.5" font-weight="800" fill="#c7d2fe" text-anchor="middle">${rowLvlLabel}</text>

            <text x="768" y="29" font-family="${fontFam}" font-size="14" font-weight="700" fill="#ffffff" text-anchor="end">
                ${Number(u.totalXp || 0).toLocaleString()} <tspan fill="#64748b" font-weight="600" font-size="11">XP</tspan>
            </text>

            <rect x="214" y="43" width="540" height="6" rx="3" fill="#090a0f" />
            ${fillW > 0 ? `<rect x="214" y="43" width="${fillW}" height="6" rx="3" fill="${escXml(accentColor)}" />` : ''}
        </g>
        `;
    });

    const safeGuildHeader = escXml(guildName || 'Leaderboard').toUpperCase();
    const headerTitle = escXml(I18n.tImage(lang, 'img_lb_title'));
    const pageLabel = escXml(I18n.tImage(lang, 'img_lb_page', { p: page, t: totalPages }));
    const footerLabel = escXml(I18n.tImage(lang, 'img_lb_footer'));
    const backdrop = render3DBackdrop({
        width,
        height: totalHeight,
        accent: accentColor || '#38bdf8',
        secondary: '#5e6ad2',
        prefix: 'lb3d',
        floorTilt: 0.56,
        stars: 28
    });

    const svgString = `
    <svg width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}" xmlns="http://www.w3.org/2000/svg">
        ${backdrop.defs}
        ${backdrop.markup}

        <!-- Top Header -->
        <rect x="36" y="26" width="5" height="44" rx="2.5" fill="${escXml(accentColor)}" />
        <text x="52" y="48" font-family="${fontFam}" font-size="22" font-weight="800" fill="#f8fafc" letter-spacing="-0.3">${headerTitle}</text>
        <text x="52" y="68" font-family="${fontFam}" font-size="11" font-weight="700" fill="${escXml(accentColor)}" letter-spacing="0.8">${safeGuildHeader}</text>

        <rect x="688" y="32" width="136" height="30" rx="8" fill="#0d111b" stroke="#2a3248" stroke-width="1.2"/>
        <text x="756" y="51" font-family="${fontFam}" font-size="10.5" font-weight="700" fill="#cbd5e1" text-anchor="middle" letter-spacing="0.5">${pageLabel}</text>

        ${podiumSvg}
        ${svgRows}

        <text x="430" y="${totalHeight - 16}" font-family="${fontFam}" font-size="10" font-weight="600" fill="#94a3b8" text-anchor="middle" letter-spacing="0.8">${footerLabel}</text>
    </svg>
    `.trim();

    return await sharp(Buffer.from(svgString))
        .png({ compressionLevel: 8, quality: 88 })
        .toBuffer();
}

module.exports = {
    generateLeaderboard
};
