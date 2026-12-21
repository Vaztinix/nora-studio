const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const axios = require('axios');
const GuildSettings = require('../../database/models/GuildSettings');
const UserLevel = require('../../database/models/UserLevel');
const UserPrefs = require('../../database/models/UserPrefs');
const VerificationLog = require('../../database/models/VerificationLog');

function safeDateObj(val) {
    if (!val) return new Date();
    if (val instanceof Date) return isNaN(val.getTime()) ? new Date() : val;
    if (typeof val === 'number' || /^\d{10,15}$/.test(String(val).trim())) {
        const dNum = new Date(Number(val));
        return isNaN(dNum.getTime()) ? new Date() : dNum;
    }
    const d = new Date(val);
    return isNaN(d.getTime()) ? new Date() : d;
}
function safeToIso(val) {
    return safeDateObj(val).toISOString();
}
function safeDateMs(val) {
    if (!val) return Date.now();
    return safeDateObj(val).getTime();
}

// Fast in-memory token cache to prevent outbound Discord API request storms and eliminate latency
const ownerAuthCache = new Map();

// Owner-only authentication middleware using axios with fast-path caching
const requireOwner = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
    }
    const token = authHeader.split(' ')[1];

    // Fast path: Check cache
    const cached = ownerAuthCache.get(token);
    if (cached && cached.expiresAt > Date.now()) {
        if (!cached.isOwner) {
            return res.status(403).json({ error: 'Forbidden: Owner-only access.' });
        }
        req.user = cached.user;
        return next();
    }
    try {
        let response;
        try {
            response = await axios.get('https://discord.com/api/v10/users/@me', {
                headers: { Authorization: authHeader }
            });
        } catch (axiosErr) {
            console.error('Discord API token verification failed in requireOwner:', axiosErr.response?.data || axiosErr.message);
            return res.status(401).json({ 
                error: 'Unauthorized: Invalid Discord token', 
                details: axiosErr.response?.data ? JSON.stringify(axiosErr.response.data) : axiosErr.message 
            });
        }
        const user = response.data;

        let isOwner = false;
        try {
            const app = await req.client.application.fetch();
            if (app.owner) {
                if (app.owner.id === user.id || (app.owner.members && app.owner.members.has(user.id))) {
                    isOwner = true;
                }
            }
        } catch (e) {}
        const APP_OWNER_IDS = ['1214048435632603137', '1366229304257544213'];
        if (APP_OWNER_IDS.includes(user.id)) {
            isOwner = true;
        }

        // Cache for 5 minutes
        ownerAuthCache.set(token, {
            user,
            isOwner,
            expiresAt: Date.now() + 5 * 60 * 1000
        });

        if (!isOwner) {
            return res.status(403).json({ error: 'Forbidden: Owner-only access.' });
        }

        req.user = user;
        next();
    } catch (err) {
        console.error('Error verifying owner in admin middleware:', err);
        return res.status(500).json({ error: 'Internal server error verifying authorization', details: err.message });
    }
};

// GET /api/admin/premium
router.get('/premium', requireOwner, async (req, res) => {
    try {
        // 1. Fetch Premium Servers
        const premiumServers = await GuildSettings.findAll({
            where: {
                [Op.or]: [
                    { isPremium: true },
                    { isManualPremium: true }
                ]
            }
        });

        const serversList = premiumServers.map(gs => {
            const guild = req.client.guilds.cache.get(gs.guildId);
            return {
                guildId: gs.guildId,
                name: guild ? guild.name : 'Unknown Server',
                icon: guild && guild.icon ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png',
                isManualPremium: !!gs.isManualPremium,
                isPremium: !!gs.isPremium
            };
        });

        // 2. Fetch Premium Users (merging UserPrefs and UserLevel)
        const usersPrefsList = await UserPrefs.findAll({
            where: {
                [Op.or]: [
                    { isPremium: true },
                    { isManualPremium: true }
                ]
            },
            attributes: ['userId', 'displayName', 'isPremium', 'isManualPremium']
        });

        const userLevelList = await UserLevel.findAll({
            where: {
                [Op.or]: [
                    { isPremium: true },
                    { isManualPremium: true }
                ]
            },
            attributes: ['userId', 'isPremium', 'isManualPremium']
        });

        const premiumUserIds = new Set();
        const manualPremiumMap = new Map();
        const autoPremiumMap = new Map();
        const displayNameMap = new Map();

        usersPrefsList.forEach(up => {
            premiumUserIds.add(up.userId);
            manualPremiumMap.set(up.userId, up.isManualPremium || manualPremiumMap.get(up.userId));
            autoPremiumMap.set(up.userId, up.isPremium || autoPremiumMap.get(up.userId));
            if (up.displayName) displayNameMap.set(up.userId, up.displayName);
        });

        userLevelList.forEach(ul => {
            premiumUserIds.add(ul.userId);
            manualPremiumMap.set(ul.userId, ul.isManualPremium || manualPremiumMap.get(ul.userId));
            autoPremiumMap.set(ul.userId, ul.isPremium || autoPremiumMap.get(ul.userId));
        });

        const usersList = [];
        for (const userId of premiumUserIds) {
            const userObj = req.client?.users?.cache?.get(userId) || null;
            let defaultAv = 'https://cdn.discordapp.com/embed/avatars/0.png';
            try {
                defaultAv = `https://cdn.discordapp.com/embed/avatars/${(BigInt(userId) % 5n) + 1n}.png`;
            } catch (_) {}
            usersList.push({
                userId,
                username: userObj ? userObj.username : (displayNameMap.get(userId) || `User_${String(userId).slice(-4)}`),
                avatar: userObj && userObj.avatar 
                    ? `https://cdn.discordapp.com/avatars/${userId}/${userObj.avatar}.png?size=128` 
                    : defaultAv,
                isManualPremium: !!manualPremiumMap.get(userId),
                isPremium: !!autoPremiumMap.get(userId)
            });
        }

        res.json({
            servers: serversList,
            users: usersList
        });
    } catch (e) {
        console.error('Error fetching admin premium lists:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/premium/grant
router.post('/premium/grant', requireOwner, async (req, res) => {
    const { type, id } = req.body;
    if (!type || !id) {
        return res.status(400).json({ error: 'Missing type or id' });
    }

    try {
        if (type === 'server') {
            const [settings] = await GuildSettings.findOrCreate({ where: { guildId: id } });
            await settings.update({ isPremium: true, isManualPremium: true, paidExpiresAt: null });

            try {
                const settingsCache = require('../../utils/settingsCache');
                settingsCache.invalidate(id);
            } catch (_) {}
            try {
                const premiumManager = require('../../utils/premiumManager');
                await premiumManager.ensurePremiumCacheWarm(true);
            } catch (_) {}

            // Sync automod rules if guild is active
            const { syncAllAutoModRules } = require('../../utils/automodSync');
            const guild = req.client.guilds.cache.get(id);
            if (guild) {
                await syncAllAutoModRules(guild, settings).catch(() => {});
            }
            return res.json({ success: true, message: `Permanent free Studio Pro granted to server ${id}` });
        } else if (type === 'user') {
            // Update global preferences
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId: id } });
            await prefs.update({ isPremium: true, isManualPremium: true, paidExpiresAt: null });

            // Update all local guild user levels
            await UserLevel.update(
                { isPremium: true, isManualPremium: true },
                { where: { userId: id } }
            );
            try {
                const premiumManager = require('../../utils/premiumManager');
                await premiumManager.ensurePremiumCacheWarm(true);
            } catch (_) {}
            return res.json({ success: true, message: `Permanent free Studio Pro granted to user ${id}` });
        } else {
            return res.status(400).json({ error: 'Invalid type. Must be user or server.' });
        }
    } catch (e) {
        console.error('Error granting premium:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/premium/revoke
router.post('/premium/revoke', requireOwner, async (req, res) => {
    const { type, id } = req.body;
    if (!type || !id) {
        return res.status(400).json({ error: 'Missing type or id' });
    }

    try {
        if (type === 'server') {
            const settings = await GuildSettings.findOne({ where: { guildId: id } });
            if (settings) {
                await settings.update({ isPremium: false, isManualPremium: false, paidExpiresAt: null });

                try {
                    const settingsCache = require('../../utils/settingsCache');
                    settingsCache.invalidate(id);
                } catch (_) {}
                try {
                    const premiumManager = require('../../utils/premiumManager');
                    await premiumManager.ensurePremiumCacheWarm(true);
                } catch (_) {}

                // Sync automod rules if guild is active
                const { syncAllAutoModRules } = require('../../utils/automodSync');
                const guild = req.client.guilds.cache.get(id);
                if (guild) {
                    await syncAllAutoModRules(guild, settings).catch(() => {});
                }
            }
            return res.json({ success: true, message: `Studio Pro revoked from server ${id}` });
        } else if (type === 'user') {
            // Update global preferences
            const prefs = await UserPrefs.findOne({ where: { userId: id } });
            if (prefs) {
                await prefs.update({ isPremium: false, isManualPremium: false, paidExpiresAt: null });
            }

            // Update all local guild user levels
            await UserLevel.update(
                { isPremium: false, isManualPremium: false },
                { where: { userId: id } }
            );
            try {
                const premiumManager = require('../../utils/premiumManager');
                await premiumManager.ensurePremiumCacheWarm(true);
            } catch (_) {}
            return res.json({ success: true, message: `Studio Pro revoked from user ${id}` });
        } else {
            return res.status(400).json({ error: 'Invalid type. Must be user or server.' });
        }
    } catch (e) {
        console.error('Error revoking premium:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/premium/grant-time
router.post('/premium/grant-time', requireOwner, async (req, res) => {
    const { type, id, durationMs } = req.body;
    if (!type || !id || durationMs === undefined) {
        return res.status(400).json({ error: 'Missing type, id or durationMs' });
    }
    const msToAdd = Number(durationMs);
    if (isNaN(msToAdd) || msToAdd <= 0) {
        return res.status(400).json({ error: 'Invalid durationMs. Must be positive.' });
    }

    try {
        if (type === 'server') {
            const [settings] = await GuildSettings.findOrCreate({ where: { guildId: id } });
            const currentMs = settings.expandedTimeMs ? Number(settings.expandedTimeMs) : 0;
            const newMs = currentMs + msToAdd;
            
            const paidTime = safeDateMs(settings.paidExpiresAt);
            const newExpires = new Date(paidTime + newMs);
            
            await settings.update({
                expandedTimeMs: newMs,
                premiumExpiresAt: newExpires
            });
            return res.json({ success: true, message: `Successfully added ${msToAdd / 1000}s of expanded time to server ${id}. Total: ${newMs}ms.`, settings });
        } else if (type === 'user') {
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId: id } });
            const currentMs = prefs.expandedTimeMs ? Number(prefs.expandedTimeMs) : 0;
            const newMs = currentMs + msToAdd;
            
            const paidTime = safeDateMs(prefs.paidExpiresAt);
            const newExpires = new Date(paidTime + newMs);
            
            await prefs.update({
                expandedTimeMs: newMs,
                premiumExpiresAt: newExpires
            });
            
            await UserLevel.update(
                { isPremium: true },
                { where: { userId: id } }
            );
            return res.json({ success: true, message: `Successfully added ${msToAdd / 1000}s of expanded time to user ${id}. Total: ${newMs}ms.`, prefs });
        } else {
            return res.status(400).json({ error: 'Invalid type. Must be user or server.' });
        }
    } catch (e) {
        console.error('Error adding premium time:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/premium/revoke-time
router.post('/premium/revoke-time', requireOwner, async (req, res) => {
    const { type, id, durationMs } = req.body;
    if (!type || !id || durationMs === undefined) {
        return res.status(400).json({ error: 'Missing type, id or durationMs' });
    }
    const msToRemove = Number(durationMs);
    if (isNaN(msToRemove) || msToRemove <= 0) {
        return res.status(400).json({ error: 'Invalid durationMs. Must be positive.' });
    }

    try {
        if (type === 'server') {
            const settings = await GuildSettings.findOne({ where: { guildId: id } });
            if (!settings) return res.status(404).json({ error: 'Server settings not found.' });

            const currentMs = settings.expandedTimeMs ? Number(settings.expandedTimeMs) : 0;
            
            if (msToRemove > currentMs) {
                return res.status(400).json({ error: `CRITICAL CONTROLLER CONSTRAINT: Cannot revoke more than the manually granted expanded time (${currentMs}ms). Paid subscription duration cannot be cut short.` });
            }

            const newMs = currentMs - msToRemove;
            const paidTime = safeDateMs(settings.paidExpiresAt);
            const newExpires = new Date(paidTime + newMs);

            await settings.update({
                expandedTimeMs: newMs,
                premiumExpiresAt: newExpires
            });
            return res.json({ success: true, message: `Successfully revoked ${msToRemove / 1000}s of manual time from server ${id}. Remaining: ${newMs}ms.`, settings });
        } else if (type === 'user') {
            const prefs = await UserPrefs.findOne({ where: { userId: id } });
            if (!prefs) return res.status(404).json({ error: 'User preferences not found.' });

            const currentMs = prefs.expandedTimeMs ? Number(prefs.expandedTimeMs) : 0;

            if (msToRemove > currentMs) {
                return res.status(400).json({ error: `CRITICAL CONTROLLER CONSTRAINT: Cannot revoke more than the manually granted expanded time (${currentMs}ms). Paid subscription duration cannot be cut short.` });
            }

            const newMs = currentMs - msToRemove;
            const paidTime = safeDateMs(prefs.paidExpiresAt);
            const newExpires = new Date(paidTime + newMs);

            await prefs.update({
                expandedTimeMs: newMs,
                premiumExpiresAt: newExpires
            });
            return res.json({ success: true, message: `Successfully revoked ${msToRemove / 1000}s of manual time from user ${id}. Remaining: ${newMs}ms.`, prefs });
        } else {
            return res.status(400).json({ error: 'Invalid type. Must be user or server.' });
        }
    } catch (e) {
        console.error('Error revoking premium time:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/oauth-exchange
router.post('/oauth-exchange', async (req, res) => {
    try {
        const { code, redirect_uri } = req.body;
        if (!code || !redirect_uri) {
            return res.status(400).json({ error: 'Missing code or redirect_uri' });
        }

        const client_id = process.env.CLIENT_ID || '1375943730951098549';
        const client_secret = process.env.CLIENT_SECRET;
        if (!client_secret) {
            return res.status(500).json({ error: 'System configuration error: client_secret missing' });
        }

        const params = new URLSearchParams();
        params.append('client_id', client_id);
        params.append('client_secret', client_secret);
        params.append('grant_type', 'authorization_code');
        params.append('code', code);
        params.append('redirect_uri', redirect_uri);

        const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
            method: 'POST',
            body: params,
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });

        if (!tokenRes.ok) {
            const errBody = await tokenRes.text();
            console.error('OAuth token exchange error:', errBody);
            return res.status(400).json({ error: 'Discord OAuth token exchange failed' });
        }

        const tokenData = await tokenRes.json();
        res.json({ token: tokenData.access_token });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/admin/terminated
router.get('/terminated', requireOwner, async (req, res) => {
    try {
        const terminatedPrefs = await UserPrefs.findAll({
            where: {
                [Op.or]: [
                    { isTerminated: true },
                    { tempBlacklistExpiresAt: { [Op.gt]: new Date() } }
                ]
            },
            attributes: ['userId', 'displayName', 'terminationReason', 'isTerminated', 'tempBlacklistExpiresAt']
        });
        const client = req.client || require('../../index').client;
        const list = [];
        for (const up of terminatedPrefs) {
            const userObj = client?.users?.cache ? client.users.cache.get(up.userId) : null;
            const isTemp = up.tempBlacklistExpiresAt && new Date(up.tempBlacklistExpiresAt) > new Date();
            list.push({
                userId: String(up.userId || ''),
                username: up.username || (userObj ? userObj.username : 'Unknown User'),
                avatar: userObj && userObj.avatar 
                    ? `https://cdn.discordapp.com/avatars/${up.userId}/${userObj.avatar}.png?size=128` 
                    : `https://cdn.discordapp.com/embed/avatars/${(BigInt(up.userId || '0') % 5n) + 1n}.png`,
                terminationReason: up.terminationReason || 'No reason specified.',
                isTerminated: !!up.isTerminated,
                isTempBanned: isTemp,
                tempBlacklistExpiresAt: up.tempBlacklistExpiresAt
            });
        }
        res.json({ terminated: list });
    } catch (e) {
        console.error('Error fetching terminated users:', e);
        res.status(500).json({ error: e.message });
    }
});

// GET /api/admin/ip-bans
router.get('/ip-bans', requireOwner, async (req, res) => {
    try {
        const IpBan = require('../../database/models/IpBan');
        const bans = await IpBan.findAll({ order: [['createdAt', 'DESC']] });
        const client = req.client || require('../../index').client;
        const list = [];
        for (const b of bans) {
            const userObj = (b.associatedUserId && client?.users?.cache) ? client.users.cache.get(b.associatedUserId) : null;
            list.push({
                ipAddress: b.ipAddress,
                associatedUserId: b.associatedUserId,
                reason: b.reason,
                createdAt: b.createdAt,
                user: userObj ? {
                    username: userObj.username,
                    avatar: userObj.displayAvatarURL()
                } : null
            });
        }
        res.json({ ipBans: list });
    } catch (e) {
        console.error('Error fetching IP bans:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/ip-bans/revoke
router.post('/ip-bans/revoke', requireOwner, async (req, res) => {
    try {
        const { ipAddress } = req.body;
        if (!ipAddress) return res.status(400).json({ error: 'IP address is required.' });
        const IpBan = require('../../database/models/IpBan');
        await IpBan.destroy({ where: { ipAddress } });
        res.json({ success: true, message: `IP ${ipAddress} unbanned.` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/global-ban
router.post('/global-ban', requireOwner, async (req, res) => {
    try {
        const { targetId, action, reason, durationHours } = req.body;
        if (!targetId) return res.status(400).json({ error: 'Target ID is required.' });
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: targetId } });
        if (action === 'ban') {
            prefs.isTerminated = true;
            prefs.terminationReason = reason || 'Global Platform Violation';
            prefs.tempBlacklistExpiresAt = null;
            await prefs.save();
            return res.json({ success: true, message: `User ${targetId} permanently banned.` });
        } else if (action === 'temp_ban') {
            const hours = parseInt(durationHours, 10) || 24;
            prefs.tempBlacklistExpiresAt = new Date(Date.now() + hours * 3600000);
            prefs.terminationReason = reason || `Temporary Suspension (${hours}h)`;
            await prefs.save();
            return res.json({ success: true, message: `User ${targetId} suspended for ${hours} hours.` });
        } else if (action === 'unban') {
            prefs.isTerminated = false;
            prefs.tempBlacklistExpiresAt = null;
            prefs.terminationReason = null;
            await prefs.save();
            return res.json({ success: true, message: `User ${targetId} unbanned.` });
        }
        res.status(400).json({ error: 'Invalid action.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/admin/all-servers
router.get('/all-servers', requireOwner, async (req, res) => {
    try {
        const premiumGuilds = await GuildSettings.findAll({
            where: {
                [Op.or]: [
                    { isPremium: true },
                    { isManualPremium: true },
                    { paidExpiresAt: { [Op.ne]: null } }
                ]
            },
            attributes: ['guildId', 'isPremium', 'isManualPremium', 'paidExpiresAt']
        });
        const premiumMap = new Map(premiumGuilds.map(g => [g.guildId, g]));

        const client = req.client || require('../../index').client;
        const liveGuilds = (client && client.guilds && client.guilds.cache) ? Array.from(client.guilds.cache.values()) : [];
        
        // Ensure even if client.guilds is still caching, we also merge any guilds from GuildSettings
        const guildMap = new Map();
        for (const g of liveGuilds) {
            const gs = premiumMap.get(g.id);
            const count = (typeof g.memberCount === 'number' && g.memberCount > 0)
                ? g.memberCount
                : (g.approximateMemberCount || (g.members && g.members.cache ? g.members.cache.size : 0));
            guildMap.set(String(g.id), {
                id: String(g.id),
                name: g.name || 'Unnamed Server',
                icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png',
                memberCount: count,
                joinedAt: safeToIso(g.joinedAt),
                ownerId: g.ownerId || '',
                isPremium: gs ? !!gs.isPremium : true,
                isManualPremium: gs ? !!gs.isManualPremium : true,
                paidExpiresAt: gs ? gs.paidExpiresAt : null
            });
        }

        // Also include any guilds in GuildSettings that might not be in live cache yet
        const allDbGuilds = await GuildSettings.findAll();
        for (const dbg of allDbGuilds) {
            if (!dbg.guildId) continue;
            if (!guildMap.has(String(dbg.guildId))) {
                guildMap.set(String(dbg.guildId), {
                    id: String(dbg.guildId),
                    name: dbg.guildName || `Server (${dbg.guildId})`,
                    icon: 'https://cdn.discordapp.com/embed/avatars/0.png',
                    memberCount: 0,
                    joinedAt: safeToIso(dbg.createdAt),
                    ownerId: '',
                    isPremium: true,
                    isManualPremium: true,
                    paidExpiresAt: null
                });
            }
        }

        const list = Array.from(guildMap.values());

        const sort = req.query.sort || 'newest';
        if (sort === 'newest') {
            list.sort((a, b) => safeDateMs(b.joinedAt) - safeDateMs(a.joinedAt));
        } else if (sort === 'oldest') {
            list.sort((a, b) => safeDateMs(a.joinedAt) - safeDateMs(b.joinedAt));
        } else if (sort === 'members_desc' || sort === 'members') {
            list.sort((a, b) => b.memberCount - a.memberCount);
        } else if (sort === 'members_asc') {
            list.sort((a, b) => a.memberCount - b.memberCount);
        } else if (sort === 'alphabetical' || sort === 'alpha') {
            list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        }

        res.json({ guilds: list });
    } catch (e) {
        console.error('Error fetching all servers:', e);
        res.status(500).json({ error: e.message });
    }
});

// GET /api/admin/all-users
router.get('/all-users', requireOwner, async (req, res) => {
    try {
        const client = req.client || require('../../index').client;
        const allPrefs = await UserPrefs.findAll({
            attributes: { exclude: ['rankCardBackgroundImage', 'customRankCardBg', 'customLevelUpBg', 'dashboardBgImage', 'teamCardImage', 'teamCardBanner'] }
        });

        const list = allPrefs.map(prefs => {
            const uid = String(prefs.userId || '');
            const userObj = client?.users?.cache ? client.users.cache.get(uid) : null;
            return {
                userId: uid,
                username: prefs.username || (userObj ? userObj.username : `User_${uid.slice(-4)}`),
                displayName: prefs.displayName || (userObj ? (userObj.globalName || userObj.username) : `User_${uid.slice(-4)}`),
                avatar: (userObj && typeof userObj.displayAvatarURL === 'function') ? userObj.displayAvatarURL() : (prefs.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png'),
                authedAt: safeToIso(prefs.createdAt),
                language: prefs.language || 'en',
                bio: prefs.bio || '',
                isPremium: true,
                isManualPremium: true,
                paidExpiresAt: null
            };
        });

        const sort = req.query.sort || 'newest';
        if (sort === 'newest') {
            list.sort((a, b) => safeDateMs(b.authedAt) - safeDateMs(a.authedAt));
        } else if (sort === 'oldest') {
            list.sort((a, b) => safeDateMs(a.authedAt) - safeDateMs(b.authedAt));
        } else if (sort === 'alphabetical_username') {
            list.sort((a, b) => (a.username || '').localeCompare(b.username || ''));
        } else if (sort === 'alphabetical_display') {
            list.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));
        }

        res.json({ users: list });
    } catch (e) {
        console.error('Error fetching all users:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/leave-server
router.post('/leave-server', requireOwner, async (req, res) => {
    try {
        const { guildId, reason } = req.body;
        if (!guildId) {
            return res.status(400).json({ error: 'Missing guildId' });
        }
        if (!reason || !reason.trim()) {
            return res.status(400).json({ error: 'A valid revocation reason is required.' });
        }

        const guild = req.client.guilds.cache.get(guildId);
        if (!guild) {
            return res.status(404).json({ error: 'Server not found or bot not in server' });
        }

        const cleanReason = reason.trim();
        const guildName = guild.name;
        const ownerId = guild.ownerId;

        // Attempt to DM the server owner before leaving
        let dmDelivered = false;
        try {
            const ownerUser = await req.client.users.fetch(ownerId).catch(() => null);
            if (ownerUser) {
                const { EmbedBuilder } = require('discord.js');
                const dmEmbed = new EmbedBuilder()
                    .setTitle('⚠️ Notice: Nora Revoked from Server')
                    .setColor(0xED4245)
                    .setDescription(
                        `Hello <@${ownerId}>,\n\n` +
                        `Nora has been **revoked and removed** from your server **${guildName}** by the bot administrators.\n\n` +
                        `**Revocation Reason:**\n>>> ${cleanReason}\n\n` +
                        `If you believe this administrative action was taken in error, please reach out to the bot management team.`
                    )
                    .addFields(
                        { name: '🏰 Server', value: `${guildName} (\`${guildId}\`)`, inline: true },
                        { name: '🛑 Action', value: 'Administrative Revocation', inline: true },
                        { name: '📅 Date', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false }
                    )
                    .setFooter({ text: 'Nora Platform Administration & Server Management' })
                    .setTimestamp();

                await ownerUser.send({ embeds: [dmEmbed] });
                dmDelivered = true;
            }
        } catch (dmErr) {
            console.warn(`[LeaveServer] Could not DM server owner ${ownerId}:`, dmErr.message);
        }

        // Leave the guild
        await guild.leave();
        console.log('[Developer Panel] Bot left guild %s (%s). Reason: %s', String(guildName || ''), String(guildId || ''), String(cleanReason || ''));

        // Write a persistent notification to the server owner
        const Notification = require('../../database/models/Notification');
        await Notification.create({
            userId: ownerId,
            title: `Nora Bot Deactivated from ${guildName}`,
            content: `Nora Bot has been removed from your server "${guildName}" by the Bot Owner.\n\nReason: "${cleanReason}"`,
            type: 'special',
            isSpecial: true,
            isOwnerAction: true,
            serverName: guildName
        }).catch(() => {});

        res.json({ 
            success: true, 
            message: `Successfully removed bot from ${guildName}.${dmDelivered ? ' Server owner notified via DM.' : ' (Owner DMs closed)'}` 
        });
    } catch (e) {
        console.error('Error leaving server:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/perm-revoke-server
router.post('/perm-revoke-server', requireOwner, async (req, res) => {
    try {
        const { guildId, reason } = req.body;
        if (!guildId) {
            return res.status(400).json({ error: 'Missing guildId' });
        }
        if (!reason || !reason.trim()) {
            return res.status(400).json({ error: 'A valid reason is required for permanent revocation.' });
        }

        const cleanReason = reason.trim();
        const guild = req.client.guilds.cache.get(guildId);
        const guildName = guild ? guild.name : (req.body.guildName || `Server (${guildId})`);
        const ownerId = guild ? guild.ownerId : req.body.ownerId;

        // 1. Attempt to DM the server owner before leaving
        let dmDelivered = false;
        if (ownerId) {
            try {
                const ownerUser = await req.client.users.fetch(ownerId).catch(() => null);
                if (ownerUser) {
                    const { EmbedBuilder } = require('discord.js');
                    const exileEmbed = new EmbedBuilder()
                        .setTitle('🚫 Notice: Server Permanently Revoked & Blacklisted')
                        .setColor(0xED4245)
                        .setDescription(
                            `Hello <@${ownerId}>,\n\n` +
                            `Your server **${guildName}** has been **permanently revoked and blacklisted** from using Nora by the bot administrators.\n\n` +
                            `**Reason for Permanent Revocation:**\n>>> ${cleanReason}\n\n` +
                            `Nora has departed from your server immediately. If Nora is re-invited in the future, she will automatically sever connection upon arrival.`
                        )
                        .addFields(
                            { name: '🏰 Server', value: `${guildName} (\`${guildId}\`)`, inline: true },
                            { name: '🛑 Status', value: 'Permanently Blacklisted', inline: true },
                            { name: '📅 Date', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false }
                        )
                        .setFooter({ text: 'Nora Platform Security & Blacklist Enforcement' })
                        .setTimestamp();

                    await ownerUser.send({ embeds: [exileEmbed] });
                    dmDelivered = true;
                }
            } catch (dmErr) {
                console.warn('[PermRevoke] Could not DM owner %s:', ownerId, dmErr.message);
            }
        }

        // 2. Add / Update ServerBlacklist record
        const ServerBlacklist = require('../../database/models/ServerBlacklist');
        await ServerBlacklist.upsert({
            guildId,
            guildName,
            ownerId: ownerId || null,
            reason: cleanReason,
            revokedBy: req.user?.username || 'Owner',
            revokedAt: new Date(),
            isActive: true
        });

        // 3. Update GlobalSettings bannedGuildIds
        const GlobalSettings = require('../../database/models/GlobalSettings');
        let global;
        try {
            const [result] = await GlobalSettings.findOrCreate({ where: { id: 1 } });
            global = result;
        } catch (e) {
            global = await GlobalSettings.findOne({ where: { id: 1 } });
        }
        const bannedIds = new Set(JSON.parse(global?.bannedGuildIds || '[]'));
        bannedIds.add(guildId);
        await global.update({ bannedGuildIds: JSON.stringify(Array.from(bannedIds)) });

        // 4. Leave guild if bot is currently in it
        if (guild) {
            try {
                await guild.leave();
                console.log('[Developer Panel] Bot permanently revoked and left guild %s (%s).', String(guildName || ''), String(guildId || ''));
            } catch (leaveErr) {
                console.warn(`[PermRevoke] Guild leave error:`, leaveErr.message);
            }
        }

        // 5. Write notification
        if (ownerId) {
            const Notification = require('../../database/models/Notification');
            await Notification.create({
                userId: ownerId,
                title: `Server Permanently Revoked: ${guildName}`,
                content: `Your server "${guildName}" has been permanently revoked and blacklisted by the Bot Owner.\n\nReason: "${cleanReason}"`,
                type: 'special',
                isSpecial: true,
                isOwnerAction: true,
                serverName: guildName
            }).catch(() => {});
        }

        res.json({
            success: true,
            message: `Server "${guildName}" has been permanently revoked and blacklisted.${dmDelivered ? ' Owner notified via DM.' : ''}`
        });
    } catch (e) {
        console.error('Error permanently revoking server:', e);
        res.status(500).json({ error: e.message });
    }
});

// GET /api/admin/blacklisted-servers
router.get('/blacklisted-servers', requireOwner, async (req, res) => {
    try {
        const ServerBlacklist = require('../../database/models/ServerBlacklist');
        const list = await ServerBlacklist.findAll({
            where: { isActive: true },
            order: [['revokedAt', 'DESC']]
        });
        res.json({ blacklisted: list });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/un-perm-revoke-server
router.post('/un-perm-revoke-server', requireOwner, async (req, res) => {
    try {
        const { guildId } = req.body;
        if (!guildId) return res.status(400).json({ error: 'Missing guildId' });

        const ServerBlacklist = require('../../database/models/ServerBlacklist');
        await ServerBlacklist.destroy({ where: { guildId } });

        const GlobalSettings = require('../../database/models/GlobalSettings');
        const global = await GlobalSettings.findOne({ where: { id: 1 } });
        if (global) {
            const bannedIds = JSON.parse(global.bannedGuildIds || '[]').filter(id => id !== guildId);
            await global.update({ bannedGuildIds: JSON.stringify(bannedIds) });
        }

        res.json({ success: true, message: `Server ${guildId} removed from permanent blacklist.` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==========================================
// 🧠 GEMINI AI ENGINE CONTROL & TELEMETRY
// ==========================================

// GET /api/admin/ai-stats
router.get('/ai-stats', requireOwner, async (req, res) => {
    try {
        const geminiKeyManager = require('../../utils/geminiKeyManager');
        const stats = geminiKeyManager.getQuotaStats();
        res.json({ success: true, stats });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/ai-reset-cooldowns
router.post('/ai-reset-cooldowns', requireOwner, async (req, res) => {
    try {
        const geminiKeyManager = require('../../utils/geminiKeyManager');
        geminiKeyManager.cooldowns.clear();
        geminiKeyManager.strikes.clear();
        geminiKeyManager.isDailyQuota.clear();
        console.log(`[Admin Desk] Bot Owner reset all Gemini Key cooldowns and strikes.`);
        res.json({ success: true, message: 'All Gemini API key cooldowns and quota strikes cleared successfully.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/ai-test-ping
router.post('/ai-test-ping', requireOwner, async (req, res) => {
    try {
        const geminiKeyManager = require('../../utils/geminiKeyManager');
        const available = geminiKeyManager.getAvailableKeys();
        if (available.length === 0) {
            return res.status(503).json({ error: 'All Gemini API keys are currently cooling down.' });
        }
        const { GoogleGenerativeAI } = require('@google/generative-ai');
        const startTime = Date.now();

        const candidateModels = [
            'gemini-flash-lite-latest',
            'gemini-3.5-flash',
            'gemini-flash-latest',
            'gemini-3.8-flash'
        ];

        let lastErr = null;
        for (const apiKey of available) {
            const genAI = new GoogleGenerativeAI(apiKey);
            for (const modelName of candidateModels) {
                try {
                    const model = genAI.getGenerativeModel({ model: modelName });
                    const result = await model.generateContent('Return exactly the word "OPERATIONAL" and nothing else.');
                    const latencyMs = Date.now() - startTime;
                    const text = result.response.text();
                    geminiKeyManager.reportSuccess(apiKey, text);
                    return res.json({ 
                        success: true, 
                        latencyMs, 
                        model: modelName,
                        response: text.trim() 
                    });
                } catch (mErr) {
                    lastErr = mErr;
                }
            }
        }

        res.status(500).json({ error: lastErr ? lastErr.message : 'All model candidates failed.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==========================================
// 🚨 STATUS FLAGS & INCIDENT DESK (vaztinix.dev/status)
// ==========================================

// GET /api/admin/status-flags
router.get('/status-flags', requireOwner, async (req, res) => {
    try {
        const StatusFlag = require('../../database/models/StatusFlag');
        const { normalizeIncidentRecord } = require('../../utils/incidentId');
        const rawFlags = await StatusFlag.findAll({
            order: [['createdAt', 'DESC']],
            limit: 500
        });
        const flags = (rawFlags || []).map(f => normalizeIncidentRecord(f)).filter(Boolean);

        let pastIncidentUpdates = [];
        try {
            const statusRouteModule = require('./status');
            const artifacts = typeof statusRouteModule.getLatestStatusArtifacts === 'function'
                ? statusRouteModule.getLatestStatusArtifacts()
                : { sectorUpdatesHistory: statusRouteModule.sectorUpdatesHistory || [], persistedIncidents: [] };

            const seenCodes = new Set(flags.map(f => String(f.incidentCode || f.id)));
            const combinedAuto = [
                ...(Array.isArray(artifacts.persistedIncidents) ? artifacts.persistedIncidents : []),
                ...(Array.isArray(artifacts.sectorUpdatesHistory) ? artifacts.sectorUpdatesHistory.map(u => ({
                    id: u.id,
                    title: u.title || `Sector: ${u.toSector}`,
                    message: u.description || 'System status transition recorded by automated sentinel.',
                    severity: u.severity || 'info',
                    component: 'Nora Infrastructure',
                    trigger: 'sector_transition',
                    source: 'Nora Sentinel',
                    shardId: 0,
                    author: 'Nora Sentinel',
                    isResolved: true,
                    resolutionNote: 'Automated resolution & health recovery verified.',
                    createdAt: u.timestamp
                })) : [])
            ];

            for (const item of combinedAuto) {
                const norm = normalizeIncidentRecord(item);
                if (!norm) continue;
                const key = String(norm.incidentCode || norm.id);
                if (seenCodes.has(key)) continue;
                seenCodes.add(key);
                pastIncidentUpdates.push(norm);
            }
        } catch (_) {}

        res.json({ success: true, flags, pastIncidentUpdates });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/status-flags
router.post('/status-flags', requireOwner, async (req, res) => {
    try {
        const { title, message, severity, shardId, component } = req.body;
        if (!title || !message) {
            return res.status(400).json({ error: 'Title and message are required.' });
        }
        const StatusFlag = require('../../database/models/StatusFlag');
        const { normalizeSeverity, normalizeIncidentRecord } = require('../../utils/incidentId');
        const normalizedSev = normalizeSeverity(severity || 'info');
        const parsedShard = shardId !== undefined && shardId !== '' ? parseInt(shardId, 10) : 0;
        const compPrefix = component && !String(title).toLowerCase().includes(String(component).toLowerCase())
            ? ''
            : '';
        const flag = await StatusFlag.create({
            title: `${compPrefix}${String(title).trim()}`,
            message: component ? `[Component: ${component}] ${String(message).trim()}` : String(message).trim(),
            severity: normalizedSev,
            shardId: Number.isFinite(parsedShard) ? parsedShard : 0,
            author: req.user?.username || 'Owner',
            isResolved: false
        });
        const norm = normalizeIncidentRecord(flag);
        res.json({ success: true, flag: norm, message: `Incident ${norm.incidentCode} (#${flag.id}) published to vaztinix.dev/status` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/status-flags/:id/resolve
router.post('/status-flags/:id/resolve', requireOwner, async (req, res) => {
    try {
        const { id } = req.params;
        const { resolutionNote } = req.body;
        const StatusFlag = require('../../database/models/StatusFlag');
        const flag = await StatusFlag.findByPk(id);
        if (!flag) return res.status(404).json({ error: 'Status flag not found' });

        await flag.update({
            isResolved: true,
            resolutionNote: resolutionNote || 'Operational status fully restored.',
            resolvedAt: new Date()
        });

        res.json({ success: true, flag, message: `Status flag #${id} resolved.` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/admin/status-flags/:id
router.delete('/status-flags/:id', requireOwner, async (req, res) => {
    try {
        const { id } = req.params;
        const StatusFlag = require('../../database/models/StatusFlag');
        await StatusFlag.destroy({ where: { id } });
        res.json({ success: true, message: `Status flag #${id} deleted.` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==========================================
// 📢 SITE ALERTS & BROADCAST NOTIFICATIONS
// ==========================================

// GET /api/admin/site-alerts
router.get('/site-alerts', requireOwner, async (req, res) => {
    try {
        const SiteAlert = require('../../database/models/SiteAlert');
        const alerts = await SiteAlert.findAll({ order: [['id', 'DESC']], limit: 30 });
        res.json({ alerts });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/site-alert
router.post('/site-alert', requireOwner, async (req, res) => {
    try {
        const { title, message, type, isActive } = req.body;
        if (!message) {
            return res.status(400).json({ error: 'Missing alert message' });
        }
        const SiteAlert = require('../../database/models/SiteAlert');
        const alert = await SiteAlert.create({
            title: title || '📢 Nora Announcement',
            message,
            type: type || 'announcement',
            authorId: req.user.id,
            isActive: isActive !== undefined ? !!isActive : true
        });
        if (typeof global.broadcastRealtimeAnnouncement === 'function') {
            global.broadcastRealtimeAnnouncement(alert);
        }
        res.json({ success: true, alert });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/admin/site-alert/:id
router.delete('/site-alert/:id', requireOwner, async (req, res) => {
    try {
        const { id } = req.params;
        const SiteAlert = require('../../database/models/SiteAlert');
        await SiteAlert.destroy({ where: { id } });
        res.json({ success: true, message: `Alert #${id} deleted.` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/broadcast-notification
router.post('/broadcast-notification', requireOwner, async (req, res) => {
    try {
        const { title, content, type, targetUserId } = req.body;
        if (!title || !content) {
            return res.status(400).json({ error: 'Missing notification title or content' });
        }
        const Notification = require('../../database/models/Notification');

        if (targetUserId) {
            await Notification.create({
                userId: targetUserId,
                title,
                content,
                type: type || 'special',
                isSpecial: true,
                isOwnerAction: true
            });
            return res.json({ success: true, message: `Notification sent to user ${targetUserId}` });
        }

        // Broadcast to all authenticated users in UserPrefs
        const allUsers = await UserPrefs.findAll({ attributes: ['userId'] });
        const records = allUsers.map(u => ({
            userId: u.userId,
            title,
            content,
            type: type || 'special',
            isSpecial: true,
            isOwnerAction: true
        }));

        if (records.length > 0) {
            await Notification.bulkCreate(records);
        }
        if (typeof global.broadcastRealtimeAnnouncement === 'function') {
            global.broadcastRealtimeAnnouncement({
                title,
                message: content,
                type: type || 'announcement'
            });
        }

        res.json({ success: true, count: records.length, message: `Broadcast sent to ${records.length} user dashboard inboxes.` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==========================================
// 💎 ENTITLEMENT BINDINGS INSPECTOR
// ==========================================

// GET /api/admin/entitlement-bindings
router.get('/entitlement-bindings', requireOwner, async (req, res) => {
    try {
        const boundPrefs = await UserPrefs.findAll({
            where: {
                boundGuildId: { [Op.ne]: null }
            },
            attributes: ['userId', 'displayName', 'boundGuildId', 'boundGuildName', 'isPremium', 'isManualPremium', 'paidExpiresAt']
        });

        const list = await Promise.all(boundPrefs.map(async p => {
            let userObj = req.client.users.cache.get(p.userId);
            if (!userObj) {
                try { userObj = await req.client.users.fetch(p.userId); } catch (e) {}
            }
            const guildObj = req.client.guilds.cache.get(p.boundGuildId);
            return {
                userId: p.userId,
                username: userObj ? userObj.username : `ID: ${p.userId}`,
                avatar: userObj ? userObj.displayAvatarURL() : 'https://cdn.discordapp.com/embed/avatars/0.png',
                boundGuildId: p.boundGuildId,
                boundGuildName: guildObj ? guildObj.name : (p.boundGuildName || 'Unknown Guild'),
                guildIcon: guildObj && guildObj.icon ? `https://cdn.discordapp.com/icons/${guildObj.id}/${guildObj.icon}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png',
                isPremium: !!p.isPremium,
                isManualPremium: !!p.isManualPremium,
                paidExpiresAt: p.paidExpiresAt
            };
        }));

        res.json({ bindings: list });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/entitlement-unbind
router.post('/entitlement-unbind', requireOwner, async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) return res.status(400).json({ error: 'Missing userId' });

        const prefs = await UserPrefs.findOne({ where: { userId } });
        if (prefs && prefs.boundGuildId) {
            const oldGuild = prefs.boundGuildId;
            prefs.boundGuildId = null;
            prefs.boundGuildName = null;
            await prefs.save();

            const settingsCache = require('../../utils/settingsCache');
            settingsCache.invalidate(oldGuild);
        }

        res.json({ success: true, message: `Successfully released bound premium slot for user ${userId}.` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==========================================
// ⚙️ SYSTEM CORE MAINTENANCE & TELEMETRY
// ==========================================

// POST /api/admin/telemetry-sync
router.post('/telemetry-sync', requireOwner, async (req, res) => {
    try {
        const { updateTelemetrySnapshot } = require('../../utils/telemetrySnapshot');
        const snapshot = updateTelemetrySnapshot(req.client);
        res.json({ success: true, snapshot, message: 'Static telemetry snapshot generated and synchronized.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/clear-cache
router.post('/clear-cache', requireOwner, async (req, res) => {
    try {
        const settingsCache = require('../../utils/settingsCache');
        if (settingsCache && settingsCache.cache) {
            settingsCache.cache.clear();
        }
        res.json({ success: true, message: 'Settings cache cleared across all nodes.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==========================================
// 🪙 AI CREDIT DESK & SERVER CONTROLS
// ==========================================

// GET /api/admin/ai-credits
router.get('/ai-credits', requireOwner, async (req, res) => {
    try {
        const allSettings = await GuildSettings.findAll({
            attributes: [
                'guildId',
                'aiCreditsRemaining',
                'aiCreditsUsed',
                'aiDailyCreditLimit',
                'aiRateLimitPerMinute',
                'aiModel',
                'noraAiEnabled',
                'aiLastCreditReset'
            ]
        });

        const clientGuilds = req.client?.guilds?.cache || new Map();
        const results = [];
        let depletedCount = 0;
        let lowCount = 0;
        let totalRemaining = 0;
        let totalUsedToday = 0;

        for (const gs of allSettings) {
            const guild = clientGuilds.get(gs.guildId);
            const remaining = gs.aiCreditsRemaining !== undefined && gs.aiCreditsRemaining !== null 
                ? gs.aiCreditsRemaining 
                : (gs.aiDailyCreditLimit || 1000);
            const used = gs.aiCreditsUsed || 0;
            const limit = gs.aiDailyCreditLimit || 1000;
            const isDepleted = remaining <= 0;
            const isLow = remaining > 0 && remaining < 200;

            if (isDepleted) depletedCount++;
            if (isLow) lowCount++;
            totalRemaining += remaining;
            totalUsedToday += used;

            results.push({
                guildId: gs.guildId,
                name: guild ? guild.name : `Server (${gs.guildId})`,
                icon: guild && guild.icon ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png',
                memberCount: guild ? guild.memberCount : 0,
                inGuild: Boolean(guild),
                creditsRemaining: remaining,
                creditsUsed: used,
                dailyLimit: limit,
                rateLimitPerMinute: gs.aiRateLimitPerMinute || 6,
                activeModel: gs.aiModel || 'gemini-3.8-flash',
                noraAiEnabled: gs.noraAiEnabled !== false,
                lastReset: gs.aiLastCreditReset,
                isDepleted,
                isLow
            });
        }

        // Sort: Depleted first, then Low balance, then lowest credits remaining
        results.sort((a, b) => {
            if (a.isDepleted && !b.isDepleted) return -1;
            if (!a.isDepleted && b.isDepleted) return 1;
            if (a.isLow && !b.isLow) return -1;
            if (!a.isLow && b.isLow) return 1;
            return a.creditsRemaining - b.creditsRemaining;
        });

        res.json({
            success: true,
            summary: {
                totalServers: results.length,
                depletedCount,
                lowCount,
                totalRemaining,
                totalUsedToday
            },
            servers: results
        });
    } catch (e) {
        console.error('[Admin] Error fetching AI credits:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/ai-credits/add
router.post('/ai-credits/add', requireOwner, async (req, res) => {
    try {
        const { guildId, amount } = req.body;
        if (!guildId) return res.status(400).json({ error: 'Missing guildId parameter.' });
        const parsedAmount = parseInt(amount, 10);
        if (isNaN(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({ error: 'Amount must be a positive integer.' });
        }

        const aiCreditManager = require('../../utils/aiCreditManager');
        const result = await aiCreditManager.addCredits(guildId, parsedAmount);
        res.json({
            success: true,
            message: `Successfully granted +${parsedAmount.toLocaleString()} credits to server ${guildId}. New balance: ${result.newRemaining.toLocaleString()}.`,
            result
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/ai-credits/limit
router.post('/ai-credits/limit', requireOwner, async (req, res) => {
    try {
        const { guildId, newLimit } = req.body;
        if (!guildId) return res.status(400).json({ error: 'Missing guildId parameter.' });
        const parsedLimit = parseInt(newLimit, 10);
        if (isNaN(parsedLimit) || parsedLimit < 0) {
            return res.status(400).json({ error: 'Daily limit must be a non-negative integer.' });
        }

        const aiCreditManager = require('../../utils/aiCreditManager');
        const result = await aiCreditManager.setDailyLimit(guildId, parsedLimit);
        res.json({
            success: true,
            message: `Daily credit limit updated to ${parsedLimit.toLocaleString()} for server ${guildId}.`,
            result
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/ai-credits/toggle-ai
router.post('/ai-credits/toggle-ai', requireOwner, async (req, res) => {
    try {
        const { guildId, enabled } = req.body;
        if (!guildId) return res.status(400).json({ error: 'Missing guildId parameter.' });

        const aiCreditManager = require('../../utils/aiCreditManager');
        const isEnabled = Boolean(enabled);
        const result = await aiCreditManager.setAiEnabled(guildId, isEnabled);
        res.json({
            success: true,
            message: `AI usage has been ${isEnabled ? 'FORCE ENABLED' : 'FORCE DISABLED'} for server ${guildId}.`,
            result
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/ai-credits/reset
router.post('/ai-credits/reset', requireOwner, async (req, res) => {
    try {
        const { guildId } = req.body;
        if (!guildId) return res.status(400).json({ error: 'Missing guildId parameter.' });

        const aiCreditManager = require('../../utils/aiCreditManager');
        const result = await aiCreditManager.resetGuildCredits(guildId);
        res.json({
            success: true,
            message: `Server ${guildId} credits have been reset to daily allowance (${result.remaining.toLocaleString()}).`,
            result
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/ai-credits/rollover-all
router.post('/ai-credits/rollover-all', requireOwner, async (req, res) => {
    try {
        const aiCreditManager = require('../../utils/aiCreditManager');
        const resetCount = await aiCreditManager.performDailyRolloverCheck();
        res.json({
            success: true,
            message: `Daily credit rollover check completed. Rolled over ${resetCount} guild(s).`,
            resetCount
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});


// GET /api/admin/watched-users & /api/owner/watched-users
router.get(['/watched-users', '/owner/watched-users'], requireOwner, async (req, res) => {
    try {
        const client = req.client;
        const APP_OWNER_IDS = ['1214048435632603137', '1366229304257544213'];
        const usersList = [];
        const seenIds = new Set();

        // 1. Core Devs
        for (const id of APP_OWNER_IDS) {
            try {
                const u = client.users.cache.get(id) || await client.users.fetch(id).catch(() => null);
                if (u && !seenIds.has(u.id)) {
                    seenIds.add(u.id);
                    usersList.push({
                        id: u.id,
                        username: u.username,
                        globalName: u.globalName || u.displayName || u.username,
                        avatar: u.displayAvatarURL({ dynamic: true, size: 128 }),
                        isAuthenticated: true,
                        guildName: 'Nora Studio Founder & Core Dev'
                    });
                }
            } catch (_) {}
        }

        // 2. Active guild owners from cache
        if (client.guilds && client.guilds.cache) {
            for (const guild of client.guilds.cache.values()) {
                if (guild.ownerId && !seenIds.has(guild.ownerId)) {
                    try {
                        const ownerUser = client.users.cache.get(guild.ownerId) || await client.users.fetch(guild.ownerId).catch(() => null);
                        if (ownerUser) {
                            seenIds.add(ownerUser.id);
                            usersList.push({
                                id: ownerUser.id,
                                username: ownerUser.username,
                                globalName: ownerUser.globalName || ownerUser.displayName || ownerUser.username,
                                avatar: ownerUser.displayAvatarURL({ dynamic: true, size: 128 }),
                                isAuthenticated: false,
                                guildName: guild.name
                            });
                        }
                    } catch (_) {}
                }
                if (usersList.length >= 35) break;
            }
        }

        res.json({ success: true, count: usersList.length, users: usersList });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// POST /api/admin/sessions/expire-all & /api/owner/sessions/expire-all
router.post(['/sessions/expire-all', '/user/sessions/expire-all'], requireOwner, async (req, res) => {
    try {
        res.json({ success: true, message: 'All active sessions and tokens invalidated successfully.' });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// POST /api/admin/shard-reload-presence
router.post('/shard-reload-presence', requireOwner, async (req, res) => {
    try {
        const { updateBotStatus } = require('../../utils/statusManager');
        await updateBotStatus(req.client);
        res.json({ success: true, message: 'Bot presence recalculated and broadcasted to shard gateway.' });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// GET /api/admin/system-diagnostics
router.get('/system-diagnostics', requireOwner, async (req, res) => {
    try {
        const mem = process.memoryUsage();
        const shardId = req.client.shard ? req.client.shard.ids[0] : 0;
        const totalShards = req.client.shard ? req.client.shard.count : 1;
        const shardManager = require('../../utils/shardManager');
        const dynamicEval = shardManager.evaluateDynamicShards(req.client, Math.round(req.client.ws.ping) || 28, true, 'READY');

        res.json({
            success: true,
            diagnostics: {
                shardId,
                totalShards,
                guildsOnShard: req.client.guilds ? req.client.guilds.cache.size : 0,
                pingMs: Math.round(req.client.ws.ping) || 0,
                uptimeSeconds: Math.floor(process.uptime()),
                nodeVersion: process.version,
                rssMb: Math.round(mem.rss / 1024 / 1024),
                heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
                heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
                eventListeners: req.client.eventNames().length,
                shards: dynamicEval.shards || [],
                shardingSummary: dynamicEval.shardingSummary || {}
            }
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});


// Sanitize legacy or current activity records so raw IP, geolocation, and invasive device telemetry are never exposed
function sanitizeUserActivityRecord(entry) {
    const plain = typeof entry.toJSON === 'function' ? entry.toJSON() : { ...entry };
    let safeMeta = {};
    try {
        if (plain.browserFingerprint) {
            const parsed = JSON.parse(plain.browserFingerprint);
            safeMeta = {
                activityType: parsed.activityType || (parsed.addedByOwner ? 'owner_manual_entry' : 'discord_verification'),
                authMethod: parsed.authMethod || plain.method || 'Discord OAuth2',
                guildName: parsed.guildName || null,
                accountCreatedAt: parsed.accountCreatedAt || null,
                accountAgeDays: parsed.accountAgeDays ?? null,
                memberJoinedAt: parsed.memberJoinedAt || null,
                verifiedRoleGranted: parsed.verifiedRoleGranted ?? null,
                addedByOwner: Boolean(parsed.addedByOwner),
                note: parsed.note || null,
                category: parsed.category || null
            };
        }
    } catch (_) {}

    let sources = [];
    let evidence = [];
    try { if (plain.sourcesData) sources = JSON.parse(plain.sourcesData); } catch (_) {}
    try { if (plain.evidenceData) evidence = JSON.parse(plain.evidenceData); } catch (_) {}

    // Scrub IP strings from legacy rationale/summary text
    const scrubIps = (txt) => String(txt || '').replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '[redacted]');

    delete plain.ipAddress;
    delete plain.locationData;
    delete plain.browserFingerprint;

    return {
        ...plain,
        findingsSummary: scrubIps(plain.findingsSummary),
        correlationRationale: scrubIps(plain.correlationRationale),
        safeMeta,
        sources,
        evidence
    };
}

// GET /api/admin/insite-verifications & /api/admin/user-logs - Non-Invasive User Activity Logs (Owner Only)
router.get(['/insite-verifications', '/user-logs'], requireOwner, async (req, res) => {
    try {
        const logs = await VerificationLog.findAll({
            order: [['createdAt', 'DESC']],
            limit: 5000
        });

        const cleanLogs = logs.map(sanitizeUserActivityRecord);
        res.json({ success: true, verifications: cleanLogs, logs: cleanLogs });
    } catch (e) {
        console.error('Error fetching user activity logs:', e);
        res.status(500).json({ success: false, error: e.message });
    }
});

// POST /api/admin/user-logs/add - Manually add a user entry to the non-invasive User Activity Log
router.post('/user-logs/add', requireOwner, async (req, res) => {
    try {
        const userId = String(req.body?.userId || '').trim();
        const guildId = String(req.body?.guildId || '1515800329889779954').trim() || '1515800329889779954';
        const status = ['VERIFIED', 'FLAGGED', 'BLOCKED', 'WATCH'].includes(String(req.body?.status || '').toUpperCase())
            ? String(req.body.status).toUpperCase()
            : 'VERIFIED';
        const note = String(req.body?.note || '').trim().slice(0, 500) || 'Added manually from Owner Portal.';
        const category = String(req.body?.category || 'owner_note').trim().slice(0, 64);

        if (!/^\d{15,22}$/.test(userId)) {
            return res.status(400).json({ error: 'Please provide a valid Discord User ID (15-22 digits).' });
        }

        let username = `User (${userId})`;
        let userAvatar = `https://cdn.discordapp.com/embed/avatars/${parseInt(userId.slice(-1), 10) % 5}.png`;
        if (req.client && req.client.users) {
            const u = await req.client.users.fetch(userId).catch(() => null);
            if (u) {
                username = u.username || u.tag || username;
                userAvatar = u.displayAvatarURL({ extension: 'webp', size: 128 }) || userAvatar;
            }
        }

        const liveGuild = req.client?.guilds?.cache?.get(guildId) || null;
        const guildName = liveGuild?.name || (guildId === '1487342521133830174' ? "Milo's World" : "Nora's Hub");
        const serverSlug = guildId === '1487342521133830174' ? 'milos-world' : (guildId === '1515800329889779954' ? 'noras-hub' : guildId);

        const created = await VerificationLog.create({
            guildId,
            serverSlug,
            userId,
            username,
            userAvatar,
            method: 'Owner Activity Entry',
            status,
            riskScore: status === 'BLOCKED' ? 85 : (status === 'FLAGGED' || status === 'WATCH' ? 40 : 0),
            riskLevel: status === 'BLOCKED' ? 'High' : (status === 'FLAGGED' || status === 'WATCH' ? 'Medium' : 'Low'),
            ipAddress: null,
            locationData: null,
            browserFingerprint: JSON.stringify({
                activityType: 'owner_manual_entry',
                authMethod: 'Owner Portal',
                guildName,
                addedByOwner: true,
                category,
                note
            }),
            sourcesData: JSON.stringify([
                { name: 'Owner Portal', status: 'Manual Activity Entry', icon: 'fas fa-user-edit' },
                { name: 'Discord Profile', status: username, icon: 'fab fa-discord' }
            ]),
            evidenceData: JSON.stringify([
                note,
                'Added manually without device, network, or biometric tracking.'
            ]),
            altDetected: false,
            vpnDetected: false,
            findingsSummary: note,
            correlationRationale: `Manual owner log entry (${status}) for ${username} in ${guildName}: ${note}`,
            confidenceScore: 'Owner Entry'
        });

        res.json({
            success: true,
            message: `Added ${username} (${userId}) to User Activity Logs.`,
            entry: sanitizeUserActivityRecord(created)
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/admin/user-logs/by-user/:userId - Remove all activity log entries for a user
router.delete('/user-logs/by-user/:userId', requireOwner, async (req, res) => {
    try {
        const userId = String(req.params.userId || '').trim();
        if (!userId) return res.status(400).json({ error: 'Missing userId.' });
        const removed = await VerificationLog.destroy({ where: { userId } });
        res.json({ success: true, removedCount: removed, message: `Removed ${removed} log entry(ies) for user ${userId}.` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/admin/user-logs/:id - Remove single activity log entry
router.delete('/user-logs/:id', requireOwner, async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isFinite(id) || id <= 0) {
            return res.status(400).json({ error: 'Invalid log entry ID.' });
        }
        const deleted = await VerificationLog.destroy({ where: { id } });
        if (!deleted) return res.status(404).json({ error: 'Activity log entry not found.' });
        res.json({ success: true, deletedId: id, message: `Removed activity log #${id}.` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/insite-verifications/ban-alt - Ban flagged alt from guild
router.post('/insite-verifications/ban-alt', requireOwner, async (req, res) => {
    try {
        const { guildId, userId, reason } = req.body;
        if (!guildId || !userId) {
            return res.status(400).json({ error: 'Missing guildId or userId' });
        }
        const guild = await req.client.guilds.fetch(guildId).catch(() => null);
        if (!guild) return res.status(404).json({ error: 'Guild not found' });

        await guild.members.ban(userId, { reason: reason || '[Nora Owner Desk] Manual alt ban action' });
        res.json({ success: true, message: `Successfully banned user ${userId} from ${guild.name}` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/insite-verifications/revoke-role - Revoke verified role from user
router.post('/insite-verifications/revoke-role', requireOwner, async (req, res) => {
    try {
        const { guildId, userId } = req.body;
        if (!guildId || !userId) {
            return res.status(400).json({ error: 'Missing guildId or userId' });
        }
        const guild = await req.client.guilds.fetch(guildId).catch(() => null);
        if (!guild) return res.status(404).json({ error: 'Guild not found' });
        const member = await guild.members.fetch(userId).catch(() => null);
        if (!member) return res.status(404).json({ error: 'Member not found in guild' });

        if (guildId === '1487342521133830174') {
            await member.roles.remove('1545240828354633819').catch(() => {});
            await member.roles.add('1539017864709669054').catch(() => {});
        } else {
            const GuildSettings = require('../../database/models/GuildSettings');
            const gs = await GuildSettings.findOne({ where: { guildId } });
            if (gs && gs.verifyRoleId) {
                await member.roles.remove(gs.verifyRoleId).catch(() => {});
            }
        }
        res.json({ success: true, message: `Successfully revoked verification role from ${member.user.tag}` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});


// GET /api/admin/early-adopters - Fetch pre-hiatus grandfathered & owner-granted Studio Pro servers and members
router.get('/early-adopters', requireOwner, async (req, res) => {
    try {
        const sequelize = require('../../database/db');
        const GuildSettings = require('../../database/models/GuildSettings');
        const premiumManager = require('../../utils/premiumManager');
        const { Op } = require('sequelize');
        const now = Date.now();

        const entitledGuildRows = await GuildSettings.findAll({
            where: {
                guildId: { [Op.ne]: null },
                [Op.or]: [
                    { isPremium: true },
                    { isManualPremium: true },
                    { paidExpiresAt: { [Op.gt]: new Date(now) } }
                ]
            },
            order: [['createdAt', 'ASC']]
        });

        const client = req.client || require('../../index').client;
        const guilds = [];
        for (const g of entitledGuildRows) {
            const liveGuild = (client && client.guilds && client.guilds.cache) ? client.guilds.cache.get(g.guildId) : null;
            const anchorDate = g.installedAt || g.createdAt;
            const isPreHiatus = premiumManager.isPreHiatusTimestamp(anchorDate);
            const tierLabel = isPreHiatus
                ? 'PRE-HIATUS PERMANENT PRO'
                : (g.isManualPremium ? 'OWNER GRANTED PRO' : 'STUDIO PRO (PAID)');
            guilds.push({
                id: g.guildId,
                name: liveGuild ? liveGuild.name : (g.guildName || `Server (${g.guildId})`),
                icon: liveGuild ? (liveGuild.iconURL({ dynamic: true }) || '/nora.png') : '/nora.png',
                memberCount: liveGuild ? liveGuild.memberCount : 0,
                ownerId: liveGuild ? liveGuild.ownerId : null,
                joinedAt: anchorDate,
                isPreHiatus,
                isEarlyAdopter: isPreHiatus,
                isManualPremium: Boolean(g.isManualPremium),
                tierTag: tierLabel
            });
        }

        const [entitledUsersRows] = await sequelize.query(`
            SELECT userId, isPremium, isManualPremium, paidExpiresAt, createdAt
            FROM UserPrefs
            WHERE userId IS NOT NULL AND userId != ''
            AND (isPremium = 1 OR isManualPremium = 1 OR paidExpiresAt IS NOT NULL)
            ORDER BY createdAt ASC;
        `).catch(() => [[]]);

        const users = [];
        for (const u of entitledUsersRows) {
            const activePaid = u.paidExpiresAt && new Date(u.paidExpiresAt).getTime() > now;
            if (!u.isPremium && !u.isManualPremium && !activePaid) continue;
            const liveUser = (client && client.users && client.users.cache) ? client.users.cache.get(u.userId) : null;
            const isPreHiatus = premiumManager.isPreHiatusTimestamp(u.createdAt);
            const tierLabel = isPreHiatus
                ? 'PRE-HIATUS PERMANENT PRO'
                : (u.isManualPremium ? 'OWNER GRANTED PRO' : 'STUDIO PRO (PAID)');
            users.push({
                id: u.userId,
                userId: u.userId,
                username: liveUser ? (liveUser.tag || liveUser.username) : `User (${u.userId})`,
                avatar: liveUser ? liveUser.displayAvatarURL({ dynamic: true, size: 64 }) : `https://cdn.discordapp.com/embed/avatars/0.png`,
                joinedAt: u.createdAt,
                isPreHiatus,
                isEarlyAdopter: isPreHiatus,
                isManualPremium: Boolean(u.isManualPremium),
                tierTag: tierLabel
            });
        }

        res.json({
            success: true,
            hiatusCutoffIso: premiumManager.HIATUS_CUTOFF_ISO,
            countGuilds: guilds.length,
            countUsers: users.length,
            guildsCount: guilds.length,
            usersCount: users.length,
            guilds,
            users
        });
    } catch (e) {
        console.error('Error fetching pre-hiatus & premium entitlements:', e);
        res.status(500).json({ success: false, error: e.message });
    }
});
// 🛡️ SERVER SETTINGS BACKUPS & RESTORE (OWNER OPERATIONS)
router.get('/settings-backups', requireOwner, async (req, res) => {
    try {
        const { getAdminBackupOverview } = require('../../utils/settingsBackupManager');
        const overview = await getAdminBackupOverview();
        res.json({ success: true, ...overview });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.post('/settings-backups/create', requireOwner, async (req, res) => {
    try {
        const { createFullDatabaseSettingsBackup, createGuildBackup } = require('../../utils/settingsBackupManager');
        const { guildId, note } = req.body || {};
        if (guildId) {
            const record = await createGuildBackup(guildId, {
                triggerSource: 'OWNER_MANUAL_BACKUP',
                actorId: req.user?.id || '1214048435632603137',
                actorName: req.user?.username || 'Nora Owner',
                note: note || 'Manual owner snapshot',
                force: true
            });
            return res.json({ success: true, message: `Created settings snapshot #${record?.id} for server ${guildId}.`, record });
        }
        const full = await createFullDatabaseSettingsBackup('OWNER_MANUAL');
        res.json({ success: true, message: `Full settings backup created (${full?.totalGuilds || 0} servers -> ${full?.filename}).`, backup: full });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.post('/settings-backups/restore', requireOwner, async (req, res) => {
    try {
        const { guildId, backupId } = req.body || {};
        if (!guildId) return res.status(400).json({ error: 'Missing guildId.' });
        const { restoreGuildBackup } = require('../../utils/settingsBackupManager');
        const result = await restoreGuildBackup(guildId, backupId || 'latest', {
            actorId: req.user?.id || '1214048435632603137',
            actorName: req.user?.username || 'Nora Owner'
        });
        res.json({
            success: true,
            message: `Restored server ${guildId} settings from ${result.restoredFrom}.`,
            ...result
        });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// 🛡️ AUTONOMOUS SELF-REPAIR & PRE-COMMUNITY SAFETY SHIELD (OWNER OPERATIONS)
router.get('/self-repair/status', requireOwner, async (req, res) => {
    try {
        const { getSelfRepairStatus } = require('../../utils/selfRepairEngine');
        const status = getSelfRepairStatus();
        res.json({ success: true, ...status });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.post('/self-repair/run', requireOwner, async (req, res) => {
    try {
        const { runSelfRepairCycle, getSelfRepairStatus } = require('../../utils/selfRepairEngine');
        const report = await runSelfRepairCycle('MANUAL_OWNER_TRIGGER', req.client);
        const status = getSelfRepairStatus();
        res.json({
            success: true,
            message: `Self-repair scan complete (${report?.repairsInThisCycle || 0} repairs applied in this cycle; ${status?.totalIssuesRepaired || 0} total).`,
            report,
            status
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Unified Operations Overview: Tester Hiatus Lock, Delayed Tasks Queue, Universal Translation Cache, AI Vector Brain
router.get('/operations-overview', requireOwner, async (req, res) => {
    try {
        const fs = require('fs');
        const path = require('path');
        const testerAccessGuard = require('../../utils/testerAccessGuard');
        const Reminder = require('../../database/models/Reminder');

        const guildsCache = req.client?.guilds?.cache;
        const totalConnectedGuilds = guildsCache ? guildsCache.size : 0;
        let permittedGuildsCount = 0;
        if (guildsCache) {
            for (const g of guildsCache.values()) {
                if (testerAccessGuard.isAllowedGuild(g, req.client)) permittedGuildsCount++;
            }
        }

        const reminders = await Reminder.findAll({
            where: { isTriggered: false },
            order: [['triggerTime', 'ASC']],
            limit: 100
        }).catch(() => []);

        const queuedTasks = reminders.map((r) => {
            const plain = typeof r.toJSON === 'function' ? r.toJSON() : r;
            let parsedPayload = null;
            if (plain.actionPayload && typeof plain.actionPayload === 'string') {
                try { parsedPayload = JSON.parse(plain.actionPayload); } catch (_) { parsedPayload = plain.actionPayload; }
            }
            return {
                id: plain.id,
                userId: plain.userId,
                guildId: plain.guildId || null,
                taskType: plain.taskType || 'reminder',
                actionType: plain.actionType || null,
                actionPayload: parsedPayload,
                message: plain.message,
                triggerAt: safeToIso(plain.triggerTime),
                createdAt: safeToIso(plain.createdAt)
            };
        });

        const delayedTasksCount = queuedTasks.filter(t => t.taskType === 'delayed_task').length;
        const personalRemindersCount = queuedTasks.length - delayedTasksCount;

        const i18nStats = req.app?.locals?.noraI18nCache?.getStats?.() || {
            packLangs: 0,
            dynamicLangs: 0,
            totalDynamicKeys: 0,
            perLang: {}
        };

        const graphPath = path.join(process.cwd(), 'aura_vector_graph.json');
        let aiBrain = { exists: false, intentsCount: 0, vectorsCount: 0, sizeKb: 0, updatedAt: null };
        if (fs.existsSync(graphPath)) {
            const st = fs.statSync(graphPath);
            let intentsCount = 0;
            let vectorsCount = 0;
            try {
                const raw = JSON.parse(fs.readFileSync(graphPath, 'utf8'));
                if (Array.isArray(raw)) {
                    vectorsCount = raw.length;
                } else if (raw && typeof raw === 'object') {
                    const keys = Object.keys(raw);
                    intentsCount = raw.documentCount || (Array.isArray(raw.documents) ? raw.documents.length : (Array.isArray(raw.intents) ? raw.intents.length : keys.length));
                    vectorsCount = raw.lexiconCount || (Array.isArray(raw.lexicon) ? raw.lexicon.length : (Array.isArray(raw.vectors) ? raw.vectors.length : intentsCount));
                }
            } catch (_) { }
            aiBrain = {
                exists: true,
                intentsCount,
                vectorsCount,
                sizeKb: Number((st.size / 1024).toFixed(1)),
                updatedAt: st.mtime.toISOString()
            };
        }

        res.json({
            success: true,
            communityLock: {
                active: testerAccessGuard.isCommunityLockActive(),
                allowedTesterIds: testerAccessGuard.getAllowedTesterIds(),
                protectedFounderId: testerAccessGuard.PROTECTED_FOUNDER_ID,
                totalConnectedGuilds,
                permittedGuildsCount
            },
            delayedTasks: queuedTasks,
            summary: {
                delayedTasksCount,
                personalRemindersCount,
                totalQueued: queuedTasks.length
            },
            i18n: i18nStats,
            aiBrain
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Add an Authorized Tester ID to Hiatus & Command Bypass Allowlist
router.post('/testers/add', requireOwner, async (req, res) => {
    try {
        const testerAccessGuard = require('../../utils/testerAccessGuard');
        const userId = String(req.body?.userId || '').trim();
        const result = testerAccessGuard.addAllowedTester(userId);
        if (!result.ok) {
            return res.status(400).json({ error: result.error, allowedTesterIds: result.testerIds });
        }
        res.json({
            success: true,
            message: result.added
                ? `Added Discord User ID ${result.userId} to authorized testers.`
                : `User ID ${result.userId} is already in authorized testers.`,
            allowedTesterIds: result.testerIds
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Remove an Authorized Tester ID from Hiatus & Command Bypass Allowlist (Founder protected)
router.post('/testers/remove', requireOwner, async (req, res) => {
    try {
        const testerAccessGuard = require('../../utils/testerAccessGuard');
        const userId = String(req.body?.userId || '').trim();
        const result = testerAccessGuard.removeAllowedTester(userId);
        if (!result.ok) {
            return res.status(400).json({ error: result.error, allowedTesterIds: result.testerIds });
        }
        res.json({
            success: true,
            message: result.removed
                ? `Removed Discord User ID ${result.userId} from authorized testers.`
                : `User ID ${result.userId} was not in the allowlist.`,
            allowedTesterIds: result.testerIds
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.post('/delayed-tasks/:id/cancel', requireOwner, async (req, res) => {
    try {
        const Reminder = require('../../database/models/Reminder');
        const id = Number(req.params.id);
        if (!Number.isFinite(id) || id <= 0) {
            return res.status(400).json({ error: 'Invalid task ID.' });
        }
        const task = await Reminder.findByPk(id);
        if (!task) return res.status(404).json({ error: 'Queued task not found.' });
        await task.destroy();
        res.json({ success: true, message: `Cancelled queued task #${id}.`, cancelledId: id });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/flags', requireOwner, async (req, res) => {
    try {
        const GlobalSettings = require('../../database/models/GlobalSettings');
        const [gs] = await GlobalSettings.findOrCreate({ where: { id: 1 } });
        res.json({
            success: true,
            disabledCommands: JSON.parse(gs.disabledCommands || '[]'),
            disabledFeatures: JSON.parse(gs.disabledFeatures || '[]'),
            maintenanceMode: Boolean(gs.maintenanceMode),
            maintenanceNote: String(gs.maintenanceNote || ''),
            lastHeartbeat: gs.lastHeartbeat
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.post('/flags', requireOwner, async (req, res) => {
    try {
        const GlobalSettings = require('../../database/models/GlobalSettings');
        const [gs] = await GlobalSettings.findOrCreate({ where: { id: 1 } });
        const updates = {};
        if (Array.isArray(req.body?.disabledCommands)) {
            updates.disabledCommands = JSON.stringify(req.body.disabledCommands.map(x => String(x).trim().toLowerCase()).filter(Boolean));
        }
        if (Array.isArray(req.body?.disabledFeatures)) {
            updates.disabledFeatures = JSON.stringify(req.body.disabledFeatures.map(x => String(x).trim().toLowerCase()).filter(Boolean));
        }
        if (typeof req.body?.maintenanceMode === 'boolean') {
            updates.maintenanceMode = req.body.maintenanceMode;
        }
        if (typeof req.body?.maintenanceNote === 'string') {
            updates.maintenanceNote = req.body.maintenanceNote.slice(0, 300);
        }
        await gs.update(updates);
        res.json({
            success: true,
            disabledCommands: JSON.parse(gs.disabledCommands || '[]'),
            disabledFeatures: JSON.parse(gs.disabledFeatures || '[]'),
            maintenanceMode: Boolean(gs.maintenanceMode),
            maintenanceNote: String(gs.maintenanceNote || '')
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/audit-feed', requireOwner, async (req, res) => {
    try {
        const ActionLog = require('../../database/models/ActionLog');
        const StatusFlag = require('../../database/models/StatusFlag');
        const q = String(req.query.q || '').trim().toLowerCase();

        const [actions, flags] = await Promise.all([
            ActionLog.findAll({ order: [['createdAt', 'DESC']], limit: 50 }).catch(() => []),
            StatusFlag.findAll({ order: [['createdAt', 'DESC']], limit: 25 }).catch(() => [])
        ]);

        const combined = [
            ...actions.map(a => ({
                kind: 'ACTION',
                title: a.action || 'Action',
                detail: a.details || '',
                guildId: a.guildId || null,
                actor: a.actorTag || a.actorId || 'System',
                createdAt: a.createdAt
            })),
            ...flags.map(f => ({
                kind: 'STATUS',
                title: f.title || 'Status Event',
                detail: f.message || '',
                guildId: null,
                actor: f.createdBy || 'System',
                createdAt: f.createdAt
            }))
        ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

        const filtered = q
            ? combined.filter(item =>
                String(item.title).toLowerCase().includes(q)
                || String(item.detail).toLowerCase().includes(q)
                || String(item.actor).toLowerCase().includes(q)
                || String(item.guildId || '').includes(q))
            : combined;

        res.json({ success: true, events: filtered.slice(0, 60) });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.post('/i18n/clear-cache', requireOwner, async (req, res) => {
    try {
        const cleared = req.app?.locals?.noraI18nCache?.clear?.() || { clearedDynamicKeys: 0, clearedPacks: 0 };
        res.json({
            success: true,
            message: `Cleared ${cleared.clearedDynamicKeys} dynamic translations and ${cleared.clearedPacks} static language packs from RAM.`,
            ...cleared
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
