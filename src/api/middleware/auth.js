const fetch = require('node-fetch');

// Simple in-memory cache for Discord guilds to prevent 429 Rate Limits
const guildsCache = new Map();
const activeRequests = new Map(); // token -> Promise
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache to prevent Discord 429 Rate Limits

// In-memory cache for resolved custom session tokens & explicit revocation tracking
const resolvedSessionsCache = new Map();
const revokedTokenHashes = new Map(); // tokenHash -> expiresAtMs (max 7 days)
const SESSION_CACHE_TTL = 5 * 60 * 1000;
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const hashSessionToken = (token) => {
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(String(token || '')).digest('hex');
};

const isTokenRevoked = (token) => {
    if (!token || typeof token !== 'string') return false;
    try {
        const tokenHash = hashSessionToken(token);
        const expiry = revokedTokenHashes.get(tokenHash);
        if (!expiry) return false;
        if (Date.now() > expiry) {
            revokedTokenHashes.delete(tokenHash);
            return false;
        }
        return true;
    } catch (_) {
        return false;
    }
};

const revokeSessionToken = (token, ttlMs = ONE_WEEK_MS) => {
    if (!token || typeof token !== 'string' || token === 'nora_mock_token') return;
    try {
        const tokenHash = hashSessionToken(token);
        const cached = resolvedSessionsCache.get(tokenHash);
        revokedTokenHashes.set(tokenHash, Date.now() + ttlMs);
        resolvedSessionsCache.delete(tokenHash);
        userCache.delete(token);
        guildsCache.delete(token);
        if (cached && cached.discordToken) {
            userCache.delete(cached.discordToken);
            guildsCache.delete(cached.discordToken);
        }
    } catch (e) {}
};

const unrevokeToken = (token) => {
    if (!token || typeof token !== 'string') return;
    try {
        revokedTokenHashes.delete(hashSessionToken(token));
    } catch (_) {}
};

const resolveDiscordToken = async (token) => {
    if (!token || typeof token !== 'string') {
        const err = new Error('Missing token');
        err.status = 401;
        throw err;
    }
    if (isTokenRevoked(token)) {
        const err = new Error('Session has been revoked or logged out');
        err.status = 401;
        throw err;
    }
    if (token.startsWith('nora_sess_')) {
        const tokenHash = hashSessionToken(token);

        // Check in-memory cache first for fast resolution
        const cached = resolvedSessionsCache.get(tokenHash);
        const now = Date.now();
        if (cached && cached.expires > now && (!cached.sessionExpiresAt || cached.sessionExpiresAt > now)) {
            return cached.discordToken;
        }

        const SessionModel = require('../../database/models/Session');
        const session = await SessionModel.findByPk(tokenHash);
        if (!session || (session.expiresAt && new Date() > new Date(session.expiresAt))) {
            if (session) await session.destroy().catch(() => {});
            resolvedSessionsCache.delete(tokenHash);
            const err = new Error('Invalid or expired custom session');
            err.status = 401;
            throw err;
        }

        const UserPrefs = require('../../database/models/UserPrefs');
        const prefs = await UserPrefs.findOne({ where: { userId: session.userId }, attributes: ['userId', 'sessionGenerationMarker'] });
        if (prefs && session.sessionGenerationMarker && prefs.sessionGenerationMarker && session.sessionGenerationMarker !== prefs.sessionGenerationMarker) {
            await session.destroy().catch(() => {});
            resolvedSessionsCache.delete(tokenHash);
            const err = new Error('Session invalidated by user logout or rotation');
            err.status = 401;
            throw err;
        }

        const resolved = session.discordToken || token;
        const sessionExpMs = session.expiresAt ? new Date(session.expiresAt).getTime() : (now + ONE_WEEK_MS);
        resolvedSessionsCache.set(tokenHash, {
            discordToken: resolved,
            expires: Math.min(now + SESSION_CACHE_TTL, sessionExpMs),
            sessionExpiresAt: sessionExpMs
        });
        return resolved;
    }
    return token;
};

const invalidateSessionToken = (token) => {
    if (!token) return;
    revokeSessionToken(token);
};


const getCachedUserGuilds = async (token) => {
    if (token === 'nora_mock_token') {
        return [
            {
                id: '1351304498185900184',
                name: "Nora's Hub",
                icon: 'https://cdn.discordapp.com/embed/avatars/1.png',
                permissions: '1099511627775',
                owner: true
            },
            {
                id: '222222222222222222',
                name: 'Nora Studio Support',
                icon: 'https://cdn.discordapp.com/embed/avatars/2.png',
                permissions: '1099511627775',
                owner: false
            },
            {
                id: '333333333333333333',
                name: 'Role Access Guild',
                icon: 'https://cdn.discordapp.com/embed/avatars/3.png',
                permissions: '0',
                owner: false
            }
        ];
    }
    let resolvedToken;
    try {
        resolvedToken = await resolveDiscordToken(token);
    } catch (e) {
        if (e?.status === 401) throw e;
        resolvedToken = token;
    }
    const now = Date.now();
    const cached = guildsCache.get(resolvedToken);
    if (cached && cached.expires > now) {
        return cached.guilds;
    }

    if (activeRequests.has(resolvedToken)) {
        return activeRequests.get(resolvedToken);
    }

    const fetchPromise = (async () => {
        let lastError;
        const maxRetries = 3;
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                const response = await fetch('https://discord.com/api/v10/users/@me/guilds?with_counts=true', {
                    headers: { Authorization: `Bearer ${resolvedToken}` },
                    timeout: 6000
                });

                if (!response.ok) {
                    if (cached && cached.guilds) {
                        console.warn(`[Auth Middleware] Discord API ${response.status}. Serving cached guilds.`);
                        return cached.guilds;
                    }
                    if ([502, 503, 504, 429].includes(response.status) && attempt < maxRetries) {
                        console.warn(`[Auth Middleware] Discord API ${response.status} on attempt ${attempt}/${maxRetries}. Retrying...`);
                        await new Promise(r => setTimeout(r, attempt * 400));
                        continue;
                    }
                    const err = new Error(`Discord API returned ${response.status}`);
                    err.status = response.status;
                    throw err;
                }

                const guilds = await response.json();
                guildsCache.set(resolvedToken, {
                    guilds,
                    expires: Date.now() + CACHE_TTL
                });
                return guilds;
            } catch (err) {
                lastError = err;
                const isSocketOrNetError = err.message && (
                    err.message.includes('socket hang up') ||
                    err.message.includes('ECONNRESET') ||
                    err.message.includes('ETIMEDOUT') ||
                    err.message.includes('fetch failed')
                );
                if (isSocketOrNetError && attempt < maxRetries) {
                    console.warn(`[Auth Middleware] Discord socket/network hiccup (${err.message}) on attempt ${attempt}/${maxRetries}. Retrying...`);
                    await new Promise(r => setTimeout(r, attempt * 300));
                    continue;
                }
                break;
            } finally {
                activeRequests.delete(resolvedToken);
            }
        }

        // If all retries failed but we have a cached guild list, return it gracefully
        if (cached && cached.guilds) {
            console.warn('[Auth Middleware] Retries exhausted due to network hiccup. Gracefully serving cached guilds.');
            return cached.guilds;
        }

        if (lastError && lastError.status === 429) {
            console.warn('[Auth Middleware] Discord 429 rate limit hit without cache. Returning empty list to prevent crash.');
            return [];
        }

        throw lastError || new Error('Failed to fetch Discord guilds');
    })();

    activeRequests.set(resolvedToken, fetchPromise);
    return fetchPromise;
};

// Clean up cache periodically to prevent leaks
setInterval(() => {
    const now = Date.now();
    for (const [token, data] of guildsCache.entries()) {
        if (data.expires < now) {
            guildsCache.delete(token);
        }
    }
}, 5 * 60 * 1000);

/**
 * Middleware to verify Discord Bearer Token and Guild Permissions
 */
const requireGuildPermission = async (req, res, next) => {
    // Determine the guildId from URL params or body
    const guildId = req.params.guildId || req.body.guildId;
    if (!guildId) {
        return res.status(400).json({ error: 'Missing guildId parameter.' });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid Authorization header.' });
    }

    const token = authHeader.split(' ')[1];

    if (token !== 'nora_mock_token') {
        try {
            const user = await getDiscordUser(token).catch(() => null);
            if (user) {
                const UserPrefs = require('../../database/models/UserPrefs');
                const prefs = await UserPrefs.findOne({ where: { userId: user.id }, attributes: ['userId', 'isTerminated', 'tempBlacklistExpiresAt', 'terminationReason'] });
                req._authedUser = user;
                const isTerminated = prefs && (prefs.isTerminated || (prefs.tempBlacklistExpiresAt && new Date() < new Date(prefs.tempBlacklistExpiresAt)));
                if (isTerminated) {
                    return res.status(403).json({ error: 'Terminated', reason: prefs.terminationReason || 'Violation of terms of service.' });
                }
            }
        } catch (e) {
            console.error('Error checking user termination status in requireGuildPermission:', e);
        }
    }

    if (token === 'nora_mock_token') {
        req.userGuild = {
            id: guildId,
            name: "Mock Guild",
            permissions: '1099511627775'
        };
        return next();
    }

    try {
        const APP_OWNER_IDS = ['1214048435632603137', '1366229304257544213'];
        if (req._authedUser && APP_OWNER_IDS.includes(req._authedUser.id)) {
            const botGuild = req.client?.guilds?.cache?.get(guildId);
            req.userGuild = { id: guildId, name: botGuild ? botGuild.name : 'Managed Guild', owner: true, permissions: '1099511627775' };
            return next();
        }
        if (req._authedUser && req.client?.guilds?.cache) {
            const botGuild = req.client.guilds.cache.get(guildId);
            if (botGuild) {
                if (botGuild.ownerId === req._authedUser.id) {
                    req.userGuild = { id: guildId, name: botGuild.name, owner: true, permissions: '1099511627775' };
                    return next();
                }
                const cachedMember = botGuild.members.cache.get(req._authedUser.id);
                if (cachedMember && (cachedMember.permissions.has('Administrator') || cachedMember.permissions.has('ManageGuild'))) {
                    req.userGuild = { id: guildId, name: botGuild.name, owner: false, permissions: cachedMember.permissions.bitfield.toString() };
                    return next();
                }
            }
        }
        // Fetch user's guilds from cache or Discord API
        const guilds = await getCachedUserGuilds(token);
        
        // Find the requested guild in the user's guild list
        let guild = guilds.find(g => g.id === guildId);
        
        // Fallback check against bot's live guild cache if not found in OAuth list (e.g. newly joined or >200 guilds)
        if (!guild && req.client && req.client.guilds) {
            try {
                const botGuild = req.client.guilds.cache.get(guildId) || await req.client.guilds.fetch(guildId).catch(() => null);
                const user = await getDiscordUser(token).catch(() => null);
                if (botGuild && user) {
                    if (botGuild.ownerId === user.id) {
                        guild = { id: guildId, name: botGuild.name, owner: true, permissions: '1099511627775' };
                    } else {
                        const member = await botGuild.members.fetch(user.id).catch(() => null);
                        if (member) {
                            const perms = member.permissions;
                            if (perms.has('Administrator') || perms.has('ManageGuild')) {
                                guild = { id: guildId, name: botGuild.name, owner: false, permissions: perms.bitfield.toString() };
                            }
                        }
                    }
                }
            } catch (_) {}
        }
        
        if (!guild) {
            return res.status(403).json({ error: 'User is not in this guild or missing permissions.' });
        }

        // Check for Server Owner, ADMINISTRATOR (0x8) or MANAGE_GUILD (0x20)
        const isOwner = guild.owner === true;
        const permissions = BigInt(guild.permissions || 0);
        const isAdmin = (permissions & BigInt(0x8)) === BigInt(0x8);
        const canManageGuild = (permissions & BigInt(0x20)) === BigInt(0x20);

        if (isOwner || isAdmin || canManageGuild) {
            // User has permission, proceed to next middleware/handler
            req.userGuild = guild;
            next();
        } else {
            return res.status(403).json({ error: 'Insufficient permissions. You must have Administrator or Manage Server permissions.' });
        }
    } catch (error) {
        console.error('Discord Auth API Error:', error);
        if (error.status === 429 || (error.message && error.message.includes('429'))) {
            return res.status(429).json({ 
                error: 'Discord API rate limit reached. Discord allows only a limited number of requests per minute. Please wait a few seconds and try again.',
                code: 'DISCORD_RATE_LIMIT'
            });
        }
        if (error.status === 401) {
            return res.status(401).json({ 
                error: 'Your Discord login token is invalid or has expired. Please re-authenticate by logging out and back in.',
                code: 'DISCORD_UNAUTHORIZED'
            });
        }
        if (error.status >= 500) {
            return res.status(502).json({ 
                error: `Discord servers returned a server error (HTTP ${error.status}). Discord might be experiencing outages. Please try again later.`,
                code: 'DISCORD_SERVER_ERROR'
            });
        }
        return res.status(401).json({ 
            error: 'Invalid or expired Discord token. Please clear your session and log in again.',
            code: 'INVALID_TOKEN'
        });
    }
};

// Simple in-memory cache for Discord user info to prevent rate limits
const userCache = new Map();
const activeUserRequests = new Map();
const USER_CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache for high stability & speed

const getDiscordUser = async (token, forceRefresh = false) => {
    if (token && typeof token === 'object') {
        const authHeader = token.headers?.authorization;
        token = (authHeader && authHeader.startsWith('Bearer ')) ? authHeader.split(' ')[1] : null;
    }
    if (!token || typeof token !== 'string' || token === 'null' || token === 'undefined') {
        return null;
    }
    if (token === 'nora_mock_token') {
        return {
            id: '1214048435632603137',
            username: 'vaztinix',
            global_name: 'Vaz',
            avatar: 'https://cdn.discordapp.com/embed/avatars/0.png'
        };
    }
    let resolvedToken;
    try {
        resolvedToken = await resolveDiscordToken(token);
    } catch (e) {
        if (e?.status === 401) throw e;
        resolvedToken = token;
    }
    const now = Date.now();
    const cached = !forceRefresh ? userCache.get(resolvedToken) : null;
    if (cached && cached.expires > now) {
        return cached.user;
    }

    if (!forceRefresh && activeUserRequests.has(resolvedToken)) {
        return activeUserRequests.get(resolvedToken);
    }

    const fetchPromise = (async () => {
        let lastError;
        const maxRetries = 2;
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                const response = await fetch('https://discord.com/api/v10/users/@me', {
                    headers: { Authorization: `Bearer ${resolvedToken}` },
                    timeout: 5000
                });

                if (!response.ok) {
                    if (response.status === 429 && cached) {
                        console.warn('[Auth Middleware] Discord Rate Limit hit (429) for user. Reusing expired cache.');
                        return cached.user;
                    }
                    if ([502, 503, 504].includes(response.status) && attempt < maxRetries) {
                        await new Promise(r => setTimeout(r, attempt * 300));
                        continue;
                    }
                    const err = new Error(`Discord User API returned ${response.status}`);
                    err.status = response.status;
                    throw err;
                }

                const user = await response.json();
                userCache.set(resolvedToken, {
                    user,
                    expires: Date.now() + USER_CACHE_TTL
                });
                return user;
            } catch (err) {
                lastError = err;
                if (attempt < maxRetries && err.message && (
                    err.message.includes('socket hang up') ||
                    err.message.includes('ECONNRESET') ||
                    err.message.includes('ETIMEDOUT') ||
                    err.message.includes('fetch failed')
                )) {
                    await new Promise(r => setTimeout(r, attempt * 250));
                    continue;
                }
                break;
            } finally {
                if (attempt === maxRetries || !lastError) {
                    activeUserRequests.delete(resolvedToken);
                }
            }
        }

        if (cached && cached.user) {
            console.warn('[Auth Middleware] Using stale user cache due to network hiccup.');
            return cached.user;
        }

        throw lastError || new Error('Failed to fetch Discord user');
    })();

    // Prevent uncaught rejection warnings if token is invalid/expired (e.g. 401)
    fetchPromise.catch(() => {});
    activeUserRequests.set(resolvedToken, fetchPromise);
    return fetchPromise;
};

// Clean up user cache and expired revocations periodically
setInterval(() => {
    const now = Date.now();
    for (const [token, data] of userCache.entries()) {
        if (data.expires < now) {
            userCache.delete(token);
        }
    }
    for (const [tokenHash, expiry] of revokedTokenHashes.entries()) {
        if (expiry < now) {
            revokedTokenHashes.delete(tokenHash);
        }
    }
}, 5 * 60 * 1000);

module.exports = {
    requireGuildPermission,
    getCachedUserGuilds,
    getDiscordUser,
    invalidateSessionToken,
    revokeSessionToken,
    unrevokeToken,
    isTokenRevoked,
    hashSessionToken
};
