const Reminder = require('../database/models/Reminder');
const Notification = require('../database/models/Notification');
const GuildSettings = require('../database/models/GuildSettings');
const settingsCache = require('./settingsCache');
const { sendPushToUser } = require('./pushManager');
const { Op } = require('sequelize');

let schedulerInterval = null;

async function executeDelayedServerTask(client, reminder) {
    const testerAccessGuard = require('./testerAccessGuard');
    const guildId = reminder.guildId;
    if (!guildId || !client?.guilds) {
        return { ok: false, summary: 'Target server or Discord client unavailable.' };
    }
    const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
    if (!guild) {
        return { ok: false, summary: `Server ${guildId} not found in bot cache.` };
    }
    if (testerAccessGuard.isCommunityLockActive() && !testerAccessGuard.isAllowedGuild(guild, client)) {
        return { ok: false, summary: `Blocked by community hiatus lock on "${guild.name}".` };
    }

    const { PermissionsBitField } = require('discord.js');
    const member = await guild.members.fetch(reminder.userId).catch(() => null);
    const hasPerm = guild.ownerId === reminder.userId || Boolean(member && member.permissions && (
        member.permissions.has(PermissionsBitField.Flags.Administrator) ||
        member.permissions.has(PermissionsBitField.Flags.ManageGuild)
    ));
    if (!hasPerm) {
        return { ok: false, summary: `Cancelled: missing Manage Server / Administrator permission in "${guild.name}".` };
    }

    let payload = {};
    try { payload = JSON.parse(reminder.actionPayload || '{}') || {}; } catch (_) {}

    if (reminder.actionType === 'update_setting') {
        const key = String(payload.settingKey || '').trim();
        if (!key || !(key in GuildSettings.rawAttributes)) {
            return { ok: false, summary: `Invalid setting "${key}" for "${guild.name}".` };
        }
        const [gs] = await GuildSettings.findOrCreate({ where: { guildId } });
        gs[key] = payload.value;
        await gs.save();
        settingsCache.invalidate(guildId);
        return { ok: true, summary: `Updated \`${key}\` -> \`${payload.value}\` in **${guild.name}**.` };
    }

    if (reminder.actionType === 'channel_slowmode') {
        const ch = guild.channels.cache.get(payload.channelId) || await guild.channels.fetch(payload.channelId).catch(() => null);
        if (!ch || typeof ch.setRateLimitPerUser !== 'function') {
            return { ok: false, summary: `Channel not found or does not support slowmode in "${guild.name}".` };
        }
        const secs = Math.max(0, Math.min(21600, parseInt(payload.seconds, 10) || 0));
        await ch.setRateLimitPerUser(secs, 'Nora Scheduled Delayed Task');
        return { ok: true, summary: `Set **#${ch.name}** slowmode to **${secs}s** in **${guild.name}**.` };
    }

    if (reminder.actionType === 'channel_lockdown') {
        const ch = guild.channels.cache.get(payload.channelId) || await guild.channels.fetch(payload.channelId).catch(() => null);
        if (!ch || !ch.permissionOverwrites) {
            return { ok: false, summary: `Channel not found for lockdown change in "${guild.name}".` };
        }
        const locked = Boolean(payload.locked);
        await ch.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: locked ? false : null }, { reason: 'Nora Scheduled Delayed Task' });
        return { ok: true, summary: `${locked ? 'Locked' : 'Unlocked'} **#${ch.name}** in **${guild.name}**.` };
    }

    if (reminder.actionType === 'channel_announcement') {
        const ch = guild.channels.cache.get(payload.channelId) || await guild.channels.fetch(payload.channelId).catch(() => null);
        if (!ch || typeof ch.send !== 'function' || !payload.content) {
            return { ok: false, summary: `Channel unavailable or empty announcement for "${guild.name}".` };
        }
        await ch.send({ content: String(payload.content).slice(0, 1800) });
        return { ok: true, summary: `Posted scheduled notice to **#${ch.name}** in **${guild.name}**.` };
    }

    return { ok: false, summary: `Unknown action type "${reminder.actionType}".` };
}

/**
 * Initializes the background reminder & delayed task checker loop.
 * @param {import('discord.js').Client} client 
 */
function initReminderScheduler(client) {
    if (schedulerInterval) clearInterval(schedulerInterval);

    schedulerInterval = setInterval(async () => {
        try {
            const now = Date.now();
            const pendingReminders = await Reminder.findAll({
                where: {
                    isTriggered: false,
                    triggerTime: { [Op.lte]: now }
                }
            }).catch(() => []);

            for (const reminder of pendingReminders) {
                reminder.isTriggered = true;
                await reminder.save().catch(() => {});

                // Safeguard: Never broadcast personal reminders to anonymous or empty user IDs
                if (!reminder.userId || reminder.userId === 'anonymous' || reminder.userId === 'global') {
                    continue;
                }

                const isDelayedTask = reminder.taskType === 'delayed_task';
                let title = 'Nora Reminder Alert';
                let bodyText = reminder.message;
                let notifType = 'info';

                if (isDelayedTask) {
                    const outcome = await executeDelayedServerTask(client, reminder).catch(err => ({ ok: false, summary: err.message }));
                    title = outcome.ok ? 'Delayed Task Executed' : 'Delayed Task Failed';
                    bodyText = `${outcome.summary}${reminder.message ? ` (${reminder.message})` : ''}`;
                    notifType = outcome.ok ? 'success' : 'warning';
                }

                const pushPayload = {
                    title,
                    body: bodyText.replace(/\*\*|`/g, ''),
                    icon: '/favicon.ico',
                    data: { url: '/dashboard' }
                };

                // 1. Send Web Push Notification to user's registered devices
                await sendPushToUser(reminder.userId, pushPayload);

                // 2. Log in Notification bell table for dashboard
                await Notification.create({
                    userId: reminder.userId,
                    title,
                    content: bodyText.replace(/\*\*|`/g, ''),
                    type: notifType,
                    read: false
                }).catch(() => {});

                // 3. Send Discord DM if client is active and user is reachable
                if (client && client.users) {
                    try {
                        const testerAccessGuard = require('./testerAccessGuard');
                        if (testerAccessGuard.isCommunityLockActive() && !testerAccessGuard.isAllowedTester(reminder.userId)) {
                            continue;
                        }
                        const discordUser = await client.users.fetch(reminder.userId).catch(() => null);
                        if (discordUser) {
                            const { EmbedBuilder } = require('discord.js');
                            const embed = new EmbedBuilder()
                                .setTitle(isDelayedTask ? 'Nora Scheduled Delayed Task' : 'Nora Scheduled Reminder')
                                .setDescription(bodyText)
                                .setColor(isDelayedTask ? (notifType === 'success' ? 0x10B981 : 0xF59E0B) : 0x7C3AED)
                                .setFooter({ text: 'Nora Web Dashboard & Automation Scheduler' })
                                .setTimestamp();

                            await discordUser.send({ embeds: [embed] }).catch(() => {});
                        }
                    } catch (e) {}
                }
            }
        } catch (err) {
            console.error('[ReminderScheduler Error]:', err.message);
        }
    }, 10000); // Check every 10 seconds
}

module.exports = { initReminderScheduler };
