/**
 * Nora 5.0 Interactive Component Router
 * Handles modals, select menus, and quick-action buttons across
 * /mod, /server, /ticket, /community, and /utils cleanly.
 */
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    PermissionFlagsBits,
    AttachmentBuilder
} = require('discord.js');
const { Op } = require('sequelize');
const Case = require('../database/models/Case');
const Warning = require('../database/models/Warning');
const ActiveTicket = require('../database/models/ActiveTicket');
const GuildSettings = require('../database/models/GuildSettings');
const UserPrefs = require('../database/models/UserPrefs');
const UserLevel = require('../database/models/UserLevel');
const settingsCache = require('./settingsCache');
const { replySmart, SIGNATURE_QUOTES } = require('./commandUX');

async function handleInteractiveComponent(interaction) {
    const cid = interaction.customId || '';
    const guild = interaction.guild;

    // 1. /mod warn Quick Action Buttons
    if (interaction.isButton() && cid.startsWith('mod_view_cases_')) {
        const uid = cid.replace('mod_view_cases_', '');
        const rows = await Case.findAll({ where: { guildId: guild.id, userId: uid }, order: [['createdAt', 'DESC']], limit: 8 }).catch(() => []);
        await replySmart(interaction, {
            tone: 'info',
            header: 'MODERATION · USER CASES',
            title: `Case History`,
            summary: rows.length ? `Showing ${rows.length} case(s) for <@${uid}>.` : `No cases recorded for <@${uid}>.`,
            details: rows.map(c => `**#${c.id}** · \`${c.type}\` · \`${c.status}\` — ${c.reason}`),
            ephemeral: true
        });
        return true;
    }

    if (interaction.isButton() && cid.startsWith('mod_quick_timeout_')) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
            await interaction.reply({ content: 'Moderate Members permission required.', ephemeral: true }).catch(() => {});
            return true;
        }
        const uid = cid.replace('mod_quick_timeout_', '');
        const member = await guild.members.fetch(uid).catch(() => null);
        if (!member || !member.moderatable) {
            await replySmart(interaction, {
                tone: 'error',
                header: 'Hierarchy Check',
                title: 'Cannot Timeout Member',
                summary: `I can't timeout <@${uid}> because my role sits below theirs or I'm missing Moderate Members.`,
                ephemeral: true
            });
            return true;
        }
        await member.timeout(3600000, `Quick 1h timeout by ${interaction.user.tag}`);
        const c = await Case.create({ guildId: guild.id, userId: uid, moderatorId: interaction.user.id, type: 'MUTE', reason: 'Quick 1h timeout', status: 'active' });
        await replySmart(interaction, { tone: 'success', header: `CASE #${c.id}`, title: 'Timed Out for 1 Hour', summary: `Applied 1h timeout to <@${uid}>.`, ephemeral: true });
        return true;
    }

    if (interaction.isButton() && cid.startsWith('mod_remove_warn_')) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
            await interaction.reply({ content: 'Moderate Members permission required.', ephemeral: true }).catch(() => {});
            return true;
        }
        const wid = Number(cid.replace('mod_remove_warn_', ''));
        const w = await Warning.findOne({ where: { id: wid, guildId: guild.id } });
        if (w) await w.update({ active: false });
        await replySmart(interaction, { tone: 'success', header: 'WARNING REMOVED', title: `Cleared Warning #${wid}`, summary: 'Warning removed from active tally.', ephemeral: true });
        return true;
    }

    // 2. /mod automod Ignored Channels Select Menu
    if (interaction.isChannelSelectMenu() && cid === 'automod_exempt_channels') {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
            await interaction.reply({ content: 'Manage Server permission required.', ephemeral: true }).catch(() => {});
            return true;
        }
        const ids = interaction.values || [];
        await settingsCache.update(guild.id, { automodImmuneChannels: JSON.stringify(ids) });
        await replySmart(interaction, {
            tone: 'success',
            header: 'AUTOMOD · IGNORED CHANNELS',
            title: 'Updated Channel Exemptions',
            summary: ids.length ? `AutoMod ignores: ${ids.map(id => `<#${id}>`).join(', ')}` : 'Cleared channel exemptions.',
            ephemeral: true
        });
        return true;
    }

    // 3. /mod antiraid 1-click buttons + threshold modal
    if (interaction.isButton() && cid === 'antiraid_toggle_guard') {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
            await interaction.reply({ content: 'Manage Server permission required.', ephemeral: true }).catch(() => {});
            return true;
        }
        let s = await settingsCache.get(guild.id);
        if (!s) [s] = await GuildSettings.findOrCreate({ where: { guildId: guild.id } });
        const next = !s.antiRaidEnabled;
        await settingsCache.update(guild.id, { antiRaidEnabled: next });
        await replySmart(interaction, { tone: next ? 'success' : 'info', header: 'ANTI-RAID', title: next ? 'Join Guard Enabled' : 'Join Guard Paused', summary: `Join guard is now **${next ? 'ON' : 'OFF'}**.`, ephemeral: true });
        return true;
    }

    if (interaction.isButton() && cid === 'antiraid_set_threshold') {
        const modal = new ModalBuilder().setCustomId('antiraid_threshold_submit').setTitle('Set Anti-Raid Threshold');
        modal.addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder().setCustomId('threshold_val').setLabel('Max joins per window (3 - 50)').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder('10')
        ));
        await interaction.showModal(modal);
        return true;
    }

    if (interaction.isModalSubmit() && cid === 'antiraid_threshold_submit') {
        const val = Math.max(3, Math.min(50, parseInt(interaction.fields.getTextInputValue('threshold_val'), 10) || 10));
        await settingsCache.update(guild.id, { antiRaidThreshold: val, antiRaidEnabled: true });
        await replySmart(interaction, { tone: 'success', header: 'ANTI-RAID', title: `Threshold Set to ${val}`, summary: `Join Guard will trigger at **${val}** joins per window.`, ephemeral: true });
        return true;
    }

    if (interaction.isButton() && cid === 'antiraid_lift_lockdown') {
        await settingsCache.update(guild.id, { antiRaidEnabled: false });
        await interaction.channel?.permissionOverwrites?.edit(guild.roles.everyone, { SendMessages: null }).catch(() => {});
        await replySmart(interaction, { tone: 'success', header: 'ANTI-RAID', title: 'Lockdown Lifted', summary: 'Restored normal channel posting and reset anti-raid pause.', ephemeral: true });
        return true;
    }

    // 4. /server setup 3-Step Guided Wizard Selects
    if (interaction.isChannelSelectMenu() && (cid === 'setup_step_log' || cid === 'setup_step_welcome')) {
        const chId = interaction.values?.[0];
        if (!chId) return true;
        const updates = cid === 'setup_step_log'
            ? { logChannelId: chId, loggingEnabled: true }
            : { welcomeChannelId: chId, welcomeEnabled: true };
        await settingsCache.update(guild.id, updates);
        await replySmart(interaction, {
            tone: 'success',
            header: 'GUIDED SETUP',
            title: cid === 'setup_step_log' ? 'Step 1 Saved: Log Channel' : 'Step 2 Saved: Welcome Channel',
            summary: `Linked cleanly to <#${chId}>.`,
            ephemeral: true
        });
        return true;
    }

    if (interaction.isStringSelectMenu() && cid === 'setup_step_preset') {
        const preset = interaction.values?.[0] || 'chill';
        const presetMap = {
            chill: { setupPreset: 'chill', welcomeEnabled: true, levelingEnabled: true, automodSpam: true, antiRaidEnabled: false },
            gaming: { setupPreset: 'gaming', antiRaidEnabled: true, automodLinks: true, automodSpam: true, starboardEnabled: true, levelingEnabled: true },
            creator: { setupPreset: 'creator', verifyEnabled: true, welcomeEnabled: true, loggingEnabled: true, automodLinks: true }
        };
        await settingsCache.update(guild.id, presetMap[preset] || presetMap.chill);
        await replySmart(interaction, {
            tone: 'success',
            header: 'GUIDED SETUP COMPLETE',
            title: `Applied "${preset}" Starter Preset`,
            summary: 'Your server settings are live and ready inside Server Manager.',
            quoteKey: 'home',
            ephemeral: true
        });
        return true;
    }

    // 5. /server verify Click Button & /server roles Builder Select
    if (interaction.isButton() && cid.startsWith('server_verify_click_')) {
        const roleId = cid.replace('server_verify_click_', '');
        const role = guild.roles.cache.get(roleId);
        if (!role) {
            await interaction.reply({ content: 'Verified role no longer exists. Contact server staff.', ephemeral: true }).catch(() => {});
            return true;
        }
        try {
            await interaction.member.roles.add(role);
            await replySmart(interaction, { tone: 'success', header: 'VERIFIED', title: `Welcome to ${guild.name}!`, summary: `Assigned <@&${roleId}> cleanly.`, ephemeral: true });
        } catch (_) {
            await replySmart(interaction, { tone: 'error', header: 'Role Hierarchy Check', title: 'Could Not Assign Role', summary: 'Ask staff to move the **Nora** role above the Verified role under Server Settings > Roles.', ephemeral: true });
        }
        return true;
    }

    if (interaction.isRoleSelectMenu() && cid.startsWith('server_roles_build_')) {
        const chId = cid.replace('server_roles_build_', '');
        const targetCh = guild.channels.cache.get(chId) || interaction.channel;
        const roleIds = (interaction.values || []).slice(0, 5);
        const me = guild.members.me;
        const validRoles = roleIds.map(id => guild.roles.cache.get(id)).filter(r => r && (!me || r.position < me.roles.highest.position));
        if (!validRoles.length) {
            await replySmart(interaction, { tone: 'error', header: 'Role Hierarchy Check', title: 'Selected Roles Above Nora', summary: 'Move the **Nora** role higher than those roles under Server Settings > Roles.', ephemeral: true });
            return true;
        }
        const btnRow = new ActionRowBuilder().addComponents(
            validRoles.map(r => new ButtonBuilder().setCustomId(`role_toggle_${r.id}`).setLabel(r.name.slice(0, 40)).setStyle(ButtonStyle.Secondary))
        );
        await targetCh.send({ content: `**Role Selection Panel** — Click any button below to toggle a role:`, components: [btnRow] });
        await replySmart(interaction, { tone: 'success', header: 'ROLE PANEL POSTED', title: 'Interactive Panel Live', summary: `Published ${validRoles.length} role toggle button(s) in <#${targetCh.id}>.`, ephemeral: true });
        return true;
    }

    // 6. /ticket Panel Modal -> Channel + Claim + Save Transcript
    if (interaction.isButton() && cid === 'nora_ticket_open_modal') {
        const modal = new ModalBuilder().setCustomId('nora_ticket_create_submit').setTitle('Open a Support Ticket');
        modal.addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder().setCustomId('ticket_topic').setLabel('Topic / What do you need help with?').setStyle(TextInputStyle.Paragraph).setRequired(true)
        ));
        await interaction.showModal(modal);
        return true;
    }

    if (interaction.isModalSubmit() && cid === 'nora_ticket_create_submit') {
        const topic = interaction.fields.getTextInputValue('ticket_topic') || 'General Support';
        const slug = `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'member'}`;
        const ch = await guild.channels.create({
            name: slug,
            type: ChannelType.GuildText,
            permissionOverwrites: [
                { id: guild.roles.everyone.id, deny: ['ViewChannel'] },
                { id: interaction.user.id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory'] },
                { id: interaction.client.user.id, allow: ['ViewChannel', 'SendMessages', 'ManageChannels'] }
            ]
        });
        await ActiveTicket.create({ guildId: guild.id, channelId: ch.id, userId: interaction.user.id, reason: topic, priority: 'Normal' }).catch(() => {});
        const controls = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_claim_btn').setLabel('Claim').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ticket_close_modal_btn').setLabel('Close with Reason').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('ticket_transcript_btn').setLabel('Save Transcript').setStyle(ButtonStyle.Secondary)
        );
        await ch.send({ content: `<@${interaction.user.id}> opened a ticket.\n**Topic:** ${topic}`, components: [controls] });
        await replySmart(interaction, { tone: 'success', header: 'TICKET CREATED', title: 'Private Channel Ready', summary: `Jump to <#${ch.id}>.`, ephemeral: true });
        return true;
    }

    if (interaction.isButton() && cid === 'ticket_claim_btn') {
        const t = await ActiveTicket.findOne({ where: { channelId: interaction.channelId, guildId: guild.id } }).catch(() => null);
        if (t) await t.update({ claimedBy: interaction.user.id });
        await interaction.reply({ content: `<@${interaction.user.id}> claimed this ticket.` }).catch(() => {});
        return true;
    }

    if (interaction.isButton() && cid === 'ticket_transcript_btn') {
        const msgs = await interaction.channel.messages.fetch({ limit: 40 }).catch(() => null);
        const text = msgs
            ? [...msgs.values()].reverse().map(m => `[${new Date(m.createdTimestamp).toISOString().slice(11, 19)}] ${m.author.username}: ${m.content}`).join('\n')
            : 'No messages captured.';
        const file = new AttachmentBuilder(Buffer.from(text || 'Empty transcript', 'utf8'), { name: `${interaction.channel.name}-transcript.txt` });
        await interaction.reply({ content: 'Saved clean text transcript below:', files: [file], ephemeral: true }).catch(() => {});
        return true;
    }

    // 7. /community rank visibility & leaderboard pagination / My Rank
    if (interaction.isButton() && cid.startsWith('rank_toggle_visibility_')) {
        const prefs = await UserPrefs.findOne({ where: { userId: interaction.user.id } }).catch(() => null);
        const hidden = Boolean(prefs?.hideRankCard);
        await UserPrefs.upsert({ userId: interaction.user.id, hideRankCard: !hidden }).catch(() => {});
        await replySmart(interaction, { tone: 'info', header: 'RANK VISIBILITY', title: !hidden ? 'Card Set to Private' : 'Card Set to Public', summary: 'Updated your rank card visibility preference.', ephemeral: true });
        return true;
    }

    if (interaction.isButton() && cid === 'nora_lb_my_rank') {
        const row = await UserLevel.findOne({ where: { userId: interaction.user.id, guildId: guild.id } }).catch(() => null);
        const xp = row?.totalXp || 0;
        const higher = await UserLevel.count({ where: { guildId: guild.id, totalXp: { [Op.gt]: xp } } }).catch(() => 0);
        await replySmart(interaction, { tone: 'info', header: 'MY RANK', title: `Rank #${higher + 1}`, summary: `Level **${row?.level || 0}** · **${xp.toLocaleString()}** total XP in ${guild.name}.`, ephemeral: true });
        return true;
    }

    // 8. /utils embed Modal -> Live Preview + Publish Button
    if (interaction.isModalSubmit() && cid.startsWith('nora_embed_modal_')) {
        const chId = cid.replace('nora_embed_modal_', '');
        const title = interaction.fields.getTextInputValue('embed_title');
        const desc = interaction.fields.getTextInputValue('embed_desc');
        const hex = interaction.fields.getTextInputValue('embed_color') || '#5865F2';
        const targetCh = guild?.channels?.cache?.get(chId) || interaction.channel;

        const actions = targetCh ? [
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`nora_embed_post_${targetCh.id}`).setLabel(`Post to #${targetCh.name}`).setStyle(ButtonStyle.Primary)
            )
        ] : [];

        await replySmart(interaction, {
            tone: 'info',
            header: `EMBED LIVE PREVIEW (${hex})`,
            title,
            summary: desc,
            actions,
            ephemeral: true
        });
        return true;
    }

    // 9. /utils privacy Export + 2-Step Confirmation Delete
    if (interaction.isButton() && cid === 'privacy_export_me') {
        const prefs = await UserPrefs.findOne({ where: { userId: interaction.user.id } }).catch(() => null);
        const xpRow = guild ? await UserLevel.findOne({ where: { userId: interaction.user.id, guildId: guild.id } }).catch(() => null) : null;
        const payload = JSON.stringify({
            userId: interaction.user.id,
            language: prefs?.language || 'en',
            leveling: xpRow ? { level: xpRow.level, totalXp: xpRow.totalXp } : null,
            messageLogsStored: 0,
            exportedAt: new Date().toISOString()
        }, null, 2);
        const file = new AttachmentBuilder(Buffer.from(payload, 'utf8'), { name: `nora-data-${interaction.user.id}.json` });
        await interaction.reply({ content: 'Here is your personal data export:', files: [file], ephemeral: true }).catch(() => {});
        return true;
    }

    if (interaction.isButton() && cid === 'privacy_delete_prompt') {
        const confirmRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('privacy_delete_confirm').setLabel('Confirm Permanent Delete').setStyle(ButtonStyle.Danger)
        );
        await replySmart(interaction, {
            tone: 'warning',
            header: 'PRIVACY · CONFIRM DELETION',
            title: 'Are You Sure?',
            summary: 'This permanently deletes your saved preferences and server XP progression here. This cannot be undone.',
            actions: [confirmRow],
            ephemeral: true
        });
        return true;
    }

    if (interaction.isButton() && cid === 'privacy_delete_confirm') {
        await UserPrefs.destroy({ where: { userId: interaction.user.id } }).catch(() => {});
        if (guild) await UserLevel.destroy({ where: { userId: interaction.user.id, guildId: guild.id } }).catch(() => {});
        await replySmart(interaction, {
            tone: 'success',
            header: 'PRIVACY · DATA ERASED',
            title: 'Stored Personal Data Wiped',
            summary: `"${SIGNATURE_QUOTES.privacy}"`,
            ephemeral: true
        });
        return true;
    }

    return false;
}

module.exports = { handleInteractiveComponent };
