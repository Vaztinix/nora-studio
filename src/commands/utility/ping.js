const { SlashCommandBuilder, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const sharp = require('sharp');
const sequelize = require('../../database/db');
const { render3DBackdrop, render3DConstellation, render3DBox, escXml } = require('../../utils/nora3dCardEngine');
const { SIGNATURE_QUOTES, PUBLIC_ORIGIN, resolveLang } = require('../../utils/commandUX');
const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
const I18n = require('../../utils/i18n');

async function buildPingImage({ wsPing, apiRoundtrip, dbLatency, heapMB, guildCount }) {
    const statusColor = (wsPing > 250 || apiRoundtrip > 350) ? '#eb5757' : (wsPing > 120 || apiRoundtrip > 200) ? '#f2c94c' : '#4cb782';
    const stateWord = (wsPing > 250 || apiRoundtrip > 350) ? 'HIGH LATENCY' : (wsPing > 120 || apiRoundtrip > 200) ? 'MODERATE' : 'OPTIMAL';
    const width = 820;
    const height = 280;
    const backdrop = render3DBackdrop({
        width,
        height,
        accent: statusColor,
        secondary: '#38bdf8',
        prefix: 'png3d',
        floorTilt: 0.6,
        stars: 24
    });
    const core = render3DConstellation({ cx: 700, cy: 140, scale: 0.85, rotOffset: 0.15, accent: statusColor, secondary: '#5e6ad2' });

    const cards = [
        ['GATEWAY WS', `${wsPing} ms`, '#38bdf8'],
        ['REST API', `${apiRoundtrip} ms`, statusColor],
        ['SQLITE VAULT', dbLatency >= 0 ? `${dbLatency} ms` : 'OFFLINE', '#a5b4fc']
    ].map(([lbl, val, col], idx) => {
        const cx = 124 + idx * 176;
        const slab = render3DBox({
            w: 158, h: 92, d: 20,
            rot: { rx: 0.15, ry: -0.18 + idx * 0.14, rz: 0 },
            cam: { cx, cy: 162, fov: 640, dist: 480 },
            baseColor: '#121827',
            rimColor: col,
            edgeOpacity: 0.55
        });
        return `${slab}
        <text x="${cx - 60}" y="142" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#94a3b8" letter-spacing="0.8">${escXml(lbl)}</text>
        <text x="${cx - 60}" y="180" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="${col}">${escXml(val)}</text>`;
    }).join('');

    const svg = `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
        ${backdrop.defs}
        ${backdrop.markup}
        ${core}
        <text x="42" y="54" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#ffffff">Nora Network Diagnostics</text>
        <rect x="42" y="68" width="166" height="24" rx="12" fill="#0d121d" stroke="${statusColor}" stroke-opacity="0.65" stroke-width="1.2"/>
        <circle cx="58" cy="80" r="4" fill="${statusColor}"/>
        <text x="70" y="84" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="800" fill="${statusColor}">${stateWord}</text>
        ${cards}
        <text x="42" y="250" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="600" fill="#94a3b8">RAM Heap: ${heapMB} MB  •  Protected Communities: ${guildCount}</text>
    </svg>`.trim();

    return await sharp(Buffer.from(svg)).png().toBuffer();
}

module.exports = {
    category: 'utility',
    noAutoDefer: true,
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Check 3D real-time gateway heartbeat, API latency, and database speed.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true),

    async execute(interaction) {
        const start = Date.now();
        await interaction.deferReply().catch(() => {});
        const apiRoundtrip = Math.max(1, Date.now() - start);
        const wsPing = Math.max(1, Math.round(interaction.client.ws?.ping || 24));

        const measureDb = async () => {
            try {
                const s = Date.now();
                await sequelize.query('SELECT 1+1 AS result;');
                return Math.max(1, Date.now() - s);
            } catch (_) {
                return -1;
            }
        };

        const renderPayload = async (apiMs, wsMs, dbMs) => {
            const mem = process.memoryUsage();
            const heapMB = (mem.heapUsed / 1024 / 1024).toFixed(1);
            const guildCount = interaction.client.guilds?.cache?.size || 1;
            const imgBuf = await buildPingImage({ wsPing: wsMs, apiRoundtrip: apiMs, dbLatency: dbMs, heapMB, guildCount });
            const attachment = new AttachmentBuilder(imgBuf, { name: 'nora-ping-3d.png' });
            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('btn_ping_refresh').setLabel('Measure Again').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setLabel('Live Status Page').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/status`)
            );
            const v2 = buildEmbedV2Container({
                color: wsMs > 250 ? COLORS.ERROR : wsMs > 120 ? COLORS.WARNING : COLORS.SUCCESS,
                title: 'Nora Live Connection Pulse',
                description: `Gateway: \`${wsMs}ms\`  •  API: \`${apiMs}ms\`  •  Vault: \`${dbMs >= 0 ? dbMs + 'ms' : 'Standby'}\``,
                image: 'attachment://nora-ping-3d.png',
                footer: { text: SIGNATURE_QUOTES.stars }
            }, [buttons]);
            const lang = await resolveLang(interaction);
            return { payload: I18n.localizePayload({ components: v2.components, flags: v2.flags, files: [attachment] }, lang), buttons };
        };

        const dbLatency = await measureDb();
        const { payload, buttons } = await renderPayload(apiRoundtrip, wsPing, dbLatency);
        const msg = await interaction.editReply({ ...payload, fetchReply: true }).catch(() => null);

        if (msg && typeof msg.createMessageComponentCollector === 'function') {
            const collector = msg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 60000 });
            collector.on('collect', async (btnInt) => {
                if (btnInt.customId !== 'btn_ping_refresh') return;
                const rStart = Date.now();
                await btnInt.deferUpdate().catch(() => {});
                const freshDb = await measureDb();
                const freshWs = Math.max(1, Math.round(interaction.client.ws?.ping || 24));
                const freshApi = Math.max(1, Date.now() - rStart);
                const fresh = await renderPayload(freshApi, freshWs, freshDb);
                await interaction.editReply(fresh.payload).catch(() => {});
            });
            collector.on('end', async () => {
                const disabled = ActionRowBuilder.from(buttons);
                disabled.components[0].setDisabled(true);
                await interaction.editReply({ components: [disabled] }).catch(() => {});
            });
        }
    }
};
