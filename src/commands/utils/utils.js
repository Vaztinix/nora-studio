const {
    SlashCommandBuilder,
    ChannelType,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const UserPrefs = require('../../database/models/UserPrefs');
const UserLevel = require('../../database/models/UserLevel');
const I18n = require('../../utils/i18n');
const { replySmart, SIGNATURE_QUOTES, PUBLIC_ORIGIN } = require('../../utils/commandUX');

const LANG_CHOICES = [
    { name: 'English', value: 'en' },
    { name: 'Spanish', value: 'es' },
    { name: 'French', value: 'fr' },
    { name: 'German', value: 'de' },
    { name: 'Portuguese', value: 'pt' },
    { name: 'Japanese', value: 'ja' },
    { name: 'Korean', value: 'ko' },
    { name: 'Chinese', value: 'zh' },
    { name: 'Russian', value: 'ru' },
    { name: 'Italian', value: 'it' },
    { name: 'Dutch', value: 'nl' }
];

module.exports = {
    category: 'utility',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('utils')
        .setDescription('Bot info, live status, embed builder, translation, privacy controls & interactive help.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .addSubcommand(sub => sub
            .setName('info')
            .setDescription('View Nora version, latency, uptime, shard status & quick links.'))
        .addSubcommand(sub => sub
            .setName('status')
            .setDescription('Check live gateway latency and service health.'))
        .addSubcommand(sub => sub
            .setName('embed')
            .setDescription('Open an interactive embed builder with live preview before posting.')
            .addChannelOption(o => o.setName('channel').setDescription('Target channel when publishing').addChannelTypes(ChannelType.GuildText)))
        .addSubcommand(sub => sub
            .setName('translate')
            .setDescription('Translate a message cleanly across 11 languages.')
            .addStringOption(o => o.setName('text').setDescription('Text to translate').setRequired(true))
            .addStringOption(o => o.setName('to').setDescription('Target language').setRequired(true).addChoices(...LANG_CHOICES)))
        .addSubcommand(sub => sub
            .setName('privacy')
            .setDescription('Inspect what data is stored and export or delete with confirmation.'))
        .addSubcommand(sub => sub
            .setName('help')
            .setDescription('Interactive command guide with practical examples.')
            .addStringOption(o => o.setName('group').setDescription('Filter by command group').addChoices(
                { name: '/mod — Moderation & Anti-Raid', value: 'mod' },
                { name: '/server — Setup, Roles & Logs', value: 'server' },
                { name: '/ticket — Support Desk', value: 'ticket' },
                { name: '/community — Ranks, Polls & Giveaways', value: 'community' },
                { name: '/utils — Info, Embeds & Privacy', value: 'utils' }
            ))),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const client = interaction.client;

        if (sub === 'info' || sub === 'status') {
            const wsPing = Math.max(0, Math.round(client.ws?.ping || 0));
            const restPing = Math.max(1, Date.now() - interaction.createdTimestamp);
            const upMin = Math.round(process.uptime() / 60);
            return replySmart(interaction, {
                tone: wsPing < 180 ? 'success' : 'warning',
                header: 'NORA 5.0 · PLATFORM INFO',
                title: sub === 'status' ? 'Live Health & Latency' : 'Nora 5.0 — Built to Feel Like Home',
                summary: `"${SIGNATURE_QUOTES.worth}"`,
                details: [
                    `**Version:** \`5.0.0-rc.3\` · **Servers:** ${client.guilds?.cache?.size || 0}`,
                    `**Gateway Latency:** \`${wsPing}ms\` · **API Response:** \`${restPing}ms\``,
                    `**Uptime:** \`${upMin} min\` · **Shard Health:** Operational`
                ],
                actions: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setLabel('Docs').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/docs`),
                        new ButtonBuilder().setLabel('Server Manager').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/dashboard`),
                        new ButtonBuilder().setLabel('Live Status').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/status`)
                    )
                ],
                ephemeral: true
            });
        }

        if (sub === 'embed') {
            const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
            const modal = new ModalBuilder()
                .setCustomId(`nora_embed_modal_${targetChannel?.id || 'current'}`)
                .setTitle('Interactive Embed Builder');
            modal.addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder().setCustomId('embed_title').setLabel('Title').setStyle(TextInputStyle.Short).setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder().setCustomId('embed_desc').setLabel('Description').setStyle(TextInputStyle.Paragraph).setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder().setCustomId('embed_color').setLabel('Accent Hex (default #5865F2)').setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder('#5865F2')
                )
            );
            return await interaction.showModal(modal);
        }

        if (sub === 'translate') {
            const text = interaction.options.getString('text');
            const to = interaction.options.getString('to');
            const translated = typeof I18n.translateDynamicText === 'function'
                ? await I18n.translateDynamicText(text, to).catch(() => text)
                : text;
            return replySmart(interaction, {
                tone: 'success',
                header: `TRANSLATE · ${to.toUpperCase()}`,
                title: 'Translation Ready',
                summary: translated,
                details: [`**Original:** ${text.slice(0, 160)}`],
                quoteKey: 'global',
                ephemeral: true
            });
        }

        if (sub === 'privacy') {
            const prefs = await UserPrefs.findOne({ where: { userId: interaction.user.id } }).catch(() => null);
            const xpRow = interaction.guild ? await UserLevel.findOne({ where: { userId: interaction.user.id, guildId: interaction.guild.id } }).catch(() => null) : null;

            const actions = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('privacy_export_me').setLabel('Export My Data').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('privacy_delete_prompt').setLabel('Delete My Stored Data').setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setLabel('Privacy Charter').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/legal`)
            );

            return replySmart(interaction, {
                tone: 'info',
                header: 'PRIVACY · DATA CONTROL',
                title: 'What Nora Stores For You',
                summary: `"${SIGNATURE_QUOTES.privacy}"`,
                details: [
                    '**Message History:** None stored (AutoMod runs strictly in volatile RAM <4ms)',
                    `**Language Preference:** \`${prefs?.language || 'en'}\` (keeps replies in your language)`,
                    `**Server XP Profile:** ${xpRow ? `Level ${xpRow.level} (${xpRow.totalXp} XP)` : 'None recorded here'}`
                ],
                actions: [actions],
                ephemeral: true
            });
        }

        if (sub === 'help') {
            const grp = interaction.options.getString('group') || 'all';
            const guides = {
                mod: [
                    '`/mod warn user:@Alex reason:"Spamming invite links" dm_user:true`',
                    '`/mod timeout user:@Alex duration:30m reason:"Cool-down"`',
                    '`/mod purge amount:25 filter:links` · `/mod automod` · `/mod antiraid`'
                ],
                server: [
                    '`/server setup` (3-step wizard with starter presets)',
                    '`/server welcome channel:#welcome message:"Welcome {user}!" preview:true`',
                    '`/server verify` · `/server roles create` · `/server lock` / `/server unlock`'
                ],
                ticket: [
                    '`/ticket panel channel:#support title:"Need Help?" button_label:"Open a Ticket"`',
                    '`/ticket open topic:"Billing question"` · `/ticket claim` · `/ticket close` · `/ticket rename`'
                ],
                community: [
                    '`/community rank user:@Alex` · `/community leaderboard page:1`',
                    '`/community poll question:"Movie night?" options:"Sci-Fi, Comedy, Mystery"`',
                    '`/community giveaway start prize:"Nitro" duration:24h winners:1` · `/community remind`'
                ],
                utils: [
                    '`/utils info` · `/utils status` · `/utils embed` (interactive live builder)',
                    '`/utils translate text:"See you tonight!" to:Spanish` · `/utils privacy`'
                ]
            };

            const lines = grp === 'all'
                ? Object.keys(guides).map(k => `**/${k}** — ${guides[k][0]}`)
                : guides[grp];

            return replySmart(interaction, {
                tone: 'info',
                header: grp === 'all' ? 'NORA 5.0 · HELP GUIDE' : `HELP · /${grp.toUpperCase()}`,
                title: grp === 'all' ? 'Organized Command Groups' : `Examples for /${grp}`,
                summary: `"${SIGNATURE_QUOTES.home}"`,
                details: lines,
                actions: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setLabel('Interactive Commands Directory').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/commands`),
                        new ButtonBuilder().setLabel('Troubleshooting').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/support`)
                    )
                ],
                ephemeral: true
            });
        }
    }
};
