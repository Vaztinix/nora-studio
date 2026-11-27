const { SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const sharp = require('sharp');
const StatusFlag = require('../../database/models/StatusFlag');

function escXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

module.exports = {
    category: 'utility',
    noAutoDefer: true,
    data: new SlashCommandBuilder()
        .setName('info')
        .setDescription('View Nora bot stats and live operational status.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true),

    async execute(interaction) {
        await interaction.deferReply().catch(() => {});

        const wsPing = interaction.client.ws.ping;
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

        let statusText = 'Online';
        let statusColor = '#22c55e';
        if (activeFlags.some(f => f.severity === 'outage')) {
            statusText = 'Outage';
            statusColor = '#ef4444';
        } else if (activeFlags.some(f => f.severity === 'degraded') || ping > 250) {
            statusText = 'Degraded';
            statusColor = '#eab308';
        } else if (activeFlags.some(f => f.severity === 'maintenance')) {
            statusText = 'Maintenance';
            statusColor = '#94a3b8';
        }

        const uptimeSecs = Math.floor(process.uptime());
        const d = Math.floor(uptimeSecs / 86400);
        const h = Math.floor((uptimeSecs % 86400) / 3600);
        const m = Math.floor((uptimeSecs % 3600) / 60);
        const uptimeStr = d > 0 ? `${d}d ${h}h ${m}m` : (h > 0 ? `${h}h ${m}m` : `${Math.max(1, m)}m`);

        const width = 760;
        const height = 316;

        // Clean architectural telemetry card — essential bot stats and status only
        const svgCard = `
        <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
            <rect width="${width}" height="${height}" rx="14" fill="#101218" stroke="#232734" stroke-width="1.5" />

            <!-- Header -->
            <text x="28" y="42" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="20" font-weight="700" fill="#f7f8f8">${escXml(interaction.client.user?.username || 'Nora')}</text>
            <text x="28" y="61" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="500" fill="#8a8f98">Bot Stats &amp; Live Status</text>

            <!-- Status Pill -->
            <rect x="606" y="24" width="126" height="32" rx="8" fill="#161922" stroke="${statusColor}" stroke-opacity="0.45" stroke-width="1" />
            <circle cx="624" cy="40" r="4.5" fill="${statusColor}" />
            <text x="638" y="44" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#f7f8f8">${escXml(statusText)}</text>

            <line x1="28" y1="80" x2="732" y2="80" stroke="#1e222e" stroke-width="1" />

            <!-- Row 1 -->
            <g transform="translate(28, 98)">
                <rect width="222" height="84" rx="10" fill="#151821" stroke="#212533" stroke-width="1" />
                <text x="16" y="28" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#8a8f98" letter-spacing="0.6">SERVERS</text>
                <text x="16" y="60" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="26" font-weight="700" fill="#ffffff">${escXml(totalServers.toLocaleString())}</text>
            </g>

            <g transform="translate(269, 98)">
                <rect width="222" height="84" rx="10" fill="#151821" stroke="#212533" stroke-width="1" />
                <text x="16" y="28" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#8a8f98" letter-spacing="0.6">MEMBERS</text>
                <text x="16" y="60" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="26" font-weight="700" fill="#ffffff">${escXml(totalMembers.toLocaleString())}</text>
            </g>

            <g transform="translate(510, 98)">
                <rect width="222" height="84" rx="10" fill="#151821" stroke="#212533" stroke-width="1" />
                <text x="16" y="28" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#8a8f98" letter-spacing="0.6">PING</text>
                <text x="16" y="60" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="26" font-weight="700" fill="${statusColor}">${ping} ms</text>
            </g>

            <!-- Row 2 -->
            <g transform="translate(28, 196)">
                <rect width="222" height="84" rx="10" fill="#151821" stroke="#212533" stroke-width="1" />
                <text x="16" y="28" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#8a8f98" letter-spacing="0.6">UPTIME</text>
                <text x="16" y="60" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="24" font-weight="700" fill="#ffffff">${escXml(uptimeStr)}</text>
            </g>

            <g transform="translate(269, 196)">
                <rect width="222" height="84" rx="10" fill="#151821" stroke="#212533" stroke-width="1" />
                <text x="16" y="28" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#8a8f98" letter-spacing="0.6">SHARDS</text>
                <text x="16" y="60" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="24" font-weight="700" fill="#ffffff">Shard 0 / ${shardCount}</text>
            </g>

            <g transform="translate(510, 196)">
                <rect width="222" height="84" rx="10" fill="#151821" stroke="#212533" stroke-width="1" />
                <text x="16" y="28" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#8a8f98" letter-spacing="0.6">MEMORY</text>
                <text x="16" y="60" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="24" font-weight="700" fill="#ffffff">${heapUsedMB} MB</text>
            </g>
        </svg>
        `.trim();

        const pngBuffer = await sharp(Buffer.from(svgCard)).png().toBuffer();
        const attachment = new AttachmentBuilder(pngBuffer, { name: 'nora-info.png' });

        return await interaction.editReply({
            content: '',
            embeds: [],
            components: [],
            files: [attachment]
        });
    }
};
