const {
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const GlobalSettings = require('../../database/models/GlobalSettings');
const StatusFlag = require('../../database/models/StatusFlag');
const SiteAlert = require('../../database/models/SiteAlert');
const { replySmart, SIGNATURE_QUOTES, PUBLIC_ORIGIN } = require('../../utils/commandUX');

const OWNER_ID = process.env.APP_OWNER_ID || '1214048435632603137';

module.exports = {
    category: 'owner',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('owner')
        .setDescription('Strictly owner-gated controls synced with /owner.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .addSubcommand(sub => sub
            .setName('status')
            .setDescription('Check or manage live /status incident flags.'))
        .addSubcommand(sub => sub
            .setName('flags')
            .setDescription('Toggle global command groups cleanly.')
            .addStringOption(o => o.setName('command_group').setDescription('Command group to toggle (mod, server, ticket, community, utils)')))
        .addSubcommand(sub => sub
            .setName('broadcast')
            .setDescription('Publish a site notice to /status and Server Manager.')
            .addStringOption(o => o.setName('title').setDescription('Headline').setRequired(true))
            .addStringOption(o => o.setName('message').setDescription('Plain-language notice').setRequired(true)))
        .addSubcommand(sub => sub
            .setName('diagnostics')
            .setDescription('Inspect connected guilds, latency, memory & maintenance guard.'))
        .addSubcommand(sub => sub
            .setName('maintenance')
            .setDescription('Toggle platform maintenance mode.')
            .addBooleanOption(o => o.setName('enabled').setDescription('Enable or disable maintenance').setRequired(true))
            .addStringOption(o => o.setName('note').setDescription('Public notice shown during maintenance'))),

    async execute(interaction) {
        if (interaction.user.id !== OWNER_ID) {
            return replySmart(interaction, {
                tone: 'error',
                header: 'OWNER GATE',
                title: 'Access Denied',
                summary: 'This command is restricted strictly to the verified bot owner.',
                ephemeral: true
            });
        }

        const sub = interaction.options.getSubcommand();
        const [globalRow] = await GlobalSettings.findOrCreate({ where: { id: 1 } });

        if (sub === 'diagnostics') {
            const memMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
            const upMin = Math.round(process.uptime() / 60);
            const ping = Math.max(0, Math.round(interaction.client.ws?.ping || 0));
            return replySmart(interaction, {
                tone: 'info',
                header: 'OWNER · DIAGNOSTICS',
                title: 'System Telemetry',
                summary: `"${SIGNATURE_QUOTES.beyond}"`,
                details: [
                    `**Guilds:** ${interaction.client.guilds.cache.size} · **Latency:** ${ping}ms`,
                    `**Memory RSS:** ${memMb} MB · **Uptime:** ${upMin} min`,
                    `**Maintenance:** ${globalRow.maintenanceMode ? 'ACTIVE' : 'OFF'}`
                ],
                actions: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setLabel('Open /owner Console').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/owner`)
                    )
                ],
                ephemeral: true
            });
        }

        if (sub === 'flags') {
            const cmd = interaction.options.getString('command_group');
            let disabled = [];
            try { disabled = JSON.parse(globalRow.disabledCommands || '[]'); } catch (_) {}
            if (cmd) {
                const clean = cmd.trim().toLowerCase();
                if (disabled.includes(clean)) disabled = disabled.filter(c => c !== clean);
                else disabled.push(clean);
                await globalRow.update({ disabledCommands: JSON.stringify(disabled) });
            }
            return replySmart(interaction, {
                tone: 'info',
                header: 'OWNER · FLAGS',
                title: 'Global Command Switches',
                summary: disabled.length ? `Disabled: ${disabled.map(c => `\`/${c}\``).join(', ')}` : 'All command groups active globally.',
                ephemeral: true
            });
        }

        if (sub === 'maintenance') {
            const enabled = interaction.options.getBoolean('enabled');
            const note = interaction.options.getString('note') || '';
            await globalRow.update({ maintenanceMode: Boolean(enabled), maintenanceNote: note });
            return replySmart(interaction, {
                tone: enabled ? 'warning' : 'success',
                header: 'OWNER · MAINTENANCE',
                title: enabled ? 'Maintenance Enabled' : 'Maintenance Cleared',
                summary: enabled ? (note || 'Maintenance guard active.') : 'Normal operations active.',
                ephemeral: true
            });
        }

        if (sub === 'broadcast') {
            const title = interaction.options.getString('title');
            const message = interaction.options.getString('message');
            await SiteAlert.update({ isActive: false }, { where: { isActive: true } }).catch(() => {});
            const created = await SiteAlert.create({ title, message, type: 'announcement', authorId: interaction.user.id, isActive: true });
            return replySmart(interaction, {
                tone: 'success',
                header: 'OWNER · BROADCAST',
                title: `Notice #${created.id} Published`,
                summary: `**${title}** — ${message}`,
                ephemeral: true
            });
        }

        if (sub === 'status') {
            const openFlags = await StatusFlag.findAll({ where: { resolved: false }, order: [['createdAt', 'DESC']], limit: 5 }).catch(() => []);
            return replySmart(interaction, {
                tone: openFlags.length ? 'warning' : 'success',
                header: 'OWNER · STATUS',
                title: openFlags.length ? `${openFlags.length} Active Flag(s)` : 'All Services Operational',
                summary: 'Publish or resolve incidents cleanly from `/owner`.',
                actions: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setLabel('Open /owner Console').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/owner`)
                    )
                ],
                ephemeral: true
            });
        }
    }
};
