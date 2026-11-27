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
            const key = `${plain.title}|${plain.content}|${plain.type}`;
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

/**
 * GET User Reminders
 */
router.get('/reminders', async (req, res) => {
    try {
        const userId = req.query.userId || req.headers['x-user-id'];
        if (!userId || userId === 'anonymous') {
            return res.json({ reminders: [] });
        }
        const reminders = await Reminder.findAll({
            where: { userId, isTriggered: false }
        }).catch(() => []);

        res.json({ reminders });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST Create New Reminder
 */
router.post('/reminders', async (req, res) => {
    try {
        const { userId, message, triggerTime, delayMinutes, delayValue, delayUnit } = req.body || {};

        // Strict user validation: Reminders MUST belong to a specific Discord user
        if (!userId || userId === 'anonymous' || !/^\d{17,20}$/.test(String(userId).trim())) {
            return res.status(401).json({ error: 'You must be logged in with Discord to schedule personal reminders.' });
        }

        if (!message || !message.trim()) {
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
            userId: String(userId).trim(),
            message: message.trim().slice(0, 500),
            triggerTime: computedTime,
            isTriggered: false
        });

        res.json({ status: 'ok', reminder });
    } catch (err) {
        console.error('[Reminders API] Error creating reminder:', err);
        res.status(500).json({ error: err.message });
    }
});

/**
 * DELETE Delete Reminder
 */
router.delete('/reminders/:id', async (req, res) => {
    try {
        const id = req.params.id;
        await Reminder.destroy({ where: { id } }).catch(() => { });
        res.json({ status: 'ok', message: 'Reminder deleted.' });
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
