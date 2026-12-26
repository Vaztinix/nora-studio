const express = require('express');
const router = express.Router({ mergeParams: true });
const { Op } = require('sequelize');
const GuildSettings = require('../../database/models/GuildSettings');
const { requireGuildPermission, getDiscordUser } = require('../middleware/auth');
const settingsCache = require('../../utils/settingsCache');
const { logServerAction } = require('../../utils/actionLogger');

// Rate limiting store for settings endpoints
const settingsRequests = new Map();
const settingsRateLimiter = (req, res, next) => {
    const ip = req.headers['x-forwarded-for'] || req.ip || 'global';
    const now = Date.now();
    const timestamps = (settingsRequests.get(ip) || []).filter(ts => now - ts < 10000);
    if (timestamps.length >= 60) {
        return res.status(429).json({ error: 'Too many requests to settings endpoints.' });
    }
    timestamps.push(now);
    settingsRequests.set(ip, timestamps);
    next();
};

router.use(settingsRateLimiter);
// Apply permission checking middleware to all routes in this router
router.use(requireGuildPermission);

/**
 * GET /api/guilds/:guildId/settings
 * Retrieve the current GuildSettings for the specified server.
 */
router.get('/', settingsRateLimiter, async (req, res) => {
    const t0 = Date.now();
    try {
        const { guildId } = req.params;
        let settings = await settingsCache.get(guildId);

        if (!settings) {
            // If settings don't exist yet, return a clean initialization object
            // or create it so the frontend has something to display.
            [settings] = await GuildSettings.findOrCreate({ where: { guildId } });
        }

        // Retrieve the Discord WebSocket client heartbeat (ping)
        const heartbeat = (req.client && req.client.ws && typeof req.client.ws.ping === 'number')
            ? Math.max(0, Math.round(req.client.ws.ping))
            : 15; // default fallback if ws is offline/not connected yet

        // Calculate Premium status for the guild (including Staff Premium Sponsorship)
        const guild = (req.client && req.client.guilds && req.client.guilds.cache)
            ? req.client.guilds.cache.get(guildId)
            : null;
        const premiumManager = require('../../utils/premiumManager');
        const premiumStatus = await premiumManager.resolveGuildPremiumStatus(guild, settings, req.user);
        const isPremium = Boolean(premiumStatus.isPremium);

        const settingsData = typeof settings.toJSON === 'function'
            ? settings.toJSON()
            : (settings.dataValues || settings);

        res.json({
            ...settingsData,
            themeBackgroundImage: null,
            isPremium,
            isManualPremium: Boolean(settings.isManualPremium),
            tierTag: premiumStatus.tierTag,
            maxSavedWebhooks: premiumStatus.maxSavedWebhooks,
            premiumSponsors: premiumStatus.sponsors || [],
            directServerPremium: Boolean(premiumStatus.directServerPremium),
            heartbeat,
            dbSync: Math.max(1, Math.round(Date.now() - t0))
        });
    } catch (error) {
        console.error('Error fetching settings for guild %s:', req.params.guildId, error);
        res.status(500).json({ error: 'Internal server error while fetching settings.', details: error.message });
    }
});

/**
 * POST /api/guilds/:guildId/settings
 * Update the GuildSettings for the specified server.
 */
router.post('/', settingsRateLimiter, async (req, res) => {
    try {
        const { guildId } = req.params;
        const payload = req.body;

        // Check if caller is the bot owner for bot-level configuration fields
        const APP_OWNER_IDS = [process.env.APP_OWNER_ID || '1214048435632603137', '1366229304257544213'];
        let isBotOwner = false;
        try {
            const authHeader = req.headers.authorization;
            if (authHeader && authHeader.startsWith('Bearer ')) {
                const token = authHeader.split(' ')[1];
                const user = await getDiscordUser(token).catch(() => null);
                if (user) {
                    if (APP_OWNER_IDS.includes(user.id)) {
                        isBotOwner = true;
                    } else if (req.client && req.client.application) {
                        const app = await req.client.application.fetch().catch(() => null);
                        if (app && (app.owner?.id === user.id || app.owner?.members?.has(user.id))) {
                            isBotOwner = true;
                        }
                    }
                }
            }
        } catch (_) { }

        // If caller is not the global bot owner, strip global bot credentials so normal server owners can save all their settings without 403 errors
        if (!isBotOwner) {
            const ownerRestrictedFields = [
                'topggBotId', 'topggLegacyOwnerId', 'topggWebhookAuth', 'topggVerified'
            ];
            for (const f of ownerRestrictedFields) {
                delete payload[f];
            }
        }

        // Prevent updating the guildId itself and lock background switching
        if (payload.guildId) {
            delete payload.guildId;
        }
        const lockedBackgroundFields = [
            'themeBackgroundImage', 'dashboardBgImage', 'dashboardBgType',
            'dashboardBgOpacity', 'dashboardBgBlur', 'dashboardBgFraming'
        ];
        for (const bgKey of lockedBackgroundFields) {
            delete payload[bgKey];
        }

        // Clean payload: convert empty strings to null for nullable database fields
        for (const key of Object.keys(payload)) {
            if (payload[key] === '') {
                payload[key] = null;
            }
        }

        // Find or create settings
        let [settings] = await GuildSettings.findOrCreate({ where: { guildId } });

        // Calculate Premium status
        let isPremium = !!settings.isPremium || !!settings.isManualPremium;
        const guild = req.client ? (req.client.guilds.cache.get(guildId) || await req.client.guilds.fetch(guildId).catch(() => null)) : null;
        if (guild && (guild.ownerId === '1214048435632603137' || guild.ownerId === '1366229304257544213')) {
            isPremium = true;
        }
        const paidTime = settings.paidExpiresAt ? new Date(settings.paidExpiresAt).getTime() : 0;
        const expandedMs = settings.expandedTimeMs ? Number(settings.expandedTimeMs) : 0;
        if (paidTime + expandedMs > Date.now()) {
            isPremium = true;
        }

        // Validate payload constraints
        if (payload.roleRewards) {
            try {
                const rewards = JSON.parse(payload.roleRewards);
                const count = Object.keys(rewards).length;
                const cap = isPremium ? 25 : 5;
                if (count > cap) {
                    return res.status(400).json({ error: `Premium Limit: Free servers are capped at 5 role rewards, while Premium servers get up to 25. Your count: ${count}` });
                }
            } catch (err) {
                return res.status(400).json({ error: 'Invalid JSON format for roleRewards.' });
            }
        }

        if (payload.spamInterval !== undefined && parseInt(payload.spamInterval, 10) !== 5000) {
            if (!isPremium) {
                return res.status(400).json({ error: 'Premium Limit: Custom anti-spam time windows require Nora Premium.' });
            }
        }

        if (payload.customModResponses && payload.customModResponses !== '{}') {
            if (!isPremium) {
                return res.status(400).json({ error: 'Premium Limit: Custom moderation command responses require Nora Premium.' });
            }
        }

        const { parseRoleIds, normalizeRoleIds } = require('../../utils/roleUtils');

        // Validate and sanitize auto-role on join (welcomeRoleId) limits
        if (payload.welcomeRoleId !== undefined) {
            const welcomeList = parseRoleIds(payload.welcomeRoleId);
            const maxRoles = isPremium ? 5 : 3;
            if (welcomeList.length > maxRoles) {
                return res.status(400).json({ error: `Auto-Role Limit Exceeded: Free servers can configure up to 3 auto-roles upon join. Nora Plus unlocks up to 5 roles. You selected ${welcomeList.length}.` });
            }
            payload.welcomeRoleId = normalizeRoleIds(payload.welcomeRoleId, maxRoles);
        }

        // Validate and sanitize verification role (verifyRoleId) limits
        if (payload.verifyRoleId !== undefined) {
            const verifyList = parseRoleIds(payload.verifyRoleId);
            const maxRoles = isPremium ? 5 : 3;
            if (verifyList.length > maxRoles) {
                return res.status(400).json({ error: `Verification Role Limit Exceeded: Free servers can configure up to 3 verified roles. Nora Plus unlocks up to 5 roles. You selected ${verifyList.length}.` });
            }
            payload.verifyRoleId = normalizeRoleIds(payload.verifyRoleId, maxRoles);
        }

        // Sanitize unverified quarantine role
        if (payload.unverifiedRoleId !== undefined) {
            payload.unverifiedRoleId = normalizeRoleIds(payload.unverifiedRoleId, 1);
        }

        // Sanitize roblox verification role
        if (payload.robloxVerifyRoleId !== undefined) {
            payload.robloxVerifyRoleId = normalizeRoleIds(payload.robloxVerifyRoleId, 1);
        }

        // Sanitize counting top counter role
        if (payload.countingTopCounterRoleId !== undefined) {
            payload.countingTopCounterRoleId = normalizeRoleIds(payload.countingTopCounterRoleId, 1);
        }

        // Sanitize counting fail role & threshold
        if (payload.countingFailRoleId !== undefined) {
            payload.countingFailRoleId = normalizeRoleIds(payload.countingFailRoleId, 1);
        }
        if (payload.countingFailThreshold !== undefined) {
            payload.countingFailThreshold = Math.max(1, parseInt(payload.countingFailThreshold, 10) || 1);
        }

        // Sanitize AFK role
        if (payload.afkRoleId !== undefined) {
            payload.afkRoleId = normalizeRoleIds(payload.afkRoleId, 1);
        }

        // Sanitize Status Promoter Booster Settings
        if (payload.promoterRoleId !== undefined) {
            payload.promoterRoleId = normalizeRoleIds(payload.promoterRoleId, 1);
        }
        if (payload.promoterMatchMode !== undefined) {
            payload.promoterMatchMode = ['contains', 'exact'].includes(payload.promoterMatchMode) ? payload.promoterMatchMode : 'contains';
        }
        if (payload.promoterCaseFilter !== undefined) {
            payload.promoterCaseFilter = ['mixed', 'caps', 'lowercase', 'exact'].includes(payload.promoterCaseFilter) ? payload.promoterCaseFilter : 'mixed';
        }
        if (payload.promoterNotifyOptIn !== undefined) {
            payload.promoterNotifyOptIn = Boolean(payload.promoterNotifyOptIn);
        }
        if (payload.promoterNotifyOptOut !== undefined) {
            payload.promoterNotifyOptOut = Boolean(payload.promoterNotifyOptOut);
        }
        if (payload.promoterCustomStatus !== undefined && typeof payload.promoterCustomStatus === 'string') {
            payload.promoterCustomStatus = payload.promoterCustomStatus.trim().substring(0, 255);
        }

        // Sanitize & validate starboardRoleRewards
        if (payload.starboardRoleRewards !== undefined) {
            if (!payload.starboardRoleRewards) {
                payload.starboardRoleRewards = '[]';
            } else {
                try {
                    const parsed = typeof payload.starboardRoleRewards === 'string'
                        ? JSON.parse(payload.starboardRoleRewards)
                        : payload.starboardRoleRewards;
                    if (Array.isArray(parsed)) {
                        const cap = isPremium ? 20 : 5;
                        const sanitizedRewards = [];
                        for (const item of parsed.slice(0, cap)) {
                            if (!item || typeof item !== 'object') continue;
                            const roleList = parseRoleIds(item.roleId);
                            if (roleList.length === 0) continue;
                            const condition = ['total_stars', 'times_starboarded', 'single_message_stars'].includes(item.condition)
                                ? item.condition
                                : 'total_stars';
                            const threshold = Math.max(1, parseInt(item.threshold, 10) || 1);
                            sanitizedRewards.push({
                                id: item.id || `rew_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                                roleId: roleList[0],
                                condition,
                                threshold
                            });
                        }
                        payload.starboardRoleRewards = JSON.stringify(sanitizedRewards);
                    } else {
                        payload.starboardRoleRewards = '[]';
                    }
                } catch (e) {
                    payload.starboardRoleRewards = '[]';
                }
            }
        }

        // Sanitize & validate Current User Activities VC rules
        if (payload.activityVcRules !== undefined) {
            if (!payload.activityVcRules) {
                payload.activityVcRules = '[]';
            } else {
                try {
                    const parsed = typeof payload.activityVcRules === 'string'
                        ? JSON.parse(payload.activityVcRules)
                        : payload.activityVcRules;
                    if (Array.isArray(parsed)) {
                        const cap = 25;
                        const sanitizedRules = [];
                        for (const item of parsed.slice(0, cap)) {
                            if (!item || typeof item !== 'object') continue;
                            const gameName = String(item.gameName || '').trim();
                            const channelId = String(item.channelId || '').trim();
                            if (!gameName || !channelId) continue;
                            sanitizedRules.push({
                                id: item.id || `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                                gameName: gameName.substring(0, 100),
                                channelId
                            });
                        }
                        payload.activityVcRules = JSON.stringify(sanitizedRules);
                    } else {
                        payload.activityVcRules = '[]';
                    }
                } catch (e) {
                    payload.activityVcRules = '[]';
                }
            }
        }

        // Decode topggWebhookAvatar base64 image if present
        if (payload.topggWebhookAvatar) {
            const { saveBase64Image } = require('../../utils/imageSaver');
            payload.topggWebhookAvatar = saveBase64Image(payload.topggWebhookAvatar, 'topgg_avatar');
        }

        // Decode starboardWebhookAvatar base64 image if present
        if (payload.starboardWebhookAvatar && payload.starboardWebhookAvatar.startsWith('data:image/')) {
            const { saveBase64Image } = require('../../utils/imageSaver');
            payload.starboardWebhookAvatar = saveBase64Image(payload.starboardWebhookAvatar, 'starboard_avatar');
        }



        if (payload.aiRateLimitPerMinute !== undefined) {
            const parsed = parseInt(payload.aiRateLimitPerMinute, 10);
            payload.aiRateLimitPerMinute = (!isNaN(parsed) && parsed >= 1 && parsed <= 60) ? parsed : 6;
        }

        // Update the settings model with the payload provided by the dashboard
        // In-Site Security Pass customizer normalization
        if (payload.verifyInsiteShowHelpBtn !== undefined) {
            payload.verifyInsiteShowHelpBtn = (payload.verifyInsiteShowHelpBtn === true || payload.verifyInsiteShowHelpBtn === 1 || payload.verifyInsiteShowHelpBtn === '1' || payload.verifyInsiteShowHelpBtn === 'true');
        }
        if (payload.insiteVerificationEnabled !== undefined) {
            payload.insiteVerificationEnabled = (payload.insiteVerificationEnabled === true || payload.insiteVerificationEnabled === 1 || payload.insiteVerificationEnabled === '1' || payload.insiteVerificationEnabled === 'true');
        }
        if (payload.verifyInsiteHelpDesc) {
            payload.verifyInsiteHelpDesc = String(payload.verifyInsiteHelpDesc).replaceAll('(such as UTTP)', '').replaceAll('UTTP', 'malicious raid networks');
        }
        if (payload.verifyEmbedDesc) {
            payload.verifyEmbedDesc = String(payload.verifyEmbedDesc).replaceAll('(such as UTTP)', '').replaceAll('UTTP', 'malicious raid networks');
        }

        // Normalize Unified Extended Modules Config (Security Fortress, Interaction Studio, Entertainment & Utility)
        if (payload.extendedModulesConfig !== undefined) {
            try {
                const parsedExt = typeof payload.extendedModulesConfig === 'string'
                    ? JSON.parse(payload.extendedModulesConfig || '{}')
                    : (payload.extendedModulesConfig || {});
                payload.extendedModulesConfig = (parsedExt && typeof parsedExt === 'object' && !Array.isArray(parsedExt))
                    ? JSON.stringify(parsedExt).slice(0, 65000)
                    : '{}';
            } catch (_) {
                payload.extendedModulesConfig = '{}';
            }
        }

        const oldGuessEnabled = Boolean(settings.guessGameEnabled);
        const oldGuessChannel = settings.guessNumberChannelId ? String(settings.guessNumberChannelId) : '';

        // 🛡️ Automatic Pre-Save Settings Backup Snapshot
        try {
            const { createGuildBackup } = require('../../utils/settingsBackupManager');
            await createGuildBackup(guildId, {
                existingSnapshot: settings,
                incomingUpdates: payload,
                triggerSource: 'DASHBOARD_SAVE',
                actorId: req.user?.id || null,
                actorName: req.user?.username || 'Dashboard Admin'
            });
        } catch (backupErr) {
            console.warn('[SettingsBackup] Pre-save snapshot warning:', backupErr.message);
        }
        await settings.update(payload);
        settingsCache.invalidate(guildId);

        // Sync Top.gg Webhook Auth Token to TopggConnection if updated
        if (payload.topggWebhookAuth !== undefined) {
            const TopggConnection = require('../../database/models/TopggConnection');
            const targetId = payload.topggBotId !== undefined ? payload.topggBotId : settings.topggBotId;

            if (targetId) {
                // Try updating the bot connection
                const botConn = await TopggConnection.findOne({
                    where: { guildId, targetId, type: 'bot' }
                });
                if (botConn) {
                    await botConn.update({ token: payload.topggWebhookAuth });
                    console.log(`[Top.gg Sync] Updated webhook auth token for bot connection ${botConn.id}`);
                }
            }

            // Also try updating the server connection if no bot connection was found/updated, or if targetId is the guildId
            if (!targetId || targetId === guildId) {
                const serverConn = await TopggConnection.findOne({
                    where: { guildId, targetId: guildId, type: 'server' }
                });
                if (serverConn) {
                    await serverConn.update({ token: payload.topggWebhookAuth });
                    console.log(`[Top.gg Sync] Updated webhook auth token for server connection ${serverConn.id}`);
                }
            }
        }

        // Trigger live Discord integration: sync AutoMod rules live on settings change
        const { syncAllAutoModRules } = require('../../utils/automodSync');
        if (guild) {
            await syncAllAutoModRules(guild, settings).catch(err => {
                console.error('AutoMod Sync failed for guild %s on settings update:', guildId, err);
            });
        }

        // Automatically state that Guess the Number is set up ONLY IF it was just enabled or the channel was changed
        const isGuessEnabled = payload.guessGameEnabled !== undefined ? Boolean(payload.guessGameEnabled) : Boolean(settings.guessGameEnabled);
        const targetGuessChannel = payload.guessNumberChannelId !== undefined ? payload.guessNumberChannelId : settings.guessNumberChannelId;

        // Strict anti-spam: Only announce when channel changed OR game was explicitly toggled from disabled -> enabled
        const channelChanged = payload.guessNumberChannelId !== undefined && String(payload.guessNumberChannelId) !== String(oldGuessChannel || '');
        const justEnabled = payload.guessGameEnabled === true && !oldGuessEnabled;

        const shouldAnnounceSetup = isGuessEnabled && targetGuessChannel && (channelChanged || justEnabled);

        let resolvedGuild = guild;
        if (!resolvedGuild && req.client && req.client.guilds) {
            resolvedGuild = req.client.guilds.cache.get(guildId) || await req.client.guilds.fetch(guildId).catch(() => null);
        }

        if (resolvedGuild && shouldAnnounceSetup) {
            try {
                const { announceAndStartGame } = require('../../events/guessNumberSystem');
                const userTag = req.user?.username ? `@${req.user.username}` : 'A server manager';
                announceAndStartGame(resolvedGuild, settings, userTag).catch(err => {
                    console.error('[Guess Game Auto-Setup Error]:', err.message);
                });
            } catch (guessErr) {
                console.error('[Guess Game Auto-Setup Module Error]:', guessErr);
            }
        }

        const changedKeys = Object.keys(payload);
        if (guild) {
            const authHeader = req.headers.authorization;
            const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
            const user = token ? await getDiscordUser(token).catch(() => null) : null;
            const logger = require('../../utils/logger');
            const userTag = user ? `${user.username} (${user.id})` : 'Dashboard Administrator';
            let keysSummary = changedKeys.length > 0 ? changedKeys.join(', ') : 'None';
            if (keysSummary.length > 950) {
                keysSummary = keysSummary.substring(0, 940) + `... (+${changedKeys.length} keys)`;
            }
            logger.logDashboardOrCommandAction(
                guild,
                'Dashboard Settings Updated',
                [
                    { name: 'Administrator', value: userTag, inline: true },
                    { name: 'Updated Config Keys', value: changedKeys.length > 0 ? `\`${keysSummary}\`` : '*None*' }
                ],
                0x2ed573
            ).catch(() => null);
        }

        // Record per-server action log for Nora's site accountability
        const detailsSummary = changedKeys.length > 0
            ? `Updated ${changedKeys.length} configuration fields`
            : 'Saved server settings';
        await logServerAction({
            guildId,
            req,
            action: 'UPDATE_SETTINGS',
            details: detailsSummary
        }).catch(err => {
            console.error('[ActionLogger] Failed to record update settings action for guild %s:', guildId, err?.message || err);
        });

        res.json({ success: true, settings });
    } catch (error) {
        console.error('Error updating settings for guild %s:', req.params.guildId, error);
        res.status(500).json({ error: 'Internal server error while updating settings.' });
    }
});

/**
 * DELETE /api/guilds/:guildId/settings
 * Performs a cascading reset / data erasure for the guild.
 */
router.delete('/', settingsRateLimiter, async (req, res) => {
    try {
        const { guildId } = req.params;
        const { performCascadingErasure } = require('../../utils/erasure');

        // 🛡️ Automatic Pre-Reset Settings Backup Snapshot
        try {
            const { createGuildBackup } = require('../../utils/settingsBackupManager');
            await createGuildBackup(guildId, {
                triggerSource: 'PRE_RESET',
                actorId: req.user?.id || null,
                actorName: req.user?.username || 'Dashboard Admin',
                note: 'Automatic safety backup taken prior to settings reset',
                force: true
            });
        } catch (backupErr) {
            console.warn('[SettingsBackup] Pre-reset snapshot warning:', backupErr.message);
        }
        await performCascadingErasure(guildId);

        // Invalidate the settings cache as well
        settingsCache.invalidate(guildId);

        // Record per-server action log for Nora's site accountability
        await logServerAction({
            guildId,
            req,
            action: 'RESET_SETTINGS',
            details: 'Performed a complete server configuration reset and data erasure.'
        }).catch(err => {
            console.error('[ActionLogger] Failed to record reset settings action for guild %s:', guildId, err?.message || err);
        });

        res.json({ success: true, message: 'Cascading settings reset successfully performed.' });
    } catch (error) {
        console.error('Error deleting settings for guild %s:', req.params.guildId, error);
        res.status(500).json({ error: 'Internal server error during settings reset.' });
    }
});

/**
 * GET /api/guilds/:guildId/settings/backups
 * Lists automatic & manual settings snapshots for this server.
 */
router.get('/backups', settingsRateLimiter, async (req, res) => {
    try {
        const { guildId } = req.params;
        const { listGuildBackups } = require('../../utils/settingsBackupManager');
        const backups = await listGuildBackups(guildId, req.query.limit || 25);
        res.json({ success: true, backups });
    } catch (error) {
        console.error('Error listing settings backups for guild %s:', req.params.guildId, error);
        res.status(500).json({ error: 'Failed to load server settings backups.' });
    }
});

/**
 * POST /api/guilds/:guildId/settings/backups/create
 * Creates an immediate on-demand settings snapshot for this server.
 */
router.post('/backups/create', settingsRateLimiter, async (req, res) => {
    try {
        const { guildId } = req.params;
        const { createGuildBackup, listGuildBackups } = require('../../utils/settingsBackupManager');
        const note = req.body?.note ? String(req.body.note).trim().substring(0, 180) : 'Manual configuration snapshot';
        const record = await createGuildBackup(guildId, {
            triggerSource: 'MANUAL_BACKUP',
            actorId: req.user?.id || null,
            actorName: req.user?.username || 'Server Admin',
            note,
            force: true
        });
        const backups = await listGuildBackups(guildId, 25);
        res.json({ success: true, createdId: record?.id || null, backups });
    } catch (error) {
        console.error('Error creating manual settings backup for guild %s:', req.params.guildId, error);
        res.status(500).json({ error: 'Failed to create server settings backup.' });
    }
});

/**
 * POST /api/guilds/:guildId/settings/backups/:backupId/restore
 * Restores a server's settings to a chosen snapshot (automatically saving a PRE_RESTORE snapshot first).
 */
router.post('/backups/:backupId/restore', settingsRateLimiter, async (req, res) => {
    try {
        const { guildId, backupId } = req.params;
        const { restoreGuildBackup } = require('../../utils/settingsBackupManager');
        const result = await restoreGuildBackup(guildId, backupId, {
            actorId: req.user?.id || null,
            actorName: req.user?.username || 'Server Admin'
        });

        await logServerAction({
            guildId,
            req,
            action: 'RESTORE_SETTINGS_BACKUP',
            details: `Restored server settings from ${result.restoredFrom}`
        }).catch(() => { });

        res.json({
            success: true,
            message: `Server settings restored from ${result.restoredFrom}.`,
            restoredFrom: result.restoredFrom,
            settings: result.settings
        });
    } catch (error) {
        console.error('Error restoring settings backup for guild %s:', req.params.guildId, error);
        res.status(400).json({ error: error.message || 'Failed to restore server settings backup.' });
    }
});

/**
 * POST /api/guilds/:guildId/settings/self-repair
 * Runs an instant configuration integrity & safety verification pass for this server.
 */
router.post('/self-repair', settingsRateLimiter, async (req, res) => {
    try {
        const { guildId } = req.params;
        const { runSelfRepairCycle } = require('../../utils/selfRepairEngine');
        const { createGuildBackup } = require('../../utils/settingsBackupManager');
        const GuildSettings = require('../../database/models/GuildSettings');

        const report = await runSelfRepairCycle(`GUILD_${guildId}_MANUAL`, req.client);
        const settings = await GuildSettings.findOne({ where: { guildId } });
        settingsCache.invalidate(guildId);

        await createGuildBackup(guildId, {
            triggerSource: 'SELF_REPAIR_VERIFIED',
            actorId: req.user?.id || null,
            actorName: req.user?.username || 'Server Admin',
            note: 'Post-auto-repair verified configuration snapshot',
            force: true
        }).catch(() => { });

        res.json({
            success: true,
            message: `Configuration verified & repaired (${report?.repairsInThisCycle || 0} fixes applied). Snapshot saved.`,
            report,
            settings
        });
    } catch (error) {
        console.error('Error running guild self-repair for %s:', req.params.guildId, error);
        res.status(500).json({ error: 'Failed to run configuration self-repair.' });
    }
});

module.exports = router;
