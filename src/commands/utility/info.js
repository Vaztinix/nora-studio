const { SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const sharp = require('sharp');
const StatusFlag = require('../../database/models/StatusFlag');
const I18n = require('../../utils/i18n');
const { render3DBackdrop, render3DConstellation, render3DBox, render3DWaveformBars, escXml } = require('../../utils/nora3dCardEngine');
const { SIGNATURE_QUOTES } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    noAutoDefer: true,
    data: new SlashCommandBuilder()
        .setName('info')
        .setDescription('View Nora 5.0 3D system telemetry, uptime, and privacy guarantees.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true),

    async execute(interaction) {
        await interaction.deferReply().catch(() => {});

        const wsPing = interaction.client.ws?.ping;
        const ping = wsPing > 0 ? Math.round(wsPing) : 25;
        const totalServers = interaction.client.guilds.cache.size;
        const shardCount = interaction.client.shard ? interaction.client.shard.count : 1;
        const totalMembers = interaction.client.guilds.cache.reduce((acc, g) => acc + (g.memberCount || 0), 0)
            || interaction.client.users.cache.size;

        const memUsage = process.memoryUsage();
        const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);

        let activeFlags = [];
        try {
            activeFlags = await StatusFlag.findAll({ where: { isResolved: false } }).catch(() => []);
        } catch (_) {}

        const activeLang = (typeof interaction._getNoraLanguage === 'function' ? await interaction._getNoraLanguage() : interaction.noraLang) || 'en';
        const fontFam = I18n.getSvgFontFamily();

        let statusText = I18n.tImage(activeLang, 'img_online');
        let statusColor = '#4cb782';
        if (activeFlags.some(f => f.severity === 'outage')) {
            statusText = I18n.tImage(activeLang, 'img_outage');
            statusColor = '#eb5757';
        } else if (activeFlags.some(f => f.severity === 'degraded') || ping > 250) {
            statusText = I18n.tImage(activeLang, 'img_degraded');
            statusColor = '#f2c94c';
        } else if (activeFlags.some(f => f.severity === 'maintenance')) {
            statusText = I18n.tImage(activeLang, 'img_maintenance');
            statusColor = '#94a3b8';
        }

        const uptimeSecs = Math.floor(process.uptime());
        const d = Math.floor(uptimeSecs / 86400);
        const h = Math.floor((uptimeSecs % 86400) / 3600);
        const m = Math.floor((uptimeSecs % 3600) / 60);
        const uptimeStr = d > 0 ? `${d}d ${h}h ${m}m` : (h > 0 ? `${h}h ${m}m` : `${Math.max(1, m)}m`);

        const width = 840;
        const height = 390;
        const backdrop = render3DBackdrop({
            width,
            height,
            accent: '#38bdf8',
            secondary: '#5e6ad2',
            prefix: 'inf3d',
            floorTilt: 0.62,
            stars: 34
        });
        const orbCenter = render3DConstellation({
            cx: 725, cy: 132, scale: 0.92, rotOffset: 0.32,
            accent: statusColor, secondary: '#5e6ad2'
        });
        const miniBars = render3DWaveformBars({
            cx: 725, cy: 300, bars: 9,
            heights: [32, 54, 42, 72, 86, 68, 48, 60, 36],
            accent: '#38bdf8', secondary: statusColor
        });

        const metrics = [
            [I18n.tImage(activeLang, 'img_servers'), totalServers.toLocaleString(), '#ffffff'],
            [I18n.tImage(activeLang, 'img_members'), totalMembers.toLocaleString(), '#ffffff'],
            [I18n.tImage(activeLang, 'img_ping'), `${ping} ms`, statusColor],
            [I18n.tImage(activeLang, 'img_uptime'), uptimeStr, '#38bdf8'],
            [I18n.tImage(activeLang, 'img_shards'), I18n.tImage(activeLang, 'img_shard_label', { n: 0, c: shardCount }), '#a5b4fc'],
            [I18n.tImage(activeLang, 'img_memory'), `${heapUsedMB} MB`, '#cbd5e1']
        ];

        const metricSlabs = metrics.map(([lbl, val, col], idx) => {
            const colIdx = idx % 3;
            const rowIdx = Math.floor(idx / 3);
            const sx = 122 + colIdx * 188;
            const sy = 152 + rowIdx * 96;
            const slab = render3DBox({
                w: 170, h: 78, d: 18,
                rot: { rx: 0.14, ry: -0.14 + colIdx * 0.12, rz: 0 },
                cam: { cx: sx, cy: sy, fov: 660, dist: 500 },
                baseColor: '#121726',
                rimColor: col === '#ffffff' ? '#38bdf8' : col,
                edgeOpacity: 0.45,
                faceOpacity: 0.9
            });
            return `${slab}
            <text x="${sx - 68}" y="${sy - 12}" font-family="${fontFam}" font-size="10.5" font-weight="700" fill="#94a3b8" letter-spacing="0.7">${escXml(lbl)}</text>
            <text x="${sx - 68}" y="${sy + 20}" font-family="${fontFam}" font-size="22" font-weight="800" fill="${col}">${escXml(val)}</text>`;
        }).join('');

        const svgCard = `
        <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
            ${backdrop.defs}
            ${backdrop.markup}
            ${orbCenter}
            ${miniBars}

            <text x="36" y="48" font-family="${fontFam}" font-size="24" font-weight="800" fill="#ffffff" letter-spacing="-0.3">${escXml(interaction.client.user?.username || 'Nora 5.0')}</text>
            <text x="36" y="70" font-family="${fontFam}" font-size="12.5" font-weight="600" fill="#7dd3fc">${escXml(I18n.tImage(activeLang, 'img_bot_stats_subtitle'))}</text>

            <rect x="442" y="28" width="154" height="32" rx="16" fill="#0c101b" stroke="${statusColor}" stroke-opacity="0.65" stroke-width="1.3"/>
            <circle cx="462" cy="44" r="5" fill="${statusColor}"/>
            <text x="476" y="49" font-family="${fontFam}" font-size="12.5" font-weight="700" fill="#f8fafc">${escXml(statusText)}</text>

            ${metricSlabs}

            <text x="36" y="366" font-family="${fontFam}" font-size="11" font-weight="600" fill="#94a3b8">${escXml(SIGNATURE_QUOTES.home)} • Zero-Access RAM</text>
        </svg>`.trim();

        const pngBuffer = await sharp(Buffer.from(svgCard)).png().toBuffer();
        const attachment = new AttachmentBuilder(pngBuffer, { name: 'nora-info-3d.png' });

        return await interaction.editReply({
            files: [attachment]
        });
    }
};
