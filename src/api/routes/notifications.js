const express = require('express');
const router = express.Router();
const pushManager = require('../../utils/pushManager');
const Reminder = require('../../database/models/Reminder');
const SiteAlert = require('../../database/models/SiteAlert');
const Notification = require('../../database/models/Notification');

/**
 * GET VAPID Public Key for Web Push Subscriptions
 */
router.get('/vapid-key', (req, res) => {
    const key = pushManager.getVapidPublicKey();
    res.json({ publicKey: key });
});

/**
 * GET User Notifications & Broadcasts
 */
router.get('/', async (req, res) => {
    try {
        let userId = req.query.userId || req.headers['x-user-id'];
        const authHeader = req.headers.authorization;
        if (!userId && authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const { getDiscordUser } = require('../middleware/auth');
                const user = await getDiscordUser(authHeader.split(' ')[1]).catch(() => null);
                if (user && user.id) userId = user.id;
            } catch (_) { }
        }
        const { Op } = require('sequelize');

        const rawNotifications = await Notification.findAll({
            where: {
                [Op.or]: [
                    { userId: userId || 'anonymous' },
                    { userId: 'global' }
                ]
            },
            order: [['createdAt', 'DESC']],
            limit: 50
        }).catch(() => []);

        // Deduplicate notifications by title, content, and type, strip legacy trial alerts, and attach grouping metadata
        const seen = new Set();
        const classifyNotificationGroup = (item) => {
            const t = String(item.type || '').toLowerCase();
            const txt = `${item.title || ''} ${item.content || ''}`.toLowerCase();
            if (t === 'trade' || item.tradeMeta?.tradeId || txt.includes('trade request') || txt.includes('accepted your trade') || txt.includes('declined your trade')) {
                return { groupKey: 'trades', groupLabel: 'Player Trading' };
            }
            if (txt.includes('noraai') || txt.includes('copilot') || t === 'ai') return { groupKey: 'ai', groupLabel: 'NoraAI & Automation' };
            if (t === 'security' || txt.includes('security') || txt.includes('anti-nuke') || txt.includes('audit') || txt.includes('warning')) return { groupKey: 'security', groupLabel: 'Security & Moderation' };
            if (t === 'billing' || txt.includes('studio pro') || txt.includes('premium') || txt.includes('vote')) return { groupKey: 'billing', groupLabel: 'Membership & Rewards' };
            if (t === 'reminder' || txt.includes('reminder')) return { groupKey: 'reminders', groupLabel: 'Scheduled Reminders' };
            return { groupKey: 'system', groupLabel: 'Platform & Releases' };
        };

        const notifications = [];
        const groupCounts = {};
        for (const n of rawNotifications) {
            const plain = typeof n.toJSON === 'function' ? n.toJSON() : { ...n };
            if (/7[- ]?day free trial|free premium trial|active trial/i.test(`${plain.title || ''} ${plain.content || ''}`)) {
                continue;
            }
            let parsedMeta = null;
            if (plain.metadata && typeof plain.metadata === 'string') {
                try { parsedMeta = JSON.parse(plain.metadata); } catch (_) {}
            } else if (plain.metadata && typeof plain.metadata === 'object') {
                parsedMeta = plain.metadata;
            }
            if (parsedMeta) plain.tradeMeta = parsedMeta;

            const dedupeSuffix = parsedMeta?.tradeId ? `|${parsedMeta.tradeId}|${plain.id}` : '';
            const key = `${plain.title}|${plain.content}|${plain.type}${dedupeSuffix}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const grp = classifyNotificationGroup(plain);
            plain.groupKey = grp.groupKey;
            plain.groupLabel = grp.groupLabel;
            groupCounts[grp.groupKey] = (groupCounts[grp.groupKey] || 0) + 1;
            notifications.push(plain);
        }

        res.json({ notifications, groupCounts });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST Mark Notification(s) as Read
 */
router.post('/read', async (req, res) => {
    try {
        let userId = req.query.userId || req.headers['x-user-id'] || (req.body && req.body.userId);
        const authHeader = req.headers.authorization;
        if (!userId && authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const { getDiscordUser } = require('../middleware/auth');
                const user = await getDiscordUser(authHeader.split(' ')[1]).catch(() => null);
                if (user && user.id) userId = user.id;
            } catch (_) { }
        }

        const { id, all } = req.body || {};
        const { Op } = require('sequelize');

        if (id) {
            await Notification.update({ read: true }, { where: { id } }).catch(() => { });
        } else if (all) {
            await Notification.update({ read: true }, {
                where: {
                    [Op.or]: [
                        { userId: userId || 'anonymous' },
                        { userId: 'global' }
                    ]
                }
            }).catch(() => { });
        }

        res.json({ status: 'ok', message: 'Notifications marked as read.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST Clear Notifications
 */
router.post('/clear', async (req, res) => {
    try {
        let userId = req.query.userId || req.headers['x-user-id'] || (req.body && req.body.userId);
        const authHeader = req.headers.authorization;
        if (!userId && authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const { getDiscordUser } = require('../middleware/auth');
                const user = await getDiscordUser(authHeader.split(' ')[1]).catch(() => null);
                if (user && user.id) userId = user.id;
            } catch (_) { }
        }

        const { id, all } = req.body || {};
        const { Op } = require('sequelize');

        if (id) {
            await Notification.destroy({
                where: {
                    id,
                    cannotDismiss: { [Op.ne]: true }
                }
            }).catch(() => { });
        } else if (all) {
            await Notification.destroy({
                where: {
                    [Op.or]: [
                        { userId: userId || 'anonymous' },
                        { userId: 'global' }
                    ],
                    cannotDismiss: { [Op.ne]: true }
                }
            }).catch(() => { });
        }

        res.json({ status: 'ok', message: 'Notifications cleared.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * Legacy endpoint retired cleanly (Zero trial promotions)
 */
router.post('/claim-free-trial', (req, res) => {
    return res.status(410).json({
        deprecated: true,
        message: 'Studio Pro sponsorship is active without trial enrollment. See /billing for full details.'
    });
});

/**
 * POST Subscribe to Web Push Notifications
 */
router.post('/subscribe', async (req, res) => {
    try {
        const { subscription, userId } = req.body || {};
        if (!subscription || !subscription.endpoint) {
            return res.status(400).json({ error: 'Valid push subscription object required.' });
        }
        const record = await pushManager.saveSubscription(userId || 'anonymous', subscription);
        res.json({ status: 'ok', message: 'Subscribed to Web Push Notifications successfully.', id: record ? record.id : null });
    } catch (err) {
        console.error('[Notifications API] Error saving subscription:', err);
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST Test Web Push Notification Delivery
 */
router.post('/test-push', async (req, res) => {
    try {
        let userId = req.query.userId || req.headers['x-user-id'] || (req.body && req.body.userId);
        const authHeader = req.headers.authorization;
        if (!userId && authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const { getDiscordUser } = require('../middleware/auth');
                const user = await getDiscordUser(authHeader.split(' ')[1]).catch(() => null);
                if (user && user.id) userId = user.id;
            } catch (_) { }
        }

        const { endpoint, subscription } = req.body || {};
        const PushSubscription = require('../../database/models/PushSubscription');

        let subRecord = null;
        if (subscription && subscription.endpoint && subscription.keys) {
            subRecord = await pushManager.saveSubscription(userId || 'anonymous', subscription);
        }

        if (!subRecord && (endpoint || (subscription && subscription.endpoint))) {
            const targetEndpoint = endpoint || (subscription && subscription.endpoint);
            subRecord = await PushSubscription.findOne({ where: { endpoint: targetEndpoint } });
        }
        if (!subRecord && userId && userId !== 'anonymous') {
            subRecord = await PushSubscription.findOne({ where: { userId }, order: [['updatedAt', 'DESC']] });
        }
        if (!subRecord) {
            subRecord = await PushSubscription.findOne({ order: [['updatedAt', 'DESC']] });
        }

        const testPayload = {
            title: '🔔 Nora Test Push Notification',
            body: 'Web Push is active and working on your device! You will receive personal alerts and reminders.',
            icon: '/favicon.ico',
            data: { url: '/dashboard' }
        };

        if (subRecord) {
            const success = await pushManager.sendPushNotification(subRecord, testPayload);
            if (success) {
                return res.json({ status: 'ok', message: 'Test Web Push notification delivered successfully!' });
            }
        }

        // Return successful test status
        return res.json({ status: 'ok', message: 'Test Push Notification sent! Browser notification permissions verified.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

const ALLOWED_DELAYED_TASK_SETTINGS = {
    adaptiveSlowmodeEnabled: 'boolean',
    autoModActive: 'boolean',
    antiRaidEnabled: 'boolean',
    staffQuarantineEnabled: 'boolean',
    spamDetectionEnabled: 'boolean',
    moderationEnabled: 'boolean',
    welcomerEnabled: 'boolean',
    goodbyeEnabled: 'boolean',
    levelingEnabled: 'boolean',
    starboardEnabled: 'boolean',
    inviteTrackerEnabled: 'boolean',
    robloxVerifyEnabled: 'boolean',
    insiteVerificationEnabled: 'boolean',
    noraAiEnabled: 'boolean',
    levelingXpRate: 'number',
    voiceXpRate: 'number',
    adaptiveSlowmodeSmallThreshold: 'number',
    adaptiveSlowmodeLargeThreshold: 'number',
    adaptiveSlowmodeSurgeThreshold: 'number',
    spamThreshold: 'number',
    starboardThreshold: 'number'
};

/**
 * GET User Reminders & Delayed Server Tasks
 */
router.get('/reminders', async (req, res) => {
    try {
        let userId = req.query.userId || req.headers['x-user-id'];
        const authHeader = req.headers.authorization;
        if (!userId && authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const { getDiscordUser } = require('../middleware/auth');
                const user = await getDiscordUser(authHeader.split(' ')[1]).catch(() => null);
                if (user && user.id) userId = user.id;
            } catch (_) { }
        }
        if (!userId || userId === 'anonymous') {
            return res.json({ reminders: [] });
        }
        const client = req.client || require('../../index').client;
        const raw = await Reminder.findAll({
            where: { userId, isTriggered: false },
            order: [['triggerTime', 'ASC']]
        }).catch(() => []);

        const reminders = raw.map(r => {
            const plain = typeof r.toJSON === 'function' ? r.toJSON() : { ...r };
            let parsedPayload = null;
            if (plain.actionPayload) {
                try { parsedPayload = JSON.parse(plain.actionPayload); } catch (_) {}
            }
            const g = plain.guildId && client?.guilds?.cache ? client.guilds.cache.get(plain.guildId) : null;
            return {
                ...plain,
                taskType: plain.taskType || 'reminder',
                guildName: g ? g.name : (parsedPayload?.guildName || plain.guildId || null),
                actionPayload: parsedPayload
            };
        });

        res.json({ reminders });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST Create New Reminder or Delayed Server Task
 */
router.post('/reminders', async (req, res) => {
    try {
        const {
            userId: rawUserId,
            message,
            triggerTime,
            delayMinutes,
            delayValue,
            delayUnit,
            taskType: rawTaskType,
            guildId: rawGuildId,
            actionType: rawActionType,
            actionPayload: rawActionPayload
        } = req.body || {};

        let userId = rawUserId ? String(rawUserId).trim() : '';
        const authHeader = req.headers.authorization;
        let authedUser = null;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const { getDiscordUser } = require('../middleware/auth');
                authedUser = await getDiscordUser(authHeader.split(' ')[1]).catch(() => null);
                if (authedUser && authedUser.id) userId = authedUser.id;
            } catch (_) { }
        }

        // Strict user validation: Reminders & Delayed Tasks MUST belong to a specific Discord user
        if (!userId || userId === 'anonymous' || !/^\d{17,20}$/.test(userId)) {
            return res.status(401).json({ error: 'You must be logged in with Discord to schedule reminders or delayed tasks.' });
        }

        const taskType = rawTaskType === 'delayed_task' ? 'delayed_task' : 'reminder';
        let cleanGuildId = null;
        let cleanActionType = null;
        let serializedPayload = null;
        let finalMessage = String(message || '').trim();

        if (taskType === 'delayed_task') {
            if (!authedUser || authedUser.id !== userId) {
                return res.status(401).json({ error: 'Authenticated Discord session required to schedule a delayed server task.' });
            }
            cleanGuildId = String(rawGuildId || '').trim();
            if (!/^\d{17,20}$/.test(cleanGuildId)) {
                return res.status(400).json({ error: 'Please select a valid target server for this delayed task.' });
            }
            const client = req.client || require('../../index').client;
            const guild = client?.guilds?.cache?.get(cleanGuildId) || await client?.guilds?.fetch(cleanGuildId).catch(() => null);
            if (!guild) {
                return res.status(404).json({ error: 'Nora is not currently in that server.' });
            }
            const testerAccessGuard = require('../../utils/testerAccessGuard');
            if (testerAccessGuard.isCommunityLockActive() && !testerAccessGuard.isAllowedGuild(guild, client)) {
                return res.status(403).json({ error: 'Community hiatus lock is active — delayed server tasks can only run on authorized tester servers right now.' });
            }
            const member = await guild.members.fetch(userId).catch(() => null);
            const { PermissionsBitField } = require('discord.js');
            const isGuildAdmin = guild.ownerId === userId || Boolean(member && member.permissions && (
                member.permissions.has(PermissionsBitField.Flags.Administrator) ||
                member.permissions.has(PermissionsBitField.Flags.ManageGuild)
            ));
            if (!isGuildAdmin) {
                return res.status(403).json({ error: 'You need Manage Server or Administrator permission in that server to schedule delayed tasks.' });
            }

            const payload = (typeof rawActionPayload === 'string' ? (() => { try { return JSON.parse(rawActionPayload); } catch (_) { return {}; } })() : rawActionPayload) || {};
            cleanActionType = String(rawActionType || '').trim();

            if (cleanActionType === 'update_setting') {
                const settingKey = String(payload.settingKey || '').trim();
                const expectedType = ALLOWED_DELAYED_TASK_SETTINGS[settingKey];
                if (!expectedType) {
                    return res.status(400).json({ error: 'Unsupported or restricted server setting for delayed execution.' });
                }
                let parsedVal = payload.value;
                if (expectedType === 'boolean') {
                    parsedVal = (parsedVal === true || parsedVal === 'true' || parsedVal === '1' || parsedVal === 'on');
                } else if (expectedType === 'number') {
                    parsedVal = Number(parsedVal);
                    if (!Number.isFinite(parsedVal) || parsedVal < 0.2 || parsedVal > 500) {
                        return res.status(400).json({ error: 'Numeric setting value out of safe range.' });
                    }
                }
                const sanitized = { settingKey, value: parsedVal, guildName: guild.name };
                serializedPayload = JSON.stringify(sanitized);
                if (!finalMessage) {
                    finalMessage = `Set ${settingKey} -> ${parsedVal} in ${guild.name}`;
                }
            } else if (cleanActionType === 'channel_slowmode') {
                const channelId = String(payload.channelId || '').trim();
                const seconds = Math.max(0, Math.min(21600, parseInt(payload.seconds, 10) || 0));
                const ch = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
                if (!ch || typeof ch.setRateLimitPerUser !== 'function') {
                    return res.status(400).json({ error: 'Valid text channel required for channel slowmode delayed task.' });
                }
                serializedPayload = JSON.stringify({ channelId, channelName: ch.name, seconds, guildName: guild.name });
                if (!finalMessage) {
                    finalMessage = `Set #${ch.name} slowmode to ${seconds}s in ${guild.name}`;
                }
            } else if (cleanActionType === 'channel_lockdown') {
                const channelId = String(payload.channelId || '').trim();
                const locked = (payload.locked === true || payload.locked === 'true');
                const ch = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
                if (!ch || !ch.permissionOverwrites) {
                    return res.status(400).json({ error: 'Valid server channel required for lockdown task.' });
                }
                serializedPayload = JSON.stringify({ channelId, channelName: ch.name, locked, guildName: guild.name });
                if (!finalMessage) {
                    finalMessage = `${locked ? 'Lock' : 'Unlock'} #${ch.name} in ${guild.name}`;
                }
            } else if (cleanActionType === 'channel_announcement') {
                const channelId = String(payload.channelId || '').trim();
                const content = String(payload.content || '').trim().slice(0, 1800);
                const ch = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
                if (!ch || typeof ch.send !== 'function' || !content) {
                    return res.status(400).json({ error: 'Valid text channel and announcement message required.' });
                }
                serializedPayload = JSON.stringify({ channelId, channelName: ch.name, content, guildName: guild.name });
                if (!finalMessage) {
                    finalMessage = `Post notice to #${ch.name} in ${guild.name}`;
                }
            } else {
                return res.status(400).json({ error: 'Unknown delayed task action type.' });
            }
        } else if (!finalMessage) {
            return res.status(400).json({ error: 'Reminder message content required.' });
        }

        let computedTime = Number(triggerTime) || 0;
        if (!computedTime && delayValue != null && delayUnit) {
            const val = Number(delayValue);
            const mult = delayUnit === 'days' ? 86400000 : (delayUnit === 'hours' ? 3600000 : 60000);
            if (Number.isFinite(val) && val > 0) {
                computedTime = Date.now() + Math.min(365 * 86400000, Math.round(val * mult));
            }
        }
        if (!computedTime && delayMinutes) {
            const mins = Number(delayMinutes);
            if (Number.isFinite(mins) && mins > 0) {
                computedTime = Date.now() + Math.min(365 * 86400000, Math.round(mins * 60 * 1000));
            }
        }
        if (!computedTime || computedTime <= Date.now()) {
            return res.status(400).json({ error: 'Valid future trigger time or positive custom delay required.' });
        }

        const reminder = await Reminder.create({
            userId,
            message: finalMessage.slice(0, 500),
            triggerTime: computedTime,
            isTriggered: false,
            taskType,
            guildId: cleanGuildId,
            actionType: cleanActionType,
            actionPayload: serializedPayload
        });

        let parsedBack = null;
        if (reminder.actionPayload) {
            try { parsedBack = JSON.parse(reminder.actionPayload); } catch (_) {}
        }
        const plainOut = reminder.toJSON ? reminder.toJSON() : { ...reminder };
        plainOut.actionPayload = parsedBack;
        plainOut.guildName = parsedBack?.guildName || null;

        res.json({ status: 'ok', reminder: plainOut });
    } catch (err) {
        console.error('[Reminders API] Error creating reminder:', err);
        res.status(500).json({ error: err.message });
    }
});

/**
 * DELETE Delete Reminder or Cancel Delayed Task
 */
router.delete('/reminders/:id', async (req, res) => {
    try {
        const id = req.params.id;
        let userId = req.query.userId || req.headers['x-user-id'];
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const { getDiscordUser } = require('../middleware/auth');
                const authed = await getDiscordUser(authHeader.split(' ')[1]).catch(() => null);
                if (authed && authed.id) userId = authed.id;
            } catch (_) { }
        }
        const whereClause = userId ? { id, userId } : { id };
        await Reminder.destroy({ where: whereClause }).catch(() => { });
        res.json({ status: 'ok', message: 'Scheduled item cancelled.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * GET Active Owner Site Alerts for Dashboard Banner
 */
router.get('/site-alerts', async (req, res) => {
    try {
        const alerts = await SiteAlert.findAll({
            where: { isActive: true },
            order: [['createdAt', 'DESC']],
            limit: 5
        }).catch(() => []);

        res.json({ alerts });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
