const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder
} = require('discord.js');
const Warning = require('../../database/models/Warning');
const Case = require('../../database/models/Case');
const GuildSettings = require('../../database/models/GuildSettings');
const settingsCache = require('../../utils/settingsCache');
const { replySmart, preflightDiagnostics, sendWarmModDM, PUBLIC_ORIGIN } = require('../../utils/commandUX');

function parseDurationMs(raw) {
    const clean = String(raw || '').trim().toLowerCase();
    const m = clean.match(/^(\d+)\s*(s|m|h|d|w)?$/);
    if (!m) return null;
    const val = parseInt(m[1], 10);
    const unit = m[2] || 'm';
    const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000, w: 604800000 }[unit] || 60000;
    return Math.min(val * mult, 28 * 86400000);
}

module.exports = {
    category: 'moderation',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('mod')
        .setDescription('Moderation actions, cases, interactive AutoMod rules & Anti-Raid controls.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setDMPermission(false)
        .addSubcommand(sub => sub
            .setName('warn')
            .setDescription('Warn a member with active count, Case ID, and quick action buttons.')
            .addUserOption(o => o.setName('user').setDescription('Member to warn').setRequired(true))
            .addStringOption(o => o.setName('reason').setDescription('Clear reason logged to the case').setRequired(true))
            .addBooleanOption(o => o.setName('dm_user').setDescription('Send a calm DM notice to the member (default: true)')))
        .addSubcommand(sub => sub
            .setName('timeout')
            .setDescription('Timeout a member for a clear duration (e.g. 30m, 2h, 1d).')
            .addUserOption(o => o.setName('user').setDescription('Member to timeout').setRequired(true))
            .addStringOption(o => o.setName('duration').setDescription('Duration (e.g. 30m, 1h, 1d)').setRequired(true))
            .addStringOption(o => o.setName('reason').setDescription('Reason for timeout')))
        .addSubcommand(sub => sub
            .setName('kick')
            .setDescription('Kick a member cleanly with transparent DM notice and case log.')
            .addUserOption(o => o.setName('user').setDescription('Member to kick').setRequired(true))
            .addStringOption(o => o.setName('reason').setDescription('Reason for kick')))
        .addSubcommand(sub => sub
            .setName('ban')
            .setDescription('Ban a member safely with optional message purge.')
            .addUserOption(o => o.setName('user').setDescription('Member to ban').setRequired(true))
            .addIntegerOption(o => o.setName('delete_days').setDescription('Days of recent messages to purge (0-7)').setMinValue(0).setMaxValue(7))
            .addStringOption(o => o.setName('reason').setDescription('Reason for ban')))
        .addSubcommand(sub => sub
            .setName('purge')
            .setDescription('Clean recent messages in this channel with optional filter.')
            .addIntegerOption(o => o.setName('amount').setDescription('Messages to inspect & purge (1-100)').setRequired(true).setMinValue(1).setMaxValue(100))
            .addStringOption(o => o.setName('filter').setDescription('Optional message filter').addChoices(
                { name: 'All Messages', value: 'all' },
                { name: 'Links & Invites Only', value: 'links' },
                { name: 'Bot Messages Only', value: 'bots' }
            ))
            .addUserOption(o => o.setName('from_user').setDescription('Only delete messages from this member')))
        .addSubcommandGroup(grp => grp
            .setName('case')
            .setDescription('Inspect, update, or close numbered moderation cases.')
            .addSubcommand(sub => sub
                .setName('view')
                .setDescription('Inspect a specific case ID or recent server cases.')
                .addIntegerOption(o => o.setName('id').setDescription('Case ID to inspect'))
                .addUserOption(o => o.setName('user').setDescription('Filter cases by member')))
            .addSubcommand(sub => sub
                .setName('update')
                .setDescription('Update the documented reason on an existing case.')
                .addIntegerOption(o => o.setName('id').setDescription('Case ID to update').setRequired(true))
                .addStringOption(o => o.setName('reason').setDescription('Updated reason').setRequired(true)))
            .addSubcommand(sub => sub
                .setName('close')
                .setDescription('Mark a moderation case closed cleanly.')
                .addIntegerOption(o => o.setName('id').setDescription('Case ID to close').setRequired(true))))
        .addSubcommand(sub => sub
            .setName('automod')
            .setDescription('Open interactive AutoMod rule toggles and Ignored Channels selector.'))
        .addSubcommand(sub => sub
            .setName('antiraid')
            .setDescription('Inspect join velocity and manage 1-click Join Guard & Lockdown controls.')),

    async execute(interaction) {
        const group = interaction.options.getSubcommandGroup(false);
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (group === 'case') {
            if (sub === 'view') {
                const caseId = interaction.options.getInteger('id');
                const target = interaction.options.getUser('user');
                const where = { guildId: guild.id };
                if (caseId) where.id = caseId;
                if (target) where.userId = target.id;
                const rows = await Case.findAll({ where, order: [['createdAt', 'DESC']], limit: 8 });
                return replySmart(interaction, {
                    tone: 'info',
                    header: 'MODERATION · CASES',
                    title: caseId ? `Case #${caseId}` : 'Recent Moderation Cases',
                    summary: rows.length ? `Showing **${rows.length}** case(s).` : 'No matching cases found.',
                    details: rows.map(c => `**#${c.id}** · \`${c.type}\` · \`${c.status}\` · <@${c.userId}> — ${c.reason}`),
                    ephemeral: true
                });
            }
            if (sub === 'update') {
                const id = interaction.options.getInteger('id');
                const reason = interaction.options.getString('reason');
                const c = await Case.findOne({ where: { id, guildId: guild.id } });
                if (!c) return replySmart(interaction, { tone: 'warning', header: 'CASE CHECK', title: `Case #${id} Not Found`, summary: 'Check the case ID and try again.', ephemeral: true });
                await c.update({ reason });
                return replySmart(interaction, { tone: 'success', header: 'CASE UPDATED', title: `Updated Case #${c.id}`, summary: `New reason: **${reason}**`, ephemeral: true });
            }
            if (sub === 'close') {
                const id = interaction.options.getInteger('id');
                const c = await Case.findOne({ where: { id, guildId: guild.id } });
                if (!c) return replySmart(interaction, { tone: 'warning', header: 'CASE CHECK', title: `Case #${id} Not Found`, summary: 'Check the case ID and try again.', ephemeral: true });
                await c.update({ status: 'closed' });
                return replySmart(interaction, { tone: 'success', header: 'CASE CLOSED', title: `Closed Case #${c.id}`, summary: `<@${c.userId}> (${c.type}) marked closed.`, ephemeral: true });
            }
        }

        if (sub === 'warn') {
            const check = await preflightDiagnostics(interaction, { requireGuild: true, botPerms: ['ModerateMembers'] });
            if (!check.ok) return;
            const target = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason');
            const shouldDm = interaction.options.getBoolean('dm_user') !== false;
            const settings = await settingsCache.get(guild.id).catch(() => null);
            const maxWarn = Number(settings?.maxWarningsBeforeAction || 3);

            const warnRow = await Warning.create({
                guildId: guild.id,
                userId: target.id,
                moderatorId: interaction.user.id,
                reason,
                severity: 'medium',
                active: true
            });
            const caseRow = await Case.create({
                guildId: guild.id,
                userId: target.id,
                moderatorId: interaction.user.id,
                type: 'WARN',
                reason,
                status: 'active'
            });
            const activeTotal = await Warning.count({ where: { guildId: guild.id, userId: target.id, active: true } }).catch(() => 1);

            let dmNote = 'DM skipped per option.';
            if (shouldDm) {
                const dmSent = await sendWarmModDM({ user: target, guild, action: 'Warning', reason, caseId: caseRow.id }).then(() => true).catch(() => false);
                dmNote = dmSent ? 'DM notice delivered cleanly.' : 'Member has DMs disabled; warning still logged.';
            }

            const quickActions = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`mod_view_cases_${target.id}`).setLabel('View Cases').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`mod_quick_timeout_${target.id}`).setLabel('Timeout 1h').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`mod_remove_warn_${warnRow.id}`).setLabel('Remove Warning').setStyle(ButtonStyle.Danger)
            );

            return replySmart(interaction, {
                tone: 'warning',
                header: `MODERATION · CASE #${caseRow.id}`,
                title: `Warned ${target.username}`,
                summary: `Target: <@${target.id}> · Moderator: <@${interaction.user.id}>`,
                details: [
                    `**Reason:** ${reason}`,
                    `**Active Warnings:** \`${activeTotal}/${maxWarn}\``,
                    `**Notice Status:** ${dmNote}`
                ],
                actions: [quickActions],
                ephemeral: true
            });
        }

        if (sub === 'timeout') {
            const target = interaction.options.getUser('user');
            const durText = interaction.options.getString('duration');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const ms = parseDurationMs(durText);
            if (!ms) {
                return replySmart(interaction, { tone: 'warning', header: 'MODERATION · TIMEOUT', title: 'Invalid Duration', summary: 'Use a clean format such as `30m`, `1h`, or `1d`.', ephemeral: true });
            }
            const member = await guild.members.fetch(target.id).catch(() => null);
            const me = guild.members.me;
            const hasPerm = me?.permissions?.has(PermissionFlagsBits.ModerateMembers);
            if (!hasPerm || !member || !member.moderatable) {
                return replySmart(interaction, {
                    tone: 'error',
                    header: 'Hierarchy / Permission Check',
                    title: `Cannot Timeout @${target.username}`,
                    summary: `I can't timeout <@${target.id}> because my role sits below theirs (or I'm missing **Moderate Members**). Move the **Nora** role above <@${target.id}> in **Server Settings > Roles** and try again.`,
                    ephemeral: true
                });
            }
            await member.timeout(ms, reason);
            const caseRow = await Case.create({ guildId: guild.id, userId: target.id, moderatorId: interaction.user.id, type: 'MUTE', reason, status: 'active' });
            await sendWarmModDM({ user: target, guild, action: `Timeout (${durText})`, reason, caseId: caseRow.id }).catch(() => {});
            return replySmart(interaction, {
                tone: 'success',
                header: `MODERATION · CASE #${caseRow.id}`,
                title: `Timed Out ${target.username}`,
                summary: `Duration: **${durText}** · Reason: **${reason}**`,
                ephemeral: true
            });
        }

        if (sub === 'kick') {
            const target = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = await guild.members.fetch(target.id).catch(() => null);
            if (!guild.members.me?.permissions?.has(PermissionFlagsBits.KickMembers) || !member || !member.kickable) {
                return replySmart(interaction, {
                    tone: 'error',
                    header: 'Hierarchy / Permission Check',
                    title: `Cannot Kick @${target.username}`,
                    summary: `I can't kick <@${target.id}> because my role sits below theirs (or I'm missing **Kick Members**). Move the **Nora** role above them in **Server Settings > Roles**.`,
                    ephemeral: true
                });
            }
            await sendWarmModDM({ user: target, guild, action: 'Kick', reason }).catch(() => {});
            await member.kick(reason);
            const caseRow = await Case.create({ guildId: guild.id, userId: target.id, moderatorId: interaction.user.id, type: 'KICK', reason, status: 'closed' });
            return replySmart(interaction, { tone: 'success', header: `MODERATION · CASE #${caseRow.id}`, title: `Kicked ${target.username}`, summary: `Reason: **${reason}**`, ephemeral: true });
        }

        if (sub === 'ban') {
            const target = interaction.options.getUser('user');
            const deleteDays = interaction.options.getInteger('delete_days') || 0;
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = await guild.members.fetch(target.id).catch(() => null);
            if (target.id === interaction.user.id || target.id === interaction.client.user.id || target.id === guild.ownerId) {
                return replySmart(interaction, { tone: 'warning', header: 'Safety Guard', title: 'Target Protected', summary: 'Cannot ban yourself, Nora, or the server owner.', ephemeral: true });
            }
            if (!guild.members.me?.permissions?.has(PermissionFlagsBits.BanMembers) || (member && !member.bannable)) {
                return replySmart(interaction, {
                    tone: 'error',
                    header: 'Hierarchy / Permission Check',
                    title: `Cannot Ban @${target.username}`,
                    summary: `I can't ban <@${target.id}> because my role sits below theirs (or I'm missing **Ban Members**). Move the **Nora** role higher in **Server Settings > Roles**.`,
                    ephemeral: true
                });
            }
            await sendWarmModDM({ user: target, guild, action: 'Ban', reason }).catch(() => {});
            await guild.members.ban(target.id, { deleteMessageSeconds: deleteDays * 86400, reason });
            const caseRow = await Case.create({ guildId: guild.id, userId: target.id, moderatorId: interaction.user.id, type: 'BAN', reason, status: 'active' });
            return replySmart(interaction, { tone: 'success', header: `MODERATION · CASE #${caseRow.id}`, title: `Banned ${target.username}`, summary: `Purged **${deleteDays}** day(s) of messages · Reason: **${reason}**`, ephemeral: true });
        }

        if (sub === 'purge') {
            const check = await preflightDiagnostics(interaction, { requireGuild: true, botPerms: ['ManageMessages'] });
            if (!check.ok) return;
            const amount = interaction.options.getInteger('amount');
            const filterMode = interaction.options.getString('filter') || 'all';
            const fromUser = interaction.options.getUser('from_user');

            const fetched = await interaction.channel.messages.fetch({ limit: amount });
            const filtered = fetched.filter(m => {
                if (fromUser && m.author.id !== fromUser.id) return false;
                if (filterMode === 'links') return /https?:\/\/|discord\.gg\//i.test(m.content || '');
                if (filterMode === 'bots') return Boolean(m.author?.bot);
                return true;
            });
            const deleted = await interaction.channel.bulkDelete(filtered, true).catch(() => null);
            return replySmart(interaction, {
                tone: 'success',
                header: 'MODERATION · PURGE',
                title: 'Channel Cleaned',
                summary: `Removed **${deleted ? deleted.size : 0}** matching message(s) (Filter: \`${filterMode}\`).`,
                ephemeral: true
            });
        }

        if (sub === 'automod') {
            let settings = await settingsCache.get(guild.id);
            if (!settings) [settings] = await GuildSettings.findOrCreate({ where: { guildId: guild.id } });
            let exemptIds = [];
            try { exemptIds = JSON.parse(settings.automodImmuneChannels || '[]'); } catch (_) {}

            const btnRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('automod_toggle_links').setLabel(`Link/Invite Filter: ${settings.automodLinks ? 'ON' : 'OFF'}`).setStyle(settings.automodLinks ? ButtonStyle.Success : ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('automod_toggle_spam').setLabel(`Mention Spam: ${settings.automodSpam ? 'ON' : 'OFF'}`).setStyle(settings.automodSpam ? ButtonStyle.Success : ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('automod_toggle_profanity').setLabel(`Slur/Toxicity Guard: ${settings.automodProfanity ? 'ON' : 'OFF'}`).setStyle(settings.automodProfanity ? ButtonStyle.Success : ButtonStyle.Secondary)
            );
            const chanRow = new ActionRowBuilder().addComponents(
                new ChannelSelectMenuBuilder()
                    .setCustomId('automod_exempt_channels')
                    .setPlaceholder('Select Ignored / Exempt Channels (opt-in scope)...')
                    .setMinValues(0)
                    .setMaxValues(10)
                    .addChannelTypes(ChannelType.GuildText)
            );

            return replySmart(interaction, {
                tone: 'info',
                header: 'MODERATION · AUTOMOD PANEL',
                title: 'Interactive AutoMod & Ignored Channels',
                summary: 'Messages stay strictly inside volatile RAM (<4ms fast-path) and never save to disk.',
                details: [
                    `**Ignored Channels:** ${exemptIds.length ? exemptIds.map(id => `<#${id}>`).join(', ') : 'None (applies server-wide)'}`
                ],
                quoteKey: 'privacy',
                actions: [btnRow, chanRow],
                ephemeral: true
            });
        }

        if (sub === 'antiraid') {
            let settings = await settingsCache.get(guild.id);
            if (!settings) [settings] = await GuildSettings.findOrCreate({ where: { guildId: guild.id } });

            const fiveMinAgo = Date.now() - 5 * 60 * 1000;
            const recentJoins = guild.members.cache.filter(m => m.joinedTimestamp && m.joinedTimestamp >= fiveMinAgo).size;

            const controls = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('antiraid_toggle_guard').setLabel(settings.antiRaidEnabled ? 'Disable Join Guard' : 'Enable Join Guard').setStyle(settings.antiRaidEnabled ? ButtonStyle.Secondary : ButtonStyle.Success),
                new ButtonBuilder().setCustomId('antiraid_set_threshold').setLabel('Set Threshold').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('antiraid_lift_lockdown').setLabel('Lift Lockdown').setStyle(ButtonStyle.Danger)
            );

            return replySmart(interaction, {
                tone: settings.antiRaidEnabled ? 'success' : 'info',
                header: 'MODERATION · ANTI-RAID',
                title: 'Join Velocity & Lockdown Controls',
                summary: `Current join velocity: **${recentJoins} join(s) / 5m**`,
                details: [
                    `**Join Guard Status:** ${settings.antiRaidEnabled ? 'Active' : 'Standby'}`,
                    `**Threshold:** \`${settings.antiRaidThreshold || 10}\` joins / window`,
                    `**Dashboard View:** ${PUBLIC_ORIGIN}/dashboard`
                ],
                actions: [controls],
                ephemeral: true
            });
        }
    }
};
