const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    RoleSelectMenuBuilder,
    StringSelectMenuBuilder
} = require('discord.js');
const GuildSettings = require('../../database/models/GuildSettings');
const settingsCache = require('../../utils/settingsCache');
const { replySmart, preflightDiagnostics, SIGNATURE_QUOTES, PUBLIC_ORIGIN } = require('../../utils/commandUX');

module.exports = {
    category: 'setup',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('server')
        .setDescription('Guided 3-step setup, verification, welcomes, role panels, locks & audit logs.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand(sub => sub
            .setName('setup')
            .setDescription('Launch the guided 3-step setup flow with starter presets.'))
        .addSubcommand(sub => sub
            .setName('verify')
            .setDescription('Post a clean verification panel with role hierarchy checking.')
            .addRoleOption(o => o.setName('verified_role').setDescription('Role assigned upon verification').setRequired(true))
            .addChannelOption(o => o.setName('channel').setDescription('Channel to post verification panel').addChannelTypes(ChannelType.GuildText))
            .addStringOption(o => o.setName('mode').setDescription('Verification style').addChoices(
                { name: 'One-Click Verify Button', value: 'click' },
                { name: 'Visual CAPTCHA Verification', value: 'captcha' },
                { name: 'Roblox Open Cloud Sync', value: 'roblox' }
            )))
        .addSubcommand(sub => sub
            .setName('welcome')
            .setDescription('Configure welcome messages with live preview and test send.')
            .addChannelOption(o => o.setName('channel').setDescription('Channel for welcomes').addChannelTypes(ChannelType.GuildText))
            .addStringOption(o => o.setName('message').setDescription('Custom greeting (supports {user} and {server})'))
            .addBooleanOption(o => o.setName('preview').setDescription('Show live preview first before saving (default: true)')))
        .addSubcommandGroup(grp => grp
            .setName('roles')
            .setDescription('Interactive self-assign role panel builder.')
            .addSubcommand(sub => sub
                .setName('create')
                .setDescription('Build and post a clean button or select-menu role panel.')
                .addStringOption(o => o.setName('title').setDescription('Role panel heading (e.g. Pronouns & Ping Roles)').setRequired(true))
                .addChannelOption(o => o.setName('channel').setDescription('Destination channel').addChannelTypes(ChannelType.GuildText))))
        .addSubcommand(sub => sub
            .setName('lock')
            .setDescription('Lock a channel safely with clear member notice.')
            .addChannelOption(o => o.setName('channel').setDescription('Channel to lock').addChannelTypes(ChannelType.GuildText))
            .addStringOption(o => o.setName('reason').setDescription('Explanation shown cleanly')))
        .addSubcommand(sub => sub
            .setName('unlock')
            .setDescription('Unlock a paused channel cleanly.')
            .addChannelOption(o => o.setName('channel').setDescription('Channel to unlock').addChannelTypes(ChannelType.GuildText))
            .addStringOption(o => o.setName('reason').setDescription('Note posted when reopened')))
        .addSubcommand(sub => sub
            .setName('logs')
            .setDescription('Configure opt-in audit log channel and events (e.g. Moderation,Roles,Channels).')
            .addChannelOption(o => o.setName('channel').setDescription('Audit log channel').addChannelTypes(ChannelType.GuildText).setRequired(true))
            .addStringOption(o => o.setName('events').setDescription('Comma list (e.g. Moderation,Roles,Channels)'))),

    async execute(interaction) {
        const group = interaction.options.getSubcommandGroup(false);
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;
        let settings = await settingsCache.get(guild.id);
        if (!settings) [settings] = await GuildSettings.findOrCreate({ where: { guildId: guild.id } });

        if (group === 'roles' && sub === 'create') {
            const check = await preflightDiagnostics(interaction, { requireGuild: true, botPerms: ['ManageRoles', 'SendMessages'] });
            if (!check.ok) return;
            const title = interaction.options.getString('title');
            const targetChannel = interaction.options.getChannel('channel') || interaction.channel;

            const rolePicker = new ActionRowBuilder().addComponents(
                new RoleSelectMenuBuilder()
                    .setCustomId(`server_roles_build_${targetChannel.id}`)
                    .setPlaceholder(`Pick up to 5 roles for "${title.slice(0, 40)}"...`)
                    .setMinValues(1)
                    .setMaxValues(5)
            );
            return replySmart(interaction, {
                tone: 'info',
                header: 'SERVER · ROLE PANEL BUILDER',
                title,
                summary: `Pick 1–5 roles below to publish a clean self-assign button panel into <#${targetChannel.id}>.`,
                actions: [rolePicker],
                ephemeral: true
            });
        }

        if (sub === 'setup') {
            const logRow = new ActionRowBuilder().addComponents(
                new ChannelSelectMenuBuilder().setCustomId('setup_step_log').setPlaceholder('Step 1: Pick Audit Log Channel...').addChannelTypes(ChannelType.GuildText)
            );
            const welRow = new ActionRowBuilder().addComponents(
                new ChannelSelectMenuBuilder().setCustomId('setup_step_welcome').setPlaceholder('Step 2: Pick Welcome Channel...').addChannelTypes(ChannelType.GuildText)
            );
            const presetRow = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('setup_step_preset')
                    .setPlaceholder('Step 3: Choose Starter Preset...')
                    .addOptions(
                        { label: 'Chill Community', value: 'chill', description: 'Warm welcome, gentle spam filter & leveling' },
                        { label: 'Gaming Hub', value: 'gaming', description: 'Anti-raid guard, link filter, starboard & polls' },
                        { label: 'Creator Server', value: 'creator', description: 'Verification gate, tickets & clean announcements' }
                    )
            );

            return replySmart(interaction, {
                tone: 'info',
                header: 'SERVER · 3-STEP GUIDED SETUP',
                title: `Configure ${guild.name}`,
                summary: `"${SIGNATURE_QUOTES.home}"`,
                details: [
                    `**Current Log Channel:** ${settings.logChannelId ? `<#${settings.logChannelId}>` : 'Not selected'}`,
                    `**Current Welcome Channel:** ${settings.welcomeChannelId ? `<#${settings.welcomeChannelId}>` : 'Not selected'}`,
                    `**Current Preset:** \`${settings.setupPreset || 'custom'}\``
                ],
                actions: [logRow, welRow, presetRow],
                ephemeral: true
            });
        }

        if (sub === 'verify') {
            const check = await preflightDiagnostics(interaction, { requireGuild: true, botPerms: ['ManageRoles', 'SendMessages'] });
            if (!check.ok) return;
            const role = interaction.options.getRole('verified_role');
            const channel = interaction.options.getChannel('channel') || interaction.channel;
            const mode = interaction.options.getString('mode') || 'click';

            const me = guild.members.me;
            if (me && role.position >= me.roles.highest.position) {
                return replySmart(interaction, {
                    tone: 'error',
                    header: 'Role Hierarchy Check',
                    title: 'Move Nora Above Verified Role',
                    summary: `I cannot assign <@&${role.id}> because it sits at or above my highest role. Drag **Nora** above <@&${role.id}> in **Server Settings > Roles** and run \`/server verify\` again.`,
                    ephemeral: true
                });
            }

            await settingsCache.update(guild.id, { verifyEnabled: true, verifyRoleId: role.id, verifyType: mode });
            const verifyRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`server_verify_click_${role.id}`).setLabel('Verify Account').setStyle(ButtonStyle.Success)
            );

            await replySmart(
                { ...interaction, reply: (opts) => channel.send(opts), editReply: (opts) => channel.send(opts), replied: false, deferred: false },
                {
                    tone: 'success',
                    header: 'SERVER · VERIFICATION',
                    title: `Welcome to ${guild.name}`,
                    summary: `Click **Verify Account** below to unlock community channels and receive <@&${role.id}>.`,
                    quoteKey: 'privacy',
                    actions: [verifyRow],
                    ephemeral: false
                }
            );
            return replySmart(interaction, { tone: 'success', header: 'SERVER · VERIFY', title: 'Verification Panel Posted', summary: `Published in <#${channel.id}> for <@&${role.id}>.`, ephemeral: true });
        }

        if (sub === 'welcome') {
            const channel = interaction.options.getChannel('channel');
            const message = interaction.options.getString('message');
            const previewOnly = interaction.options.getBoolean('preview') !== false;

            const updates = {};
            if (channel) updates.welcomeChannelId = channel.id;
            if (message) updates.welcomeMessage = message;
            if (channel || message) updates.welcomeEnabled = true;
            const updated = Object.keys(updates).length ? await settingsCache.update(guild.id, updates) : settings;

            const rendered = (updated.welcomeMessage || 'Welcome {user} to {server}!')
                .replace(/\{user\}/g, `<@${interaction.user.id}>`)
                .replace(/\{server\}/g, guild.name);

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('welcome_test_preview').setLabel('Send Test Message').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setLabel('Open Server Manager').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/dashboard`)
            );

            return replySmart(interaction, {
                tone: 'info',
                header: previewOnly ? 'SERVER · WELCOME LIVE PREVIEW' : 'SERVER · WELCOMER SAVED',
                title: `Welcome to ${guild.name}`,
                summary: rendered,
                details: [`**Destination:** ${updated.welcomeChannelId ? `<#${updated.welcomeChannelId}>` : 'Pass `channel:#welcome` to bind'}`],
                actions: [row],
                ephemeral: true
            });
        }

        if (sub === 'lock' || sub === 'unlock') {
            const check = await preflightDiagnostics(interaction, { requireGuild: true, botPerms: ['ManageChannels'] });
            if (!check.ok) return;
            const ch = interaction.options.getChannel('channel') || interaction.channel;
            const isLock = sub === 'lock';
            const reason = interaction.options.getString('reason') || (isLock ? 'Channel locked by staff.' : 'Channel unlocked.');
            await ch.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: isLock ? false : null }, { reason });
            return replySmart(interaction, {
                tone: isLock ? 'warning' : 'success',
                header: isLock ? 'SERVER · LOCKED' : 'SERVER · UNLOCKED',
                title: `${isLock ? 'Locked' : 'Unlocked'} #${ch.name}`,
                summary: `<#${ch.id}> is now **${isLock ? 'Locked' : 'Open'}**. ${reason}`,
                ephemeral: false
            });
        }

        if (sub === 'logs') {
            const ch = interaction.options.getChannel('channel');
            const rawEvents = String(interaction.options.getString('events') || 'Moderation,Roles,Channels');
            const lower = rawEvents.toLowerCase();
            await settingsCache.update(guild.id, {
                logChannelId: ch.id,
                loggingEnabled: true,
                logModeration: lower.includes('mod') || lower.includes('all'),
                logMemberJoin: lower.includes('role') || lower.includes('join') || lower.includes('all'),
                logAutomod: lower.includes('channel') || lower.includes('automod') || lower.includes('all')
            });
            return replySmart(interaction, {
                tone: 'success',
                header: 'SERVER · AUDIT LOGS',
                title: 'Opt-In Audit Channel Linked',
                summary: `Routing **${rawEvents}** events cleanly to <#${ch.id}>.`,
                quoteKey: 'privacy',
                ephemeral: true
            });
        }
    }
};
