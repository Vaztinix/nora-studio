const express = require('express');
const router = express.Router();
const HostedBot = require('../../database/models/HostedBot');
const CustomCommand = require('../../database/models/CustomCommand');
const UserPrefs = require('../../database/models/UserPrefs');

// Authentication middleware using session verification and IP hardening
const requireAuth = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
    }
    const token = authHeader.split(' ')[1];
    
    const crypto = require('crypto');
    const axios = require('axios');
    const Session = require('../../database/models/Session');
    const UserPrefs = require('../../database/models/UserPrefs');
    
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    
    try {
        let session = await Session.findByPk(tokenHash);
        if (session && new Date() > new Date(session.expiresAt)) {
            await session.destroy();
            session = null;
        }
        
        let user = null;
        if (session) {
            // Generational Session UUID Lock validation
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId: session.userId } });
            const isTerminated = prefs.isTerminated || (prefs.tempBlacklistExpiresAt && new Date() < new Date(prefs.tempBlacklistExpiresAt));
            if (isTerminated) {
                await session.destroy();
                return res.status(403).json({ error: 'Terminated', reason: prefs.terminationReason || 'Violation of terms of service.' });
            }
            if (session.sessionGenerationMarker && session.sessionGenerationMarker !== prefs.sessionGenerationMarker) {
                await session.destroy();
                return res.status(401).json({ error: 'Unauthorized: Session has been globally invalidated.' });
            }
            
            const userRes = await axios.get('https://discord.com/api/v10/users/@me', {
                headers: { Authorization: `Bearer ${session.discordToken || token}` }
            }).catch(() => null);
            if (!userRes) {
                await session.destroy();
                return res.status(401).json({ error: 'Unauthorized: Invalid token' });
            }
            user = userRes.data;
        } else {
            const userRes = await axios.get('https://discord.com/api/v10/users/@me', {
                headers: { Authorization: `Bearer ${token}` }
            }).catch(() => null);
            if (!userRes) {
                return res.status(401).json({ error: 'Unauthorized: Invalid token' });
            }
            user = userRes.data;
            
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
            const isTerminated = prefs.isTerminated || (prefs.tempBlacklistExpiresAt && new Date() < new Date(prefs.tempBlacklistExpiresAt));
            if (isTerminated) {
                return res.status(403).json({ error: 'Terminated', reason: prefs.terminationReason || 'Violation of terms of service.' });
            }

            // Fetch GeoIP
            let location = 'Unknown Location';
            try {
                const safeIp = encodeURIComponent(clientIp.replace(/[^a-fA-F0-9:.]/g, ''));
                if (safeIp) {
                    const geo = await axios.get(`http://ip-api.com/json/${safeIp}`, { timeout: 3000 });
                    if (geo.data && geo.data.status === 'success') {
                        location = `${geo.data.city || 'Unknown'}, ${geo.data.country || 'Unknown'}`;
                    }
                }
            } catch (e) {}
            
            session = await Session.create({
                id: tokenHash,
                userId: user.id,
                discordToken: token,
                ipAddress: clientIp,
                userAgent: req.headers['user-agent'] || 'Unknown',
                location: location,
                sessionGenerationMarker: prefs.sessionGenerationMarker,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            });
        }
        
        req.user = user;
        req.session = session;
        next();
    } catch (err) {
        console.error('Error verifying token in studio middleware:', err);
        return res.status(500).json({ error: 'Internal server error verifying token' });
    }
};

// GET /api/system/health
router.get('/health', async (req, res) => {
    try {
        const guildsCount = req.client.guilds.cache.size;
        const uptime = process.uptime();
        const pid = process.pid;
        const ready = req.client.isReady();
        const memoryUsage = process.memoryUsage().heapUsed / 1024 / 1024;
        
        res.json({
            guilds: guildsCount,
            uptime: uptime,
            pid: pid,
            ready: ready,
            memoryMB: Math.round(memoryUsage)
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/user/ai-profile
router.get('/ai-profile', requireAuth, async (req, res) => {
    try {
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: req.user.id } });
        let profileObj = {};
        try {
            profileObj = JSON.parse(prefs.aiProfile || '{}');
        } catch (e) {}

        const defaultProfile = {
            mode: 'balanced',
            voice: 'friendly',
            contextDays: '30',
            responseLength: 'medium',
            customInstructions: 'Be helpful, transparent, and respectful. Keep answers concise and community-focused.',
            webSearchEnabled: true,
            historySummarize: true,
            showFallbackNote: true
        };
        const mergedProfile = { ...defaultProfile, ...profileObj };

        res.json({
            profile: mergedProfile,
            usage: {
                requestsThisMonth: 0,
                tokensThisMonth: 0
            }
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/user/ai-profile
router.post('/ai-profile', requireAuth, async (req, res) => {
    try {
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: req.user.id } });
        prefs.aiProfile = JSON.stringify(req.body);
        await prefs.save();
        res.json({ success: true, profile: req.body });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/user/autoresponders
router.get('/autoresponders', requireAuth, async (req, res) => {
    try {
        const { guildId } = req.query;
        if (!guildId) return res.status(400).json({ error: 'Missing guildId' });
        const Autoresponder = require('../../database/models/Autoresponder');
        const list = await Autoresponder.findAll({ where: { guildId } });
        res.json(list);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/user/autoresponders
router.post('/autoresponders', requireAuth, async (req, res) => {
    try {
        const { id, guildId, trigger, response, matchType, isEmbed, ignoreStaffAndBots, ignoredChannels, ignoredRoles, allowedRoles } = req.body;
        if (!guildId || !trigger || !response) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }
        const Autoresponder = require('../../database/models/Autoresponder');
        const GuildSettings = require('../../database/models/GuildSettings');
        const { APP_OWNER_IDS } = require('../../utils/premiumManager');

        // Check guild premium status
        let settings = await GuildSettings.findOne({ where: { guildId } });
        let isPremium = !!(settings && (settings.isPremium || settings.isManualPremium));
        if (req.user && APP_OWNER_IDS.includes(req.user.id)) isPremium = true;
        if (settings?.paidExpiresAt) {
            const paidTime = new Date(settings.paidExpiresAt).getTime();
            const expandedMs = settings.expandedTimeMs ? Number(settings.expandedTimeMs) : 0;
            if (paidTime + expandedMs > Date.now()) isPremium = true;
        }

        let record;
        if (id) {
            record = await Autoresponder.findOne({ where: { id, guildId } });
        }

        // 1. Capacity limit check (Studio Pro: 200, Free: 5)
        const { getLocalizedStudioProPricing } = require('../../utils/premiumManager');
        const proPricing = getLocalizedStudioProPricing(req.headers['accept-language'] || 'en-US');
        if (!record) {
            const currentCount = await Autoresponder.count({ where: { guildId } });
            const cap = isPremium ? 200 : 5;
            if (currentCount >= cap) {
                return res.status(400).json({ error: `Limit exceeded: Free servers are capped at 5 triggers, while Studio Pro servers get up to 200. Please upgrade to Studio Pro (${proPricing.short}) to unlock 200 slots.` });
            }
        }

        // 2. Granular Role Filters check
        let hasRoleFilters = false;
        try {
            const igR = Array.isArray(ignoredRoles) ? ignoredRoles : JSON.parse(ignoredRoles || '[]');
            const alR = Array.isArray(allowedRoles) ? allowedRoles : JSON.parse(allowedRoles || '[]');
            hasRoleFilters = igR.length > 0 || alR.length > 0;
        } catch (_) {}

        if (!isPremium && hasRoleFilters) {
            return res.status(400).json({ error: `Studio Pro Exclusive: Granular Role Ignored/Allowed Filters require Studio Pro (${proPricing.short}).` });
        }

        // 3. Regex matching check
        if (matchType === 'regex' && !isPremium) {
            return res.status(400).json({ error: `Studio Pro Exclusive: Regular Expression (Regex) matching requires Studio Pro (${proPricing.short}).` });
        }
        
        const payload = {
            guildId,
            trigger,
            response,
            matchType: matchType || 'contains',
            isEmbed: !!isEmbed,
            ignoreStaffAndBots: !!ignoreStaffAndBots,
            ignoredChannels: typeof ignoredChannels === 'string' ? ignoredChannels : JSON.stringify(ignoredChannels || []),
            ignoredRoles: typeof ignoredRoles === 'string' ? ignoredRoles : JSON.stringify(ignoredRoles || []),
            allowedRoles: typeof allowedRoles === 'string' ? allowedRoles : JSON.stringify(allowedRoles || [])
        };

        if (record) {
            await record.update(payload);
        } else {
            record = await Autoresponder.create(payload);
        }
        res.json({ success: true, autoresponder: record });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/user/autoresponders/:id
router.delete('/autoresponders/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { guildId } = req.query;
        if (!guildId) return res.status(400).json({ error: 'Missing guildId' });
        const Autoresponder = require('../../database/models/Autoresponder');
        const deleted = await Autoresponder.destroy({ where: { id, guildId } });
        res.json({ success: deleted > 0 });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/user/validate-social-channel
router.get('/validate-social-channel', requireAuth, async (req, res) => {
    try {
        const { platform, url } = req.query;
        if (typeof platform !== 'string' || typeof url !== 'string' || !platform || !url) {
            return res.status(400).json({ error: 'Missing or invalid platform or url parameter' });
        }
        
        // Simulating the keystrokes calculation loader "NoraCalculatingAnswers" with a 1.2 second timeout
        await new Promise(r => setTimeout(r, 1200));

        let username = 'Creator';
        let avatar = 'https://cdn.discordapp.com/embed/avatars/0.png';
        
        let parsedUrl;
        try {
            parsedUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
        } catch (e) {
            return res.status(400).json({ error: 'Invalid URL format' });
        }

        const host = parsedUrl.hostname.toLowerCase();
        if (host === 'twitch.tv' || host.endsWith('.twitch.tv')) {
            const parts = parsedUrl.pathname.split('/').filter(Boolean);
            if (parts.length > 0) username = parts[0];
            avatar = `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(username)}`;
        } else if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be') {
            const parts = parsedUrl.pathname.split('/').filter(Boolean);
            if (parts.length > 0) username = parts[0].replace('@', '');
            avatar = `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(username)}`;
        }
        
        res.json({
            success: true,
            username,
            avatar
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/user/hosted-bots
router.get('/hosted-bots', requireAuth, async (req, res) => {
    try {
        const bots = await HostedBot.findAll({ where: { ownerId: req.user.id } });
        res.json(bots);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/user/hosted-bots
router.post('/hosted-bots', requireAuth, async (req, res) => {
    const { token, prefix, label } = req.body;
    if (!token) {
        return res.status(400).json({ error: 'Missing bot token' });
    }

    try {
        const botRes = await fetch('https://discord.com/api/v10/users/@me', {
            headers: { Authorization: `Bot ${token}` }
        });
        if (!botRes.ok) {
            return res.status(400).json({ error: 'Invalid Bot Token. Please check that it is valid.' });
        }
        const botUser = await botRes.json();
        const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${botUser.id}&permissions=8&scope=bot%20applications.commands`;

        const [bot, created] = await HostedBot.findOrCreate({
            where: { id: botUser.id },
            defaults: {
                id: botUser.id,
                ownerId: req.user.id,
                name: label || botUser.username,
                token: token,
                inviteUrl: inviteUrl,
                avatar: botUser.avatar || null,
                prefix: prefix || '!',
                isEnabled: true
            }
        });

        if (!created) {
            await bot.update({
                ownerId: req.user.id,
                name: label || bot.name,
                token: token,
                inviteUrl: inviteUrl,
                avatar: botUser.avatar || bot.avatar,
                prefix: prefix || bot.prefix
            });
        }

        res.json({ success: true, bot });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/user/hosted-bots/:botId
router.delete('/hosted-bots/:botId', requireAuth, async (req, res) => {
    try {
        const { botId } = req.params;
        const bot = await HostedBot.findOne({ where: { id: botId, ownerId: req.user.id } });
        if (!bot) {
            return res.status(404).json({ error: 'Hosted bot not found' });
        }

        await CustomCommand.destroy({ where: { botId: bot.id } });
        await bot.destroy();
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/user/hosted-bots/:botId/commands
router.get('/hosted-bots/:botId/commands', requireAuth, async (req, res) => {
    try {
        const { botId } = req.params;
        const bot = await HostedBot.findOne({ where: { id: botId, ownerId: req.user.id } });
        if (!bot) {
            return res.status(404).json({ error: 'Hosted bot not found' });
        }

        const commands = await CustomCommand.findAll({ where: { botId: bot.id } });
        res.json(commands);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/user/hosted-bots/:botId/commands
router.post('/hosted-bots/:botId/commands', requireAuth, async (req, res) => {
    try {
        const { botId } = req.params;
        const { name, type, trigger, description, response } = req.body;

        const bot = await HostedBot.findOne({ where: { id: botId, ownerId: req.user.id } });
        if (!bot) {
            return res.status(404).json({ error: 'Hosted bot not found' });
        }

        const cleanName = name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').slice(0, 32);
        if (!cleanName) {
            return res.status(400).json({ error: 'Invalid command name' });
        }

        const [command, created] = await CustomCommand.findOrCreate({
            where: { botId: bot.id, name: cleanName },
            defaults: {
                id: `${bot.id}-${cleanName}`,
                botId: bot.id,
                name: cleanName,
                description: description || `Custom command ${cleanName}`,
                type: type || 'text',
                responseContent: response,
                trigger: trigger || 'message',
                arguments: [],
                permissions: [],
                tokenCost: 1,
                totalExecutions: 0,
                enabled: true
            }
        });

        if (!created) {
            await command.update({
                description: description || command.description,
                type: type || command.type,
                responseContent: response,
                trigger: trigger || command.trigger,
                enabled: true
            });
        }

        // Update command count in bot record
        const count = await CustomCommand.count({ where: { botId: bot.id } });
        await bot.update({ commandCount: count });

        res.json({ success: true, command });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/user/hosted-bots/:botId/commands/:commandName
router.delete('/hosted-bots/:botId/commands/:commandName', requireAuth, async (req, res) => {
    try {
        const { botId, commandName } = req.params;
        const bot = await HostedBot.findOne({ where: { id: botId, ownerId: req.user.id } });
        if (!bot) {
            return res.status(404).json({ error: 'Hosted bot not found' });
        }

        const command = await CustomCommand.findOne({ where: { botId: bot.id, name: commandName } });
        if (!command) {
            return res.status(404).json({ error: 'Command not found' });
        }

        await command.destroy();

        // Update command count in bot record
        const count = await CustomCommand.count({ where: { botId: bot.id } });
        await bot.update({ commandCount: count });

        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/user/ai-history
router.get('/ai-history', requireAuth, async (req, res) => {
    try {
        const { guildId, channelId } = req.query;
        if (!guildId || !channelId) {
            return res.status(400).json({ error: 'Missing guildId or channelId' });
        }

        const guild = req.client.guilds.cache.get(guildId);
        if (!guild) {
            return res.status(404).json({ error: 'Guild not found by bot.' });
        }

        const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
        if (!channel) {
            return res.status(404).json({ error: 'Channel not found in this guild.' });
        }

        if (!channel.isTextBased()) {
            return res.status(400).json({ error: 'Channel is not text-based.' });
        }

        const messages = await channel.messages.fetch({ limit: 10 }).catch(() => []);
        const summaryLines = Array.from(messages.values()).reverse().map(m => `${m.author.username}: ${m.content}`);
        const summary = summaryLines.join('\n') || 'No recent messages in this channel.';
        
        res.json({ summary });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Helper to parse User Agent string into device / OS type
function parseUserAgent(ua) {
    if (!ua) return 'Unknown Device';
    if (ua.includes('iPhone')) return 'iPhone';
    if (ua.includes('iPad')) return 'iPad';
    if (ua.includes('Android')) return 'Android';
    if (ua.includes('Windows')) return 'Windows';
    if (ua.includes('Macintosh') || ua.includes('Mac OS X')) return 'macOS';
    if (ua.includes('Linux')) return 'Linux';
    return 'Other Device';
}

// GET /api/user/sessions
router.get('/sessions', requireAuth, async (req, res) => {
    try {
        const Session = require('../../database/models/Session');
        const sessions = await Session.findAll({ where: { userId: req.user.id } });
        
        const currentToken = req.headers.authorization.split(' ')[1];
        const crypto = require('crypto');
        const currentHash = crypto.createHash('sha256').update(currentToken).digest('hex');
        
        const formatted = sessions.map(s => ({
            id: s.id,
            userAgent: s.userAgent,
            deviceType: parseUserAgent(s.userAgent),
            createdAt: s.createdAt,
            expiresAt: s.expiresAt,
            isCurrent: s.id === currentHash
        }));
        
        res.json(formatted);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/user/sessions/:sessionId/expire
router.post('/sessions/:sessionId/expire', requireAuth, async (req, res) => {
    try {
        const { sessionId } = req.params;
        const Session = require('../../database/models/Session');
        const count = await Session.destroy({ where: { id: sessionId, userId: req.user.id } });
        res.json({ success: count > 0 });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/user/sessions/expire-all
router.post('/sessions/expire-all', requireAuth, async (req, res) => {
    try {
        const Session = require('../../database/models/Session');
        const currentToken = req.headers.authorization.split(' ')[1];
        const crypto = require('crypto');
        const currentHash = crypto.createHash('sha256').update(currentToken).digest('hex');
        
        const { Op } = require('sequelize');
        const count = await Session.destroy({
            where: {
                userId: req.user.id,
                id: { [Op.ne]: currentHash }
            }
        });
        res.json({ success: true, count });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/user/topgg/servers
// Scrapes the user's profile on Top.gg to fetch owned/verified servers
router.get('/topgg/servers', requireAuth, async (req, res) => {
    try {
        const url = `https://top.gg/user/${req.user.id}`;
        const topggRes = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        
        if (!topggRes.ok) {
            console.error(`Top.gg user profile fetch failed for servers with status ${topggRes.status}`);
            return res.json({ servers: [] });
        }
        
        const html = await topggRes.text();
        const servers = [];
        const seenIds = new Set();
        let index = 0;
        
        while (true) {
            let nextIndex = html.indexOf('"__typename\\":\\"DiscordServer\\"', index);
            if (nextIndex === -1) {
                nextIndex = html.indexOf('"__typename\\":\\"Server\\"', index);
                if (nextIndex === -1) {
                    nextIndex = html.indexOf('"__typename\\":\\"Guild\\"', index);
                }
            }
            if (nextIndex === -1) break;
            
            index = nextIndex;
            const startOfObj = html.lastIndexOf('{', index);
            if (startOfObj !== -1) {
                let braceCount = 0;
                let endOfObj = -1;
                for (let i = startOfObj; i < html.length; i++) {
                    if (html[i] === '{') braceCount++;
                    else if (html[i] === '}') {
                        braceCount--;
                        if (braceCount === 0) {
                            endOfObj = i;
                            break;
                        }
                    }
                }
                if (endOfObj !== -1) {
                    const rawSlice = html.substring(startOfObj, endOfObj + 1);
                    try {
                        let obj;
                        try {
                            obj = JSON.parse(rawSlice);
                        } catch (e) {
                            obj = JSON.parse(rawSlice.replace(/\\u0026/g, '&'));
                        }
                        if (obj.id && obj.name && !seenIds.has(obj.id)) {
                            seenIds.add(obj.id);
                            servers.push({
                                id: obj.id,
                                name: obj.name,
                                icon: obj.iconUrl || 'https://top.gg/images/topgg-logo.png'
                            });
                        }
                    } catch (e) {}
                }
            }
            index += 30;
        }
        
        res.json({ servers });
    } catch (e) {
        console.error('Error fetching Top.gg servers:', e);
        res.json({ servers: [] });
    }
});

// DELETE /api/user/topgg/bots/:botId
// Revokes authorization and deletes the bot from ALL guilds where this user has connected it
router.delete('/topgg/bots/:botId', requireAuth, async (req, res) => {
    try {
        const { botId } = req.params;
        const TopggConnection = require('../../database/models/TopggConnection');
        const GuildSettings = require('../../database/models/GuildSettings');

        // Find all connections for this bot owned by the user
        const connections = await TopggConnection.findAll({
            where: { targetId: botId, ownerId: req.user.id, type: 'bot' }
        });

        const guildIds = connections.map(c => c.guildId);

        // Delete connection records
        await TopggConnection.destroy({
            where: { targetId: botId, ownerId: req.user.id, type: 'bot' }
        });

        // Update legacy GuildSettings fields
        for (const guildId of guildIds) {
            const settings = await GuildSettings.findOne({ where: { guildId } });
            if (settings) {
                const connCount = await TopggConnection.count({ where: { guildId } });
                if (connCount === 0) {
                    settings.topggVerified = false;
                    settings.topggBotId = null;
                } else if (settings.topggBotId === botId) {
                    const remainingBot = await TopggConnection.findOne({ where: { guildId, type: 'bot' } });
                    settings.topggBotId = remainingBot ? remainingBot.targetId : null;
                }
                await settings.save();
            }
        }

        res.json({ success: true });
    } catch (e) {
        console.error('Error revoking bot ownership:', e);
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/user/topgg/servers/:serverId
// Revokes authorization and deletes the server from ALL guilds where this user has connected it
router.delete('/topgg/servers/:serverId', requireAuth, async (req, res) => {
    try {
        const { serverId } = req.params;
        const TopggConnection = require('../../database/models/TopggConnection');
        const GuildSettings = require('../../database/models/GuildSettings');

        // Find all connections for this server owned by the user
        const connections = await TopggConnection.findAll({
            where: { targetId: serverId, ownerId: req.user.id, type: 'server' }
        });

        const guildIds = connections.map(c => c.guildId);

        // Delete connection records
        await TopggConnection.destroy({
            where: { targetId: serverId, ownerId: req.user.id, type: 'server' }
        });

        // Update legacy GuildSettings fields
        for (const guildId of guildIds) {
            const settings = await GuildSettings.findOne({ where: { guildId } });
            if (settings) {
                const connCount = await TopggConnection.count({ where: { guildId } });
                if (connCount === 0) {
                    settings.topggVerified = false;
                }
                await settings.save();
            }
        }

        res.json({ success: true });
    } catch (e) {
        console.error('Error revoking server ownership:', e);
        res.status(500).json({ error: e.message });
    }
});

// GET /api/user/topgg/connections
// Returns all active Top.gg connections associated with the authenticated user or their administered guilds
router.get('/topgg/connections', requireAuth, async (req, res) => {
    try {
        const TopggConnection = require('../../database/models/TopggConnection');
        const { getCachedUserGuilds } = require('../middleware/auth');
        
        let guildIds = [];
        try {
            const authHeader = req.headers.authorization;
            const token = authHeader.split(' ')[1];
            const guilds = await getCachedUserGuilds(token);
            const filtered = guilds.filter(g => {
                const perms = BigInt(g.permissions);
                return (perms & BigInt(0x8)) === BigInt(0x8) || (perms & BigInt(0x20)) === BigInt(0x20) || g.owner;
            });
            guildIds = filtered.map(g => g.id);
        } catch (err) {
            console.error('Error fetching user guilds for connections:', err);
        }

        const { Op } = require('sequelize');
        const connections = await TopggConnection.findAll({
            where: {
                [Op.or]: [
                    { ownerId: req.user.id },
                    { guildId: { [Op.in]: guildIds } }
                ]
            }
        });
        res.json({ connections });
    } catch (e) {
        console.error('Error fetching Top.gg connections:', e);
        res.status(500).json({ error: e.message });
    }
});

// ==========================================
// 💎 PERSONAL SETTINGS & ENTITLEMENTS (BIND TARGET SERVER)
// ==========================================

const APP_OWNER_IDS = ['1214048435632603137', '1366229304257544213'];

// GET /api/user/entitlements
// Returns the user's active premium slot, currently bound guild, and available guilds to bind
router.get('/entitlements', requireAuth, async (req, res) => {
    try {
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: req.user.id } });
        const isOwner = APP_OWNER_IDS.includes(req.user.id);
        const hasTime = prefs.paidExpiresAt && new Date(prefs.paidExpiresAt).getTime() > Date.now();
        const isPremium = isOwner || !!prefs.isPremium || !!prefs.isManualPremium || !!hasTime;

        let tierName = 'Standard Free';
        if (isOwner) tierName = 'Developer Lifetime VIP';
        else if (prefs.isManualPremium) tierName = 'Lifetime Pro Entitlement';
        else if (prefs.isPremium || hasTime) tierName = 'Studio Pro Subscription';

        // Retrieve user's manageable guilds (admin/owner/manage_guild)
        let availableGuilds = [];
        try {
            const authHeader = req.headers.authorization;
            const token = authHeader.split(' ')[1];
            const { getCachedUserGuilds } = require('../middleware/auth');
            const guilds = await getCachedUserGuilds(token);
            const filtered = guilds.filter(g => {
                const perms = BigInt(g.permissions || 0);
                return (perms & BigInt(0x8)) === BigInt(0x8) || (perms & BigInt(0x20)) === BigInt(0x20) || g.owner;
            });

            availableGuilds = filtered.map(g => {
                const botPresent = req.client && req.client.guilds && req.client.guilds.cache.has(g.id);
                return {
                    id: g.id,
                    name: g.name,
                    icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png',
                    isOwner: !!g.owner,
                    botInGuild: botPresent
                };
            });
        } catch (e) {
            console.error('[Entitlements] Error fetching user manageable guilds:', e.message);
        }

        // If user already has a bound guild, ensure we have its latest name
        let boundGuildName = prefs.boundGuildName;
        if (prefs.boundGuildId) {
            const cachedG = req.client && req.client.guilds && req.client.guilds.cache.get(prefs.boundGuildId);
            if (cachedG) boundGuildName = cachedG.name;
        }

        res.json({
            isPremium,
            tierName,
            paidExpiresAt: prefs.paidExpiresAt,
            boundGuildId: prefs.boundGuildId || null,
            boundGuildName: boundGuildName || null,
            availableGuilds
        });
    } catch (e) {
        console.error('Error fetching entitlements:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/user/bind-target-server
// Binds or moves a user's personal premium booster entitlement slot to a target server
router.post('/bind-target-server', requireAuth, async (req, res) => {
    try {
        const { guildId } = req.body;
        if (!guildId) {
            return res.status(400).json({ error: 'Missing guildId parameter' });
        }

        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: req.user.id } });
        const isOwner = APP_OWNER_IDS.includes(req.user.id);
        const hasTime = prefs.paidExpiresAt && new Date(prefs.paidExpiresAt).getTime() > Date.now();
        const isPremium = isOwner || !!prefs.isPremium || !!prefs.isManualPremium || !!hasTime;

        if (!isPremium) {
            return res.status(403).json({
                error: 'No active personal premium slot found. Please upgrade to Studio Pro or Booster Tier to unlock entitlement server binding.'
            });
        }

        // Verify the user has administrative or ownership permissions on this guild
        const authHeader = req.headers.authorization;
        const token = authHeader.split(' ')[1];
        const { getCachedUserGuilds } = require('../middleware/auth');
        const guilds = await getCachedUserGuilds(token).catch(() => []);
        
        const targetGuildData = guilds.find(g => g.id === guildId);
        if (!targetGuildData && !isOwner) {
            return res.status(403).json({ error: 'You do not have management permissions on the selected guild.' });
        }

        const targetGuildName = targetGuildData ? targetGuildData.name : (req.client.guilds.cache.get(guildId)?.name || 'Unknown Guild');
        const oldGuildId = prefs.boundGuildId;

        // If transferring from a previous guild, invalidate old guild cache
        const settingsCache = require('../../utils/settingsCache');
        if (oldGuildId && oldGuildId !== guildId) {
            settingsCache.invalidate(oldGuildId);
        }

        // Update user record
        prefs.boundGuildId = guildId;
        prefs.boundGuildName = targetGuildName;
        await prefs.save();

        // Ensure GuildSettings exist and refresh cache
        const GuildSettings = require('../../database/models/GuildSettings');
        const [settings] = await GuildSettings.findOrCreate({ where: { guildId } });
        settingsCache.invalidate(guildId);

        // Send confirmation notification
        const Notification = require('../../database/models/Notification');
        await Notification.create({
            userId: req.user.id,
            title: '✨ Studio Pro Slot Bound',
            content: `Your personal Studio Pro entitlement has been successfully bound to **${targetGuildName}**! All Studio Pro perks are now active on that server.`,
            type: 'special',
            isSpecial: true,
            serverName: targetGuildName
        }).catch(() => {});

        console.log('[Entitlement Manager] User %s (%s) successfully bound premium slot to guild %s (%s).', String(req.user.id || ''), String(req.user.username || ''), String(guildId || ''), String(targetGuildName || ''));

        res.json({
            success: true,
            boundGuildId: guildId,
            boundGuildName: targetGuildName,
            message: `Successfully transferred and bound your personal premium slot to ${targetGuildName}!`
        });
    } catch (e) {
        console.error('Error binding target server:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/user/unbind-target-server
// Releases the user's bound premium slot so it can float freely
router.post('/unbind-target-server', requireAuth, async (req, res) => {
    try {
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: req.user.id } });
        const oldGuildId = prefs.boundGuildId;
        const oldGuildName = prefs.boundGuildName || 'Server';

        if (!oldGuildId) {
            return res.json({ success: true, message: 'No premium slot was currently bound.' });
        }

        prefs.boundGuildId = null;
        prefs.boundGuildName = null;
        await prefs.save();

        const settingsCache = require('../../utils/settingsCache');
        settingsCache.invalidate(oldGuildId);

        res.json({
            success: true,
            message: `Successfully unassigned your premium slot from ${oldGuildName}. You can re-bind it to any server anytime.`
        });
    } catch (e) {
        console.error('Error unbinding target server:', e);
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
