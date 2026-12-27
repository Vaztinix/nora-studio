require('dotenv').config();
require('./utils/embeds'); // 🛡️ Initialize Components V2 prototype protections



// 🛡️ Reliable HTTP adapter for Node.js v25+ to prevent multipart stream truncation and webhook PATCH hangs
const undici = require('undici');
const { DefaultRestOptions } = require('@discordjs/rest');

const discordAgent = new undici.Agent({
    keepAliveTimeout: 15000,
    keepAliveMaxTimeout: 30000,
    pipelining: 0
});

const sanitizeUrl = (rawUrl) => {
    try {
        return String(rawUrl).replace(/\/webhooks\/\d+\/[^\/]+/, '/webhooks/[REDACTED_ID]/[REDACTED_TOKEN]');
    } catch (e) {
        return '[URL_PARSE_ERROR]';
    }
};

const sanitizeHeaders = (rawHeaders) => {
    const sanitized = { ...(rawHeaders || {}) };
    if (sanitized.authorization || sanitized.Authorization) {
        sanitized.authorization = '[REDACTED_AUTH]';
        delete sanitized.Authorization;
    }
    return sanitized;
};

const serializeFormData = async (formData) => {
    const boundary = '----NoraBoundary' + crypto.randomBytes(12).toString('hex');
    const chunks = [];

    for (const [key, value] of formData.entries()) {
        if (typeof value === 'string') {
            chunks.push(Buffer.from(
                `--${boundary}\r\n` +
                `Content-Disposition: form-data; name="${key}"\r\n` +
                `Content-Type: application/json\r\n\r\n` +
                `${value}\r\n`
            ));
        } else if (value && typeof value === 'object') {
            const filename = value.name || 'file.png';
            const contentType = value.type || 'application/octet-stream';
            let fileBuf = Buffer.alloc(0);
            if (Buffer.isBuffer(value)) {
                fileBuf = value;
            } else if (value.stream && typeof value.stream === 'function') {
                const streamChunks = [];
                for await (const chunk of value.stream()) {
                    streamChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
                }
                fileBuf = Buffer.concat(streamChunks);
            } else if (value.arrayBuffer && typeof value.arrayBuffer === 'function') {
                const ab = await value.arrayBuffer();
                fileBuf = Buffer.from(ab);
            } else {
                fileBuf = Buffer.from(String(value));
            }
            chunks.push(Buffer.from(
                `--${boundary}\r\n` +
                `Content-Disposition: form-data; name="${key}"; filename="${filename}"\r\n` +
                `Content-Type: ${contentType}\r\n\r\n`
            ));
            chunks.push(fileBuf);
            chunks.push(Buffer.from('\r\n'));
        }
    }
    chunks.push(Buffer.from(`--${boundary}--\r\n`));

    const finalBuf = Buffer.concat(chunks);
    return {
        buffer: finalBuf,
        contentType: `multipart/form-data; boundary=${boundary}`,
        contentLength: finalBuf.length
    };
};

const discordMakeRequest = async (url, init) => {
    let body = init?.body;
    const headers = { ...(init?.headers || {}) };

    if (body && typeof body === 'object' && typeof body.entries === 'function') {
        const serialized = await serializeFormData(body);
        body = serialized.buffer;
        headers['content-type'] = serialized.contentType;
        headers['content-length'] = String(serialized.contentLength);
    } else if (typeof body === 'string' && !headers['content-type'] && !headers['Content-Type']) {
        headers['content-type'] = 'application/json';
    }

    const res = await undici.request(url, {
        ...init,
        headers,
        body,
        dispatcher: discordAgent
    });

    return {
        body: res.body,
        async arrayBuffer() { return res.body.arrayBuffer(); },
        async json() { return res.body.json(); },
        async text() { return res.body.text(); },
        get bodyUsed() { return res.body.bodyUsed; },
        headers: new undici.Headers(res.headers),
        status: res.statusCode,
        statusText: require('http').STATUS_CODES[res.statusCode] || '',
        ok: res.statusCode >= 200 && res.statusCode < 300
    };
};

try {
    DefaultRestOptions.makeRequest = discordMakeRequest;
} catch (e) { }

const crypto = require('crypto');
const logger = require('./utils/logger');

// Automatic Time-Offset Compensator: Keeps Nora synchronized with Discord API servers
global.timeOffsetMs = 0;
const originalDateNow = Date.now;
Date.now = function () {
    return originalDateNow() + (global.timeOffsetMs || 0);
};

async function syncTimeOffset() {
    try {
        const axios = require('axios');
        const localBefore = originalDateNow();
        const res = await axios.get('https://discord.com/api/v10/gateway', { timeout: 3000 }).catch(() => null);
        const localAfter = originalDateNow();
        if (res && res.headers && res.headers['date']) {
            const discordServerTime = new Date(res.headers['date']).getTime();
            const localTime = Math.round((localBefore + localAfter) / 2);
            global.timeOffsetMs = discordServerTime - localTime;
            console.log(`[Time Sync] Clock offset compensated: ${global.timeOffsetMs}ms against Discord Gateway.`);
        }
    } catch (e) { }
}
syncTimeOffset();
setInterval(syncTimeOffset, 600000);

const systemLogs = [];
const MAX_SYSTEM_LOGS = 100;

const originalConsoleLog = console.log;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

const bufferLog = (message, type = 'INFO') => {
    systemLogs.push({
        timestamp: new Date().toISOString(),
        type,
        message: typeof message === 'object' ? JSON.stringify(message) : String(message)
    });
    if (systemLogs.length > MAX_SYSTEM_LOGS) {
        systemLogs.shift();
    }
};

console.log = (...args) => {
    originalConsoleLog(...args);
    bufferLog(args.join(' '), 'INFO');
};

console.error = (...args) => {
    originalConsoleError(...args);
    bufferLog(args.join(' '), 'ERROR');
};

console.warn = (...args) => {
    originalConsoleWarn(...args);
    bufferLog(args.join(' '), 'WARN');
};

const fs = require('fs');
const path = require('path');

// ─── Single Instance Lock Protection & Continuous Double-Instance Watchdog ───
const { ensureSingleInstance, findPidByPort, killPid } = require('./utils/instanceLock');
ensureSingleInstance();



const { Client, GatewayIntentBits, Collection, Partials } = require('discord.js');


// ─── Roblox API Rate Limiter (Token Bucket) ───
// Prevents 429s by throttling outbound requests to Roblox APIs.
// Allows burst of 10, refills at 30 tokens/minute (1 every 2s).
const robloxRateLimiter = {
    tokens: 10,
    maxTokens: 10,
    refillRate: 2000, // ms per token refill
    lastRefill: Date.now(),
    queue: [],
    _refill() {
        const now = Date.now();
        const elapsed = now - this.lastRefill;
        const newTokens = Math.floor(elapsed / this.refillRate);
        if (newTokens > 0) {
            this.tokens = Math.min(this.maxTokens, this.tokens + newTokens);
            this.lastRefill = now;
        }
    },
    async acquire() {
        this._refill();
        if (this.tokens > 0) {
            this.tokens--;
            return;
        }
        // Wait for a token to become available
        return new Promise(resolve => {
            this.queue.push(resolve);
            if (this.queue.length === 1) {
                this._startDrain();
            }
        });
    },
    _startDrain() {
        const drain = () => {
            if (this.queue.length === 0) return;
            this._refill();
            if (this.tokens > 0) {
                this.tokens--;
                const next = this.queue.shift();
                next();
                if (this.queue.length > 0) {
                    setTimeout(drain, 50);
                }
            } else {
                setTimeout(drain, this.refillRate);
            }
        };
        setTimeout(drain, this.refillRate);
    }
};

// ─── Roblox Avatar URL Cache (in-memory, 1-hour TTL) ───
// Caches resolved avatar thumbnail URLs so repeated <img> loads don't hit Roblox.
const robloxAvatarCache = new Map();
const ROBLOX_AVATAR_CACHE_TTL = 60 * 60 * 1000; // 1 hour
const ROBLOX_AVATAR_CACHE_MAX = 500;

function getCachedAvatar(userId) {
    const entry = robloxAvatarCache.get(String(userId));
    if (!entry) return null;
    if (Date.now() - entry.ts > ROBLOX_AVATAR_CACHE_TTL) {
        robloxAvatarCache.delete(String(userId));
        return null;
    }
    return entry.url;
}

function setCachedAvatar(userId, url) {
    // Evict oldest entries if cache is full
    if (robloxAvatarCache.size >= ROBLOX_AVATAR_CACHE_MAX) {
        const firstKey = robloxAvatarCache.keys().next().value;
        robloxAvatarCache.delete(firstKey);
    }
    robloxAvatarCache.set(String(userId), { url, ts: Date.now() });
}

// Robust, retryable fetch helper for Roblox APIs to prevent transient timeout crashes.
// Now integrates the token-bucket rate limiter to prevent 429 errors.
async function fetchRoblox(url, options = {}) {
    const retries = options.retries !== undefined ? options.retries : 2;
    const timeoutMs = options.timeout !== undefined ? options.timeout : 3000;
    const ALLOWED_ROBLOX_HOSTS = new Set([
        'users.roblox.com',
        'thumbnails.roblox.com',
        'groups.roblox.com',
        'friends.roblox.com',
        'economy.roblox.com',
        'apis.roblox.com',
        'presence.roblox.com',
        'inventory.roblox.com',
        'auth.roblox.com',
        'roblox.com',
        'www.roblox.com'
    ]);
    const { validateExternalUrl } = require('./utils/security');
    if (!validateExternalUrl(url)) {
        throw new Error('Invalid or unsafe URL requested for Roblox API');
    }
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:') {
        throw new Error('Invalid URL protocol requested for Roblox API');
    }
    const host = parsedUrl.hostname.toLowerCase();
    if (!ALLOWED_ROBLOX_HOSTS.has(host)) {
        throw new Error('Invalid host requested for Roblox API');
    }
    // Reconstruct safe URL strictly from validated origin and clean path components
    const safeTarget = `https://${host}${parsedUrl.pathname}${parsedUrl.search}`;
    let lastError = null;
    for (let i = 0; i < retries; i++) {
        try {
            // Acquire a rate-limit token before making the request
            await robloxRateLimiter.acquire();
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
            const fetchOptions = { ...options };
            delete fetchOptions.retries;
            delete fetchOptions.timeout;
            const res = await fetch(safeTarget, { ...fetchOptions, signal: controller.signal });
            clearTimeout(timeoutId);
            // If Roblox returns 429, back off exponentially before retrying
            if (res.status === 429) {
                const retryAfter = parseInt(res.headers.get('retry-after') || '5', 10);
                console.warn(`[Roblox Rate Limit] 429 received, backing off ${retryAfter}s (attempt ${i + 1}/${retries})`);
                if (i < retries - 1) {
                    await new Promise(r => setTimeout(r, retryAfter * 1000));
                    continue;
                }
                throw new Error(`Roblox rate limited (429) after ${retries} attempts`);
            }
            if (res.ok || res.status < 500) {
                return res;
            }
            throw new Error(`Roblox HTTP status ${res.status}`);
        } catch (e) {
            lastError = e;
            if (i < retries - 1) {
                await new Promise(r => setTimeout(r, 500 * (i + 1)));
            }
        }
    }
    throw lastError;
}
const sequelize = require('./database/db');

// Initialize encryption key before models load (auto-generates if missing)
require('./utils/security');

// Require models to sync them
require('./database/models/GuildSettings');
require('./database/models/UserLevel');
require('./database/models/Giveaway');
require('./database/models/EasterEgg');
require('./database/models/GlobalSettings');
require('./database/models/OneTimeEvent');
require('./database/models/Warning');
require('./database/models/UserMemory');
require('./database/models/UserPrefs');
require('./database/models/HostedBot');
require('./database/models/CustomCommand');
require('./database/models/Session');
require('./database/models/TopggConnection');
require('./database/models/ActiveTicket');
require('./database/models/ContentFeed');
require('./database/models/TempBan');
require('./database/models/Case');
require('./database/models/Note');
require('./database/models/TempRole');
require('./database/models/ReactionRole');
require('./database/models/Autoresponder');
require('./database/models/TicketHistory');
require('./database/models/MemberRolesHistory');
require('./database/models/Notification');
require('./database/models/IpBan');
require('./database/models/AfkUser');
require('./database/models/InternalVerificationUser');
require('./database/models/InsiteTicket');

function getIntentSecurityPosture() {
    const profile = String(process.env.NORA_INTENT_PROFILE || 'full').trim().toLowerCase();
    const isMinimalProfile = profile === 'minimal' || profile === 'slash_only';
    const messageContentEnabled = process.env.NORA_ENABLE_MESSAGE_CONTENT !== undefined
        ? process.env.NORA_ENABLE_MESSAGE_CONTENT === 'true'
        : !isMinimalProfile;
    const membersEnabled = process.env.NORA_ENABLE_MEMBERS !== undefined
        ? process.env.NORA_ENABLE_MEMBERS === 'true'
        : !isMinimalProfile;
    const presencesEnabled = process.env.NORA_ENABLE_PRESENCES !== undefined
        ? process.env.NORA_ENABLE_PRESENCES === 'true'
        : (!isMinimalProfile && profile !== 'standard');
    const voiceEnabled = process.env.NORA_ENABLE_VOICE !== undefined
        ? process.env.NORA_ENABLE_VOICE === 'true'
        : !isMinimalProfile;

    const intents = [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.AutoModerationExecution,
        GatewayIntentBits.AutoModerationConfiguration,
        GatewayIntentBits.GuildMessageReactions
    ];
    if (messageContentEnabled) intents.push(GatewayIntentBits.MessageContent);
    if (membersEnabled) intents.push(GatewayIntentBits.GuildMembers);
    if (presencesEnabled) intents.push(GatewayIntentBits.GuildPresences);
    if (voiceEnabled) intents.push(GatewayIntentBits.GuildVoiceStates);

    return {
        profile: isMinimalProfile ? 'minimal' : profile,
        intents,
        flags: {
            messageContent: messageContentEnabled,
            guildMembers: membersEnabled,
            guildPresences: presencesEnabled,
            guildVoiceStates: voiceEnabled
        }
    };
}

const initialIntentPosture = getIntentSecurityPosture();

const client = new Client({
    rest: {
        retries: 5,
        timeout: 30000,
        makeRequest: discordMakeRequest
    },
    intents: initialIntentPosture.intents,
    partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.User, Partials.GuildMember, Partials.ThreadMember]
});
client.intentPosture = initialIntentPosture;

client.commands = new Collection();
logger.setClient(client);

// 🛡️ Initialize Autonomous Pre-Community Safety Shield & Self-Repair Engine
try {
    const { initializeSelfRepairSystem } = require('./utils/selfRepairEngine');
    initializeSelfRepairSystem(client);
} catch (srErr) {
    console.error('[Self-Repair] Failed to initialize self-repair engine:', srErr);
}

// Execute handlers
const commandHandler = require('./handlers/commandHandler');
const eventHandler = require('./handlers/eventHandler');

commandHandler(client);
eventHandler(client);

// Sync database and login with high-stability index handling
async function runPreSyncMigrations() {
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `inviteRewards` TEXT DEFAULT '[]';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `inviteXpReward` INTEGER DEFAULT 50;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `UserLevels` ADD COLUMN `invitesCount` INTEGER DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `roleRewardsStack` TINYINT(1) DEFAULT 1;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `Applications` ADD COLUMN `autoRoleId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `Applications` ADD COLUMN `acceptMessage` TEXT NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `Applications` ADD COLUMN `denyMessage` TEXT NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `ReactionRoles` ADD COLUMN `singleSelect` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `ticketChannelId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `ticketSupportRoleId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `ticketFormInputs` TEXT NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `ticketPanelTitle` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `ticketPanelDesc` TEXT NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `ActiveTickets` ADD COLUMN `claimedByUserId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `ActiveTickets` ADD COLUMN `excludeAutoClose` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryAutoRestart` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryAutoRestartRounds` INTEGER DEFAULT 1;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `afkEnabled` TINYINT(1) DEFAULT 1;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `afkAutoNickname` TINYINT(1) DEFAULT 1;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `afkCleanMessage` TINYINT(1) DEFAULT 1;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyEmoji` VARCHAR(255) DEFAULT '✅';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `unverifiedRoleId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `removeUnverifiedRoleOnVerify` TINYINT(1) DEFAULT 1;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyEmbedTitle` VARCHAR(255) DEFAULT 'Server Verification Required';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyEmbedDesc` TEXT NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyEmbedColor` VARCHAR(255) DEFAULT '#5865F2';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyBtnLabel` VARCHAR(255) DEFAULT 'Verify Account';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyBtnEmoji` VARCHAR(255) DEFAULT '🔒';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verificationLogChannelId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `countingTopCounterRoleId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `countingFailRoleId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `countingFailThreshold` INTEGER DEFAULT 1;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardRoleRewards` TEXT DEFAULT '[]';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryAlwaysAutoStart` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `afkRoleId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `AfkUsers` ADD COLUMN `expiresAt` BIGINT NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `teamCardTextColor` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `teamCardGlowColor` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `serverCardShape` VARCHAR(255) DEFAULT 'rounded-rect';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `savedWebhooks` TEXT DEFAULT '[]';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `guessNumberChannelId` VARCHAR(255) NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `guessNumberGuessLimit` INTEGER DEFAULT 6;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `embedsVersion` VARCHAR(50) DEFAULT 'v2';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `stickyMessages` TEXT DEFAULT '[]';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `freeTrialClaimed` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `freeTrialExpiresAt` DATETIME NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `Notifications` ADD COLUMN `isTrial` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `Notifications` ADD COLUMN `cannotDismiss` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyInsiteShowHelpBtn` TINYINT(1) DEFAULT 1;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyInsiteHelpLabel` VARCHAR(255) DEFAULT 'Why In-Site?';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyInsiteHelpEmoji` VARCHAR(255) DEFAULT '❓';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `verifyInsiteHelpDesc` TEXT NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `insiteVerificationEnabled` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `teamCardShowAvailability` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `teamCardHideBio` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `teamCardHideLinks` TINYINT(1) DEFAULT 0;"); } catch (e) { }
    // Ensure User ID privacy default stays hidden for unmodified records created before default change
}

runPreSyncMigrations().then(() => {
    return sequelize.sync();
}).then(async () => {
    console.log('Nora - Database Synchronized (Leveling Indices Healthy)');

    // Safely add columns to ContentFeeds if they don't exist
    try {
        await sequelize.query("ALTER TABLE `ContentFeeds` ADD COLUMN `lastVideoId` VARCHAR(255) NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `ContentFeeds` ADD COLUMN `channelId` VARCHAR(255) NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `ContentFeeds` ADD COLUMN `isLive` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `Autoresponders` ADD COLUMN `isEmbed` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `Autoresponders` ADD COLUMN `ignoreStaffAndBots` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `Autoresponders` ADD COLUMN `ignoredChannels` TEXT DEFAULT '[]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `Autoresponders` ADD COLUMN `ignoredRoles` TEXT DEFAULT '[]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `Autoresponders` ADD COLUMN `allowedRoles` TEXT DEFAULT '[]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `teamCardUsername` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `teamCardHideBadges` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `teamCardHideUserId` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `reactionRoleNotifyDm` TINYINT(1) DEFAULT 1;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `welcomeRoleId` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    // ---- Starboard Migrations ----
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardEnabled` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardChannelId` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardThreshold` INTEGER DEFAULT 3;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardEmoji` VARCHAR(255) DEFAULT '⭐';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardWebhookEnabled` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardWebhookName` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardWebhookAvatar` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardEmbedColor` VARCHAR(255) DEFAULT '#ffac33';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardMessageTemplate` VARCHAR(255) DEFAULT '{emoji} **{count}** | {channel}';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `levelingCardBgColor` VARCHAR(255) DEFAULT '#111217';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `levelingCardAccentColor` VARCHAR(255) DEFAULT '#7c3aed';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `levelingCardBorderColor` VARCHAR(255) DEFAULT '#23252e';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `levelingCardBackgroundImage` TEXT DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `starboardIgnoredChannels` TEXT DEFAULT '[]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryEnabled` TINYINT(1) DEFAULT 1;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryChannelId` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryAllowConsecutive` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryMaxWords` INTEGER DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryMaxSentences` INTEGER DEFAULT 10;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryAutoRestart` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `oneWordStoryAutoRestartRounds` INTEGER DEFAULT 1;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `afkEnabled` TINYINT(1) DEFAULT 1;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `afkAutoNickname` TINYINT(1) DEFAULT 1;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `afkCleanMessage` TINYINT(1) DEFAULT 1;");
    } catch (e) { }
    // ---- Advanced Moderation & AutoMod Migrations ----
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `automodImmuneChannels` TEXT DEFAULT '[]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `automodInvites` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `automodLinks` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `automodCaps` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `automodZalgo` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `allowedInvites` TEXT DEFAULT '[]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `quarantineRoleId` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `modLogChannelId` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `sendModDms` TINYINT(1) DEFAULT 1;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `warnEscalationRules` TEXT DEFAULT '{\"3\":\"timeout_1h\",\"5\":\"kick\",\"7\":\"ban\"}';");
    } catch (e) { }

    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `ticketAutoArchive` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `ticketLastNumber` INTEGER DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `guessGameMin` INTEGER DEFAULT 1;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `guessGameMax` INTEGER DEFAULT 100;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `rpsMinBet` INTEGER DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `rpsMaxBet` INTEGER DEFAULT 10000;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `webhookLogFilters` TEXT DEFAULT '[\"messageDelete\",\"messageUpdate\",\"memberJoin\",\"memberLeave\",\"channelCreate\",\"channelDelete\",\"voiceJoin\",\"voiceLeave\"]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `webhookLogColor` VARCHAR(255) DEFAULT '#ff5555';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `isTerminated` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `terminationReason` TEXT DEFAULT NULL;");
    } catch (e) { }

    // ---- Giveaway Table Schema Adjustments ----
    try {
        await sequelize.query("ALTER TABLE `Giveaways` ADD COLUMN `imageUrl` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `Giveaways` ADD COLUMN `participants` TEXT DEFAULT '[]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `Giveaways` ADD COLUMN `winners` TEXT DEFAULT '[]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `selectedLogCategory` VARCHAR(255) DEFAULT 'default';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `loggingIgnoredChannels` TEXT DEFAULT '[]';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `GuildSettings` ADD COLUMN `logMessagePurges` TINYINT(1) DEFAULT 1;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `dmNotificationsEnabled` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `dmNotifLevels` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `dmNotifModeration` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `dmNotifBroadcasts` TINYINT(1) DEFAULT 0;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `displayName` VARCHAR(255) DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `showAvatarInRankCard` TINYINT(1) DEFAULT 1;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `rankCardThemeMode` VARCHAR(255) DEFAULT 'preset';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `rankCardCustomColor` VARCHAR(255) DEFAULT '#4f46e5';");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `rankCardBackgroundImage` TEXT DEFAULT NULL;");
    } catch (e) { }
    try {
        await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `tempBlacklistExpiresAt` DATETIME DEFAULT NULL;");
        try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `dashboardBgImage` TEXT DEFAULT NULL;"); } catch (e) { }
        try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `dashboardBgType` VARCHAR(255) DEFAULT 'default';"); } catch (e) { }
        try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `dashboardBgOpacity` INTEGER DEFAULT 35;"); } catch (e) { }
        try { await sequelize.query("ALTER TABLE `UserPrefs` ADD COLUMN `dashboardBgBlur` INTEGER DEFAULT 8;"); } catch (e) { }
    } catch (e) { }
    try { await sequelize.query("ALTER TABLE `Reminders` ADD COLUMN `taskType` VARCHAR(64) DEFAULT 'reminder';"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `Reminders` ADD COLUMN `guildId` VARCHAR(64) DEFAULT NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `Reminders` ADD COLUMN `actionType` VARCHAR(128) DEFAULT NULL;"); } catch (e) { }
    try { await sequelize.query("ALTER TABLE `Reminders` ADD COLUMN `actionPayload` TEXT DEFAULT NULL;"); } catch (e) { }


    // 🛡️ Nora System Persistence (System Backup) - V17.2
    const { systemBackup } = require('./utils/persistence');
    systemBackup();

    // Start autonomous systems
    require('./utils/presence').startPresence();
    require('./utils/voiceTracker').start(client);
    require('./utils/giveawayManager').startGiveawayManager(client);
    require('./utils/tempBanManager').startTempBanManager(client);
    require('./utils/tempRoleManager').startTempRoleManager(client);
    require('./utils/socialScraper').init(client);

    // Final check for token stability
    if (process.env.DISCORD_BOT_DISABLED === 'true' || process.env.WEB_ONLY === 'true') {
        console.log('🛑 [Nora Discord Bot] Bot login suppressed (WEB_ONLY / DISCORD_BOT_DISABLED mode active). Discord bot remains OFFLINE.');
    } else {
        const cleanToken = (process.env.TOKEN || '').trim().replace(/^["']|["']$/g, '');
        console.log('[Token Debug] Attempting client.login with sanitized token...');
        client.login(cleanToken);
    }
}).catch(err => {
    console.error('Nora - Database Connection Failure:', err);
});

// ─────────────────────────────────────────────────────────────────────────────
// Attach OS Signal Interceptors (flush offline status & Dev Incident ID synchronously before exit)
function flushOfflineStateOnSignal(signal) {
    try {
        if (typeof global.__noraFlushStatusOnShutdown === 'function') {
            global.__noraFlushStatusOnShutdown(signal);
        } else {
            const { markTelemetryOffline } = require('./utils/telemetrySnapshot');
            markTelemetryOffline({ reason: `Process received ${signal} shutdown signal.` });
        }
    } catch (_) { }
    process.exit(0);
}
process.on('SIGINT', () => flushOfflineStateOnSignal('SIGINT'));
process.on('SIGTERM', () => flushOfflineStateOnSignal('SIGTERM'));

// Global Error Handling & Automatic Owner Telemetry (1214048435632603137)
const OWNER_ERROR_REPORT_ID = '1214048435632603137';
const _ownerErrorCooldown = new Map();
const _ownerErrorTimestamps = [];

function redactErrorReportText(val, maxLen = 900) {
    return String(val ?? '')
        .replace(/([a-zA-Z0-9_-]{24,}\.[a-zA-Z0-9_-]{6,}\.[a-zA-Z0-9_-]{27,}|Bearer\s+[A-Za-z0-9._~+/-]+=*|nora_sess_[A-Za-z0-9_-]+|nora_pair_[A-Za-z0-9_-]+)/gi, '[REDACTED_SECRET]')
        .replace(/#(?:token_type|access_token)=[^\s)]*/gi, '#[REDACTED]')
        .replace(/[\r\n\t]+/g, '\n')
        .trim()
        .slice(0, maxLen);
}

function generateOwnerErrorCode(prefix = 'ERR') {
    const t = Date.now().toString(36).toUpperCase().slice(-5);
    const r = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4).padEnd(4, 'X');
    return `${prefix}-${t}-${r}`;
}

async function reportErrorToOwner(info = {}) {
    try {
        const errorCode = String(info.errorCode || generateOwnerErrorCode('ERR')).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) || generateOwnerErrorCode('ERR');
        const source = redactErrorReportText(info.source || 'Backend', 80);
        const title = redactErrorReportText(info.title || 'Application Error', 120);
        const message = redactErrorReportText(info.message || 'An unexpected error occurred.', 900);
        const details = redactErrorReportText(info.details || info.stack || '', 900);
        const route = redactErrorReportText(info.route || info.url || '', 240);
        const guildId = String(info.guildId || '').replace(/[^0-9]/g, '').slice(0, 22);
        const userId = String(info.userId || '').replace(/[^0-9]/g, '').slice(0, 22);

        const now = Date.now();
        const fingerprint = `${source}:${message.slice(0, 120)}:${route.slice(0, 80)}`;
        const lastSent = _ownerErrorCooldown.get(fingerprint);
        if (lastSent && now - lastSent < 60 * 1000) {
            return { ok: true, deduplicated: true, errorCode };
        }
        while (_ownerErrorTimestamps.length && now - _ownerErrorTimestamps[0] > 5 * 60 * 1000) {
            _ownerErrorTimestamps.shift();
        }
        if (_ownerErrorTimestamps.length >= 25) {
            return { ok: true, throttled: true, errorCode };
        }
        _ownerErrorCooldown.set(fingerprint, now);
        _ownerErrorTimestamps.push(now);
        if (_ownerErrorCooldown.size > 500) {
            const firstKey = _ownerErrorCooldown.keys().next().value;
            if (firstKey) _ownerErrorCooldown.delete(firstKey);
        }

        try {
            const Notification = require('./database/models/Notification');
            if (Notification) {
                await Notification.create({
                    userId: OWNER_ERROR_REPORT_ID,
                    title: `[${errorCode}] ${title}`,
                    content: message + (details ? `\n\nDetails: ${details.slice(0, 400)}` : ''),
                    type: 'error',
                    metadata: JSON.stringify({
                        errorCode,
                        source,
                        route,
                        guildId: guildId || null,
                        reporterUserId: userId || null,
                        details: details.slice(0, 600),
                        reportedAt: new Date().toISOString()
                    })
                }).catch(() => { });
            }
        } catch (_) { }

        const botClient = global.__noraDiscordClient || (typeof client !== 'undefined' ? client : null);
        if (!info.skipDiscordDm && botClient && botClient.users && typeof botClient.isReady === 'function' && botClient.isReady()) {
            const ownerUser = await botClient.users.fetch(OWNER_ERROR_REPORT_ID).catch(() => null);
            if (ownerUser) {
                const { EmbedBuilder: DiscordEmbedBuilder } = require('discord.js');
                const embed = new DiscordEmbedBuilder()
                    .setTitle(`🚨 Nora Error Report • ${errorCode}`)
                    .setColor(0xEF4444)
                    .setDescription(`**${title}**\n\`\`\`\n${message.slice(0, 750)}\n\`\`\``)
                    .addFields(
                        { name: 'Source', value: source || 'Unknown', inline: true },
                        { name: 'Error Code', value: `\`${errorCode}\``, inline: true },
                        { name: 'Context', value: [route ? `Route: ${route}` : '', guildId ? `Guild: ${guildId}` : '', userId ? `User: <@${userId}> (${userId})` : ''].filter(Boolean).join('\n') || 'N/A', inline: false }
                    )
                    .setTimestamp();
                if (details && details !== message) {
                    embed.addFields({ name: 'Trace / Details', value: `\`\`\`\n${details.slice(0, 700)}\n\`\`\``, inline: false });
                }
                await ownerUser.send({ embeds: [embed] }).catch(() => { });
            }
        }
        return { ok: true, errorCode };
    } catch (_) {
        return { ok: false };
    }
}

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    const err = reason instanceof Error ? reason : new Error(String(reason || 'Unhandled Rejection'));
    logger.error('Unhandled Rejection', err);
    reportErrorToOwner({
        source: 'Process unhandledRejection',
        title: 'Backend Unhandled Rejection',
        message: err.message || String(reason || 'Unhandled Rejection'),
        details: err.stack || ''
    }).catch(() => { });
});

process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    const err = error instanceof Error ? error : new Error(String(error || 'Uncaught Exception'));
    logger.error('Uncaught Exception', err);
    reportErrorToOwner({
        source: 'Process uncaughtException',
        title: 'Backend Uncaught Exception',
        message: err.message || String(error || 'Uncaught Exception'),
        details: err.stack || ''
    }).catch(() => { });
});

const express = require('express');
const fetch = require('node-fetch');
const app = express();
const PORT = process.env.PORT || 3000;
const { EmbedBuilder } = require('discord.js');
const noraLeveling = require('./utils/noraLeveling');
const GuildSettings = require('./database/models/GuildSettings');
// RobloxVerify loaded

const NORA_SERVER_ID = '1351304498185900184';

// Enable trust proxy for correct IP identification behind Cloudflare
app.set('trust proxy', true);

// Conceal technology stack
app.disable('x-powered-by');

// ─────────────────────────────────────────────────────────────────────────────
// 🌐 STRICT CORS ORIGIN VALIDATOR — Secure Cross-Origin Resource Sharing
// ─────────────────────────────────────────────────────────────────────────────
const ALLOWED_ORIGIN_PATTERNS = [
    /^https:\/\/vaztinix\.github\.io$/,
    /^https:\/\/vaztinix\.dev$/,
    /^https:\/\/[a-zA-Z0-9-]+\.vaztinix\.dev$/,
    /^https:\/\/nora-studio\.pages\.dev$/,
    /^https:\/\/nora-bot\.pages\.dev$/,
    /^https:\/\/norastudio\.net$/,
    /^https:\/\/[a-zA-Z0-9-]+\.norastudio\.net$/,
    /^http:\/\/localhost(:\d+)?$/,
    /^http:\/\/127\.0\.0\.1(:\d+)?$/
];

function isAllowedOrigin(origin) {
    if (!origin || typeof origin !== 'string') return false;
    const trimmed = origin.trim();
    if (trimmed === 'null' || trimmed === '*' || trimmed.startsWith('data:')) return false;
    return ALLOWED_ORIGIN_PATTERNS.some(pattern => pattern.test(trimmed));
}

// Universal CORS Middleware — Explicit origin whitelisting without insecure wildcards
app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && isAllowedOrigin(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS, HEAD');
    const requestHeaders = req.headers['access-control-request-headers'] || 'Content-Type, Authorization, X-Requested-With, Accept, Origin, Cache-Control, Pragma, X-Real-IP, CF-Connecting-IP';
    res.setHeader('Access-Control-Allow-Headers', requestHeaders);
    res.setHeader('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }
    next();
});

// ─────────────────────────────────────────────────────────────────────────────
// 🔒 HOST HEADER WHITELIST — Block requests targeting wrong/raw-IP hosts
// ─────────────────────────────────────────────────────────────────────────────
const ALLOWED_HOSTS = [
    /^(.*\.)?vaztinix\.dev(:\d+)?$/i,
    /^(.*\.)?norabotid\.xyz(:\d+)?$/i,
    /^(.*\.)?pages\.dev(:\d+)?$/i,
    /^localhost(:\d+)?$/i,
    /^127\.0\.0\.1(:\d+)?$/i,
    /^192\.168\.\d+\.\d+(:\d+)?$/,
    /^10\.\d+\.\d+\.\d+(:\d+)?$/,
    /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+(:\d+)?$/
];

// ── EARLY DIAGNOSTIC LOGGER (before all security middleware) ──────────────────
// Logs every single request that reaches the server so we can debug mobile issues

// 🛡️ ANTI-MALWARE & MALICIOUS CRAWLER DEFENSE MIDDLEWARE
const MALICIOUS_CRAWLER_UA_REGEX = /(sqlmap|nikto|zgrab|nmap|masscan|dirbuster|wpscan|gobuster|censys|bytespider|python-urllib|libwww-perl|gavel-scanner)/i;
const PATTERN_EXPLOIT_REGEX = /(\.\.[\/\\]|union\s+select|drop\s+table|information_schema|<script\b|exec\s*\(|eval\s*\(|base64_decode)/i;

app.use((req, res, next) => {
    const ua = req.headers['user-agent'] || '';
    const rawUrl = req.originalUrl || req.url || '';

    if (MALICIOUS_CRAWLER_UA_REGEX.test(ua)) {
        console.warn(`[SECURITY BLOCKED] Malicious crawler detected: User-Agent="${ua}" IP=${req.ip} URL=${rawUrl}`);
        return res.status(403).json({ error: 'Access Denied: Unsafe crawler signature detected.', status: 403 });
    }

    if (PATTERN_EXPLOIT_REGEX.test(rawUrl)) {
        console.warn(`[SECURITY BLOCKED] Exploit pattern detected in URL: IP=${req.ip} URL=${rawUrl}`);
        return res.status(403).json({ error: 'Access Denied: Malicious request pattern blocked.', status: 403 });
    }

    if (req.body && typeof req.body === 'object') {
        const bodyStr = JSON.stringify(req.body);
        if (PATTERN_EXPLOIT_REGEX.test(bodyStr)) {
            console.warn(`[SECURITY BLOCKED] Exploit pattern detected in payload body: IP=${req.ip} URL=${rawUrl}`);
            return res.status(403).json({ error: 'Access Denied: Unsafe payload detected.', status: 403 });
        }
    }

    next();
});


app.use((req, res, next) => {
    const cfIp = req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || 'unknown';
    const host = req.headers.host || 'no-host';
    const origin = req.headers.origin || '-';
    console.log('[INCOMING] %s %s | host=%s | cf-ip=%s | origin=%s | ua=%s', String(req.method || ''), String(req.path || ''), String(host), String(cfIp), String(origin), (req.headers['user-agent'] || '').slice(0, 80));
    next();
});

app.use((req, res, next) => {
    // Host header pass-through to ensure all mobile devices, local IPs, and tunnels connect smoothly
    next();
});

// ─────────────────────────────────────────────────────────────────────────────
// 🚫 SCANNER USER-AGENT BLOCK — Drop known vulnerability scanner bots
// ─────────────────────────────────────────────────────────────────────────────
const BLOCKED_USER_AGENTS = [
    /nikto/i, /sqlmap/i, /nmap/i, /masscan/i, /zgrab/i,
    /gobuster/i, /dirbuster/i, /dirb/i, /feroxbuster/i,
    /shodan/i, /censys/i, /binaryedge/i, /internetdb/i,
    /nuclei/i, /wfuzz/i, /hydra/i, /burpsuite/i,
    /acunetix/i, /nessus/i, /openvas/i
];

app.use((req, res, next) => {
    const ua = req.headers['user-agent'] || '';
    const isScannerUA = BLOCKED_USER_AGENTS.some(pattern => pattern.test(ua));
    if (isScannerUA) {
        console.warn(`[UA_BLOCK] Blocked scanner user-agent from IP ${req.ip}: ${ua.slice(0, 80)}`);
        return res.status(403).end();
    }
    next();
});

// ─────────────────────────────────────────────────────────────────────────────
// 🔥 MALICIOUS PATH SCANNER BLOCK FIREWALL
// ─────────────────────────────────────────────────────────────────────────────
const BLOCKED_SCANNER_PATTERNS = [
    /\.php$/i, /\.aspx?$/i, /\.jsp$/i,
    /wp-admin/i, /wp-login/i, /xmlrpc/i,
    /\.env/i, /\.git\//i, /\.git$/i,
    /phpmyadmin/i, /\/pma\//i, /setup\.cgi/i,
    /web\.config/i, /appsettings\.json/i,
    /db\.sqlite/i, /sqlite3/i,
    /config\.(json|js|yml|ini)/i,
    /\/cgi-bin\//i, /\.bak$/i, /\.old$/i,
    /\/etc\/passwd/i, /\/proc\//i,
    /\/admin\/config/i, /\/shell/i
];

app.use((req, res, next) => {
    const url = req.path;
    const isMalicious = BLOCKED_SCANNER_PATTERNS.some(pattern => pattern.test(url));
    if (isMalicious) {
        console.warn(`[FIREWALL_BLOCK] Blocked malicious scanner request from IP ${req.ip} to: ${url}`);
        return res.status(404).end();
    }
    next();
});

// ─────────────────────────────────────────────────────────────────────────────
// 🚨 FAIL2BAN — Dynamic 404 IP banning for aggressive scanners
// Uses CF-Connecting-IP when behind Cloudflare so we ban the real visitor IP,
// not a shared Cloudflare edge node (which would block ALL users on that edge).
// ─────────────────────────────────────────────────────────────────────────────
const fail2banMap = new Map(); // ip -> { count, firstSeen, bannedUntil }
const FAIL2BAN_MAX_404S = 40;         // 40 consecutive 404s on actual sensitive routes
const FAIL2BAN_WINDOW_MS = 60000;    // ...within 60 seconds...
const FAIL2BAN_BAN_DURATION_MS = 15 * 60 * 1000; // ...triggers a 15 minute ban

// Resolve the real visitor IP — prefer CF-Connecting-IP over req.ip

const isLoopbackIP = (req) => {
    const ip = getRealIP(req);
    return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost' || ip === '::ffff:127.0.0.1';
};

const getRealIP = (req) => {
    return req.headers['cf-connecting-ip'] ||
        req.headers['x-real-ip'] ||
        (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
        req.ip ||
        'unknown';
};

// Clean up expired Fail2ban records every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [ip, data] of fail2banMap.entries()) {
        if (data.bannedUntil && now > data.bannedUntil) {
            fail2banMap.delete(ip);
        } else if (!data.bannedUntil && now - data.firstSeen > FAIL2BAN_WINDOW_MS * 2) {
            fail2banMap.delete(ip);
        }
    }
}, 5 * 60 * 1000);

// Middleware: block banned IPs instantly — respond with 429 so Cloudflare can relay it
app.use((req, res, next) => {
    if (typeof isLoopbackIP === 'function' && isLoopbackIP(req)) return next();
    const ip = getRealIP(req);
    const entry = fail2banMap.get(ip);
    if (entry && entry.bannedUntil && Date.now() < entry.bannedUntil) {
        return res.status(429).end();
    }
    next();
});

// Database IP Ban Check Middleware
app.use(async (req, res, next) => {
    if (typeof isLoopbackIP === 'function' && isLoopbackIP(req)) {
        return next();
    }
    const ip = getRealIP(req);
    if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost' || ip === '::ffff:127.0.0.1') {
        return next();
    }
    try {
        const IpBan = require('./database/models/IpBan');
        const isBanned = await IpBan.findByPk(ip);
        if (isBanned) {
            console.warn(`[IP_BLOCK] Banned IP address blocked: ${ip}`);
            return res.status(403).json({
                error: 'IP_BANNED',
                message: 'This IP address has been permanently or temporarily banned due to association with a restricted account.'
            });
        }
    } catch (e) {
        console.error('Error in IP ban middleware:', e);
    }
    next();
});

// Helper to record a 404 hit for Fail2ban (called inside the 404 handler)
const recordFail2ban404 = (ip, reqPath = '') => {
    // Never ban localhost or loopback
    if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost' || ip === '::ffff:127.0.0.1') return;

    // Never ban for missing media, icons, stylesheets, scripts, or sourcemaps
    if (reqPath && reqPath.match(/\.(png|jpe?g|gif|webp|svg|ico|css|js|map|woff2?|ttf|eot)$/i)) {
        return;
    }

    const now = Date.now();
    const entry = fail2banMap.get(ip) || { count: 0, firstSeen: now, bannedUntil: null };

    // Reset window if expired
    if (now - entry.firstSeen > FAIL2BAN_WINDOW_MS) {
        entry.count = 0;
        entry.firstSeen = now;
        entry.bannedUntil = null;
    }

    entry.count++;
    if (entry.count >= FAIL2BAN_MAX_404S) {
        entry.bannedUntil = now + FAIL2BAN_BAN_DURATION_MS;
        console.warn(`[FAIL2BAN] IP ${ip} banned for 15 minutes after ${entry.count} consecutive 404 hits on non-asset routes.`);
    }
    fail2banMap.set(ip, entry);
};

// ─────────────────────────────────────────────────────────────────────────────
// 🛡️ SECURE HTTP HEADERS + CSP + ANTI-TRACKING
// ─────────────────────────────────────────────────────────────────────────────
app.use((req, res, next) => {
    const reqHost = String(req.headers.host || '').toLowerCase();
    const isHttps = req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https' || /\.?vaztinix\.dev$/i.test(reqHost.split(':')[0]);
    if (isHttps) {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(), interest-cohort=(), browsing-topics=(), attribution-reporting=(), run-ad-auction=(), join-ad-group=(), private-aggregation=()');
    // Enforcing Content Security Policy + Frame Protection — applied to HTML page responses
    if (!req.path.startsWith('/api/')) {
        const isArcadeEmbed = /^\/(arcade|games|game|play)(\.html)?$/i.test(req.path);
        const isSensitiveWorkspace = /^\/(dashboard|owner|billing|team|verify|tester|offline)(\.html)?$/i.test(req.path);
        if (!isArcadeEmbed) {
            res.setHeader('X-Frame-Options', isSensitiveWorkspace ? 'DENY' : 'SAMEORIGIN');
        }
        const frameAncestorsDirective = isArcadeEmbed
            ? "frame-ancestors 'self' https://*.discordsays.com https://discord.com https://*.discord.com https://*.discord.gg; "
            : (isSensitiveWorkspace ? "frame-ancestors 'none'; " : "frame-ancestors 'self'; ");
        res.setHeader('Content-Security-Policy',
            "default-src 'self' https://discord.com https://cdn.discordapp.com https://*.discordsays.com; " +
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; " +
            "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; " +
            "img-src 'self' data: blob: https: http:; " +
            "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://static.cloudflareinsights.com; " +
            "connect-src 'self' https://discord.com https://cdn.discordapp.com https://*.discordsays.com https://api.vaztinix.dev https://vaztinix.dev https://*.vaztinix.dev http://localhost:3000 http://127.0.0.1:3000 https://users.roblox.com https://presence.roblox.com https://thumbnails.roblox.com https://api.klipy.com https://*.klipy.com https://tenor.googleapis.com https://api.giphy.com https://cloudflareinsights.com; " +
            frameAncestorsDirective +
            "frame-src 'none'; " +
            "object-src 'none'; " +
            "base-uri 'self';"
        );
    }
    next();
});

// Payload size limit to prevent memory exhaustion/large body attacks (increased to 10mb for base64 image uploads)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// In-Memory IP Rate Limiter
const ipRequests = new Map();
const RATE_LIMIT_WINDOW_MS = 10000; // 10 seconds
const MAX_REQUESTS_PER_WINDOW = 350; // 350 requests per 10 seconds for smooth dashboard polling & tab switching

setInterval(() => {
    const now = Date.now();
    for (const [ip, timestamps] of ipRequests.entries()) {
        const activeTimestamps = timestamps.filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);
        if (activeTimestamps.length === 0) {
            ipRequests.delete(ip);
        } else {
            ipRequests.set(ip, activeTimestamps);
        }
    }
}, 60000);

const rateLimit = require('express-rate-limit');

const globalApiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 3000, // 3000 requests per 15 mins for smooth dashboard polling
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests from this IP. Please try again later.' },
    keyGenerator: (req) => getRealIP(req),
    skip: (req) => req.method === 'OPTIONS' || (typeof isLoopbackIP === 'function' && isLoopbackIP(req)) || req.path === '/health' || req.path === '/api/health' || (typeof isLoopbackIP === 'function' && isLoopbackIP(req))
});

const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 2000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please wait 15 minutes.' },
    keyGenerator: (req) => getRealIP(req),
    skip: (req) => req.method === 'OPTIONS' || (typeof isLoopbackIP === 'function' && isLoopbackIP(req))
});

app.use('/api/', globalApiRateLimiter);
app.use(['/api/user/me', '/api/auth/pair', '/api/auth/invalidate', '/api/owner/'], authRateLimiter);

const ipRateLimiter = (req, res, next) => {
    if (req.method === 'OPTIONS' || req.path === '/health' || req.path === '/api/health' || (typeof isLoopbackIP === 'function' && isLoopbackIP(req))) return next();
    const ip = getRealIP(req); // Use real visitor IP, not Cloudflare edge node IP
    const now = Date.now();

    if (!ipRequests.has(ip)) {
        ipRequests.set(ip, []);
    }

    const timestamps = ipRequests.get(ip);
    const activeTimestamps = timestamps.filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);

    if (activeTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
        console.warn(`[API_RATE_LIMIT] IP ${ip} exceeded rate limit. Active requests: ${activeTimestamps.length}`);
        return res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }

    activeTimestamps.push(now);
    ipRequests.set(ip, activeTimestamps);
    next();
};

app.use((req, res, next) => {
    if (req.method === 'OPTIONS' || req.path === '/health' || req.path === '/api/health') return next();
    ipRateLimiter(req, res, next);
});

// 📱 Mobile/Secondary Device Pairing memory store
const pairingCodes = new Map();
setInterval(() => {
    const now = Date.now();
    for (const [code, data] of pairingCodes.entries()) {
        if (now > data.expiresAt) {
            pairingCodes.delete(code);
        }
    }
}, 60000);

// 🖥️ Device Pairings registry: userId -> { primary, secondary, pairedAt }
const devicePairings = new Map();

/**
 * Parse a User-Agent string into a friendly device/browser name.
 * @param {string} ua - raw User-Agent header
 * @returns {string} friendly name
 */
function parseDeviceName(ua) {
    if (!ua) return 'Unknown Device';
    // OS detection
    let os = 'Unknown OS';
    if (/iPhone/i.test(ua)) os = 'iPhone';
    else if (/iPad/i.test(ua)) os = 'iPad';
    else if (/Android/i.test(ua)) {
        const m = ua.match(/Android ([\d.]+)/);
        os = m ? `Android ${m[1]}` : 'Android';
    }
    else if (/Windows NT 10/i.test(ua)) os = 'Windows 11/10';
    else if (/Windows NT 6\.3/i.test(ua)) os = 'Windows 8.1';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X/i.test(ua)) {
        const m = ua.match(/Mac OS X ([\d_]+)/);
        os = m ? `macOS ${m[1].replace(/_/g, '.')}` : 'macOS';
    }
    else if (/Linux/i.test(ua)) os = 'Linux';
    // Browser detection
    let browser = '';
    if (/Edg\//i.test(ua)) {
        const m = ua.match(/Edg\/([\d.]+)/);
        browser = m ? `Edge ${m[1].split('.')[0]}` : 'Edge';
    } else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) {
        browser = 'Opera';
    } else if (/Chrome\/([\d.]+)/i.test(ua)) {
        const m = ua.match(/Chrome\/([\d.]+)/);
        browser = m ? `Chrome ${m[1].split('.')[0]}` : 'Chrome';
    } else if (/Firefox\/([\d.]+)/i.test(ua)) {
        const m = ua.match(/Firefox\/([\d.]+)/);
        browser = m ? `Firefox ${m[1].split('.')[0]}` : 'Firefox';
    } else if (/Safari\/([\d.]+)/i.test(ua)) {
        browser = 'Safari';
    }
    if (browser) return `${browser} on ${os}`;
    return os;
}


// Attach client to request
app.use((req, res, next) => {
    req.client = client;
    next();
});

// Request logger — helps diagnose mobile/remote connection issues
app.use((req, res, next) => {
    const realIp = getRealIP(req);
    const host = req.headers.host || '';
    console.log('[REQUEST] %s %s | Host: %s | IP: %s | UA: %s', String(req.method || ''), String(req.path || ''), String(host), String(realIp), (req.headers['user-agent'] || '').slice(0, 60));
    next();
});

// Serve dashboard.html dynamically — inject the correct API base URL from config
// This is the ONLY reliable way to ensure every device on any network gets the right URL.
// No hostname guessing, no localStorage dependency — the server tells the client.
const DEFAULT_PROD_API_BASE = (process.env.API_BASE_URL || 'https://api.vaztinix.dev').replace(/\/$/, '');
console.log(`[Config] Dashboard default production API base URL: ${DEFAULT_PROD_API_BASE}`);

function getApiBaseForReq(req) {
    const rawHost = (req && req.headers && req.headers.host) ? req.headers.host : '';
    const host = rawHost.split(':')[0].toLowerCase();
    // If request was made to localhost, 127.0.0.1, or local network, client must talk to this local server!
    if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.') || host.startsWith('172.') || host.endsWith('.local')) {
        const proto = req.protocol || (req.connection && req.connection.encrypted ? 'https' : 'http');
        return `${proto}://${rawHost}`;
    }
    return DEFAULT_PROD_API_BASE;
}

function getResolvedClientId() {
    let cid = process.env.CLIENT_ID;
    if (!cid && process.env.TOKEN) {
        try {
            const parts = process.env.TOKEN.split('.');
            if (parts[0]) {
                cid = Buffer.from(parts[0], 'base64').toString('utf8');
            }
        } catch (e) {
            console.error('Failed to parse client ID from token:', e);
        }
    }
    if (!cid && client && client.user) {
        cid = client.user.id;
    }
    return cid || '1375943730951098549';
}

function serveDashboard(req, res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const webPath = path.join(__dirname, 'web/dashboard.html');
    const distPath = path.join(__dirname, '../dist/dashboard.html');
    const filePath = fs.existsSync(webPath) ? webPath : distPath;

    try {
        let html = fs.readFileSync(filePath, 'utf8');
        // Inject the canonical API URL as the very first script — before any other JS runs
        const apiBase = getApiBaseForReq(req);
        const clientId = getResolvedClientId();
        const injection = `\n<script>window.__NORA_API_BASE_URL__ = '${apiBase}'; window.__NORA_CLIENT_ID__ = '${clientId}';</script>\n`;
        html = html.replace('</head>', injection + '</head>');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
    } catch (err) {
        console.error('[Dashboard] Failed to serve dashboard.html:', err.message);
        res.status(500).send('Dashboard unavailable.');
    }
}

app.get(['/dashboard', '/dashboard.html'], ipRateLimiter, serveDashboard);

function serveVerify(req, res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const distPath = path.join(__dirname, '../dist/verify.html');
    const webPath = path.join(__dirname, 'web/verify.html');
    const filePath = fs.existsSync(distPath) ? distPath : webPath;

    try {
        let html = fs.readFileSync(filePath, 'utf8');
        const apiBase = getApiBaseForReq(req);
        const clientId = getResolvedClientId();
        const injection = `\n<script>window.__NORA_API_BASE_URL__ = '${apiBase}'; window.__NORA_CLIENT_ID__ = '${clientId}';</script>\n`;
        html = html.replace('</head>', injection + '</head>');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
    } catch (err) {
        console.error('[Verify] Failed to serve verify.html:', err.message);
        res.status(500).send('Verify portal unavailable.');
    }
}

app.get('/verify', ipRateLimiter, serveVerify);

function serveSecurityVerify(req, res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const distPath = path.join(__dirname, '../dist/security-verify.html');
    const webPath = path.join(__dirname, 'web/security-verify.html');
    const filePath = fs.existsSync(distPath) ? distPath : webPath;

    try {
        let html = fs.readFileSync(filePath, 'utf8');
        const apiBase = getApiBaseForReq(req);
        const clientId = getResolvedClientId();
        const injection = `\n<script>window.__NORA_API_BASE_URL__ = '${apiBase}'; window.__NORA_CLIENT_ID__ = '${clientId}';</script>\n`;
        html = html.replace('</head>', injection + '</head>');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
    } catch (err) {
        console.error('[Security Verify] Failed to serve security-verify.html:', err.message);
        res.status(500).send('Security verification portal unavailable.');
    }
}

app.get(['/verify/security', '/verify/security/:serverSlug', '/security-verify', '/security-verify.html'], ipRateLimiter, serveSecurityVerify);

function serveOwner(req, res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const distPath = path.join(__dirname, '../dist/owner.html');
    const webPath = path.join(__dirname, 'web/owner.html');
    const filePath = fs.existsSync(distPath) ? distPath : webPath;

    try {
        let html = fs.readFileSync(filePath, 'utf8');
        const apiBase = getApiBaseForReq(req);
        const clientId = getResolvedClientId();
        const injection = `\n<script>window.__NORA_API_BASE_URL__ = '${apiBase}'; window.__NORA_CLIENT_ID__ = '${clientId}';</script>\n`;
        html = html.replace('</head>', injection + '</head>');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
    } catch (err) {
        console.error('[Owner] Failed to serve owner.html:', err.message);
        res.status(500).send('Owner desk unavailable.');
    }
}

app.get(['/owner', '/owner.html'], ipRateLimiter, serveOwner);

app.get(['/favicon.ico', '/nora.png', '/logo.png', '/apple-touch-icon.png'], ipRateLimiter, (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    const webPath = path.join(__dirname, 'web/nora.png');
    const distPath = path.join(__dirname, '../dist/nora.png');
    const filePath = fs.existsSync(webPath) ? webPath : (fs.existsSync(distPath) ? distPath : null);
    if (filePath) {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(filePath);
    }
    if (client?.user?.displayAvatarURL) {
        return res.redirect(client.user.displayAvatarURL({ extension: 'png', size: 256 }));
    }
    res.status(404).send('Logo not found');
});

app.get(['/me', '/me.html'], ipRateLimiter, (req, res) => {
    res.redirect(301, '/team');
});

app.get(['/team', '/team.html'], ipRateLimiter, (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const p = fs.existsSync(path.join(__dirname, 'web/team.html')) ? path.join(__dirname, 'web/team.html') : path.join(__dirname, '../dist/team.html');
    res.sendFile(p);
});

app.get(['/docs', '/docs.html'], ipRateLimiter, (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const p = fs.existsSync(path.join(__dirname, 'web/docs.html')) ? path.join(__dirname, 'web/docs.html') : path.join(__dirname, '../dist/docs.html');
    res.sendFile(p);
});

app.get(['/legal', '/legal.html'], ipRateLimiter, (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const p = fs.existsSync(path.join(__dirname, 'web/legal.html')) ? path.join(__dirname, 'web/legal.html') : path.join(__dirname, '../dist/legal.html');
    res.sendFile(p);
});

app.get(['/hub', '/hub.html'], ipRateLimiter, (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const p = fs.existsSync(path.join(__dirname, 'web/hub.html')) ? path.join(__dirname, 'web/hub.html') : path.join(__dirname, '../dist/hub.html');
    res.sendFile(p);
});

app.get(['/idtk', '/idtk.html'], ipRateLimiter, (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const p = fs.existsSync(path.join(__dirname, 'web/idtk.html')) ? path.join(__dirname, 'web/idtk.html') : path.join(__dirname, '../dist/idtk.html');
    res.sendFile(p);
});

app.get(['/kite/showcase', '/kite/showcase.html', '/kite/showcase/'], ipRateLimiter, (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const webPath = path.join(__dirname, 'web/kite/showcase.html');
    const distPath = path.join(__dirname, '../dist/kite/showcase.html');
    const p = fs.existsSync(webPath) ? webPath : distPath;
    if (fs.existsSync(p)) {
        res.sendFile(p);
    } else {
        res.status(404).send('Showcase page not found.');
    }
});


app.get('/api/premium/pricing', ipRateLimiter, (req, res) => {
    const { getLocalizedStudioProPricing, DISCORD_LOCAL_PRICE_TABLE } = require('./utils/premiumManager');
    const locale = String(req.query.locale || req.headers['accept-language'] || 'en-US');
    const pricing = getLocalizedStudioProPricing(locale);
    res.json({
        success: true,
        pricing,
        supportedTiers: DISCORD_LOCAL_PRICE_TABLE,
        storeLinks: {
            storeUrl: 'https://discord.com/application-directory/1375943730951098549/store',
            skuStoreUrl: 'https://discord.com/application-directory/1375943730951098549/store/1490857354609168534',
            manageSubscriptionsUrl: 'https://discord.com/settings/subscriptions'
        }
    });
});

app.get(['/api/billing/overview', '/api/user/billing'], ipRateLimiter, async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
        return res.status(401).json({ error: 'Unauthorized: Missing Discord bearer token.' });
    }
    try {
        const user = await getDiscordUser(token);
        const UserPrefs = require('./database/models/UserPrefs');
        const GuildSettings = require('./database/models/GuildSettings');
        const premiumManager = require('./utils/premiumManager');
        await premiumManager.ensurePremiumCacheWarm();

        const prefs = await UserPrefs.findOne({ where: { userId: user.id } }).catch(() => null);
        const now = Date.now();
        const isOwner = premiumManager.APP_OWNER_IDS.includes(String(user.id));
        const activePaidMs = prefs?.paidExpiresAt ? (new Date(prefs.paidExpiresAt).getTime() + Number(prefs.expandedTimeMs || 0)) : 0;
        const hasPaidSub = activePaidMs > now;
        const hasPermanentGrant = Boolean(prefs && (prefs.isManualPremium || prefs.isPremium));
        const isPreHiatusUser = Boolean(prefs && premiumManager.isPreHiatusTimestamp(prefs.createdAt));
        const userHasPro = Boolean(isOwner || hasPermanentGrant || hasPaidSub || premiumManager.isUserPremium(user.id));

        let planLabel = 'Standard Free';
        let planDetail = 'Upgrade anytime inside Discord via Nora\'s Store.';
        if (isOwner) {
            planLabel = 'Founder / System Unlimited';
            planDetail = 'Full platform access enabled.';
        } else if (hasPaidSub) {
            planLabel = 'Studio Pro (Discord Store)';
            planDetail = 'Active monthly Discord App Directory subscription.';
        } else if (hasPermanentGrant && isPreHiatusUser) {
            planLabel = 'Pre-Hiatus Permanent Pro';
            planDetail = 'Permanent free Studio Pro granted in appreciation for pre-hiatus support.';
        } else if (hasPermanentGrant) {
            planLabel = 'Owner Granted Studio Pro';
            planDetail = 'Permanent free Studio Pro granted by Bot Owner.';
        }

        const { getCachedUserGuilds } = require('./api/middleware/auth');
        const rawGuilds = await getCachedUserGuilds(token).catch(() => []);
        const manageable = Array.isArray(rawGuilds) ? rawGuilds.filter(g => {
            if (g.owner) return true;
            try {
                const p = BigInt(g.permissions || '0');
                return (p & 0x8n) === 0x8n || (p & 0x20n) === 0x20n;
            } catch (_) { return false; }
        }) : [];

        const guildIds = manageable.map(g => g.id);
        const allSettings = guildIds.length
            ? await GuildSettings.findAll({ where: { guildId: guildIds } }).catch(() => [])
            : [];
        const settingsMap = new Map(allSettings.map(s => [String(s.guildId), s]));

        const guilds = [];
        for (const g of manageable) {
            const liveGuild = client?.guilds?.cache?.get(g.id) || null;
            const settings = settingsMap.get(g.id) || null;
            if (!liveGuild && !settings) continue;
            const prem = await premiumManager.resolveGuildPremiumStatus(liveGuild, settings, user);
            const isPreHiatusGuild = Boolean(settings && premiumManager.isPreHiatusTimestamp(settings.installedAt || settings.createdAt));
            let sourceLabel = 'Standard Free Tier';
            if (prem.isPremium) {
                if (isPreHiatusGuild && settings?.isManualPremium) sourceLabel = 'Pre-Hiatus Permanent Pro';
                else if (settings?.isManualPremium) sourceLabel = 'Owner Granted Studio Pro';
                else if (prem.sponsors && prem.sponsors.length > 0) sourceLabel = `Sponsored by ${prem.sponsors[0].displayName || prem.sponsors[0].username}`;
                else sourceLabel = 'Active Discord Store Subscription';
            }
            guilds.push({
                id: g.id,
                name: g.name,
                icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : '/nora.png',
                isPremium: Boolean(prem.isPremium || isOwner),
                tierTag: (prem.isPremium || isOwner) ? 'STUDIO PRO' : 'FREE',
                sourceLabel
            });
        }

        const avatarUrl = user.avatar
            ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
            : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(user.id) % 5n)}.png`;

        res.json({
            success: true,
            user: {
                id: user.id,
                username: user.username,
                globalName: user.global_name || user.username,
                avatarUrl
            },
            accountPlan: {
                isPremium: userHasPro,
                label: planLabel,
                detail: planDetail,
                isPermanent: Boolean(hasPermanentGrant || isOwner),
                isPreHiatus: isPreHiatusUser,
                expiresAt: hasPaidSub ? new Date(activePaidMs).toISOString() : null
            },
            guilds,
            storeLinks: {
                storeUrl: 'https://discord.com/application-directory/1375943730951098549/store',
                skuStoreUrl: 'https://discord.com/application-directory/1375943730951098549/store/1490857354609168534',
                manageSubscriptionsUrl: 'https://discord.com/settings/subscriptions'
            }
        });
    } catch (e) {
        handleRouteError(res, e, '/api/billing/overview');
    }
});

app.get(['/billing', '/billing.html'], ipRateLimiter, (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const distPath = path.join(__dirname, '../dist/billing.html');
    const webPath = path.join(__dirname, 'web/billing.html');
    const filePath = fs.existsSync(distPath) ? distPath : webPath;

    if (fs.existsSync(filePath)) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.sendFile(filePath);
    } else {
        res.status(404).send('Billing page not found.');
    }
});

app.get(['/billing-faq', '/billing-faq.html'], ipRateLimiter, (req, res) => {
    return res.redirect(301, '/billing#faq');
});

app.get('/api/public/guilds/:guildId', async (req, res) => {
    try {
        const guild = client.guilds.cache.get(req.params.guildId);
        if (!guild) {
            return res.status(404).json({ error: 'Server not found' });
        }
        const settingsCache = require('./utils/settingsCache');
        const settings = await settingsCache.get(guild.id);
        res.json({
            id: guild.id,
            name: guild.name,
            icon: guild.iconURL({ size: 128 }),
            robloxVerifyEnabled: settings ? settings.robloxVerifyEnabled : false
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/public/user/:userId', async (req, res) => {
    try {
        const user = await client.users.fetch(req.params.userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json({
            id: user.id,
            username: user.username,
            globalName: user.globalName || user.username,
            avatar: user.displayAvatarURL({ size: 256 })
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

function setPublicApiHeaders(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function escapePublicBadgeXml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderPublicBadgeSvg(labelText, valueText, accentHex = '#5e6ad2') {
    const label = escapePublicBadgeXml(labelText);
    const val = escapePublicBadgeXml(valueText);
    const safeColor = /^#[0-9a-fA-F]{6}$/.test(String(accentHex || '')) ? accentHex : '#5e6ad2';
    const labelW = Math.max(54, Math.round(String(labelText).length * 6.8 + 18));
    const valW = Math.max(48, Math.round(String(valueText).length * 6.8 + 20));
    const totalW = labelW + valW;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="22" role="img" aria-label="${label}: ${val}">
  <title>${label}: ${val}</title>
  <rect width="${totalW}" height="22" rx="6" fill="#0d0f16"/>
  <rect x="${labelW}" width="${valW}" height="22" rx="6" fill="${safeColor}" fill-opacity="0.22"/>
  <rect x="${labelW}" width="6" height="22" fill="#0d0f16"/>
  <rect x="${labelW}" width="${valW}" height="22" rx="6" fill="${safeColor}" fill-opacity="0.22"/>
  <rect x="0.5" y="0.5" width="${totalW - 1}" height="21" rx="5.5" fill="none" stroke="${safeColor}" stroke-opacity="0.45"/>
  <g fill="#f8fafc" font-family="Inter,Segoe UI,Verdana,sans-serif" font-size="11" font-weight="600" text-anchor="middle">
    <text x="${Math.round(labelW / 2)}" y="15" fill="#cbd5e1">${label}</text>
    <text x="${Math.round(labelW + valW / 2)}" y="15" fill="#ffffff">${val}</text>
  </g>
</svg>`;
}

app.options(['/api/public/stats', '/api/public/badge', '/api/public/badge/:metric.svg', '/api/public/fun'], (req, res) => {
    setPublicApiHeaders(res);
    res.status(204).end();
});

app.get('/api/public/stats', ipRateLimiter, async (req, res) => {
    setPublicApiHeaders(res);
    try {
        const guildId = req.query.guildId ? String(req.query.guildId).trim() : null;
        if (typeof statusRouter !== 'undefined' && typeof statusRouter.getPublicStatsSnapshot === 'function') {
            const payload = await statusRouter.getPublicStatsSnapshot(guildId);
            return res.json(payload);
        }
        return res.json({
            bot: 'Nora',
            version: '5.0.0',
            status: 'initializing',
            servers: 0,
            members: 0,
            commands: require('./utils/commandStats').getAuthoritativeCommandCount(client),
            updatedAt: new Date().toISOString()
        });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

app.get(['/api/public/badge', '/api/public/badge/:metric.svg'], ipRateLimiter, async (req, res) => {
    setPublicApiHeaders(res);
    try {
        const authCmdCount = require('./utils/commandStats').getAuthoritativeCommandCount(client);
        const stats = (typeof statusRouter !== 'undefined' && typeof statusRouter.getPublicStatsSnapshot === 'function')
            ? await statusRouter.getPublicStatsSnapshot(req.query.guildId || null)
            : { status: 'online', isOnline: true, servers: 85, members: 10700, commands: authCmdCount, pingMs: 24, uptimePct90d: 100 };
        const metric = String(req.params.metric || req.query.metric || 'servers').toLowerCase();
        const format = String(req.query.format || (req.path.endsWith('.svg') ? 'svg' : 'svg')).toLowerCase();
        const customLabel = req.query.label ? String(req.query.label).slice(0, 32) : null;

        let label = 'Nora Servers';
        let message = `${Number(stats.servers || 0).toLocaleString()} servers`;
        let colorHex = '#5e6ad2';
        let shieldsColor = '5e6ad2';

        if (metric === 'members' || metric === 'users') {
            label = 'Nora Users';
            message = `${Number(stats.members || 0).toLocaleString()} members`;
            colorHex = '#38bdf8';
            shieldsColor = '38bdf8';
        } else if (metric === 'status') {
            label = 'Nora Status';
            message = stats.isOnline ? 'online' : (stats.status === 'degraded' ? 'degraded' : 'offline');
            colorHex = stats.isOnline ? '#4cb782' : (stats.status === 'degraded' ? '#f59e0b' : '#eb5757');
            shieldsColor = stats.isOnline ? '4cb782' : (stats.status === 'degraded' ? 'f59e0b' : 'eb5757');
        } else if (metric === 'ping' || metric === 'latency') {
            label = 'Nora Ping';
            message = stats.isOnline ? `${stats.pingMs} ms` : 'offline';
            colorHex = stats.isOnline ? '#4cb782' : '#eb5757';
            shieldsColor = stats.isOnline ? '4cb782' : 'eb5757';
        } else if (metric === 'commands') {
            label = 'Nora Commands';
            message = `${stats.commands} slash / @Nora`;
            colorHex = '#a855f7';
            shieldsColor = 'a855f7';
        } else if (metric === 'uptime') {
            label = 'Nora 90d Uptime';
            message = `${stats.uptimePct90d}%`;
            colorHex = stats.uptimePct90d >= 99 ? '#4cb782' : '#f59e0b';
            shieldsColor = stats.uptimePct90d >= 99 ? '4cb782' : 'f59e0b';
        }

        if (customLabel) label = customLabel;
        if (format === 'shields' || format === 'json') {
            return res.json({
                schemaVersion: 1,
                label,
                message,
                color: shieldsColor,
                namedLogo: 'discord'
            });
        }
        res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, max-age=30');
        return res.send(renderPublicBadgeSvg(label, message, colorHex));
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

app.get('/api/public/fun', ipRateLimiter, async (req, res) => {
    setPublicApiHeaders(res);
    try {
        const authCmdCount = require('./utils/commandStats').getAuthoritativeCommandCount(client);
        const stats = (typeof statusRouter !== 'undefined' && typeof statusRouter.getPublicStatsSnapshot === 'function')
            ? await statusRouter.getPublicStatsSnapshot(null)
            : { servers: 85, members: 10700, commands: authCmdCount, status: 'online' };
        const FUN_QUOTES = [
            'Built in volatile RAM — zero chat logs, zero tracking cookies.',
            'Mention @Nora counting to solve sqrt(144) + 2^3 right inside Discord.',
            'Frost Mode & Northern Starlight shaders toggle anytime in Ctrl+K or Settings.',
            '11 localized languages adapt commands & rank cards automatically (Breaking Barriers).',
            'Legacy prefix retirement moved to February 25, 2027 so communities can migrate cleanly.'
        ];
        const quoteOfTheMoment = FUN_QUOTES[Math.floor(Date.now() / 60000) % FUN_QUOTES.length];
        let topGameLeaders = [];
        let totalGameScoresRecorded = 0;
        try {
            if (typeof arcadeRouter !== 'undefined' && typeof arcadeRouter.getSummary === 'function') {
                const summary = await arcadeRouter.getSummary();
                topGameLeaders = summary.topLeaders || [];
                totalGameScoresRecorded = summary.totalScores || 0;
            }
        } catch (_) { }

        return res.json({
            bot: 'Nora',
            quoteOfTheMoment,
            supportedLanguages: 11,
            breakingBarriersLocales: ['en', 'es', 'fr', 'de', 'pt', 'it', 'ru', 'hi', 'ja', 'ko', 'zh'],
            zeroAccessRamRetentionMs: 0,
            winterModeAvailable: false,
            gamesUrl: 'https://vaztinix.dev/games',
            gamesCatalog: [
                { id: 'overdrive', name: 'Nora Overdrive' },
                { id: 'blocks', name: 'Neon Stacker' },
                { id: 'breaker', name: 'Meteor Breaker' },
                { id: '2048', name: '2048 Merge' },
                { id: 'snake', name: 'Cyber Serpent' },
                { id: 'pulse', name: 'Pulse Rhythm' },
                { id: 'reflex', name: 'Reflex Blitz' },
                { id: 'memory', name: 'Frost Memory' }
            ],
            topGameLeaders,
            totalGameScoresRecorded,
            commands: stats.commands || authCmdCount,
            servers: stats.servers || 0,
            members: stats.members || 0,
            status: stats.status || 'online',
            updatedAt: new Date().toISOString()
        });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

// =========================================================================
// COMMUNITY DEVELOPER API v1 (Permitted Scoped Keys + Public Commands Feed)
// =========================================================================
const DEV_API_KEYS_FILE = path.join(__dirname, '..', '.nora_dev_api_keys.json');
const ALLOWED_DEV_SCOPES = ['stats:read', 'commands:read', 'leaderboard:read', 'guild:summary'];
const DEV_KEY_RATE_LIMIT = new Map(); // keyId -> { count, resetAt }
const DEV_RPM_LIMIT = 60;

function readDevApiKeys() {
    try {
        if (fs.existsSync(DEV_API_KEYS_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(DEV_API_KEYS_FILE, 'utf8'));
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (_) { }
    return [];
}

function writeDevApiKeys(list) {
    try {
        fs.writeFileSync(DEV_API_KEYS_FILE, JSON.stringify(list, null, 2), 'utf8');
    } catch (e) {
        console.warn('[DevAPI] Failed to save keys:', e.message);
    }
}

function hashDevKey(raw) {
    return crypto.createHash('sha256').update(String(raw || '')).digest('hex');
}

function getLiveCommandCatalog() {
    const out = [];
    try {
        if (client && client.commands && typeof client.commands.forEach === 'function') {
            client.commands.forEach((cmd, name) => {
                const json = cmd && cmd.data && typeof cmd.data.toJSON === 'function' ? cmd.data.toJSON() : {};
                out.push({
                    name: json.name || name,
                    category: cmd.category || 'utility',
                    description: json.description || 'Nora command module',
                    slash: `/${json.name || name}`,
                    mention: `@Nora ${json.name || name}`,
                    optionsCount: Array.isArray(json.options) ? json.options.length : 0
                });
            });
        }
    } catch (_) { }
    if (out.length === 0) {
        try {
            const cmdBase = path.join(__dirname, 'commands');
            const cats = fs.readdirSync(cmdBase).filter(d => fs.statSync(path.join(cmdBase, d)).isDirectory());
            for (const cat of cats) {
                const files = fs.readdirSync(path.join(cmdBase, cat)).filter(f => f.endsWith('.js'));
                for (const f of files) {
                    const n = f.replace(/\.js$/, '');
                    out.push({ name: n, category: cat, description: `Nora ${cat} command`, slash: `/${n}`, mention: `@Nora ${n}`, optionsCount: 0 });
                }
            }
        } catch (_) { }
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
}

function requireDevApiScope(requiredScope) {
    return (req, res, next) => {
        const headerKey = String(req.headers['x-nora-dev-key'] || '').trim();
        const authHeader = String(req.headers.authorization || '').trim();
        const bearerKey = authHeader.startsWith('Bearer nora_dev_') ? authHeader.slice(7).trim() : '';
        const rawKey = headerKey || bearerKey;
        if (!rawKey || !rawKey.startsWith('nora_dev_')) {
            return res.status(401).json({
                error: 'Missing or invalid Developer API key. Provide X-Nora-Dev-Key: nora_dev_... (create one at /docs#api-reference).'
            });
        }
        const hashed = hashDevKey(rawKey);
        const list = readDevApiKeys();
        const rec = list.find(k => k.keyHash === hashed && !k.revoked);
        if (!rec) {
            return res.status(401).json({ error: 'API key is invalid or revoked.' });
        }
        if (requiredScope && (!Array.isArray(rec.scopes) || !rec.scopes.includes(requiredScope))) {
            return res.status(403).json({
                error: `API key lacks required scope: ${requiredScope}`,
                grantedScopes: rec.scopes || []
            });
        }
        const now = Date.now();
        let rl = DEV_KEY_RATE_LIMIT.get(rec.id);
        if (!rl || now >= rl.resetAt) {
            rl = { count: 0, resetAt: now + 60000 };
        }
        rl.count += 1;
        DEV_KEY_RATE_LIMIT.set(rec.id, rl);
        res.setHeader('X-RateLimit-Limit', String(DEV_RPM_LIMIT));
        res.setHeader('X-RateLimit-Remaining', String(Math.max(0, DEV_RPM_LIMIT - rl.count)));
        res.setHeader('X-RateLimit-Reset', String(Math.ceil(rl.resetAt / 1000)));
        if (rl.count > DEV_RPM_LIMIT) {
            return res.status(429).json({ error: 'Rate limit exceeded (60 requests/minute per developer key).' });
        }
        rec.requestCount = (rec.requestCount || 0) + 1;
        rec.lastUsedAt = new Date(now).toISOString();
        if (rec.requestCount % 5 === 1) writeDevApiKeys(list);
        req.devKey = rec;
        next();
    };
}

// Public read-only live command catalog for /docs and landing page
app.get('/api/public/commands', ipRateLimiter, (req, res) => {
    const commands = getLiveCommandCatalog();
    return res.json({
        success: true,
        count: commands.length,
        commands,
        updatedAt: new Date().toISOString()
    });
});

// Developer API Key Management (Discord OAuth required)
app.get('/api/dev/keys', ipRateLimiter, async (req, res) => {
    const token = extractBearerToken(req);
    if (!token || token === 'nora_mock_token') return res.status(401).json({ error: 'Sign in with Discord to manage API keys.' });
    const user = await getDiscordUser(token).catch(() => null);
    if (!user || !user.id) return res.status(401).json({ error: 'Invalid Discord session.' });
    const keys = readDevApiKeys()
        .filter(k => k.ownerId === user.id && !k.revoked)
        .map(k => ({
            id: k.id,
            label: k.label,
            prefix: k.prefix,
            scopes: k.scopes,
            requestCount: k.requestCount || 0,
            createdAt: k.createdAt,
            lastUsedAt: k.lastUsedAt || null
        }));
    return res.json({ success: true, allowedScopes: ALLOWED_DEV_SCOPES, rateLimitPerMinute: DEV_RPM_LIMIT, keys });
});

app.post('/api/dev/keys', ipRateLimiter, async (req, res) => {
    const token = extractBearerToken(req);
    if (!token || token === 'nora_mock_token') return res.status(401).json({ error: 'Sign in with Discord to create an API key.' });
    const user = await getDiscordUser(token).catch(() => null);
    if (!user || !user.id) return res.status(401).json({ error: 'Invalid Discord session.' });

    const list = readDevApiKeys();
    const activeOwned = list.filter(k => k.ownerId === user.id && !k.revoked);
    if (activeOwned.length >= 3) {
        return res.status(400).json({ error: 'Maximum of 3 active developer keys per account. Revoke an existing key first.' });
    }
    const label = String(req.body?.label || 'Community App Key').trim().slice(0, 64) || 'Community App Key';
    const rawScopes = Array.isArray(req.body?.scopes) ? req.body.scopes : ['stats:read', 'commands:read', 'leaderboard:read'];
    const scopes = rawScopes.filter(s => ALLOWED_DEV_SCOPES.includes(String(s)));
    if (scopes.length === 0) scopes.push('stats:read');

    const rawSecret = 'nora_dev_' + crypto.randomBytes(24).toString('hex');
    const record = {
        id: 'dkey_' + crypto.randomBytes(6).toString('hex'),
        ownerId: user.id,
        ownerUsername: user.username || user.id,
        label,
        prefix: rawSecret.slice(0, 15) + '…',
        keyHash: hashDevKey(rawSecret),
        scopes,
        requestCount: 0,
        revoked: false,
        createdAt: new Date().toISOString(),
        lastUsedAt: null
    };
    list.push(record);
    writeDevApiKeys(list);
    return res.status(201).json({
        success: true,
        apiKey: rawSecret,
        notice: 'Store this key securely now — it is hashed with SHA-256 and cannot be displayed again.',
        key: {
            id: record.id,
            label: record.label,
            prefix: record.prefix,
            scopes: record.scopes,
            createdAt: record.createdAt
        }
    });
});

app.delete('/api/dev/keys/:id', ipRateLimiter, async (req, res) => {
    const token = extractBearerToken(req);
    if (!token || token === 'nora_mock_token') return res.status(401).json({ error: 'Unauthorized' });
    const user = await getDiscordUser(token).catch(() => null);
    if (!user || !user.id) return res.status(401).json({ error: 'Invalid session' });

    const list = readDevApiKeys();
    const rec = list.find(k => k.id === req.params.id && k.ownerId === user.id && !k.revoked);
    if (!rec) return res.status(404).json({ error: 'Key not found.' });
    rec.revoked = true;
    rec.revokedAt = new Date().toISOString();
    writeDevApiKeys(list);
    return res.json({ success: true, revokedId: rec.id });
});

// Permitted v1 Community Developer Endpoints
app.get('/api/v1/stats', requireDevApiScope('stats:read'), async (req, res) => {
    try {
        const commands = getLiveCommandCatalog();
        const stats = (typeof statusRouter !== 'undefined' && typeof statusRouter.getPublicStatsSnapshot === 'function')
            ? await statusRouter.getPublicStatsSnapshot(null)
            : { servers: client?.guilds?.cache?.size || 0, members: 0, pingMs: client?.ws?.ping || null, status: 'online' };
        return res.json({
            success: true,
            version: 'v1',
            bot: 'Nora',
            coreVersion: '5.0.0-rc.3',
            communityManagerVersion: '0.10.0-beta',
            servers: stats.servers || 0,
            members: stats.members || 0,
            commands: commands.length,
            languages: 11,
            pingMs: stats.pingMs ?? null,
            status: stats.status || 'online',
            updatedAt: new Date().toISOString()
        });
    } catch (e) {
        return res.status(500).json({ error: 'Failed to read live stats.' });
    }
});

app.get('/api/v1/commands', requireDevApiScope('commands:read'), (req, res) => {
    const category = String(req.query.category || '').trim().toLowerCase();
    let commands = getLiveCommandCatalog();
    if (category && category !== 'all') {
        commands = commands.filter(c => String(c.category || '').toLowerCase() === category);
    }
    return res.json({
        success: true,
        version: 'v1',
        count: commands.length,
        commands
    });
});

app.get('/api/v1/games/leaderboard', requireDevApiScope('leaderboard:read'), async (req, res) => {
    try {
        const summary = (typeof arcadeRouter !== 'undefined' && typeof arcadeRouter.getSummary === 'function')
            ? await arcadeRouter.getSummary()
            : { topLeaders: [], totalScores: 0 };
        return res.json({
            success: true,
            version: 'v1',
            totalScores: summary.totalScores || 0,
            topLeaders: summary.topLeaders || []
        });
    } catch (e) {
        return res.status(500).json({ error: 'Failed to load leaderboard summary.' });
    }
});

app.get('/api/v1/guilds/:guildId/summary', requireDevApiScope('guild:summary'), async (req, res) => {
    try {
        const guildId = String(req.params.guildId || '').trim();
        if (!/^\d{17,22}$/.test(guildId)) {
            return res.status(400).json({ error: 'Invalid Discord guild ID.' });
        }
        const guild = client && client.guilds && client.guilds.cache ? client.guilds.cache.get(guildId) : null;
        if (!guild) {
            return res.status(404).json({ error: 'Guild not found or Nora is not in this server.' });
        }
        const ownerId = req.devKey.ownerId;
        const member = guild.members.cache.get(ownerId) || await guild.members.fetch(ownerId).catch(() => null);
        const isPermitted = guild.ownerId === ownerId ||
            (member && member.permissions && (
                member.permissions.has(PermissionFlagsBits.Administrator) ||
                member.permissions.has(PermissionFlagsBits.ManageGuild)
            ));
        if (!isPermitted) {
            return res.status(403).json({ error: 'Your Discord account does not have Administrator or Manage Server permission in this guild.' });
        }
        const GuildSettings = require('./database/models/GuildSettings');
        const settings = await GuildSettings.findOne({ where: { guildId } }).catch(() => null);
        return res.json({
            success: true,
            version: 'v1',
            guild: {
                id: guild.id,
                name: guild.name,
                memberCount: guild.memberCount,
                preferredLocale: guild.preferredLocale || 'en-US',
                modules: {
                    automod: Boolean(settings?.antiSpam || settings?.bannedWords),
                    antiRaid: Boolean(settings?.antiRaidEnabled),
                    leveling: Boolean(settings?.levelingEnabled !== false),
                    welcome: Boolean(settings?.welcomeChannelId),
                    robloxSync: Boolean(settings?.robloxGroupId)
                }
            }
        });
    } catch (e) {
        return res.status(500).json({ error: 'Failed to fetch permitted guild summary.' });
    }
});


// Serve Service Worker & PWA Manifest at root paths
app.get('/sw.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript');
    res.setHeader('Service-Worker-Allowed', '/');
    res.sendFile(path.join(__dirname, 'web/sw.js'));
});
app.get('/nora-sentinel.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(__dirname, 'web/nora-sentinel.js'));
});
app.get('/nora-lockout.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const p = path.join(__dirname, 'web/nora-lockout.js');
    if (fs.existsSync(p)) {
        res.sendFile(p);
    } else {
        res.sendFile(path.join(__dirname, '../dist/nora-lockout.js'));
    }
});
app.get('/manifest.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.sendFile(path.join(__dirname, 'web/manifest.json'));
});
app.get('/status', (req, res) => {
    res.sendFile(path.join(__dirname, 'web/status.html'));
});
app.get(['/offline', '/offline.html'], (req, res) => {
    res.sendFile(path.join(__dirname, 'web/offline.html'));
});

// Fast RAM-cached gzip serving for /i18n/:lang.json language packs (~7x smaller, <1ms hit)
const zlib = require('zlib');
const I18N_GZIP_CACHE = new Map();
app.get('/i18n/:file', (req, res, next) => {
    const file = String(req.params.file || '');
    if (!/^[a-z]{2}\.json$/i.test(file)) return next();
    const langCode = file.slice(0, 2).toLowerCase();
    const filePath = path.join(__dirname, 'web', 'i18n', `${langCode}.json`);
    if (!fs.existsSync(filePath)) return next();
    try {
        const stat = fs.statSync(filePath);
        let entry = I18N_GZIP_CACHE.get(langCode);
        if (!entry || entry.mtimeMs !== stat.mtimeMs) {
            const raw = fs.readFileSync(filePath);
            const gz = zlib.gzipSync(raw, { level: 6 });
            entry = { mtimeMs: stat.mtimeMs, raw, gz, etag: `"i18n-${langCode}-${Math.floor(stat.mtimeMs)}"` };
            I18N_GZIP_CACHE.set(langCode, entry);
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
        res.setHeader('ETag', entry.etag);
        res.setHeader('Vary', 'Accept-Encoding');
        if (req.headers['if-none-match'] === entry.etag) {
            return res.status(304).end();
        }
        const acceptEnc = String(req.headers['accept-encoding'] || '');
        if (acceptEnc.includes('gzip')) {
            res.setHeader('Content-Encoding', 'gzip');
            return res.send(entry.gz);
        }
        return res.send(entry.raw);
    } catch (_) {
        return next();
    }
});

// Serve static assets (JS, CSS, images) — dashboard.html itself is handled above
app.use(express.static(path.join(__dirname, '../dist'), {
    maxAge: 0,
    setHeaders: (res, filePath) => {
        if (/\.(css|js|html)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
        }
    }
}));
app.use(express.static(path.join(__dirname, 'web'), {
    maxAge: 0,
    setHeaders: (res, filePath) => {
        if (/\.(css|js|html)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
        }
    }
}));

// Fallback for missing avatar/media images to gracefully prevent 404s and broken image links
app.use((req, res, next) => {
    if (req.method === 'GET' && /\.(png|jpe?g|webp|gif|svg)$/i.test(req.path)) {
        const fallbackPath = path.join(__dirname, 'web', 'nora.png');
        if (fs.existsSync(fallbackPath)) {
            res.setHeader('Content-Type', 'image/png');
            return res.sendFile(fallbackPath);
        }
    }
    next();
});

// Mount API Routers
const notificationsRouter = require('./api/routes/notifications');
app.use('/api/notifications', notificationsRouter);

const tradesRouter = require('./api/routes/trades');
app.use('/api/trades', tradesRouter);

// 📢 SSE Real-Time Announcement & Player Trade Stream
const activeSseClients = new Map(); // res -> { userId: string | null }
global.broadcastRealtimeAnnouncement = function (alert) {
    if (!alert) return;
    const payload = `data: ${JSON.stringify({ type: 'SITE_ALERT', alert })}\n\n`;
    for (const clientRes of activeSseClients.keys()) {
        try {
            clientRes.write(payload);
        } catch (_) {
            activeSseClients.delete(clientRes);
        }
    }
};

global.broadcastRealtimeUserEvent = function (targetUserId, eventPayload) {
    const targetId = String(targetUserId || '').trim();
    if (!targetId || !eventPayload) return;
    const frame = `data: ${JSON.stringify(eventPayload)}\n\n`;
    for (const [clientRes, meta] of activeSseClients.entries()) {
        if (!meta || meta.userId !== targetId) continue;
        try {
            clientRes.write(frame);
        } catch (_) {
            activeSseClients.delete(clientRes);
        }
    }
};

app.get('/api/notifications/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const meta = { userId: null };
    activeSseClients.set(res, meta);

    // Initial keepalive comment
    res.write(': keepalive\n\n');

    const tokenParam = String(req.query.token || '').trim() || extractBearerToken(req);
    if (tokenParam && tokenParam !== 'nora_mock_token') {
        try {
            const authedUser = await getDiscordUser(tokenParam).catch(() => null);
            if (authedUser && authedUser.id && activeSseClients.has(res)) {
                meta.userId = String(authedUser.id);
                res.write(`data: ${JSON.stringify({ type: 'STREAM_READY', userId: meta.userId })}\n\n`);
            }
        } catch (_) { }
    }

    const keepAliveTimer = setInterval(() => {
        try {
            res.write(': keepalive\n\n');
        } catch (_) {
            clearInterval(keepAliveTimer);
            activeSseClients.delete(res);
        }
    }, 25000);

    req.on('close', () => {
        clearInterval(keepAliveTimer);
        activeSseClients.delete(res);
    });
});


const statusRouter = require('./api/routes/status')(client);
app.use('/api/status', statusRouter);

// Initialize Reminder Scheduler Loop
const { initReminderScheduler } = require('./utils/reminderScheduler');
initReminderScheduler(client);

// Initialize Adaptive Slowmode Decay Scheduler Loop
const adaptiveSlowmodeManager = require('./utils/adaptiveSlowmodeManager');
adaptiveSlowmodeManager.initDecayInterval(client);

// Mount Top.gg Official Webhook & Integration Router
const topggRouter = require('./api/routes/topgg')(client);
app.use(topggRouter);

// Mount BotBoard.gg Webhook Router
const botboardRouter = require('./api/routes/botboard')(client);
app.use(['/webhooks/botboard', '/api/webhooks/botboard', '/api/botboard'], botboardRouter);

// Mount the API Router for settings
const settingsRouter = require('./api/routes/settings');
app.use('/api/guilds/:guildId/settings', settingsRouter);

const guildsRouter = require('./api/routes/guilds');
app.use('/api/guilds/:guildId', guildsRouter);

// ─────────────────────────────────────────────────────────────────────────────
// 📈 BOTBOARD.GG STATS AUTO-POSTER (Co-exists alongside Top.gg)
// ─────────────────────────────────────────────────────────────────────────────
const { postToBotBoard } = require('./utils/botboardPoster');
setInterval(() => postToBotBoard(client, true), 30 * 60 * 1000);
setTimeout(() => postToBotBoard(client, true), 10000);

// Mount the API path for global token invalidation
app.post('/api/auth/invalidate', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
    }
    const token = authHeader.split(' ')[1];

    try {
        const crypto = require('crypto');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const Session = require('./database/models/Session');
        const UserPrefs = require('./database/models/UserPrefs');
        const { invalidateSessionToken, revokeSessionToken, getDiscordUser: getAuthUser } = require('./api/middleware/auth');

        // Find current session
        const session = await Session.findByPk(tokenHash);
        let userId = null;
        if (session) {
            userId = session.userId;
        } else {
            const discordUser = await getAuthUser(token).catch(() => null);
            if (!discordUser) return res.status(401).json({ error: 'Invalid token' });
            userId = discordUser.id;
        }

        // Generate new marker UUID so every previous session fails immediately
        const newGenerationMarker = require('uuid').v4();

        // Update user prefs
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId } });
        await prefs.update({ sessionGenerationMarker: newGenerationMarker });

        // Destroy all sessions for this user and revoke active token
        await Session.destroy({ where: { userId } });
        invalidateSessionToken(token);
        revokeSessionToken(token);
        discordUserCache.delete(token);
        discordUserCache.delete(tokenHash);

        res.json({
            success: true,
            message: 'Global tokens invalidated. Redirecting secondary instances securely.',
            sessionGenerationMarker: newGenerationMarker
        });
    } catch (e) {
        console.error('Session Invalidation Failure:', e);
        res.status(500).json({ error: 'Internal server error resetting active credentials.' });
    }
});

// Studio workspace router (Hosted bots, AI persona & history context)
const studioRouter = require('./api/routes/studio');
app.use('/api/user', studioRouter);
app.use('/api/system', studioRouter);

// Developer / Owner-Only admin router
const adminRouter = require('./api/routes/admin');
app.use(['/api/admin', '/api/owner'], (req, res, next) => {
    req.client = client;
    next();
}, adminRouter);

// Exchange a valid Discord OAuth token for a fresh 7-day Nora Studio session token
app.post('/api/auth/session', async (req, res) => {
    const authHeader = req.headers.authorization;
    const bodyToken = req.body && typeof req.body.discordToken === 'string' ? req.body.discordToken.trim() : '';
    const presentedToken = (authHeader && authHeader.startsWith('Bearer ')) ? authHeader.split(' ')[1] : bodyToken;

    if (!presentedToken || presentedToken === 'null' || presentedToken === 'undefined') {
        return res.status(401).json({ error: 'Unauthorized: Missing Discord token' });
    }

    const { isTokenRevoked, hashSessionToken } = require('./api/middleware/auth');
    if (isTokenRevoked(presentedToken)) {
        return res.status(401).json({ error: 'Unauthorized: Presented token has been logged out' });
    }

    try {
        const crypto = require('crypto');
        const Session = require('./database/models/Session');
        const UserPrefs = require('./database/models/UserPrefs');

        let discordAccessToken = presentedToken;
        if (presentedToken.startsWith('nora_sess_')) {
            const oldHash = hashSessionToken(presentedToken);
            const existingSession = await Session.findByPk(oldHash);
            if (!existingSession || (existingSession.expiresAt && new Date() > new Date(existingSession.expiresAt))) {
                return res.status(401).json({ error: 'Unauthorized: Custom session expired' });
            }
            discordAccessToken = existingSession.discordToken;
            if (!discordAccessToken) return res.status(401).json({ error: 'Unauthorized: Missing upstream Discord credential' });
        }

        const user = await getDiscordUser(discordAccessToken, true);
        if (!user || !user.id) {
            return res.status(401).json({ error: 'Unauthorized: Invalid Discord credentials' });
        }

        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
        if (!prefs.sessionGenerationMarker) {
            prefs.sessionGenerationMarker = require('uuid').v4();
            await prefs.save();
        }

        const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
        const expiresAt = new Date(Date.now() + ONE_WEEK_MS);
        const sessionToken = 'nora_sess_' + crypto.randomBytes(32).toString('hex');
        const sessionHash = hashSessionToken(sessionToken);

        await Session.create({
            id: sessionHash,
            userId: user.id,
            discordToken: discordAccessToken,
            ipAddress: null,
            userAgent: req.headers['user-agent'] || 'Unknown',
            location: null,
            expiresAt,
            sessionGenerationMarker: prefs.sessionGenerationMarker
        });

        res.json({
            success: true,
            token: sessionToken,
            expiresAt: expiresAt.toISOString(),
            ttlSeconds: Math.floor(ONE_WEEK_MS / 1000),
            user: {
                id: user.id,
                username: user.username,
                global_name: user.global_name
            }
        });
    } catch (e) {
        const status = e?.status === 401 ? 401 : 500;
        res.status(status).json({ error: status === 401 ? 'Unauthorized: Invalid Discord token' : 'Failed to issue session token' });
    }
});

// Immediately revoke the active session on explicit user logout
app.post('/api/auth/logout', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Missing session token' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const crypto = require('crypto');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const Session = require('./database/models/Session');
        const { revokeSessionToken, invalidateSessionToken } = require('./api/middleware/auth');

        const existing = await Session.findByPk(tokenHash);
        if (existing) {
            const upstreamToken = existing.discordToken;
            await existing.destroy();
            if (upstreamToken) {
                discordUserCache.delete(upstreamToken);
            }
        }
        revokeSessionToken(token);
        invalidateSessionToken(token);
        discordUserCache.delete(token);
        discordUserCache.delete(tokenHash);

        res.json({ success: true, loggedOut: true, message: 'Session closed immediately.' });
    } catch (e) {
        console.error('Logout Error:', e);
        res.status(500).json({ error: 'Failed to revoke session' });
    }
});

// Real immediate revocation of all sessions for the signed-in user
app.post('/api/user/sessions/expire-all', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Missing session token' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const crypto = require('crypto');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const Session = require('./database/models/Session');
        const UserPrefs = require('./database/models/UserPrefs');
        const { revokeSessionToken, invalidateSessionToken } = require('./api/middleware/auth');

        const session = await Session.findByPk(tokenHash);
        let userId = session ? session.userId : null;
        if (!userId) {
            const discordUser = await getDiscordUser(token).catch(() => null);
            if (!discordUser) return res.status(401).json({ error: 'Invalid or expired token' });
            userId = discordUser.id;
        }

        const newGenerationMarker = require('uuid').v4();
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId } });
        await prefs.update({ sessionGenerationMarker: newGenerationMarker });

        await Session.destroy({ where: { userId } });
        revokeSessionToken(token);
        invalidateSessionToken(token);
        discordUserCache.delete(token);
        discordUserCache.delete(tokenHash);

        res.json({
            success: true,
            revokedAll: true,
            message: 'All active sessions revoked immediately.',
            sessionGenerationMarker: newGenerationMarker
        });
    } catch (e) {
        console.error('Expire-All Sessions Error:', e);
        res.status(500).json({ error: 'Failed to expire sessions' });
    }
});

// In-Site Secure Verification Router (Milo's World & Nora's Hub)
const insiteVerifyRouter = require('./api/routes/insiteVerify');
app.use('/api/verify/insite', (req, res, next) => {
    req.client = client;
    next();
}, insiteVerifyRouter);

// Community Modules & IDTK Studio Router
const modulesRouter = require('./api/routes/modules');
app.use('/api/modules', (req, res, next) => {
    req.client = client;
    next();
}, modulesRouter);

// 🎮 Nora Games & Leaderboard Router (supports both /api/games and /api/arcade)
const arcadeRouter = require('./api/routes/arcade');
app.use(['/api/games', '/api/arcade'], arcadeRouter);

// 📺 Roku Smart TV Controls Router (Whitelisted Headquarters Servers Only)
try {
    const rokuRouter = require('./api/routes/roku')(client);
    app.use('/api/roku', rokuRouter);
} catch (e) {
    // Roku private module optional
}

// User Notifications Router

app.get('/api/notifications', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const token = authHeader.split(' ')[1];
        const user = await getDiscordUser(token).catch(() => null);
        if (!user) {
            return res.status(401).json({ error: 'Invalid token' });
        }

        const Notification = require('./database/models/Notification');
        const notifs = await Notification.findAll({
            where: { userId: user.id },
            order: [['createdAt', 'DESC']]
        });

        res.json({ notifications: notifs });
    } catch (e) {
        console.error('Error fetching notifications:', e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/notifications/read', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const token = authHeader.split(' ')[1];
        const user = await getDiscordUser(token).catch(() => null);
        if (!user) {
            return res.status(401).json({ error: 'Invalid token' });
        }

        const { id, all } = req.body;
        const Notification = require('./database/models/Notification');

        if (all) {
            await Notification.update({ read: true }, { where: { userId: user.id } });
        } else if (id) {
            await Notification.update({ read: true }, { where: { id, userId: user.id } });
        }

        res.json({ success: true });
    } catch (e) {
        console.error('Error marking notifications read:', e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/notifications/clear', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const token = authHeader.split(' ')[1];
        const user = await getDiscordUser(token).catch(() => null);
        if (!user) {
            return res.status(401).json({ error: 'Invalid token' });
        }

        const { id, all } = req.body;
        const Notification = require('./database/models/Notification');

        if (all) {
            await Notification.destroy({ where: { userId: user.id } });
        } else if (id) {
            await Notification.destroy({ where: { id, userId: user.id } });
        }

        res.json({ success: true });
    } catch (e) {
        console.error('Error clearing notifications:', e);
        res.status(500).json({ error: e.message });
    }
});

// Health check endpoints (Used by Cloudflare Tunnels, Cloudflare Edge, and dashboard)
const healthHandler = (req, res) => {
    const isBotReady = client && client.ws && client.ws.status === 0;
    res.json({
        status: isBotReady ? 'ok' : 'degraded',
        bot: {
            online: isBotReady,
            ping: isBotReady ? client.ws.ping : -1,
            user: client?.user?.tag || 'Nora#0000',
            guilds: client?.guilds?.cache?.size || 0,
            uptimeSeconds: Math.floor(process.uptime())
        },
        system: {
            timestamp: new Date().toISOString(),
            memoryUsageMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024)
        }
    });
};

app.get('/api/health', healthHandler);
app.get('/health', healthHandler);
app.get('/ping', (req, res) => res.send('pong'));
app.head('/health', (req, res) => res.sendStatus(200));
app.head('/api/health', (req, res) => res.sendStatus(200));
app.head('/', (req, res) => res.sendStatus(200));

// Rate Limiter for Client Log Submissions to prevent spam
const clientLogRequests = new Map();
const CLIENT_LOG_WINDOW_MS = 30000; // 30 seconds
const MAX_CLIENT_LOGS_PER_WINDOW = 5; // 5 logs per 30 seconds

setInterval(() => {
    const now = Date.now();
    for (const [ip, timestamps] of clientLogRequests.entries()) {
        const activeTimestamps = timestamps.filter(ts => now - ts < CLIENT_LOG_WINDOW_MS);
        if (activeTimestamps.length === 0) {
            clientLogRequests.delete(ip);
        } else {
            clientLogRequests.set(ip, activeTimestamps);
        }
    }
}, 60000);

const clientLogRateLimiter = (req, res, next) => {
    const ip = getRealIP(req); // Use real visitor IP, not Cloudflare edge node IP
    const now = Date.now();

    if (!clientLogRequests.has(ip)) {
        clientLogRequests.set(ip, []);
    }

    const timestamps = clientLogRequests.get(ip);
    const activeTimestamps = timestamps.filter(ts => now - ts < CLIENT_LOG_WINDOW_MS);

    if (activeTimestamps.length >= MAX_CLIENT_LOGS_PER_WINDOW) {
        return res.status(429).json({ error: 'Too many log submissions. Slow down.' });
    }

    activeTimestamps.push(now);
    clientLogRequests.set(ip, activeTimestamps);
    next();
};


// Client telemetry logs endpoint
const clientLogHandler = (req, res) => {
    const { level, message, context, stack } = req.body || {};
    const safeLevel = String(level || 'INFO').toUpperCase().replace(/[^A-Z_]/g, '');
    const rawMessage = String(message || '').replace(/[\r\n\t]/g, ' ').substring(0, 500);
    // Redact tokens or authorization headers if present
    const safeMessage = rawMessage.replace(/([a-zA-Z0-9_-]{24,}\.[a-zA-Z0-9_-]{6,}\.[a-zA-Z0-9_-]{27,}|Bearer\s+[A-Za-z0-9._~+/-]+=*)/gi, '[REDACTED_SECRET]');
    const rawContext = (context && typeof context === 'object') ? JSON.stringify(context) : String(context || '');
    const cleanContext = rawContext.replace(/([a-zA-Z0-9_-]{24,}\.[a-zA-Z0-9_-]{6,}\.[a-zA-Z0-9_-]{27,}|Bearer\s+[A-Za-z0-9._~+/-]+=*)/gi, '[REDACTED_SECRET]').substring(0, 500);
    const logString = `[CLIENT_${safeLevel}] ${safeMessage} ${cleanContext}`;

    if (safeLevel === 'ERROR' || safeLevel === 'FATAL' || safeLevel === 'PANIC' || safeLevel === 'PANIC_PROMISE') {
        console.error(logString);
        reportErrorToOwner({
            source: `Client ${safeLevel}`,
            title: 'Frontend Runtime Error',
            message: safeMessage,
            details: String(stack || cleanContext || '').slice(0, 800),
            url: context?.url || '',
            guildId: context?.guildId || '',
            userId: context?.userId || ''
        }).catch(() => { });
    } else if (safeLevel === 'WARN' || safeLevel === 'WARNING') {
        console.warn(logString);
    } else {
        console.log(logString);
    }
    res.json({ success: true });
};
app.post('/api/logs/client', clientLogRateLimiter, clientLogHandler);
// Alias: some clients POST to /api/logs directly — accept both to avoid 404→fail2ban
app.post('/api/logs', clientLogRateLimiter, clientLogHandler);

// Dedicated Frontend/API Error Telemetry Endpoint -> always auto-reports back to 1214048435632603137
app.post('/api/telemetry/error-report', clientLogRateLimiter, async (req, res) => {
    try {
        const body = req.body || {};
        const rawIp = String(req.ip || req.socket?.remoteAddress || '');
        const isLoopback = rawIp === '127.0.0.1' || rawIp === '::1' || rawIp === '::ffff:127.0.0.1';
        const isSyntheticTest = isLoopback && body.syntheticTest === true && /^ERR-TEST-/i.test(String(body.errorCode || ''));
        const result = await reportErrorToOwner({
            errorCode: body.errorCode || generateOwnerErrorCode('ERR'),
            source: body.source || 'Frontend UI',
            title: body.title || 'Frontend Error',
            message: body.message || 'An unexpected error occurred.',
            details: body.details || body.stack || '',
            route: body.route || body.url || '',
            guildId: body.guildId || '',
            userId: body.userId || '',
            skipDiscordDm: isSyntheticTest
        });
        return res.json({
            success: true,
            errorCode: result.errorCode,
            reportedTo: OWNER_ERROR_REPORT_ID,
            deduplicated: Boolean(result.deduplicated)
        });
    } catch (e) {
        return res.status(500).json({ error: 'Telemetry report failed.' });
    }
});


// Simple in-memory cache for Discord user info to prevent rate limits
const discordUserCache = new Map();
const activeUserRequests = new Map();
const USER_CACHE_TTL = 60 * 1000; // 60 seconds cache

const resolveDiscordToken = async (token) => {
    const { isTokenRevoked, hashSessionToken } = require('./api/middleware/auth');
    if (isTokenRevoked(token)) {
        const err = new Error('Session revoked or logged out');
        err.status = 401;
        throw err;
    }
    if (token && token.startsWith('nora_sess_')) {
        const tokenHash = hashSessionToken(token);
        const Session = require('./database/models/Session');
        const session = await Session.findByPk(tokenHash);
        if (!session || (session.expiresAt && new Date() > new Date(session.expiresAt))) {
            if (session) await session.destroy().catch(() => { });
            const err = new Error('Invalid or expired custom session');
            err.status = 401;
            throw err;
        }

        // --- Generational Session Eviction Check ---
        const UserPrefs = require('./database/models/UserPrefs');
        const prefs = await UserPrefs.findOne({ where: { userId: session.userId } });
        if (prefs && session.sessionGenerationMarker && prefs.sessionGenerationMarker && session.sessionGenerationMarker !== prefs.sessionGenerationMarker) {
            await session.destroy().catch(() => { });
            const err = new Error('Session invalidated by generation eviction');
            err.status = 401;
            throw err;
        }

        return session.discordToken || token;
    }
    return token;
};


const getDiscordUser = async (token, forceRefresh = false) => {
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
    const cached = !forceRefresh ? discordUserCache.get(resolvedToken) : null;
    if (cached && cached.expires > now) {
        return cached.user;
    }

    if (!forceRefresh && activeUserRequests.has(resolvedToken)) {
        return activeUserRequests.get(resolvedToken);
    }

    const fetchPromise = (async () => {
        try {
            const res = await fetch('https://discord.com/api/v10/users/@me', {
                headers: { Authorization: `Bearer ${resolvedToken}` }
            });
            if (!res.ok) {
                if (res.status === 429 && cached) {
                    console.warn('[Auth Helper] Discord Rate Limit hit (429) for user. Reusing expired cache.');
                    return cached.user;
                }
                const err = new Error('Invalid token');
                err.status = res.status;
                throw err;
            }
            const user = await res.json();
            discordUserCache.set(resolvedToken, {
                user,
                expires: Date.now() + USER_CACHE_TTL
            });
            return user;
        } finally {
            activeUserRequests.delete(resolvedToken);
        }
    })();

    activeUserRequests.set(resolvedToken, fetchPromise);
    return fetchPromise;
};

// Periodically clean user cache to avoid leaks
setInterval(() => {
    const now = Date.now();
    for (const [token, data] of discordUserCache.entries()) {
        if (data.expires < now) {
            discordUserCache.delete(token);
        }
    }
}, 5 * 60 * 1000);

// ─────────────────────────────────────────────────────────────────────────────
// TESTER PORTAL AUTH, HIATUS BYPASS VERIFICATION & PERSISTENT NOTES API
// ─────────────────────────────────────────────────────────────────────────────
const TESTER_NOTES_FILE = path.join(__dirname, 'database/tester_notes.json');

function readTesterNotesStore() {
    try {
        if (!fs.existsSync(TESTER_NOTES_FILE)) return {};
        const raw = fs.readFileSync(TESTER_NOTES_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (_) {
        return {};
    }
}

function writeTesterNotesStore(store) {
    try {
        const dir = path.dirname(TESTER_NOTES_FILE);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(TESTER_NOTES_FILE, JSON.stringify(store, null, 2), 'utf8');
        return true;
    } catch (e) {
        console.error('[Tester Notes Store Write Error]:', e.message);
        return false;
    }
}

function extractBearerToken(req) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.slice(7).trim();
    }
    return '';
}

app.post('/api/tester-portal/session', ipRateLimiter, async (req, res) => {
    try {
        const testerAccessGuard = require('./utils/testerAccessGuard');
        const presentedToken = extractBearerToken(req) || String(req.body?.discordToken || '').trim();
        if (!presentedToken || presentedToken === 'nora_mock_token') {
            return res.status(401).json({ allowed: false, error: 'Missing or invalid Discord token.' });
        }

        let rawDiscordToken = presentedToken;
        if (presentedToken.startsWith('nora_sess_')) {
            rawDiscordToken = await resolveDiscordToken(presentedToken).catch(() => '');
            if (!rawDiscordToken) {
                return res.status(401).json({ allowed: false, error: 'Session expired or revoked.' });
            }
        }

        const user = await getDiscordUser(rawDiscordToken, true).catch(() => null);
        if (!user || !user.id) {
            return res.status(401).json({ allowed: false, error: 'Invalid or expired Discord token.' });
        }

        if (!(await testerAccessGuard.isAllowedTesterAsync(user.id, client))) {
            return res.status(403).json({
                allowed: false,
                error: `Access Denied: Discord ID ${user.id} is not authorized or Milo's World staff.`
            });
        }

        let sessionToken = presentedToken;
        if (!presentedToken.startsWith('nora_sess_')) {
            const crypto = require('crypto');
            const Session = require('./database/models/Session');
            const UserPrefs = require('./database/models/UserPrefs');
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
            if (!prefs.sessionGenerationMarker) {
                prefs.sessionGenerationMarker = require('uuid').v4();
                await prefs.save();
            }
            sessionToken = 'nora_sess_' + crypto.randomBytes(32).toString('hex');
            const tokenHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
            await Session.create({
                id: tokenHash,
                userId: user.id,
                discordToken: rawDiscordToken,
                ipAddress: null,
                userAgent: String(req.headers['user-agent'] || 'Nora Tester Portal').slice(0, 250),
                location: null,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                sessionGenerationMarker: prefs.sessionGenerationMarker
            });
        }

        return res.json({
            success: true,
            allowed: true,
            token: sessionToken,
            communityLockActive: testerAccessGuard.isCommunityLockActive(),
            user: {
                id: user.id,
                username: user.username,
                global_name: user.global_name || user.username,
                avatar: user.avatar || null
            }
        });
    } catch (e) {
        return res.status(e?.status || 500).json({ allowed: false, error: e?.message || 'Tester session failed.' });
    }
});

app.get('/api/tester-portal/verify', ipRateLimiter, async (req, res) => {
    try {
        const testerAccessGuard = require('./utils/testerAccessGuard');
        const token = extractBearerToken(req);
        if (!token || token === 'nora_mock_token') {
            return res.status(401).json({ valid: false, allowed: false, error: 'Missing bearer token.' });
        }

        const user = await getDiscordUser(token).catch(() => null);
        if (!user || !user.id) {
            return res.status(401).json({ valid: false, allowed: false, error: 'Session expired or invalid.' });
        }

        if (!(await testerAccessGuard.isAllowedTesterAsync(user.id, client))) {
            return res.status(403).json({ valid: false, allowed: false, error: 'Discord account is not an authorized tester or Milo\'s World staff member.' });
        }

        return res.json({
            valid: true,
            allowed: true,
            communityLockActive: testerAccessGuard.isCommunityLockActive(),
            user: {
                id: user.id,
                username: user.username,
                global_name: user.global_name || user.username,
                avatar: user.avatar || null
            }
        });
    } catch (e) {
        return res.status(e?.status || 401).json({ valid: false, allowed: false, error: 'Verification failed.' });
    }
});

app.get('/api/tester-portal/notes', ipRateLimiter, async (req, res) => {
    try {
        const testerAccessGuard = require('./utils/testerAccessGuard');
        const token = extractBearerToken(req);
        if (!token || token === 'nora_mock_token') {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const user = await getDiscordUser(token).catch(() => null);
        if (!user || !user.id) return res.status(401).json({ error: 'Invalid session' });
        if (!(await testerAccessGuard.isAllowedTesterAsync(user.id, client))) return res.status(403).json({ error: 'Forbidden' });

        const store = readTesterNotesStore();
        const entry = store[user.id] || { notes: '', updatedAt: null };
        return res.json({ success: true, notes: String(entry.notes || ''), updatedAt: entry.updatedAt || null });
    } catch (e) {
        return res.status(500).json({ error: 'Failed to load tester notes.' });
    }
});

app.post('/api/tester-portal/notes', ipRateLimiter, async (req, res) => {
    try {
        const testerAccessGuard = require('./utils/testerAccessGuard');
        const token = extractBearerToken(req);
        if (!token || token === 'nora_mock_token') {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const user = await getDiscordUser(token).catch(() => null);
        if (!user || !user.id) return res.status(401).json({ error: 'Invalid session' });
        if (!(await testerAccessGuard.isAllowedTesterAsync(user.id, client))) return res.status(403).json({ error: 'Forbidden' });

        const notes = String(req.body?.notes ?? '').slice(0, 12000);
        const updatedAt = new Date().toISOString();
        const store = readTesterNotesStore();
        store[user.id] = {
            notes,
            updatedAt,
            username: user.username || user.global_name || user.id
        };
        writeTesterNotesStore(store);
        return res.json({ success: true, notes, updatedAt });
    } catch (e) {
        return res.status(500).json({ error: 'Failed to save tester notes.' });
    }
});

const TESTER_OWNER_ID = '1214048435632603137';
const TESTER_OWNER_NOTES_FILE = path.join(__dirname, '..', '.nora_tester_owner_notes.json');

function readTesterOwnerNotes() {
    try {
        if (fs.existsSync(TESTER_OWNER_NOTES_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(TESTER_OWNER_NOTES_FILE, 'utf8'));
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (_) { }
    return [];
}

function writeTesterOwnerNotes(list) {
    try {
        fs.writeFileSync(TESTER_OWNER_NOTES_FILE, JSON.stringify(list.slice(-250), null, 2), 'utf8');
    } catch (e) {
        console.warn('[Tester Owner Notes] Failed to persist note:', e.message);
    }
}

app.post('/api/tester-portal/send-owner-note', ipRateLimiter, async (req, res) => {
    try {
        const testerAccessGuard = require('./utils/testerAccessGuard');
        const token = extractBearerToken(req);
        if (!token || token === 'nora_mock_token') {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const user = await getDiscordUser(token).catch(() => null);
        if (!user || !user.id) return res.status(401).json({ error: 'Invalid session' });
        if (!(await testerAccessGuard.isAllowedTesterAsync(user.id, client))) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const rawMessage = String(req.body?.message ?? '').trim().slice(0, 1800);
        const rawSubject = String(req.body?.subject ?? 'Tester Stage Note').trim().slice(0, 100) || 'Tester Stage Note';
        const rawPageUrl = String(req.body?.pageUrl ?? '').trim().slice(0, 300);

        if (!rawMessage) {
            return res.status(400).json({ error: 'Please write a note before sending.' });
        }

        const noteId = 'NOTE-' + Date.now().toString(36).toUpperCase();
        const sentAt = new Date().toISOString();
        const senderName = user.global_name || user.username || user.id;
        const senderHandle = user.username ? `@${user.username}` : user.id;

        let dmDelivered = false;
        try {
            if (client && client.isReady && client.isReady()) {
                const ownerUser = await client.users.fetch(TESTER_OWNER_ID).catch(() => null);
                if (ownerUser) {
                    const dmLines = [
                        `**Tester Stage Note** — ${rawSubject}`,
                        `**From:** ${senderName} (${senderHandle} • \`${user.id}\`)`,
                        rawPageUrl ? `**Page:** ${rawPageUrl}` : null,
                        `**Note ID:** \`${noteId}\``,
                        '',
                        rawMessage
                    ].filter(v => v !== null).join('\n').slice(0, 1980);
                    await ownerUser.send({ content: dmLines });
                    dmDelivered = true;
                }
            }
        } catch (dmErr) {
            console.warn('[Tester Owner Notes] DM delivery skipped:', dmErr.message);
        }

        const list = readTesterOwnerNotes();
        list.push({
            noteId,
            recipientId: TESTER_OWNER_ID,
            fromUserId: user.id,
            fromUsername: user.username || senderName,
            fromDisplayName: senderName,
            subject: rawSubject,
            message: rawMessage,
            pageUrl: rawPageUrl || null,
            dmDelivered,
            sentAt
        });
        writeTesterOwnerNotes(list);

        return res.json({
            success: true,
            noteId,
            recipientId: TESTER_OWNER_ID,
            dmDelivered,
            sentAt
        });
    } catch (e) {
        return res.status(500).json({ error: 'Failed to send note to owner.' });
    }
});

app.get('/api/tester-portal/owner-notes', ipRateLimiter, async (req, res) => {
    try {
        const token = extractBearerToken(req);
        if (!token || token === 'nora_mock_token') return res.status(401).json({ error: 'Unauthorized' });
        const user = await getDiscordUser(token).catch(() => null);
        if (!user || user.id !== TESTER_OWNER_ID) return res.status(403).json({ error: 'Owner access only.' });
        return res.json({ success: true, notes: readTesterOwnerNotes().slice().reverse() });
    } catch (e) {
        return res.status(500).json({ error: 'Failed to load owner notes.' });
    }
});


// Helper to handle route errors cleanly without leaking raw internal traces
const handleRouteError = (res, e, routeName) => {
    const reqId = 'nora_' + Date.now().toString(36);
    const errorCode = e?.errorCode || generateOwnerErrorCode('ERR');
    console.error('[API Route Error][%s][%s] %s:', String(errorCode), String(reqId), String(routeName || ''), e?.message || e);
    const isRateLimit = e?.status === 429 || (e?.message && e.message.includes('429'));
    const status = e?.message === 'Invalid token' ? 401 : (e?.status || (isRateLimit ? 429 : 500));
    if (status >= 500 || status === 0) {
        reportErrorToOwner({
            errorCode,
            source: `API Route (${routeName || 'unknown'})`,
            title: `API ${status} Error`,
            message: e?.message || 'Internal Nora server error.',
            details: e?.stack || '',
            route: routeName || ''
        }).catch(() => { });
    }
    return res.status(status).json({
        error: isRateLimit
            ? 'Discord API rate limit reached. Please wait a few seconds and retry.'
            : (status === 401 ? 'Unauthorized session or missing token.' : (status >= 500 ? 'Internal Nora server error.' : (e?.message || 'Request failed'))),
        requestId: reqId,
        errorCode,
        status
    });
};

// API User Profiler Endpoints
app.get('/api/user/me', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];

    if (token === 'nora_mock_token') {
        return res.json({
            id: '1214048435632603137',
            username: 'vaztinix',
            global_name: 'Vaz',
            avatar: 'https://cdn.discordapp.com/embed/avatars/0.png',
            sessionHardened: false,
            isOwner: true,
            sessionExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        });
    }

    const { isTokenRevoked, hashSessionToken } = require('./api/middleware/auth');
    if (isTokenRevoked(token)) {
        return res.status(401).json({ error: 'Session closed or logged out' });
    }

    const axios = require('axios');
    const tokenHash = hashSessionToken(token);
    const clientIp = getRealIP(req);
    const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

    try {
        const Session = require('./database/models/Session');
        const UserPrefs = require('./database/models/UserPrefs');

        let session = await Session.findByPk(tokenHash);
        if (session && session.expiresAt && new Date() > new Date(session.expiresAt)) {
            await session.destroy().catch(() => { });
            return res.status(401).json({ error: 'Session expired (7-day limit reached). Please sign in again.' });
        }

        let user = null;
        if (session) {
            // Check session hardening & generation marker eviction
            const prefs = await UserPrefs.findOne({ where: { userId: session.userId } });
            if (prefs && session.sessionGenerationMarker && prefs.sessionGenerationMarker && session.sessionGenerationMarker !== prefs.sessionGenerationMarker) {
                await session.destroy().catch(() => { });
                return res.status(401).json({ error: 'Session invalidated by logout or credential reset.' });
            }
            if (prefs && prefs.sessionHardened && session.ipAddress && session.ipAddress !== clientIp) {
                await session.destroy().catch(() => { });
                return res.status(403).json({ error: 'Session Hardening: IP mismatch. Session terminated.' });
            }

            if (token.startsWith('nora_sess_') && !session.discordToken) {
                return res.status(401).json({ error: 'Unauthorized: Incomplete custom session' });
            }

            // Check if Discord token is still valid (using cache if possible)
            const cacheKey = tokenHash;
            const cachedUser = discordUserCache.get(cacheKey);
            if (cachedUser && (Date.now() - cachedUser.timestamp < USER_CACHE_TTL)) {
                user = cachedUser.user;
            } else {
                const discordToken = session.discordToken || token;
                const userRes = await axios.get('https://discord.com/api/v10/users/@me', {
                    headers: {
                        Authorization: `Bearer ${discordToken}`,
                        'User-Agent': 'DiscordBot (https://vaztinix.dev, 1.0.0)'
                    }
                }).catch((err) => ({ error: err }));

                if (userRes && userRes.error) {
                    const errResp = userRes.error.response;
                    if (errResp && errResp.status === 401) {
                        await session.destroy();
                        return res.status(401).json({ error: 'Unauthorized' });
                    }
                    if (cachedUser) {
                        user = cachedUser.user;
                    } else {
                        return res.status(503).json({ error: 'Discord API temporarily unreachable. Retrying...' });
                    }
                } else {
                    user = userRes.data;
                    discordUserCache.set(cacheKey, { user, timestamp: Date.now() });
                }
            }
        } else {
            // If the token is a custom session format but not found/expired, reject immediately
            if (token.startsWith('nora_sess_')) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            // Fetch user info from Discord using axios (with cache check)
            const cacheKey = tokenHash;
            const cachedUser = discordUserCache.get(cacheKey);
            if (cachedUser && (Date.now() - cachedUser.timestamp < USER_CACHE_TTL)) {
                user = cachedUser.user;
            } else {
                const userRes = await axios.get('https://discord.com/api/v10/users/@me', {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'User-Agent': 'DiscordBot (https://vaztinix.dev, 1.0.0)'
                    }
                }).catch((err) => ({ error: err }));

                if (userRes && userRes.error) {
                    const errResp = userRes.error.response;
                    if (errResp && errResp.status === 401) {
                        return res.status(401).json({ error: 'Unauthorized' });
                    }
                    if (cachedUser) {
                        user = cachedUser.user;
                    } else {
                        return res.status(503).json({ error: 'Discord API temporarily unreachable. Retrying...' });
                    }
                } else {
                    user = userRes.data;
                    discordUserCache.set(cacheKey, { user, timestamp: Date.now() });
                }
            }

            // Zero-Access Privacy: Never track user physical location or query external GeoIP services
            const location = null;

            try {
                const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
                if (!prefs.sessionGenerationMarker) {
                    prefs.sessionGenerationMarker = require('uuid').v4();
                    await prefs.save();
                }

                await Session.upsert({
                    id: tokenHash,
                    userId: user.id,
                    discordToken: token,
                    ipAddress: null, // Zero-Access: Never store user IP
                    userAgent: req.headers['user-agent'] || 'Unknown',
                    location: null, // Zero-Access: Never track location
                    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                    sessionGenerationMarker: prefs.sessionGenerationMarker
                });
            } catch (sessErr) {
                console.warn('[Session Storage Notice]:', sessErr.message);
            }
        }

        // Construct full CDN avatar URL safely without mutating cached user object
        let avatarUrl = '';
        if (user.avatar) {
            if (typeof user.avatar === 'string' && (user.avatar.startsWith('http://') || user.avatar.startsWith('https://'))) {
                const match = user.avatar.match(/avatars\/([0-9]+)\/([a-zA-Z0-9_]+)\.(png|gif|webp)/);
                if (match) {
                    const uid = match[1];
                    const hash = match[2];
                    const isAnimated = hash.startsWith('a_');
                    avatarUrl = `https://cdn.discordapp.com/avatars/${uid}/${hash}.${isAnimated ? 'gif' : 'png'}?size=256`;
                } else {
                    avatarUrl = user.avatar;
                }
            } else {
                const isAnimated = typeof user.avatar === 'string' && user.avatar.startsWith('a_');
                avatarUrl = `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${isAnimated ? 'gif' : 'png'}?size=256`;
            }
        } else {
            const defaultIndex = user.id ? Number(BigInt(user.id) % 5n) : 0;
            avatarUrl = `https://cdn.discordapp.com/embed/avatars/${defaultIndex}.png`;
        }

        // Determine if user is owner of the bot
        let isOwner = false;
        const APP_OWNER_IDS = [process.env.APP_OWNER_ID || '1214048435632603137', '1366229304257544213'];
        if (APP_OWNER_IDS.includes(user.id)) {
            isOwner = true;
        } else {
            try {
                const app = await req.client.application.fetch();
                if (app.owner) {
                    if (app.owner.id === user.id || (app.owner.members && app.owner.members.has(user.id))) {
                        isOwner = true;
                    }
                }
            } catch (e) { }
        }

        // Fetch user preferences/badges from DB
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });

        const isTerminated = prefs.isTerminated || (prefs.tempBlacklistExpiresAt && new Date() < new Date(prefs.tempBlacklistExpiresAt));
        if (isTerminated) {
            try {
                const IpBan = require('./database/models/IpBan');
                await IpBan.findOrCreate({
                    where: { ipAddress: clientIp },
                    defaults: {
                        associatedUserId: user.id,
                        reason: prefs.terminationReason || 'Associated with terminated/blacklisted account'
                    }
                });
            } catch (e) {
                console.error('Error auto-banning IP in /api/user/me:', e);
            }
        }

        // Dynamic Premium Verification Check
        const checkPremium = (p) => {
            if (isOwner) return true;
            if (!p) return false;
            if (p.isManualPremium || p.isPremium) return true;
            const paidTime = p.paidExpiresAt ? new Date(p.paidExpiresAt).getTime() : 0;
            const expandedMs = p.expandedTimeMs ? Number(p.expandedTimeMs) : 0;
            const trialTime = p.freeTrialExpiresAt ? new Date(p.freeTrialExpiresAt).getTime() : 0;
            return (paidTime + expandedMs) > Date.now() || trialTime > Date.now();
        };

        const isTrialActive = Boolean(prefs.freeTrialExpiresAt && new Date(prefs.freeTrialExpiresAt).getTime() > Date.now());

        const responseUser = {
            ...user,
            avatar: avatarUrl,
            isOwner,
            prefs,
            sessionHardened: !!prefs.sessionHardened,
            noraPremium: checkPremium(prefs),
            freeTrialClaimed: !!prefs.freeTrialClaimed,
            freeTrialExpiresAt: prefs.freeTrialExpiresAt,
            isTrialActive,
            sessionExpiresAt: (session && session.expiresAt) ? new Date(session.expiresAt).toISOString() : new Date(Date.now() + ONE_WEEK_MS).toISOString()
        };

        res.json(responseUser);
    } catch (e) {
        console.error('Error in /api/user/me:', e);
        res.status(401).json({ error: 'Unauthorized' });
    }
});

// Update profile preferences

// ==========================================
// OFFICIAL TEAM CARD DIRECTORY & SELF-MANAGEMENT
// ==========================================
const TEAM_MEMBERS_DIRECTORY = [
    {
        id: "1214048435632603137",
        username: "lunarzlynz",
        defaultName: "Demi",
        defaultRole: "Founder & Lead Dev",
        roleClass: "lead",
        defaultBio: "Founder & Lead Developer of Nora Bot & Nora Studio. (Former handle redacted due to impersonation, doxxing attempts, and unjust acts on other platforms.)",
        defaultJoined: "Mar 2024",
        defaultImage: "nora.png",
        defaultLinks: {
            other: "https://vaztinix.dev"
        }
    },
    {
        id: "1366229304257544213",
        username: "strawberry_angel0000",
        defaultName: "ε｡strwberry !!⨯🪱🍓",
        defaultRole: "Co-Owner",
        roleClass: "owner",
        defaultBio: "D1 Hater • Co-Owner & Executive Team Member",
        defaultJoined: "Apr 2025",
        defaultImage: "nora.png",
        defaultLinks: {
            strawpage: "https://strawberryangel0000.straw.page/",
            other: "https://1angel1.straw.page/",
            discord: "https://discord.com/users/1366229304257544213"
        }
    },
    {
        id: "1377095101116973187",
        username: "strawberry._0000",
        defaultName: "angel📼🪱",
        defaultRole: "Co-Owner",
        roleClass: "owner",
        defaultBio: "Secondary account of strawberry_angel0000.",
        defaultJoined: "May 2025",
        defaultImage: "https://cdn.discordapp.com/avatars/1377095101116973187/9262e8d71d3c92248e7871ae21b4694f.webp?size=512",
        defaultLinks: {
            discord: "https://discord.com/users/1377095101116973187"
        }
    },
    {
        id: "914530504718561351",
        username: "charlieisme",
        defaultName: "TheCasualEnderman",
        defaultRole: "Administrator",
        roleClass: "admin",
        defaultBio: "Friendly administrator keeping the community secure and reviewing new features.",
        defaultJoined: "Nov 2021",
        defaultImage: "nora.png",
        defaultLinks: {
            discord: "https://discord.com/users/914530504718561351"
        }
    },
    {
        id: "1375943730951098549",
        username: "nora",
        defaultName: "Nora",
        defaultRole: "Privacy-First App",
        roleClass: "app",
        defaultBio: "The core application driving automation, Roblox rank synchronization, and community protection.",
        defaultJoined: "Online 24/7 across clusters",
        defaultImage: "nora.png",
        isApp: true,
        defaultLinks: {
            invite: "/install",
            docs: "/docs"
        }
    },
    {
        id: "941084096673755188",
        username: "solorads",
        defaultName: "solorads",
        defaultRole: "Tester & Contributor",
        roleClass: "contributor",
        defaultBio: "Provides feature ideas, beta tests release candidates, and supports server integrations.",
        defaultJoined: "Feb 2022",
        defaultImage: "nora.png",
        defaultLinks: {
            roblox: "https://www.roblox.com/users/2987228682/profile",
            discord: "https://discord.com/users/941084096673755188"
        }
    },
    {
        id: "1301949827701149697",
        username: "discounted_chaos",
        defaultName: "discounted_chaos",
        defaultRole: "Administrator",
        roleClass: "admin",
        defaultBio: "\"The dumbass\" • Community administrator.",
        defaultJoined: "Nov 2024",
        defaultImage: "nora.png",
        defaultLinks: {
            discord: "https://discord.com/users/1301949827701149697"
        }
    },
    {
        id: "930089787052916797",
        username: "thevoid_8095",
        defaultName: "Mr. Void",
        defaultRole: "Partner",
        roleClass: "partner",
        defaultBio: "Official Partner of Nora Studio.",
        defaultJoined: "Jan 2022",
        defaultImage: "https://cdn.discordapp.com/avatars/930089787052916797/60a4180d941c5b636b362e922c19ce6d.png?size=512",
        defaultLinks: {
            discord: "https://discord.com/users/930089787052916797"
        }
    },
    {
        id: "1387499169870254230",
        username: "boris10106",
        defaultName: "boris10106",
        defaultRole: "Community Friend",
        roleClass: "friend",
        defaultBio: "The cameras are on my big toe now.",
        defaultJoined: "Jun 2025",
        defaultImage: "nora.png",
        defaultLinks: {
            discord: "https://discord.com/users/1387499169870254230"
        }
    },
    {
        id: "1127254357059047546",
        username: "yunex0",
        defaultName: "yunex0",
        defaultRole: "Security Bug Hunter",
        roleClass: "security",
        defaultBio: "Security Researcher & Bug Hunter.",
        defaultJoined: "Jul 2023",
        defaultImage: "https://cdn.discordapp.com/avatars/1127254357059047546/bd55efa05d2a138febea64b9fee3dca8.webp?size=512",
        defaultLinks: {
            hackerone: "https://hackerone.com/yunex0?type=user",
            discord: "https://discord.com/users/1127254357059047546"
        }
    }
];

// Helper: Check if user ID qualifies as a recognized team member
function isRecognizedTeamMember(userId, prefs, discordClient) {
    if (!userId) return false;
    const uid = String(userId);
    try {
        const ivn = require('./utils/internalVerificationNetwork');
        if (ivn.isTeamMember(uid)) return true;
    } catch (_) { }
    if (TEAM_MEMBERS_DIRECTORY.some(m => m.id === uid)) return true;
    if (prefs && (prefs.isTeamMember || prefs.hasTeamCard)) return true;
    const APP_OWNER_IDS = [process.env.APP_OWNER_ID || '1214048435632603137', '1366229304257544213'];
    if (APP_OWNER_IDS.includes(uid)) return true;
    const cl = discordClient || (typeof client !== 'undefined' ? client : null);
    if (cl && cl.application && cl.application.owner) {
        if (cl.application.owner.id === uid) return true;
        if (cl.application.owner.members && cl.application.owner.members.has(uid)) return true;
    }
    return false;
}

// In-memory cache for live Discord user profiles on team directory to prevent rate limits
const teamDiscordUserCache = new Map();
async function fetchDiscordUserData(userId, forceRefresh = false) {
    if (!userId || !/^\d{17,20}$/.test(String(userId).trim()) || String(userId).trim() === '1375943730951098549') return null;
    const safeUserId = encodeURIComponent(String(userId).trim());
    const now = Date.now();
    const cached = teamDiscordUserCache.get(safeUserId);
    if (!forceRefresh && cached && cached.expires > now) {
        return cached.user;
    }

    let user = null;
    // 1. Try Discord REST API first when bot token is configured (returns banner, banner_color & accent_color)
    if (process.env.TOKEN) {
        try {
            const cleanToken = (process.env.TOKEN || '').trim().replace(/^["']|["']$/g, '');
            const fetch = require('node-fetch');
            const targetUrl = new URL(`https://discord.com/api/v10/users/${safeUserId}`);
            const r = await fetch(targetUrl.toString(), {
                headers: { Authorization: `Bot ${cleanToken}` },
                timeout: 4000
            });
            if (r.ok) {
                user = await r.json();
            }
        } catch (e) { }
    }

    // 2. Fallback to Discord.js client cache/fetch
    if (!user && typeof client !== 'undefined' && client && client.users) {
        try {
            user = await client.users.fetch(safeUserId, { force: !!forceRefresh }).catch(() => null);
        } catch (e) { }
    }

    if (user) {
        const id = String(user.id);
        const username = user.username;
        const globalName = user.global_name || user.globalName || user.username;
        const avatarHash = user.avatar;
        const isAnimated = typeof avatarHash === 'string' && avatarHash.startsWith('a_');
        let avatarUrl;
        if (typeof user.displayAvatarURL === 'function') {
            avatarUrl = user.displayAvatarURL({ size: 512, forceStatic: false });
        } else if (avatarHash) {
            avatarUrl = `https://cdn.discordapp.com/avatars/${id}/${avatarHash}.${isAnimated ? 'gif' : 'png'}?size=512`;
        } else {
            try {
                const disc = (BigInt(id) >> 22n) % 6n;
                avatarUrl = `https://cdn.discordapp.com/embed/avatars/${disc}.png`;
            } catch (e) {
                avatarUrl = 'https://cdn.discordapp.com/embed/avatars/0.png';
            }
        }

        const bannerHash = user.banner;
        const isBannerAnimated = typeof bannerHash === 'string' && bannerHash.startsWith('a_');
        let bannerUrl = null;
        if (typeof user.bannerURL === 'function' && bannerHash) {
            bannerUrl = user.bannerURL({ size: 1024, forceStatic: false });
        } else if (bannerHash) {
            bannerUrl = `https://cdn.discordapp.com/banners/${id}/${bannerHash}.${isBannerAnimated ? 'gif' : 'png'}?size=1024`;
        }

        let accentColor = user.banner_color || user.hexAccentColor || null;
        if (!accentColor && typeof user.accent_color === 'number') {
            accentColor = '#' + user.accent_color.toString(16).padStart(6, '0');
        }

        let flags = 0;
        if (user.flags && typeof user.flags.bitfield === 'number') {
            flags = user.flags.bitfield;
        } else if (typeof user.public_flags === 'number') {
            flags = user.public_flags;
        } else if (typeof user.flags === 'number') {
            flags = user.flags;
        }

        const result = {
            id,
            username,
            globalName,
            avatarUrl,
            isAnimatedAvatar: isAnimated,
            bannerUrl,
            isAnimatedBanner: isBannerAnimated,
            accentColor,
            public_flags: flags
        };
        teamDiscordUserCache.set(String(userId), {
            user: result,
            expires: now + 10 * 60 * 1000
        });
        return result;
    }
    return null;
}

// Live Discord presence lookup across bot's mutual servers
function getDiscordUserStatus(userId) {
    if (!userId) return 'offline';
    const uid = String(userId).trim();
    if (uid === '1375943730951098549') return 'online'; // Nora Bot is online
    if (typeof client !== 'undefined' && client && client.guilds) {
        for (const guild of client.guilds.cache.values()) {
            const pres = guild.presences?.cache?.get(uid);
            if (pres && pres.status) return pres.status;
            const mem = guild.members?.cache?.get(uid);
            if (mem?.presence?.status) return mem.presence.status;
        }
    }
    return 'offline';
}

// Strict per-card permission enforcement: staff may only edit their own card unless Founder edits Nora App Card
const FOUNDER_OWNER_ID = '1214048435632603137';
const NORA_APP_CARD_ID = '1375943730951098549';

function canEditTeamCard(authedUserId, targetCardId) {
    if (!authedUserId || !targetCardId) return false;
    const aId = String(authedUserId).trim();
    const tId = String(targetCardId).trim();
    if (aId === tId) return true;
    if (aId === FOUNDER_OWNER_ID && tId === NORA_APP_CARD_ID) return true;
    return false;
}

function getEditableTeamCards(authedUserId, authedUserName) {
    const aId = String(authedUserId).trim();
    const list = [
        { id: aId, label: `${authedUserName || 'My Card'}` }
    ];
    if (aId === FOUNDER_OWNER_ID) {
        list.push({ id: NORA_APP_CARD_ID, label: 'Nora (Official App Card)' });
    }
    return list;
}

function resolveTeamCardPrivacy(p, defIsApp = false) {
    let linksObj = {};
    if (p && p.teamCardLinks) {
        try {
            linksObj = typeof p.teamCardLinks === 'string' ? JSON.parse(p.teamCardLinks) : p.teamCardLinks;
        } catch (_) { }
    }
    const cust = (linksObj && typeof linksObj.customization === 'object') ? linksObj.customization : {};
    const optIn = (cust && typeof cust.privacyOptIn === 'object') ? cust.privacyOptIn : null;

    // Opt-in privacy defaults for human staff cards: ID, Availability, Discord Link, Bio & External Links stay hidden unless explicitly opted in
    const showUserId = !defIsApp && (optIn && typeof optIn.showUserId === 'boolean'
        ? optIn.showUserId
        : Boolean(p && p.teamCardHideUserId === false && p.teamCardLinks && String(p.teamCardLinks).includes('showUserId')));
    const showAvailability = optIn && typeof optIn.showAvailability === 'boolean'
        ? optIn.showAvailability
        : Boolean(defIsApp || (p && p.teamCardShowAvailability === true));
    const showBio = defIsApp || (optIn && typeof optIn.showBio === 'boolean'
        ? optIn.showBio
        : Boolean(p && p.teamCardHideBio === false && p.teamCardLinks && String(p.teamCardLinks).includes('showBio')));
    const showLinks = defIsApp || (optIn && typeof optIn.showLinks === 'boolean'
        ? optIn.showLinks
        : Boolean(p && p.teamCardHideLinks === false && p.teamCardLinks && String(p.teamCardLinks).includes('showLinks')));
    const showDiscord = !defIsApp && (optIn && typeof optIn.showDiscord === 'boolean'
        ? optIn.showDiscord
        : Boolean(p && p.teamCardHideDiscord === false && p.teamCardLinks && String(p.teamCardLinks).includes('showDiscord')));
    const showRole = !(p && p.teamCardHideRole);
    const showJoinDate = !(p && p.teamCardHideJoinDate);
    const showBadges = !(p && p.teamCardHideBadges);

    return { showUserId, showAvailability, showBio, showLinks, showDiscord, showRole, showJoinDate, showBadges, linksObj, cust };
}

// GET /api/team/cards — Returns privacy-filtered public list of team cards (opt-in ID & availability hidden by default)
app.get(['/api/team/cards', '/api/user/team-cards'], async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    try {
        const crypto = require('crypto');
        const UserPrefs = require('./database/models/UserPrefs');
        const teamMemberIds = TEAM_MEMBERS_DIRECTORY.map(m => String(m.id));
        const allPrefs = await UserPrefs.findAll({
            where: { userId: teamMemberIds },
            attributes: { exclude: ['rankCardBackgroundImage', 'customRankCardBg', 'customLevelUpBg', 'dashboardBgImage'] }
        }).catch(() => []);
        const prefsMap = new Map();
        for (const p of allPrefs) {
            prefsMap.set(String(p.userId), p);
        }

        const buildOpaqueKey = (uid, uname) => {
            const hash = crypto.createHash('sha256').update(String(uid)).digest('hex').slice(0, 10);
            return `staff_${String(uname || 'member').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase()}_${hash}`;
        };

        const cards = [];
        const seenIds = new Set();
        for (const def of TEAM_MEMBERS_DIRECTORY) {
            seenIds.add(String(def.id));
            const p = prefsMap.get(String(def.id));
            if (p && p.teamCardHideCard) continue;

            const priv = resolveTeamCardPrivacy(p, !!def.isApp);
            let links = {};
            if (priv.showLinks) {
                links = def.defaultLinks ? { ...def.defaultLinks } : {};
                if (priv.linksObj && typeof priv.linksObj === 'object') {
                    links = { ...links, ...priv.linksObj };
                }
                if (priv.showDiscord) {
                    links.discord = links.discord || `https://discord.com/users/${def.id}`;
                } else {
                    delete links.discord;
                }
            } else {
                links = { customization: priv.cust };
            }

            let bio = null;
            if (priv.showBio) {
                bio = (p && p.teamCardDescription !== null && p.teamCardDescription !== undefined)
                    ? p.teamCardDescription
                    : def.defaultBio;
            }

            const discordUser = def.isApp ? null : await fetchDiscordUserData(def.id);
            const liveUsername = (p && p.teamCardUsername) ? p.teamCardUsername : (discordUser?.username || def.username);
            const liveDisplayName = (p && p.teamCardDisplayName) ? p.teamCardDisplayName : (discordUser?.globalName || def.defaultName || liveUsername);
            const liveAvatar = (p && p.teamCardImage) ? p.teamCardImage : (def.isApp ? 'nora.png' : (discordUser?.avatarUrl || def.defaultImage || 'nora.png'));
            const liveBanner = (p && p.teamCardBanner) ? p.teamCardBanner : (discordUser?.bannerUrl || (discordUser?.accentColor ? `linear-gradient(135deg, ${discordUser.accentColor}38, #0d0f14)` : null));
            const status = priv.showAvailability ? (def.isApp ? 'online' : getDiscordUserStatus(def.id)) : null;

            cards.push({
                id: priv.showUserId ? def.id : buildOpaqueKey(def.id, liveUsername),
                displayUserId: priv.showUserId ? (priv.cust.customUserId || def.id) : null,
                username: liveUsername,
                displayName: liveDisplayName,
                role: priv.showRole ? (priv.cust.customRole || (p && p.teamCardRole) || def.defaultRole) : null,
                roleClass: def.roleClass,
                bio,
                joined: priv.showJoinDate ? def.defaultJoined : null,
                image: liveAvatar,
                banner: liveBanner,
                textColor: (p && p.teamCardTextColor) ? p.teamCardTextColor : null,
                glowColor: (p && p.teamCardGlowColor) ? p.teamCardGlowColor : (discordUser?.accentColor || null),
                links,
                status,
                public_flags: priv.showBadges ? (discordUser?.public_flags || 0) : 0,
                hideRole: !priv.showRole,
                hideJoinDate: !priv.showJoinDate,
                hideCard: !!(p && p.teamCardHideCard),
                hideDiscord: !priv.showDiscord,
                hideBadges: !priv.showBadges,
                hideUserId: !priv.showUserId,
                hideAvailability: !priv.showAvailability,
                hideBio: !priv.showBio,
                hideLinks: !priv.showLinks,
                isApp: !!def.isApp
            });
        }

        for (const p of allPrefs) {
            if (seenIds.has(String(p.userId))) continue;
            if ((p.isTeamMember || p.hasTeamCard) && !p.teamCardHideCard) {
                seenIds.add(String(p.userId));
                const priv = resolveTeamCardPrivacy(p, false);
                let links = priv.showLinks && priv.linksObj ? { ...priv.linksObj } : { customization: priv.cust };
                if (priv.showLinks && priv.showDiscord) {
                    links.discord = links.discord || `https://discord.com/users/${p.userId}`;
                } else {
                    delete links.discord;
                }
                const discordUser = await fetchDiscordUserData(p.userId);
                const liveUsername = p.teamCardUsername || discordUser?.username || p.username || 'staff';
                const liveDisplayName = p.teamCardDisplayName || discordUser?.globalName || liveUsername || 'Team Member';
                const liveAvatar = p.teamCardImage || discordUser?.avatarUrl || 'nora.png';
                const liveBanner = p.teamCardBanner || discordUser?.bannerUrl || (discordUser?.accentColor ? `linear-gradient(135deg, ${discordUser.accentColor}38, #0d0f14)` : null);

                cards.push({
                    id: priv.showUserId ? p.userId : buildOpaqueKey(p.userId, liveUsername),
                    displayUserId: priv.showUserId ? (priv.cust.customUserId || p.userId) : null,
                    username: liveUsername,
                    displayName: liveDisplayName,
                    role: priv.showRole ? (priv.cust.customRole || p.teamCardRole || 'Team Member') : null,
                    roleClass: 'member',
                    bio: priv.showBio ? (p.teamCardDescription || '') : null,
                    joined: priv.showJoinDate ? (p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short' }) : 'Recently') : null,
                    image: liveAvatar,
                    banner: liveBanner,
                    textColor: p.teamCardTextColor || null,
                    glowColor: p.teamCardGlowColor || discordUser?.accentColor || null,
                    links,
                    status: priv.showAvailability ? getDiscordUserStatus(p.userId) : null,
                    public_flags: priv.showBadges ? (discordUser?.public_flags || 0) : 0,
                    hideRole: !priv.showRole,
                    hideJoinDate: !priv.showJoinDate,
                    hideCard: !!p.teamCardHideCard,
                    hideDiscord: !priv.showDiscord,
                    hideBadges: !priv.showBadges,
                    hideUserId: !priv.showUserId,
                    hideAvailability: !priv.showAvailability,
                    hideBio: !priv.showBio,
                    hideLinks: !priv.showLinks,
                    isApp: false
                });
            }
        }

        res.json({ success: true, cards, teamCards: cards });
    } catch (e) {
        console.error('Error in /api/team/cards:', e);
        res.status(500).json({ success: false, error: e.message });
    }
});

// GET /api/team/audit — Profile change audit log (staff sees own entries; Founder sees full log)
app.get('/api/team/audit', ipRateLimiter, async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) return res.status(401).json({ success: false, error: 'Unauthorized: Discord login required' });
    try {
        const user = await getDiscordUser(token);
        if (!user || !user.id) return res.status(401).json({ success: false, error: 'Invalid Discord token' });
        const UserPrefs = require('./database/models/UserPrefs');
        const [userPrefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
        const isOwner = String(user.id) === FOUNDER_OWNER_ID;
        const isTeam = isOwner || isRecognizedTeamMember(user.id, userPrefs, client);
        if (!isTeam) return res.status(403).json({ success: false, error: 'Forbidden: Verified staff access required' });
        const { getTeamAuditEvents } = require('./utils/teamAudit');
        const entries = getTeamAuditEvents({ actorId: user.id, limit: Number(req.query.limit) || 40, isOwner });
        return res.json({ success: true, isOwner, entries });
    } catch (e) {
        return handleRouteError(res, e, '/api/team/audit');
    }
});

// GET /api/team/my-card — Staff member inspects own card strictly (Founder also manages Nora App Card)
app.get('/api/team/my-card', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const token = extractBearerToken(req);
    if (!token) {
        return res.status(401).json({ authenticated: false, error: 'Unauthorized: Discord login required' });
    }
    const forceDiscordRefresh = req.query.refreshDiscord === '1' || req.query.refreshDiscord === 'true';
    try {
        const user = await getDiscordUser(token, forceDiscordRefresh);
        if (!user || !user.id) return res.status(401).json({ authenticated: false, error: 'Invalid Discord token' });

        const UserPrefs = require('./database/models/UserPrefs');
        const [userPrefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });

        const isTeam = isRecognizedTeamMember(user.id, userPrefs, req.client || (typeof client !== 'undefined' ? client : null));
        if (!isTeam) {
            return res.json({ authenticated: true, isTeamMember: false, user: { id: user.id, username: user.username, global_name: user.global_name } });
        }

        const targetCardId = String(req.query.targetCardId || req.query.targetUserId || user.id).trim();
        if (!canEditTeamCard(user.id, targetCardId)) {
            return res.status(403).json({ success: false, error: 'Forbidden: You can only view/edit your own directory card.' });
        }

        const [prefs] = (targetCardId === String(user.id))
            ? [userPrefs]
            : await UserPrefs.findOrCreate({ where: { userId: targetCardId } });

        const isAnimated = user.avatar && user.avatar.startsWith('a_');
        const authedDiscordAvatar = user.avatar
            ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${isAnimated ? 'gif' : 'png'}?size=512`
            : `https://cdn.discordapp.com/embed/avatars/${(BigInt(user.id) >> 22n) % 6n}.png`;
        const authedBanner = user.banner
            ? `https://cdn.discordapp.com/banners/${user.id}/${user.banner}.${user.banner.startsWith('a_') ? 'gif' : 'png'}?size=1024`
            : null;
        let authedAccent = user.banner_color || null;
        if (!authedAccent && typeof user.accent_color === 'number') {
            authedAccent = '#' + user.accent_color.toString(16).padStart(6, '0');
        }

        const def = TEAM_MEMBERS_DIRECTORY.find(m => m.id === targetCardId) || {
            id: targetCardId,
            username: targetCardId,
            defaultName: 'Staff Member',
            defaultRole: 'Team Member',
            roleClass: 'member',
            defaultBio: '',
            defaultJoined: 'Joined: Recently',
            defaultImage: targetCardId === NORA_APP_CARD_ID ? 'nora.png' : authedDiscordAvatar,
            defaultLinks: targetCardId === NORA_APP_CARD_ID ? { invite: '/install', docs: '/docs' } : { discord: `https://discord.com/users/${targetCardId}` }
        };

        const discTarget = (!def.isApp) ? await fetchDiscordUserData(targetCardId, forceDiscordRefresh) : null;
        const liveDiscordProfile = {
            id: targetCardId,
            username: discTarget?.username || (targetCardId === String(user.id) ? user.username : def.username),
            displayName: discTarget?.globalName || (targetCardId === String(user.id) ? (user.global_name || user.username) : def.defaultName),
            avatarUrl: targetCardId === NORA_APP_CARD_ID ? 'nora.png' : (discTarget?.avatarUrl || (targetCardId === String(user.id) ? authedDiscordAvatar : def.defaultImage)),
            bannerUrl: discTarget?.bannerUrl || (targetCardId === String(user.id) ? authedBanner : null),
            accentColor: discTarget?.accentColor || (targetCardId === String(user.id) ? authedAccent : null) || '#38bdf8',
            public_flags: discTarget?.public_flags || (targetCardId === String(user.id) ? (user.public_flags || 0) : 0)
        };

        const priv = resolveTeamCardPrivacy(prefs, !!def.isApp);
        let links = def.defaultLinks ? { ...def.defaultLinks } : {};
        if (priv.linksObj && typeof priv.linksObj === 'object') {
            links = { ...links, ...priv.linksObj };
        }
        if (priv.showDiscord) {
            links.discord = links.discord || `https://discord.com/users/${targetCardId}`;
        } else {
            delete links.discord;
        }

        const editableCards = getEditableTeamCards(user.id, user.global_name || user.username);
        if (forceDiscordRefresh) {
            try {
                const { recordTeamAuditEvent } = require('./utils/teamAudit');
                recordTeamAuditEvent({
                    actorId: user.id,
                    actorTag: user.username,
                    targetCardId,
                    action: 'import_discord_preview',
                    changedFields: ['discordProfile'],
                    ip: getRealIP(req)
                });
            } catch (_) { }
        }

        res.json({
            authenticated: true,
            isTeamMember: true,
            editableCards,
            activeCardId: targetCardId,
            user: {
                id: user.id,
                username: user.username,
                global_name: user.global_name,
                avatar: authedDiscordAvatar,
                banner: authedBanner,
                accentColor: authedAccent,
                public_flags: user.public_flags || 0
            },
            discordProfile: liveDiscordProfile,
            card: {
                id: targetCardId,
                displayUserId: priv.cust.customUserId || targetCardId,
                username: prefs.teamCardUsername || liveDiscordProfile.username || def.username,
                displayName: prefs.teamCardDisplayName || liveDiscordProfile.displayName || def.defaultName,
                role: priv.cust.customRole || prefs.teamCardRole || def.defaultRole,
                roleClass: def.roleClass,
                description: prefs.teamCardDescription !== null && prefs.teamCardDescription !== undefined ? prefs.teamCardDescription : def.defaultBio,
                image: prefs.teamCardImage || liveDiscordProfile.avatarUrl,
                banner: prefs.teamCardBanner || liveDiscordProfile.bannerUrl || '',
                textColor: prefs.teamCardTextColor || null,
                glowColor: prefs.teamCardGlowColor || liveDiscordProfile.accentColor || null,
                public_flags: liveDiscordProfile.public_flags || 0,
                links: links || {},
                hideRole: !priv.showRole,
                hideJoinDate: !priv.showJoinDate,
                hideCard: !!prefs.teamCardHideCard,
                hideDiscord: !priv.showDiscord,
                hideBadges: !priv.showBadges,
                hideUserId: !priv.showUserId,
                showAvailability: priv.showAvailability,
                hideAvailability: !priv.showAvailability,
                hideBio: !priv.showBio,
                hideLinks: !priv.showLinks,
                isApp: !!def.isApp
            }
        });
    } catch (e) {
        console.error('Error in /api/team/my-card:', e);
        handleRouteError(res, e, '/api/team/my-card');
    }
});

// POST /api/team/my-card — Strict per-card ownership + opt-in privacy + immutable audit log
app.post('/api/team/my-card', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
        return res.status(401).json({ success: false, error: 'Unauthorized: Discord login required' });
    }
    try {
        const user = await getDiscordUser(token);
        if (!user || !user.id) return res.status(401).json({ success: false, error: 'Invalid Discord token' });

        const UserPrefs = require('./database/models/UserPrefs');
        const [userPrefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });

        const isTeam = isRecognizedTeamMember(user.id, userPrefs, req.client || (typeof client !== 'undefined' ? client : null));
        if (!isTeam) {
            return res.status(403).json({ success: false, error: 'You do not have permission to manage a team card.' });
        }

        const targetCardId = String(req.body.targetCardId || req.body.targetUserId || user.id).trim();
        if (!canEditTeamCard(user.id, targetCardId)) {
            try {
                const { recordTeamAuditEvent } = require('./utils/teamAudit');
                recordTeamAuditEvent({
                    actorId: user.id,
                    actorTag: user.username,
                    targetCardId,
                    action: 'denied_card_mutation',
                    changedFields: [],
                    ip: getRealIP(req)
                });
            } catch (_) { }
            return res.status(403).json({ success: false, error: 'Forbidden: Server rejected edit to another staff member card.' });
        }

        const [prefs] = (targetCardId === String(user.id))
            ? [userPrefs]
            : await UserPrefs.findOrCreate({ where: { userId: targetCardId } });

        const {
            displayName,
            username,
            role,
            description,
            image,
            banner,
            textColor,
            glowColor,
            links,
            hideRole,
            hideJoinDate,
            hideCard,
            hideDiscord,
            hideBadges,
            hideUserId,
            showAvailability,
            hideBio,
            hideLinks
        } = req.body;

        const { saveBase64Image } = require('./utils/imageSaver');
        const changedFields = [];

        if (displayName !== undefined) { prefs.teamCardDisplayName = displayName ? String(displayName).trim().slice(0, 60) : null; changedFields.push('displayName'); }
        if (username !== undefined) { prefs.teamCardUsername = username ? String(username).replace(/^@+/, '').trim().slice(0, 40) : null; changedFields.push('username'); }
        if (role !== undefined) { prefs.teamCardRole = role ? String(role).trim().slice(0, 40) : null; changedFields.push('role'); }
        if (description !== undefined) {
            changedFields.push('description');
            if (description === null || description === '') {
                prefs.teamCardDescription = null;
            } else {
                let cleanBio = String(description).slice(0, 420);
                const bioLines = cleanBio.split(/\r?\n/);
                if (bioLines.length > 6) {
                    cleanBio = bioLines.slice(0, 6).join('\n');
                }
                prefs.teamCardDescription = cleanBio;
            }
        }
        if (image !== undefined) {
            changedFields.push('image');
            if (image && typeof image === 'string' && image.startsWith('data:image/')) {
                prefs.teamCardImage = saveBase64Image(image, 'team_avatar');
            } else {
                prefs.teamCardImage = image ? String(image).trim() : null;
            }
        }
        if (banner !== undefined) {
            changedFields.push('banner');
            if (banner && typeof banner === 'string' && banner.startsWith('data:image/')) {
                prefs.teamCardBanner = saveBase64Image(banner, 'team_bg');
            } else {
                prefs.teamCardBanner = banner ? String(banner).trim() : null;
            }
        }
        if (textColor !== undefined) {
            changedFields.push('textColor');
            prefs.teamCardTextColor = textColor ? String(textColor).trim().slice(0, 30) : null;
        }
        if (glowColor !== undefined) {
            changedFields.push('glowColor');
            prefs.teamCardGlowColor = glowColor ? String(glowColor).trim().slice(0, 30) : null;
        }
        if (links !== undefined) {
            changedFields.push('links');
            const safeLinksObj = typeof links === 'object' && links !== null ? { ...links } : {};
            delete safeLinksObj.other3;
            safeLinksObj.customization = Object.assign({}, safeLinksObj.customization || {}, {
                privacyOptIn: {
                    showUserId: !(hideUserId !== undefined ? !!hideUserId : !!prefs.teamCardHideUserId),
                    showAvailability: showAvailability !== undefined ? !!showAvailability : !!prefs.teamCardShowAvailability,
                    showBio: !(hideBio !== undefined ? !!hideBio : !!prefs.teamCardHideBio),
                    showLinks: !(hideLinks !== undefined ? !!hideLinks : !!prefs.teamCardHideLinks),
                    showDiscord: !(hideDiscord !== undefined ? !!hideDiscord : !!prefs.teamCardHideDiscord)
                }
            });
            prefs.teamCardLinks = JSON.stringify(safeLinksObj);
        }
        if (hideRole !== undefined) { prefs.teamCardHideRole = !!hideRole; changedFields.push('hideRole'); }
        if (hideJoinDate !== undefined) { prefs.teamCardHideJoinDate = !!hideJoinDate; changedFields.push('hideJoinDate'); }
        if (hideCard !== undefined) { prefs.teamCardHideCard = !!hideCard; changedFields.push('hideCard'); }
        if (hideDiscord !== undefined) { prefs.teamCardHideDiscord = !!hideDiscord; changedFields.push('hideDiscord'); }
        if (hideBadges !== undefined) { prefs.teamCardHideBadges = !!hideBadges; changedFields.push('hideBadges'); }
        if (hideUserId !== undefined) { prefs.teamCardHideUserId = !!hideUserId; changedFields.push('hideUserId'); }
        if (showAvailability !== undefined) { prefs.teamCardShowAvailability = !!showAvailability; changedFields.push('showAvailability'); }
        if (hideBio !== undefined) { prefs.teamCardHideBio = !!hideBio; changedFields.push('hideBio'); }
        if (hideLinks !== undefined) { prefs.teamCardHideLinks = !!hideLinks; changedFields.push('hideLinks'); }

        if (targetCardId === String(user.id) && user.username && !prefs.teamCardUsername) {
            prefs.teamCardUsername = user.username;
        }
        prefs.hasTeamCard = true;
        prefs.isTeamMember = true;
        await prefs.save();

        const { recordTeamAuditEvent } = require('./utils/teamAudit');
        const auditEntry = recordTeamAuditEvent({
            actorId: user.id,
            actorTag: user.username,
            targetCardId,
            action: 'update_card',
            changedFields,
            visibilitySummary: {
                showUserId: !prefs.teamCardHideUserId,
                showAvailability: !!prefs.teamCardShowAvailability,
                showBio: !prefs.teamCardHideBio,
                showLinks: !prefs.teamCardHideLinks,
                showDiscord: !prefs.teamCardHideDiscord,
                hideCard: !!prefs.teamCardHideCard
            },
            ip: getRealIP(req)
        });

        res.json({
            success: true,
            message: 'Team card updated and audited successfully!',
            targetCardId: targetCardId,
            auditId: auditEntry ? auditEntry.id : null,
            card: {
                id: targetCardId,
                username: prefs.teamCardUsername || (targetCardId === String(user.id) ? user.username : targetCardId),
                displayName: prefs.teamCardDisplayName,
                role: prefs.teamCardRole,
                description: prefs.teamCardDescription,
                image: prefs.teamCardImage,
                banner: prefs.teamCardBanner,
                textColor: prefs.teamCardTextColor,
                glowColor: prefs.teamCardGlowColor,
                links: typeof prefs.teamCardLinks === 'string' ? JSON.parse(prefs.teamCardLinks || '{}') : prefs.teamCardLinks,
                hideRole: prefs.teamCardHideRole,
                hideJoinDate: prefs.teamCardHideJoinDate,
                hideCard: prefs.teamCardHideCard,
                hideDiscord: prefs.teamCardHideDiscord,
                hideBadges: prefs.teamCardHideBadges,
                hideUserId: prefs.teamCardHideUserId,
                showAvailability: prefs.teamCardShowAvailability,
                hideAvailability: !prefs.teamCardShowAvailability,
                hideBio: prefs.teamCardHideBio,
                hideLinks: prefs.teamCardHideLinks
            }
        });
    } catch (e) {
        console.error('Error saving team card in /api/team/my-card:', e);
        handleRouteError(res, e, '/api/team/my-card');
    }
});

// GET /api/security-center/overview — Authenticated Security Center telemetry (Intents, Accounts, Retention, Audits)
app.get('/api/security-center/overview', ipRateLimiter, async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
        return res.status(401).json({ success: false, error: 'Unauthorized: Discord sign-in required for Security Center.' });
    }
    try {
        const user = await getDiscordUser(token);
        if (!user || !user.id) return res.status(401).json({ success: false, error: 'Invalid Discord session' });

        const Session = require('./database/models/Session');
        const RobloxVerify = require('./database/models/RobloxVerify');
        const ActionLog = require('./database/models/ActionLog');
        const UserPrefs = require('./database/models/UserPrefs');
        const { getTeamAuditEvents } = require('./utils/teamAudit');

        const [prefs, activeSessionsCount, robloxLink, recentActions] = await Promise.all([
            UserPrefs.findOne({ where: { userId: user.id } }).catch(() => null),
            Session.count({ where: { userId: user.id } }).catch(() => 0),
            RobloxVerify.findOne({ where: { discordId: user.id } }).catch(() => null),
            ActionLog.findAll({
                where: { userId: user.id },
                order: [['createdAt', 'DESC']],
                limit: 12
            }).catch(() => [])
        ]);

        const isOwner = String(user.id) === FOUNDER_OWNER_ID;
        const intentPosture = getIntentSecurityPosture();
        const commandSummary = require('./utils/commandStats').computeCommandSummary();
        const teamAudits = getTeamAuditEvents({ actorId: user.id, limit: 12, isOwner });

        return res.json({
            success: true,
            user: {
                id: user.id,
                username: user.username,
                globalName: user.global_name || user.username
            },
            commandCount: commandSummary.commandCount,
            intents: {
                profile: intentPosture.profile,
                list: [
                    { name: 'Guilds', required: true, active: true, purpose: 'Core server identification & role metadata' },
                    { name: 'GuildMessages', required: true, active: true, purpose: 'Receives @Nora mention commands & native interaction context' },
                    { name: 'AutoModerationExecution / Configuration', required: true, active: true, purpose: 'Monitors native Discord AutoMod triggers without hoarding chat logs' },
                    { name: 'DirectMessages', required: true, active: true, purpose: 'Delivers /mycard privacy exports and confirmation receipts' },
                    { name: 'MessageContent (Privileged)', required: false, active: intentPosture.flags.messageContent, purpose: 'Optional: keyword autoresponders, custom heuristic filters, and transitioning prefix commands until Feb 25, 2027' },
                    { name: 'GuildMembers (Privileged)', required: false, active: intentPosture.flags.guildMembers, purpose: 'Optional: welcome/departure triggers and verification gate role assignment' },
                    { name: 'GuildPresences (Privileged)', required: false, active: intentPosture.flags.guildPresences, purpose: 'Optional: opt-in team availability badges & promoter status checks' },
                    { name: 'GuildVoiceStates', required: false, active: intentPosture.flags.guildVoiceStates, purpose: 'Optional: voice XP & temporary voice activity lock rooms' }
                ],
                recommendedBotPermissions: ['ManageRoles', 'ManageChannels', 'ModerateMembers', 'KickMembers', 'BanMembers', 'ManageMessages', 'SendMessages', 'EmbedLinks']
            },
            connectedAccounts: {
                discord: { connected: true, userId: user.id, username: user.username, scopes: ['identify', 'guilds'] },
                roblox: robloxLink ? { connected: true, robloxId: robloxLink.robloxId, robloxUsername: robloxLink.robloxUsername } : { connected: false },
                activeWebSessions: activeSessionsCount
            },
            dataRetention: {
                inspectionLatencyTargetMs: 4,
                maxVolatileRamCeilingMs: 25,
                persistentChatRetentionMs: 0,
                encryptionAlgorithm: 'AES-256-GCM',
                selfServiceErasureCommand: '/mycard',
                thirdPartyDependencies: [
                    { service: 'Discord API & Gateway', purpose: 'OAuth2 login, slash commands, role & AutoMod execution' },
                    { service: 'Google Fonts & FontAwesome CDN (SRI pinned)', purpose: 'Typography & vector UI icons (strict referrer isolation)' },
                    { service: 'Cloudflare Edge & Proxy Tunnel', purpose: 'TLS termination, DDoS mitigation & optional privacy analytics' }
                ]
            },
            auditHistory: {
                actionLogs: (recentActions || []).map(a => ({
                    id: a.id,
                    guildId: a.guildId,
                    action: a.action || a.actionType,
                    details: a.details || a.summary || '',
                    createdAt: a.createdAt
                })),
                teamProfileAudits: teamAudits
            },
            privacySettings: {
                hideTeamUserId: prefs ? !!prefs.teamCardHideUserId : true,
                showTeamAvailability: prefs ? !!prefs.teamCardShowAvailability : false
            }
        });
    } catch (e) {
        return handleRouteError(res, e, '/api/security-center/overview');
    }
});


app.get('/api/user/profile', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const UserPrefs = require('./database/models/UserPrefs');
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
        const safePrefs = typeof prefs.toJSON === 'function' ? prefs.toJSON() : { ...prefs };
        safePrefs.dashboardBgImage = null;
        safePrefs.dashboardBgType = 'none';
        safePrefs.dashboardBgOpacity = 0;
        safePrefs.dashboardBgBlur = 0;
        safePrefs.backgroundLocked = true;
        res.json({ success: true, prefs: safePrefs });
    } catch (e) {
        handleRouteError(res, e, '/api/user/profile');
    }
});

// Special Titles Catalog & Equipping for /mycard and Profile Tab
app.get('/api/user/titles', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const { TITLES_CATALOG, getUserTitleState } = require('./utils/titlesManager');
        const state = await getUserTitleState(user.id);
        res.json({
            success: true,
            userId: user.id,
            catalog: TITLES_CATALOG,
            ...state
        });
    } catch (e) {
        handleRouteError(res, e, '/api/user/titles');
    }
});

app.post('/api/user/titles/equip', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const { titleId } = req.body || {};
        const { equipTitle, getUserTitleState } = require('./utils/titlesManager');
        const result = await equipTitle(user.id, titleId || 'none');
        if (!result.ok) {
            return res.status(400).json({ error: result.error || 'Title could not be equipped.' });
        }
        const state = await getUserTitleState(user.id);
        res.json({ success: true, ...state });
    } catch (e) {
        handleRouteError(res, e, '/api/user/titles/equip');
    }
});

app.get('/api/klipy/search', async (req, res) => {
    const q = req.query.q || 'trending';
    const offset = parseInt(req.query.offset) || 0;
    try {
        const isTrending = (!q || q === 'trending');
        const endpoint = isTrending
            ? `https://api.giphy.com/v1/gifs/trending?api_key=dc6zaTOxFJmzC&limit=30&offset=${offset}`
            : `https://api.giphy.com/v1/gifs/search?api_key=dc6zaTOxFJmzC&q=${encodeURIComponent(q)}&limit=30&offset=${offset}`;

        const response = await axios.get(endpoint, { timeout: 6000 });
        const results = (response.data?.data || []).map(item => ({
            id: item.id,
            name: item.title || q,
            url: `https://media.giphy.com/media/${item.id}/giphy.gif`
        })).filter(r => r.url);

        res.json({ success: true, results, nextOffset: offset + results.length });
    } catch (e) {
        res.json({ success: false, results: [], nextOffset: 0 });
    }
});
// Image Proxy to safely load external images (Discord CDN, Giphy, Tenor, etc.) for canvas cropping without CORS taint
const ALLOWED_IMAGE_HOSTS = new Set([
    'cdn.discordapp.com',
    'media.discordapp.net',
    'images-ext-1.discordapp.net',
    'images-ext-2.discordapp.net',
    'media.giphy.com',
    'media0.giphy.com',
    'media1.giphy.com',
    'media2.giphy.com',
    'media3.giphy.com',
    'media4.giphy.com',
    'i.giphy.com',
    'tenor.com',
    'media.tenor.com',
    'c.tenor.com',
    'i.imgur.com',
    'imgur.com',
    'avatars.githubusercontent.com',
    'raw.githubusercontent.com',
    'tr.rbxcdn.com',
    't0.rbxcdn.com',
    't1.rbxcdn.com',
    't2.rbxcdn.com',
    't3.rbxcdn.com',
    't4.rbxcdn.com',
    't5.rbxcdn.com',
    't6.rbxcdn.com',
    't7.rbxcdn.com',
    'api.vaztinix.dev',
    'vaztinix.dev',
    'norabot.xyz',
    'norastudio.net'
]);

app.get('/api/proxy-image', async (req, res) => {
    const rawUrl = req.query.url;
    if (!rawUrl || typeof rawUrl !== 'string') return res.status(400).send('Missing url parameter');
    try {
        const parsed = new URL(rawUrl);
        // Strictly require HTTPS protocol and standard ports only
        if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) {
            return res.status(400).send('Target resource must use standard HTTPS');
        }

        // Whitelist trusted image CDN hosts to prevent Server-Side Request Forgery (SSRF)
        const host = parsed.hostname.toLowerCase();
        let safeHost = null;
        for (const allowed of ALLOWED_IMAGE_HOSTS) {
            if (allowed === host) {
                safeHost = allowed;
                break;
            }
        }
        if (!safeHost) {
            return res.status(403).send('Target host is not permitted by image proxy policy');
        }

        // Reconstruct target URL strictly from matched safeHost and validated path to eliminate SSRF risk
        if (!/^\/[a-zA-Z0-9_\-./%]*$/.test(parsed.pathname)) {
            return res.status(400).send('Invalid path format');
        }
        if (parsed.search && !/^\?[a-zA-Z0-9_\-&=%.]*$/.test(parsed.search)) {
            return res.status(400).send('Invalid query parameters');
        }

        const safeTargetUrl = `https://${safeHost}${parsed.pathname}${parsed.search || ''}`;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        const fetchRes = await fetch(safeTargetUrl, {
            signal: controller.signal,
            redirect: 'error',
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' }
        });
        clearTimeout(timeoutId);
        if (!fetchRes.ok) return res.status(502).send('Failed to fetch image');
        const contentType = fetchRes.headers.get('content-type') || '';
        if (!contentType.toLowerCase().startsWith('image/')) {
            return res.status(400).send('Target resource is not a valid image format');
        }
        const arrayBuf = await fetchRes.arrayBuffer();
        if (arrayBuf.byteLength > 15 * 1024 * 1024) {
            return res.status(413).send('Image exceeds size limit');
        }
        const buffer = Buffer.from(arrayBuf);
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.send(buffer);
    } catch (e) {
        res.status(500).send('Error proxying image');
    }
});


app.post('/api/user/profile', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const UserPrefs = require('./database/models/UserPrefs');
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });

        const { robloxPublic, profilePublic, bio, language, dashboardSettings, dmNotificationsEnabled, dmNotifLevels, dmNotifModeration, dmNotifBroadcasts, displayName, overwriteServerPresets, showAvatarInRankCard, rankCardThemeMode, rankCardCustomColor, rankCardBackgroundImage, teamCardDisplayName, teamCardDescription, teamCardBadges, teamCardLinks } = req.body;

        if (teamCardDisplayName !== undefined || teamCardDescription !== undefined || teamCardLinks !== undefined) {
            prefs.hasTeamCard = true;
        }
        if (teamCardDisplayName !== undefined) prefs.teamCardDisplayName = teamCardDisplayName;
        if (teamCardDescription !== undefined) prefs.teamCardDescription = teamCardDescription;
        if (teamCardBadges !== undefined) prefs.teamCardBadges = teamCardBadges;
        if (teamCardLinks !== undefined) prefs.teamCardLinks = typeof teamCardLinks === 'object' ? JSON.stringify(teamCardLinks) : teamCardLinks;

        if (robloxPublic !== undefined) prefs.robloxPublic = robloxPublic;
        if (profilePublic !== undefined) prefs.profilePublic = profilePublic;
        if (bio !== undefined) prefs.bio = bio;
        if (displayName !== undefined) prefs.displayName = displayName || null;
        if (dmNotificationsEnabled !== undefined) prefs.dmNotificationsEnabled = dmNotificationsEnabled;
        if (dmNotifLevels !== undefined) prefs.dmNotifLevels = dmNotifLevels;
        if (dmNotifModeration !== undefined) prefs.dmNotifModeration = dmNotifModeration;
        if (dmNotifBroadcasts !== undefined) prefs.dmNotifBroadcasts = dmNotifBroadcasts;
        if (overwriteServerPresets !== undefined) prefs.overwriteServerPresets = overwriteServerPresets;
        if (showAvatarInRankCard !== undefined) prefs.showAvatarInRankCard = showAvatarInRankCard;

        // Custom GIF Rank Cards & Color Builder are strictly exclusive to Studio Pro
        const { APP_OWNER_IDS, getLocalizedStudioProPricing } = require('./utils/premiumManager');
        const isUserPrem = APP_OWNER_IDS.includes(user.id) ||
            Boolean(prefs.isPremium || prefs.isManualPremium || (prefs.paidExpiresAt && new Date(prefs.paidExpiresAt).getTime() > Date.now()));

        if ((rankCardBackgroundImage || (rankCardCustomColor && rankCardCustomColor !== '#7c3aed') || rankCardThemeMode === 'image' || rankCardThemeMode === 'custom') && !isUserPrem) {
            const proPricing = getLocalizedStudioProPricing(prefs.language || req.headers['accept-language'] || 'en-US');
            return res.status(403).json({ error: `Custom GIF Rank Cards & Color Builder are exclusive to Studio Pro (${proPricing.short}).` });
        }

        if (rankCardThemeMode !== undefined) prefs.rankCardThemeMode = rankCardThemeMode;
        if (rankCardCustomColor !== undefined) prefs.rankCardCustomColor = rankCardCustomColor;
        if (rankCardBackgroundImage !== undefined) prefs.rankCardBackgroundImage = rankCardBackgroundImage;
        if (language !== undefined) {
            const cleanBodyLang = language === null ? 'en' : (String(language).trim() || 'en');
            prefs.language = cleanBodyLang;
            prefs.customTheme = cleanBodyLang;
        }
        let mergedDs = {};
        try {
            mergedDs = prefs.dashboardSettings ? JSON.parse(prefs.dashboardSettings) : {};
            if (!mergedDs || typeof mergedDs !== 'object') mergedDs = {};
        } catch (_) { mergedDs = {}; }
        if (dashboardSettings !== undefined) {
            try {
                const incomingDs = typeof dashboardSettings === 'object' ? dashboardSettings : JSON.parse(dashboardSettings);
                if (incomingDs && typeof incomingDs === 'object') {
                    mergedDs = Object.assign(mergedDs, incomingDs);
                }
            } catch (_) {
                prefs.dashboardSettings = typeof dashboardSettings === 'object' ? JSON.stringify(dashboardSettings) : dashboardSettings;
            }
        }
        if (req.body.inAppLanguage !== undefined) {
            const nextInApp = String(req.body.inAppLanguage).trim().toLowerCase() || 'auto';
            mergedDs.inAppLanguage = nextInApp;
            if (nextInApp === 'auto' || nextInApp === 'discord') {
                if (language === undefined) prefs.language = 'en';
            } else {
                const normInApp = nextInApp.split(/[-_]/)[0];
                if (normInApp) prefs.language = normInApp;
            }
        }
        if (req.body.uiOpacity !== undefined) {
            const rawOp = parseInt(req.body.uiOpacity, 10);
            if (Number.isFinite(rawOp)) mergedDs.uiOpacity = Math.max(10, Math.min(100, rawOp));
        }
        if (req.body.uiBlur !== undefined) {
            const rawBl = parseInt(req.body.uiBlur, 10);
            if (Number.isFinite(rawBl)) mergedDs.uiBlur = Math.max(0, Math.min(100, rawBl));
        }
        // Winter Mode and custom dashboard backgrounds are removed & locked.
        delete mergedDs.winterModeLockedUntil;
        delete mergedDs.winterModeEnabled;
        delete mergedDs.winterModePrefs;
        delete mergedDs.dashboardBgFraming;
        if (dashboardSettings !== undefined || req.body.inAppLanguage !== undefined || req.body.uiOpacity !== undefined || req.body.uiBlur !== undefined) {
            prefs.dashboardSettings = JSON.stringify(mergedDs);
        }
        prefs.dashboardBgImage = null;
        prefs.dashboardBgType = 'none';
        prefs.dashboardBgOpacity = 0;
        prefs.dashboardBgBlur = 0;
        await prefs.save();
        res.json({ success: true, prefs, backgroundLocked: true });
    } catch (e) {
        handleRouteError(res, e, '/api/user/profile');
    }
});

// Update personal preferences
app.post('/api/user/prefs', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const UserPrefs = require('./database/models/UserPrefs');
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });

        const { sessionHardened, dashboardSettings } = req.body;
        if (sessionHardened !== undefined) prefs.sessionHardened = sessionHardened;
        // Background switching is locked to default
        prefs.dashboardBgImage = null;
        prefs.dashboardBgType = 'none';
        prefs.dashboardBgOpacity = 0;
        prefs.dashboardBgBlur = 0;
        if (dashboardSettings !== undefined) {
            let parsedDs = {};
            try {
                parsedDs = typeof dashboardSettings === 'object' ? { ...dashboardSettings } : JSON.parse(dashboardSettings);
            } catch (_) { parsedDs = {}; }
            delete parsedDs.winterModeEnabled;
            delete parsedDs.winterModePrefs;
            delete parsedDs.winterModeLockedUntil;
            delete parsedDs.dashboardBgFraming;
            prefs.dashboardSettings = JSON.stringify(parsedDs);
        }
        await prefs.save();
        res.json({ success: true, prefs, backgroundLocked: true });
    } catch (e) {
        handleRouteError(res, e, '/api/user/prefs');
    }
});


// ========================================================
// 🎁 WEEKLY VOTE REWARDS & INVENTORY SYSTEM
// ========================================================


async function checkActiveTopggVote(userId) {
    if (!userId) return false;
    // 1. Direct Top.gg official API check
    try {
        const topggToken = process.env.TOPGG_TOKEN || process.env.TOPGG_API_KEY;
        if (topggToken) {
            const res = await fetch(`https://top.gg/api/bots/1375943730951098549/check?userId=${userId}`, {
                headers: { 'Authorization': topggToken },
                signal: AbortSignal.timeout(4000)
            });
            if (res.ok) {
                const data = await res.json().catch(() => ({}));
                if (data && (data.voted === 1 || data.voted === true)) {
                    return true;
                }
            }
        }
    } catch (e) {
        console.warn('[Top.gg Vote Check Warning]:', e.message);
    }

    // 2. Fallback: Check local vote records logged within the last 12 hours
    try {
        const VoteReminder = require('./database/models/VoteReminder');
        const { Op } = require('sequelize');
        const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
        const reminder = await VoteReminder.findOne({
            where: {
                userId,
                createdAt: { [Op.gte]: twelveHoursAgo }
            }
        });
        if (reminder) return true;
    } catch (_) { }

    return false;
}

const REWARDS_SCHEDULE = [
    { day: 1, name: '+400 Server XP Booster', type: 'xp_voucher', amount: 400, icon: 'fa-gem', desc: 'Inject bonus server XP into any Discord community you manage.' },
    { day: 2, name: '8 NoraAI Prompt Credits', type: 'ai_credits', amount: 8, icon: 'fa-brain', desc: 'Prompt credits for the hybrid NoraAI 1.0.0 Studio Assistant.' },
    { day: 3, name: '5 MyTV Lounge Passes + 500 XP', type: 'mytv_tokens_xp', amount: 500, tries: 5, icon: 'fa-tv', desc: 'Interactive entertainment deck passes paired with a server XP drop.' },
    { day: 4, name: '1,000 XP Voucher + Priority Role Badge', type: 'xp_voucher', amount: 1000, icon: 'fa-medal', desc: 'High-impact server XP boost to accelerate leveling milestones.' },
    { day: 5, name: '16 NoraAI Prompt Credits + Visual Pass', type: 'ai_credits', amount: 16, icon: 'fa-robot', desc: 'Expanded AI credits supporting screenshot layout & card analysis.' },
    { day: 6, name: '10 MyTV Passes + 1,750 XP Mega Pack', type: 'mytv_tokens_xp', amount: 1750, tries: 10, icon: 'fa-bolt', desc: 'Double entertainment deck passes and a massive XP drop.' },
    { day: 7, name: '3-Day Studio Pro Pass + Exclusive Crate', type: 'premium_pass', days: 3, amount: 2500, icon: 'fa-crown', desc: 'Multi-day Nora Studio Pro access plus a cumulative XP bonus for uninterrupted streaks!' }
];

function buildScaledWeeklySchedule(continuousStreak = 0) {
    const safeStreak = Math.max(0, Number(continuousStreak) || 0);
    const weekNumber = Math.floor(safeStreak / 7) + 1;
    const weekMultiplier = Number((1 + (weekNumber - 1) * 0.5).toFixed(2));
    return {
        weekNumber,
        weekMultiplier,
        schedule: REWARDS_SCHEDULE.map(base => {
            const scaledAmount = base.amount ? Math.round(base.amount * weekMultiplier) : 0;
            const scaledTries = base.tries ? Math.round(base.tries * weekMultiplier) : 0;
            const scaledDays = base.days ? Math.max(base.days, Math.round(base.days * weekMultiplier)) : 0;
            let scaledName = base.name;
            if (base.day === 1) scaledName = `+${scaledAmount.toLocaleString()} Server XP Booster`;
            else if (base.day === 2) scaledName = `${scaledAmount} NoraAI Prompt Credits`;
            else if (base.day === 3) scaledName = `${scaledTries} MyTV Passes + ${scaledAmount.toLocaleString()} XP`;
            else if (base.day === 4) scaledName = `+${scaledAmount.toLocaleString()} XP Voucher & Milestone Boost`;
            else if (base.day === 5) scaledName = `${scaledAmount} NoraAI Credits + Visual Pass`;
            else if (base.day === 6) scaledName = `${scaledTries} MyTV Passes + ${scaledAmount.toLocaleString()} XP`;
            else if (base.day === 7) scaledName = `${scaledDays}-Day Studio Pro Pass + ${scaledAmount.toLocaleString()} XP`;

            return {
                ...base,
                weekNumber,
                weekMultiplier,
                amount: scaledAmount,
                tries: scaledTries,
                days: scaledDays,
                name: scaledName,
                bonusTag: weekNumber > 1 ? `Week ${weekNumber} (${weekMultiplier}x)` : 'Week 1 Base'
            };
        })
    };
}

app.get('/api/user/rewards/status', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const userId = user.id;

        const UserVoteStreak = require('./database/models/UserVoteStreak');
        const [streakRecord] = await UserVoteStreak.findOrCreate({
            where: { userId },
            defaults: { currentStreak: 0, totalVotesCount: 0, totalRewardsClaimed: 0 }
        });

        const now = Date.now();
        const lastClaimTime = streakRecord.lastVoteClaimAt ? new Date(streakRecord.lastVoteClaimAt).getTime() : 0;
        const hoursSinceLastClaim = lastClaimTime ? (now - lastClaimTime) / (1000 * 60 * 60) : 999;

        const canClaimTime = hoursSinceLastClaim >= 20;
        const hasVotedNow = await checkActiveTopggVote(userId);

        // Only resets to 0 if a day (> 48h) was missed; uninterrupted streaks scale upward across weeks!
        const isStreakBroken = lastClaimTime > 0 && hoursSinceLastClaim > 48;
        const effectiveStreak = isStreakBroken ? 0 : (streakRecord.currentStreak || 0);
        const nextDay = (effectiveStreak % 7) + 1;
        const { weekNumber, weekMultiplier, schedule } = buildScaledWeeklySchedule(effectiveStreak);

        res.json({
            success: true,
            currentStreak: effectiveStreak,
            continuousStreak: effectiveStreak,
            weekNumber,
            weekMultiplier,
            nextDay,
            nextWeekMultiplier: Number((1 + (weekNumber) * 0.5).toFixed(2)),
            canClaim: canClaimTime && hasVotedNow,
            canClaimTime,
            hasVotedNow,
            voteUrl: 'https://top.gg/bot/1375943730951098549/vote',
            hoursSinceLastClaim: Math.floor(hoursSinceLastClaim),
            lastClaimAt: streakRecord.lastVoteClaimAt,
            totalVotes: streakRecord.totalVotesCount,
            totalClaimed: streakRecord.totalRewardsClaimed,
            rewardsSchedule: schedule,
            refreshed: Boolean(req.query && req.query.refresh),
            checkedAt: new Date().toISOString()
        });
    } catch (e) {
        handleRouteError(res, e, '/api/user/rewards/status');
    }
});

app.post('/api/user/rewards/claim', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const userId = user.id;

        const UserVoteStreak = require('./database/models/UserVoteStreak');
        const UserInventoryItem = require('./database/models/UserInventoryItem');

        const [streakRecord] = await UserVoteStreak.findOrCreate({
            where: { userId },
            defaults: { currentStreak: 0, totalVotesCount: 0, totalRewardsClaimed: 0 }
        });

        const now = Date.now();
        const lastClaimTime = streakRecord.lastVoteClaimAt ? new Date(streakRecord.lastVoteClaimAt).getTime() : 0;
        const hoursSinceLastClaim = lastClaimTime ? (now - lastClaimTime) / (1000 * 60 * 60) : 999;

        if (hoursSinceLastClaim < 20) {
            const waitHours = Math.ceil(20 - hoursSinceLastClaim);
            return res.status(400).json({ error: `Daily reward already claimed. Please wait ${waitHours}h before claiming your next streak reward!` });
        }

        const hasVoted = await checkActiveTopggVote(userId);
        if (!hasVoted) {
            return res.status(403).json({
                error: 'Active Top.gg vote required! You must vote for Nora on Top.gg before claiming your daily streak reward.',
                voteUrl: 'https://top.gg/bot/1375943730951098549/vote'
            });
        }

        const isStreakBroken = lastClaimTime > 0 && hoursSinceLastClaim > 48;
        const baseStreak = isStreakBroken ? 0 : (streakRecord.currentStreak || 0);
        const newStreak = baseStreak + 1;
        const dayInWeek = (baseStreak % 7) + 1;
        const { weekNumber, weekMultiplier, schedule } = buildScaledWeeklySchedule(baseStreak);
        const reward = schedule[dayInWeek - 1];

        // Persist cumulative multi-week streak!
        streakRecord.currentStreak = newStreak;
        streakRecord.lastVoteClaimAt = new Date();
        streakRecord.totalVotesCount = (streakRecord.totalVotesCount || 0) + 1;
        streakRecord.totalRewardsClaimed = (streakRecord.totalRewardsClaimed || 0) + 1;
        await streakRecord.save();

        const inventoryItem = await UserInventoryItem.create({
            userId,
            itemType: reward.type,
            name: `${reward.name}${weekNumber > 1 ? ` [Week ${weekNumber} ${weekMultiplier}x]` : ''}`,
            description: reward.desc,
            quantity: 1,
            metadata: JSON.stringify(reward),
            isRedeemed: false
        });

        res.json({
            success: true,
            message: `Claimed Week ${weekNumber} Day ${dayInWeek} (${weekMultiplier}x): ${reward.name}!`,
            newStreak,
            continuousStreak: newStreak,
            weekNumber,
            weekMultiplier,
            dayInWeek,
            reward,
            inventoryItem
        });
    } catch (e) {
        handleRouteError(res, e, '/api/user/rewards/claim');
    }
});

app.get('/api/user/inventory', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const userId = user.id;

        const UserInventoryItem = require('./database/models/UserInventoryItem');
        const items = await UserInventoryItem.findAll({
            where: { userId, isRedeemed: false },
            order: [['createdAt', 'DESC']]
        });
        const history = await UserInventoryItem.findAll({
            where: { userId, isRedeemed: true },
            order: [['redeemedAt', 'DESC']],
            limit: 10
        });

        res.json({
            success: true,
            inventory: items,
            history
        });
    } catch (e) {
        handleRouteError(res, e, '/api/user/inventory');
    }
});

app.post('/api/user/inventory/redeem', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const userId = user.id;
        const { itemId, targetGuildId } = req.body;

        if (!itemId) return res.status(400).json({ error: 'Missing itemId' });

        const UserInventoryItem = require('./database/models/UserInventoryItem');
        const item = await UserInventoryItem.findOne({
            where: { id: itemId, userId, isRedeemed: false }
        });

        if (!item) {
            return res.status(404).json({ error: 'Item not found or already redeemed.' });
        }

        let meta = {};
        try { if (item.metadata) meta = JSON.parse(item.metadata); } catch (_) { }

        // Handle specific item redemption logic
        if (item.itemType === 'xp_voucher') {
            if (!targetGuildId) {
                return res.status(400).json({ error: 'Please select a server to inject this XP voucher into!' });
            }
            const UserLevel = require('./database/models/UserLevel');
            const [userLevel] = await UserLevel.findOrCreate({
                where: { userId, guildId: targetGuildId },
                defaults: { xp: 0, level: 1 }
            });
            const xpToAdd = meta.amount || 250;
            await userLevel.increment('xp', { by: xpToAdd });
        } else if (item.itemType === 'ai_credits') {
            const aiCreditManager = require('./utils/aiCreditManager');
            if (typeof aiCreditManager.addUserCredits === 'function') {
                aiCreditManager.addUserCredits(userId, meta.amount || 5);
            }
        } else if (item.itemType === 'mytv_tokens' || item.itemType === 'mytv_tokens_xp') {
            // If it includes XP bonus, award to targetGuildId if selected
            if (meta.amount && targetGuildId) {
                const UserLevel = require('./database/models/UserLevel');
                const [userLevel] = await UserLevel.findOrCreate({
                    where: { userId, guildId: targetGuildId },
                    defaults: { xp: 0, level: 1 }
                });
                await userLevel.increment('xp', { by: meta.amount });
            }
        } else if (item.itemType === 'premium_pass') {
            // Grant 3-day Nora Premium
            const UserPrefs = require('./database/models/UserPrefs');
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId } });
            prefs.noraPremium = true;
            await prefs.save();
        }

        item.isRedeemed = true;
        item.redeemedAt = new Date();
        item.redeemedGuildId = targetGuildId || null;
        await item.save();

        res.json({
            success: true,
            message: `Successfully redeemed "${item.name}"!`,
            item
        });
    } catch (e) {
        handleRouteError(res, e, '/api/user/inventory/redeem');
    }
});

// Download user data pack (Privacy Sovereign Hub)
app.get('/api/user/privacy/download-data', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const userId = user.id;

        const UserPrefs = require('./database/models/UserPrefs');
        const UserLevel = require('./database/models/UserLevel');
        const ActiveTicket = require('./database/models/ActiveTicket');
        const TicketHistory = require('./database/models/TicketHistory');
        const TopggConnection = require('./database/models/TopggConnection');
        const Session = require('./database/models/Session');
        const HostedBot = require('./database/models/HostedBot');
        const Warning = require('./database/models/Warning');
        const Case = require('./database/models/Case');

        const [
            prefs,
            levels,
            activeTickets,
            ticketHistory,
            topggConnections,
            sessions,
            hostedBots,
            warnings,
            cases
        ] = await Promise.all([
            UserPrefs.findOne({ where: { userId } }),
            UserLevel.findAll({ where: { userId } }),
            ActiveTicket.findAll({ where: { ownerId: userId } }),
            TicketHistory.findAll({ where: { ownerId: userId } }),
            TopggConnection.findAll({ where: { ownerId: userId } }),
            Session.findAll({ where: { userId } }),
            HostedBot.findAll({ where: { ownerId: userId } }),
            Warning.findAll({ where: { userId } }),
            Case.findAll({ where: { userId } })
        ]);

        const dataDump = {
            exportMetadata: {
                userId,
                username: user.username,
                exportTime: new Date().toISOString(),
                description: "Nora Privacy Export - All global personal data stored in Nora nodes."
            },
            preferences: prefs ? prefs.toJSON() : null,
            levelingData: levels.map(l => l.toJSON()),
            activeTickets: activeTickets.map(t => t.toJSON()),
            ticketHistory: ticketHistory.map(h => h.toJSON()),
            topggConnections: topggConnections.map(c => c.toJSON()),
            activeSessions: sessions.map(s => {
                const copy = s.toJSON();
                delete copy.discordToken;
                delete copy.ipAddress;
                delete copy.location;
                return copy;
            }),
            hostedBots: hostedBots.map(b => {
                const copy = b.toJSON();
                delete copy.token;
                return copy;
            }),
            warnings: warnings.map(w => w.toJSON()),
            cases: cases.map(c => c.toJSON())
        };

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename=nora-data-${userId}.json`);
        res.json(dataDump);
    } catch (e) {
        handleRouteError(res, e, '/api/user/privacy/download-data');
    }
});

// Helper: resolve all guild IDs owned by userId (Discord cache + OAuth guilds)
async function getOwnedGuildIdsForUser(userId, token) {
    const owned = new Set();
    if (client && client.guilds && client.guilds.cache) {
        for (const [gid, g] of client.guilds.cache.entries()) {
            if (g && String(g.ownerId) === String(userId)) owned.add(String(gid));
        }
    }
    if (token) {
        try {
            const { getCachedUserGuilds } = require('./api/middleware/auth');
            const userGuilds = await getCachedUserGuilds(token).catch(() => []);
            if (Array.isArray(userGuilds)) {
                userGuilds.forEach(g => {
                    if (g && g.owner && g.id) owned.add(String(g.id));
                });
            }
        } catch (_) { }
    }
    return Array.from(owned);
}

// Purge global personal data record cascadingly (Privacy Sovereign Hub)
app.post('/api/user/privacy/purge', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const userId = user.id;
        const ownedGuildIds = await getOwnedGuildIdsForUser(userId, token);

        const UserPrefs = require('./database/models/UserPrefs');
        const UserLevel = require('./database/models/UserLevel');
        const ActiveTicket = require('./database/models/ActiveTicket');
        const TicketHistory = require('./database/models/TicketHistory');
        const TopggConnection = require('./database/models/TopggConnection');
        const Session = require('./database/models/Session');
        const HostedBot = require('./database/models/HostedBot');
        const CustomCommand = require('./database/models/CustomCommand');
        const Warning = require('./database/models/Warning');
        const Case = require('./database/models/Case');
        const Note = require('./database/models/Note');
        const RobloxVerify = require('./database/models/RobloxVerify');
        const UserMemory = require('./database/models/UserMemory');

        const bots = await HostedBot.findAll({ where: { ownerId: userId } });
        const botIds = bots.map(b => b.id);
        const { Op } = require('sequelize');
        if (botIds.length > 0) {
            await CustomCommand.destroy({ where: { botId: { [Op.in]: botIds } } });
        }

        const ops = [
            UserPrefs.destroy({ where: { userId } }),
            UserLevel.destroy({ where: { userId } }),
            ActiveTicket.destroy({ where: { ownerId: userId } }),
            TicketHistory.destroy({ where: { ownerId: userId } }),
            TopggConnection.destroy({ where: { ownerId: userId } }),
            HostedBot.destroy({ where: { ownerId: userId } }),
            Session.destroy({ where: { userId } }),
            RobloxVerify.destroy({ where: { userId } }),
            UserMemory.destroy({ where: { userId } })
        ];
        // Only allow wiping punishments on servers this user actually owns
        if (ownedGuildIds.length > 0) {
            ops.push(
                Warning.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } }),
                Case.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } }),
                Note.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } })
            );
        }
        await Promise.all(ops);

        res.json({ success: true, message: 'Personal data purged. Server moderation punishments on servers you do not own remain preserved.' });
    } catch (e) {
        handleRouteError(res, e, '/api/user/privacy/purge');
    }
});

// Fetch detailed privacy & data sovereignty summary
app.get('/api/user/privacy/summary', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const userId = user.id;

        const UserPrefs = require('./database/models/UserPrefs');
        const UserLevel = require('./database/models/UserLevel');
        const ActiveTicket = require('./database/models/ActiveTicket');
        const TicketHistory = require('./database/models/TicketHistory');
        const TopggConnection = require('./database/models/TopggConnection');
        const Session = require('./database/models/Session');
        const HostedBot = require('./database/models/HostedBot');
        const Warning = require('./database/models/Warning');
        const Case = require('./database/models/Case');
        const Note = require('./database/models/Note');
        const RobloxVerify = require('./database/models/RobloxVerify');
        const UserMemory = require('./database/models/UserMemory');
        const Reminder = require('./database/models/Reminder');
        const Notification = require('./database/models/Notification');
        const PushSubscription = require('./database/models/PushSubscription');
        const UserInventoryItem = require('./database/models/UserInventoryItem');
        const UserVoteStreak = require('./database/models/UserVoteStreak');
        const VoteReminder = require('./database/models/VoteReminder');
        const AfkUser = require('./database/models/AfkUser');
        const ApplicationSubmission = require('./database/models/ApplicationSubmission');
        const { getUserTitleState } = require('./utils/titlesManager');

        const [
            prefs,
            levels,
            activeTickets,
            ticketHistory,
            topggConnections,
            sessions,
            hostedBots,
            warnings,
            cases,
            notes,
            robloxAccounts,
            memories,
            reminders,
            notificationsList,
            pushSubs,
            inventoryItems,
            voteStreaks,
            voteReminders,
            afkStatuses,
            appSubmissions,
            titleState
        ] = await Promise.all([
            UserPrefs.findOne({ where: { userId } }).catch(() => null),
            UserLevel.findAll({ where: { userId } }).catch(() => []),
            ActiveTicket.findAll({ where: { ownerId: userId } }).catch(() => []),
            TicketHistory.findAll({ where: { ownerId: userId } }).catch(() => []),
            TopggConnection.findAll({ where: { ownerId: userId } }).catch(() => []),
            Session.findAll({ where: { userId } }).catch(() => []),
            HostedBot.findAll({ where: { ownerId: userId } }).catch(() => []),
            Warning.findAll({ where: { userId } }).catch(() => []),
            Case.findAll({ where: { userId } }).catch(() => []),
            Note.findAll({ where: { userId } }).catch(() => []),
            RobloxVerify.findAll({ where: { userId } }).catch(() => []),
            UserMemory.findAll({ where: { userId } }).catch(() => []),
            Reminder.findAll({ where: { userId } }).catch(() => []),
            Notification.findAll({ where: { userId }, order: [['createdAt', 'DESC']], limit: 100 }).catch(() => []),
            PushSubscription.findAll({ where: { userId } }).catch(() => []),
            UserInventoryItem.findAll({ where: { userId } }).catch(() => []),
            UserVoteStreak.findAll({ where: { userId } }).catch(() => []),
            VoteReminder.findAll({ where: { userId } }).catch(() => []),
            AfkUser.findAll({ where: { userId } }).catch(() => []),
            ApplicationSubmission.findAll({ where: { userId } }).catch(() => []),
            Promise.resolve().then(() => getUserTitleState(userId)).catch(() => ({ equippedTitle: null, unlockedIds: [] }))
        ]);

        // Group per-server data across all guild-scoped nodes
        const serverMap = new Map();
        const ensureServer = (guildId) => {
            if (!serverMap.has(guildId)) {
                let guildName = `Server (${guildId})`;
                let guildIcon = null;
                let isServerOwner = false;
                if (client && client.guilds && client.guilds.cache.has(guildId)) {
                    const g = client.guilds.cache.get(guildId);
                    guildName = g.name;
                    guildIcon = g.iconURL({ dynamic: true }) || null;
                    isServerOwner = String(g.ownerId) === String(userId);
                }
                serverMap.set(guildId, {
                    guildId,
                    guildName,
                    guildIcon,
                    isServerOwner,
                    leveling: null,
                    warnings: [],
                    cases: [],
                    notes: [],
                    tickets: [],
                    afk: [],
                    applications: [],
                    inventory: []
                });
            }
            return serverMap.get(guildId);
        };

        levels.forEach(lvl => {
            if (lvl.guildId) {
                const s = ensureServer(lvl.guildId);
                s.leveling = {
                    id: lvl.id,
                    level: lvl.level,
                    xp: lvl.xp,
                    cardPreset: lvl.cardPreset,
                    cardAccentColor: lvl.cardAccentColor,
                    customRankBg: lvl.customRankBg,
                    updatedAt: lvl.updatedAt
                };
            }
        });

        warnings.forEach(w => {
            if (w.guildId) {
                const s = ensureServer(w.guildId);
                s.warnings.push({ id: w.id, reason: w.reason, moderatorId: w.moderatorId, createdAt: w.createdAt });
            }
        });

        cases.forEach(c => {
            if (c.guildId) {
                const s = ensureServer(c.guildId);
                s.cases.push({ id: c.id, type: c.type, reason: c.reason, moderatorId: c.moderatorId, createdAt: c.createdAt });
            }
        });

        notes.forEach(n => {
            if (n.guildId) {
                const s = ensureServer(n.guildId);
                s.notes.push({ id: n.id, content: n.content, moderatorId: n.moderatorId, createdAt: n.createdAt });
            }
        });

        activeTickets.forEach(t => {
            if (t.guildId) {
                const s = ensureServer(t.guildId);
                s.tickets.push({ id: t.id, channelId: t.channelId, topic: t.topic, status: 'OPEN', createdAt: t.createdAt });
            }
        });

        ticketHistory.forEach(h => {
            if (h.guildId) {
                const s = ensureServer(h.guildId);
                s.tickets.push({ id: h.id, topic: h.topic, status: 'CLOSED', closedAt: h.closedAt, createdAt: h.createdAt });
            }
        });

        afkStatuses.forEach(a => {
            if (a.guildId) {
                const s = ensureServer(a.guildId);
                s.afk.push({ id: a.id, reason: a.reason || 'AFK', expiresAt: a.expiresAt, createdAt: a.createdAt });
            }
        });

        appSubmissions.forEach(sub => {
            if (sub.guildId) {
                const s = ensureServer(sub.guildId);
                s.applications.push({ id: sub.id, applicationId: sub.applicationId, status: sub.status || 'pending', createdAt: sub.createdAt });
            }
        });

        inventoryItems.forEach(inv => {
            const gid = inv.redeemedGuildId || 'global';
            if (gid !== 'global') {
                const s = ensureServer(gid);
                s.inventory.push({ id: inv.id, itemId: inv.itemId, redeemed: Boolean(inv.redeemedGuildId), createdAt: inv.createdAt });
            }
        });

        const serversArray = Array.from(serverMap.values());

        const parsedMemories = [];
        memories.forEach(m => {
            let ins = [];
            let ints = {};
            try { ins = JSON.parse(m.insights || '[]'); } catch (_) { }
            try { ints = JSON.parse(m.interests || '{}'); } catch (_) { }

            if (Array.isArray(ins)) {
                ins.forEach((trait, i) => {
                    parsedMemories.push({
                        id: `${m.userId}-insight-${i}`,
                        category: 'Observed Trait',
                        memoryKey: 'Aura Insight',
                        content: String(trait),
                        createdAt: m.updatedAt || m.createdAt || m.lastInteracted
                    });
                });
            }
            if (ints && typeof ints === 'object') {
                Object.entries(ints).forEach(([topic, score]) => {
                    parsedMemories.push({
                        id: `${m.userId}-interest-${topic}`,
                        category: 'Interest Affinity',
                        memoryKey: `Topic: ${topic}`,
                        content: `Affinity Weight: ${score}`,
                        createdAt: m.updatedAt || m.createdAt || m.lastInteracted
                    });
                });
            }
        });

        const prefsJson = prefs ? prefs.toJSON() : null;
        const trackedFields = prefsJson ? [
            { fieldKey: 'displayName', label: 'Dashboard Display Name', location: 'UserPrefs.displayName', value: prefsJson.displayName || null, clearable: Boolean(prefsJson.displayName) },
            { fieldKey: 'bio', label: 'Public Profile Bio', location: 'UserPrefs.bio', value: prefsJson.bio || null, clearable: Boolean(prefsJson.bio) },
            { fieldKey: 'language', label: 'Language & Locale', location: 'UserPrefs.language', value: prefsJson.language || 'en', clearable: prefsJson.language && prefsJson.language !== 'en' },
            { fieldKey: 'dashboardBgImage', label: 'Dashboard Custom Wallpaper', location: 'UserPrefs.dashboardBgImage', value: prefsJson.dashboardBgImage ? `Custom ${prefsJson.dashboardBgType || 'image'} (opacity ${prefsJson.dashboardBgOpacity ?? 35}%, blur ${prefsJson.dashboardBgBlur ?? 8}px)` : null, clearable: Boolean(prefsJson.dashboardBgImage) },
            { fieldKey: 'rankCard', label: 'Rank Card Theme / Media', location: 'UserPrefs.rankCard*', value: (prefsJson.rankCardBackgroundImage || prefsJson.rankCardThemeMode !== 'default') ? `Mode: ${prefsJson.rankCardThemeMode || 'custom'} (${prefsJson.rankCardCustomColor || '#4f46e5'})` : 'Server Default', clearable: Boolean(prefsJson.rankCardBackgroundImage || (prefsJson.rankCardCustomColor && prefsJson.rankCardCustomColor !== '#4f46e5') || (prefsJson.rankCardThemeMode && prefsJson.rankCardThemeMode !== 'default')) },
            { fieldKey: 'dmNotifications', label: 'Discord DM Notification Flags', location: 'UserPrefs.dmNotif*', value: `Master: ${prefsJson.dmNotificationsEnabled !== false ? 'On' : 'Off'} • Levels: ${prefsJson.dmNotifLevels !== false ? 'On' : 'Off'} • Mod: ${prefsJson.dmNotifModeration !== false ? 'On' : 'Off'} • Broadcasts: ${prefsJson.dmNotifBroadcasts !== false ? 'On' : 'Off'}`, clearable: true },
            { fieldKey: 'visibility', label: 'Community Privacy Visibility', location: 'UserPrefs.profilePublic / robloxPublic', value: `Profile Public: ${prefsJson.profilePublic !== false ? 'Yes' : 'No'} • Roblox Public: ${prefsJson.robloxPublic !== false ? 'Yes' : 'No'} • JoinMe: ${prefsJson.joinMeEnabled ? 'On' : 'Off'}`, clearable: true },
            { fieldKey: 'teamCard', label: 'Team Profile Card Metadata', location: 'UserPrefs.teamCard*', value: prefsJson.hasTeamCard ? (prefsJson.teamCardDisplayName || 'Configured') : null, clearable: Boolean(prefsJson.hasTeamCard) }
        ] : [];

        const mappedSessions = sessions.map(s => ({
            id: s.id,
            device: s.deviceName || s.userAgent || 'Web Session',
            ipHint: s.ipAddress ? String(s.ipAddress).replace(/(\d+)\.\d+$/, '$1.*') : null,
            createdAt: s.createdAt,
            expiresAt: s.expiresAt
        }));

        const mappedPush = pushSubs.map(p => {
            let host = 'Browser Endpoint';
            try { host = new URL(p.endpoint).hostname; } catch (_) { }
            return { id: p.id, endpointHost: host, createdAt: p.createdAt };
        });

        const mappedNotifications = notificationsList.map(n => ({
            id: n.id,
            title: n.title,
            content: n.content,
            type: n.type || 'info',
            read: Boolean(n.read),
            createdAt: n.createdAt
        }));

        const mappedReminders = reminders.map(r => {
            const g = r.guildId && client?.guilds?.cache ? client.guilds.cache.get(r.guildId) : null;
            return {
                id: r.id,
                taskType: r.taskType || 'reminder',
                guildId: r.guildId || null,
                guildName: g ? g.name : (r.guildId || null),
                actionType: r.actionType || null,
                message: r.message,
                triggerTime: r.triggerTime,
                isTriggered: Boolean(r.isTriggered),
                createdAt: r.createdAt
            };
        });

        const totalRecords = (prefs ? trackedFields.filter(f => f.value !== null && f.value !== 'Server Default').length : 0) +
            levels.length +
            activeTickets.length +
            ticketHistory.length +
            topggConnections.length +
            hostedBots.length +
            sessions.length +
            pushSubs.length +
            warnings.length +
            cases.length +
            notes.length +
            robloxAccounts.length +
            parsedMemories.length +
            reminders.length +
            notificationsList.length +
            inventoryItems.length +
            voteStreaks.length +
            voteReminders.length +
            afkStatuses.length +
            appSubmissions.length;

        const locationGroups = [
            {
                key: 'auth_devices',
                title: 'Auth Sessions & Push Devices',
                location: 'Tables: Sessions, PushSubscriptions',
                count: mappedSessions.length + mappedPush.length
            },
            {
                key: 'preferences',
                title: 'Profile & Visual Customization',
                location: 'Table: UserPrefs • Dashboard Settings & Rank Card',
                count: trackedFields.filter(f => f.value !== null && f.value !== 'Server Default').length
            },
            {
                key: 'roblox',
                title: 'Roblox & External Integrations',
                location: 'Tables: RobloxVerifies, TopggConnections, UserVoteStreaks, VoteReminders',
                count: robloxAccounts.length + topggConnections.length + voteStreaks.length + voteReminders.length
            },
            {
                key: 'servers',
                title: 'Per-Server Communities (Auto-Grouped)',
                location: `Tables: UserLevels, Warnings, Cases, Notes, Tickets, AfkUsers (${serversArray.length} Guilds)`,
                count: levels.length + warnings.length + cases.length + notes.length + activeTickets.length + ticketHistory.length + afkStatuses.length + appSubmissions.length
            },
            {
                key: 'automation_inbox',
                title: 'Reminders, Delayed Tasks & Inbox',
                location: 'Tables: Reminders, Notifications',
                count: mappedReminders.length + mappedNotifications.length
            },
            {
                key: 'ai_hosting',
                title: 'NoraAI Memory & Hosted Instances',
                location: 'Tables: UserMemories, HostedBots, UserInventoryItems',
                count: parsedMemories.length + hostedBots.length + inventoryItems.length
            }
        ];

        res.json({
            success: true,
            user: {
                id: user.id,
                username: user.username,
                globalName: user.global_name || user.username,
                discriminator: user.discriminator,
                avatar: user.avatar,
                isPremium: Boolean(prefs && (prefs.isPremium || prefs.isManualPremium)),
                joinedAt: prefs?.createdAt || null
            },
            totalRecords,
            locationGroups,
            trackedFields,
            preferences: prefsJson,
            titles: titleState,
            sessions: mappedSessions,
            sessionsCount: mappedSessions.length,
            pushSubscriptions: mappedPush,
            robloxAccounts: robloxAccounts.map(r => {
                const isVerified = r.status === 'VERIFIED';
                let robloxUser = r.robloxUsername;
                if (!robloxUser || robloxUser === 'undefined') {
                    robloxUser = `Roblox User (${r.robloxId || r.id})`;
                }
                return {
                    id: r.id,
                    robloxId: r.robloxId,
                    robloxUsername: robloxUser,
                    status: r.status || (isVerified ? 'VERIFIED' : 'PENDING'),
                    isVerified: isVerified,
                    isActive: Boolean(r.isActive),
                    createdAt: r.createdAt
                };
            }),
            topggConnections: topggConnections.map(c => ({ id: c.id, guildId: c.guildId, botId: c.botId, createdAt: c.createdAt })),
            voteStreaks: voteStreaks.map(v => ({ id: v.id, streak: v.streak, totalVotes: v.totalVotes, lastVoteAt: v.lastVoteAt })),
            voteReminders: voteReminders.map(vr => ({ id: vr.id, guildId: vr.guildId, remindAt: vr.remindAt })),
            hostedBots: hostedBots.map(b => ({ id: b.id, name: b.name || `Bot ${b.id}`, status: b.status || 'stopped', createdAt: b.createdAt })),
            inventoryItems: inventoryItems.map(i => ({ id: i.id, itemId: i.itemId, redeemedGuildId: i.redeemedGuildId, createdAt: i.createdAt })),
            servers: serversArray,
            allTickets: [
                ...activeTickets.map(t => ({ id: t.id, guildId: t.guildId, topic: t.topic, status: 'OPEN', createdAt: t.createdAt })),
                ...ticketHistory.map(h => ({ id: h.id, guildId: h.guildId, topic: h.topic, status: 'CLOSED', createdAt: h.createdAt }))
            ],
            moderation: {
                warnings: warnings.map(w => ({ id: w.id, guildId: w.guildId, reason: w.reason, createdAt: w.createdAt })),
                cases: cases.map(c => ({ id: c.id, guildId: c.guildId, type: c.type, reason: c.reason, createdAt: c.createdAt })),
                notes: notes.map(n => ({ id: n.id, guildId: n.guildId, content: n.content, createdAt: n.createdAt }))
            },
            memories: parsedMemories,
            notifications: mappedNotifications,
            reminders: mappedReminders
        });
    } catch (e) {
        handleRouteError(res, e, '/api/user/privacy/summary');
    }
});

// Selective / granular user privacy purge
app.post('/api/user/privacy/purge-selective', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const userId = user.id;
        const { scope, guildId, category, recordId } = req.body || {};
        const ownedGuildIds = await getOwnedGuildIdsForUser(userId, token);
        const { Op } = require('sequelize');

        const UserPrefs = require('./database/models/UserPrefs');
        const UserLevel = require('./database/models/UserLevel');
        const ActiveTicket = require('./database/models/ActiveTicket');
        const TicketHistory = require('./database/models/TicketHistory');
        const TopggConnection = require('./database/models/TopggConnection');
        const Session = require('./database/models/Session');
        const HostedBot = require('./database/models/HostedBot');
        const CustomCommand = require('./database/models/CustomCommand');
        const Warning = require('./database/models/Warning');
        const Case = require('./database/models/Case');
        const Note = require('./database/models/Note');
        const RobloxVerify = require('./database/models/RobloxVerify');
        const UserMemory = require('./database/models/UserMemory');
        const Reminder = require('./database/models/Reminder');
        const Notification = require('./database/models/Notification');
        const PushSubscription = require('./database/models/PushSubscription');
        const UserInventoryItem = require('./database/models/UserInventoryItem');
        const UserVoteStreak = require('./database/models/UserVoteStreak');
        const VoteReminder = require('./database/models/VoteReminder');
        const AfkUser = require('./database/models/AfkUser');
        const ApplicationSubmission = require('./database/models/ApplicationSubmission');

        if (scope === 'all') {
            const bots = await HostedBot.findAll({ where: { ownerId: userId } });
            const botIds = bots.map(b => b.id);
            if (botIds.length > 0) {
                const { Op } = require('sequelize');
                await CustomCommand.destroy({ where: { botId: { [Op.in]: botIds } } });
            }
            const ops = [
                UserPrefs.destroy({ where: { userId } }),
                UserLevel.destroy({ where: { userId } }),
                ActiveTicket.destroy({ where: { ownerId: userId } }),
                TicketHistory.destroy({ where: { ownerId: userId } }),
                TopggConnection.destroy({ where: { ownerId: userId } }),
                HostedBot.destroy({ where: { ownerId: userId } }),
                Session.destroy({ where: { userId } }),
                RobloxVerify.destroy({ where: { userId } }),
                UserMemory.destroy({ where: { userId } }),
                Reminder.destroy({ where: { userId } }),
                Notification.destroy({ where: { userId } }),
                PushSubscription.destroy({ where: { userId } }),
                UserInventoryItem.destroy({ where: { userId } }),
                UserVoteStreak.destroy({ where: { userId } }),
                VoteReminder.destroy({ where: { userId } }),
                AfkUser.destroy({ where: { userId } }),
                ApplicationSubmission.destroy({ where: { userId } })
            ];
            if (ownedGuildIds.length > 0) {
                ops.push(
                    Warning.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } }),
                    Case.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } }),
                    Note.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } })
                );
            }
            await Promise.all(ops);
            return res.json({ success: true, message: 'Personal records purged. Punishments on servers you do not own remain preserved.' });
        }

        if (scope === 'server' && guildId) {
            const isOwnerOfGuild = ownedGuildIds.includes(String(guildId));
            const ops = [
                UserLevel.destroy({ where: { userId, guildId } }),
                ActiveTicket.destroy({ where: { ownerId: userId, guildId } }),
                TicketHistory.destroy({ where: { ownerId: userId, guildId } }),
                AfkUser.destroy({ where: { userId, guildId } }),
                ApplicationSubmission.destroy({ where: { userId, guildId } }),
                Reminder.destroy({ where: { userId, guildId } })
            ];
            if (isOwnerOfGuild) {
                ops.push(
                    Warning.destroy({ where: { userId, guildId } }),
                    Case.destroy({ where: { userId, guildId } }),
                    Note.destroy({ where: { userId, guildId } })
                );
            }
            await Promise.all(ops);
            return res.json({ success: true, message: isOwnerOfGuild ? `All data for server ${guildId} successfully purged.` : `Personal data for server ${guildId} purged (server-owned punishments preserved).` });
        }

        if (scope === 'pref_field' && recordId) {
            const prefs = await UserPrefs.findOne({ where: { userId } });
            if (!prefs) return res.json({ success: true, message: 'Preference record already empty.' });
            if (recordId === 'displayName') prefs.displayName = null;
            else if (recordId === 'bio') prefs.bio = null;
            else if (recordId === 'language') { prefs.language = 'en'; prefs.customTheme = 'default'; }
            else if (recordId === 'dashboardBgImage') { prefs.dashboardBgImage = null; prefs.dashboardBgType = 'default'; prefs.dashboardBgOpacity = 35; prefs.dashboardBgBlur = 8; }
            else if (recordId === 'rankCard') { prefs.rankCardThemeMode = 'default'; prefs.rankCardCustomColor = '#4f46e5'; prefs.rankCardBackgroundImage = null; }
            else if (recordId === 'dmNotifications') { prefs.dmNotificationsEnabled = false; prefs.dmNotifLevels = false; prefs.dmNotifModeration = false; prefs.dmNotifBroadcasts = false; }
            else if (recordId === 'visibility') { prefs.profilePublic = false; prefs.robloxPublic = false; prefs.joinMeEnabled = false; prefs.joinLink = null; }
            else if (recordId === 'teamCard') { prefs.hasTeamCard = false; prefs.teamCardDisplayName = null; prefs.teamCardDescription = null; prefs.teamCardBadges = null; prefs.teamCardLinks = '{}'; }
            else return res.status(400).json({ error: 'Unknown preference field key.' });
            await prefs.save();
            return res.json({ success: true, message: `Cleared tracked field "${recordId}".` });
        }

        if (scope === 'category') {
            switch (category) {
                case 'auth_devices':
                    await Promise.all([
                        Session.destroy({ where: { userId } }),
                        PushSubscription.destroy({ where: { userId } })
                    ]);
                    break;
                case 'sessions':
                    await Session.destroy({ where: { userId } });
                    break;
                case 'push':
                    await PushSubscription.destroy({ where: { userId } });
                    break;
                case 'leveling':
                    await UserLevel.destroy({ where: { userId } });
                    break;
                case 'roblox':
                    await Promise.all([
                        RobloxVerify.destroy({ where: { userId } }),
                        TopggConnection.destroy({ where: { ownerId: userId } }),
                        UserVoteStreak.destroy({ where: { userId } }),
                        VoteReminder.destroy({ where: { userId } })
                    ]);
                    break;
                case 'moderation':
                    if (ownedGuildIds.length === 0) {
                        return res.status(403).json({ error: 'You cannot wipe moderation punishments on servers you do not own.' });
                    }
                    await Promise.all([
                        Warning.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } }),
                        Case.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } }),
                        Note.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } })
                    ]);
                    break;
                case 'tickets':
                    await Promise.all([
                        ActiveTicket.destroy({ where: { ownerId: userId } }),
                        TicketHistory.destroy({ where: { ownerId: userId } })
                    ]);
                    break;
                case 'preferences':
                    await UserPrefs.destroy({ where: { userId } });
                    break;
                case 'memory':
                    await UserMemory.destroy({ where: { userId } });
                    break;
                case 'ai_hosting': {
                    const bots = await HostedBot.findAll({ where: { ownerId: userId } });
                    const botIds = bots.map(b => b.id);
                    if (botIds.length > 0) {
                        const { Op } = require('sequelize');
                        await CustomCommand.destroy({ where: { botId: { [Op.in]: botIds } } });
                    }
                    await Promise.all([
                        UserMemory.destroy({ where: { userId } }),
                        HostedBot.destroy({ where: { ownerId: userId } }),
                        UserInventoryItem.destroy({ where: { userId } })
                    ]);
                    break;
                }
                case 'reminders':
                case 'automation_inbox':
                    await Promise.all([
                        Reminder.destroy({ where: { userId } }),
                        Notification.destroy({ where: { userId } })
                    ]);
                    break;
                case 'notifications':
                    await Notification.destroy({ where: { userId } });
                    break;
                case 'servers': {
                    const srvOps = [
                        UserLevel.destroy({ where: { userId } }),
                        ActiveTicket.destroy({ where: { ownerId: userId } }),
                        TicketHistory.destroy({ where: { ownerId: userId } }),
                        AfkUser.destroy({ where: { userId } }),
                        ApplicationSubmission.destroy({ where: { userId } })
                    ];
                    if (ownedGuildIds.length > 0) {
                        srvOps.push(
                            Warning.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } }),
                            Case.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } }),
                            Note.destroy({ where: { userId, guildId: { [Op.in]: ownedGuildIds } } })
                        );
                    }
                    await Promise.all(srvOps);
                    break;
                }
                default:
                    return res.status(400).json({ error: 'Unknown category' });
            }
            return res.json({ success: true, message: `Category "${category}" records successfully purged.` });
        }

        if (scope === 'item' && category && recordId) {
            if (category === 'warning') {
                const rec = await Warning.findOne({ where: { id: recordId, userId } });
                if (rec && !ownedGuildIds.includes(String(rec.guildId))) {
                    return res.status(403).json({ error: 'You cannot delete punishments on servers you do not own.' });
                }
                if (rec) await rec.destroy();
            } else if (category === 'case') {
                const rec = await Case.findOne({ where: { id: recordId, userId } });
                if (rec && !ownedGuildIds.includes(String(rec.guildId))) {
                    return res.status(403).json({ error: 'You cannot delete punishments on servers you do not own.' });
                }
                if (rec) await rec.destroy();
            } else if (category === 'note') {
                const rec = await Note.findOne({ where: { id: recordId, userId } });
                if (rec && !ownedGuildIds.includes(String(rec.guildId))) {
                    return res.status(403).json({ error: 'You cannot delete moderator notes on servers you do not own.' });
                }
                if (rec) await rec.destroy();
            }
            else if (category === 'leveling') await UserLevel.destroy({ where: { id: recordId, userId } });
            else if (category === 'afk') await AfkUser.destroy({ where: { id: recordId, userId } });
            else if (category === 'application') await ApplicationSubmission.destroy({ where: { id: recordId, userId } });
            else if (category === 'ticket') {
                await ActiveTicket.destroy({ where: { id: recordId, ownerId: userId } });
                await TicketHistory.destroy({ where: { id: recordId, ownerId: userId } });
            } else if (category === 'memory') {
                const rid = String(recordId);
                const mem = await UserMemory.findOne({ where: { userId } });
                if (mem) {
                    if (rid.includes('-insight-')) {
                        const idx = parseInt(rid.split('-insight-')[1], 10);
                        let ins = [];
                        try { ins = JSON.parse(mem.insights || '[]'); } catch (_) { }
                        if (Array.isArray(ins) && idx >= 0 && idx < ins.length) {
                            ins.splice(idx, 1);
                            mem.insights = JSON.stringify(ins);
                            await mem.save();
                        }
                    } else if (rid.includes('-interest-')) {
                        const topic = rid.split('-interest-').slice(1).join('-interest-');
                        let ints = {};
                        try { ints = JSON.parse(mem.interests || '{}'); } catch (_) { }
                        if (ints && typeof ints === 'object' && topic in ints) {
                            delete ints[topic];
                            mem.interests = JSON.stringify(ints);
                            await mem.save();
                        }
                    } else {
                        await UserMemory.destroy({ where: { id: recordId, userId } });
                    }
                }
            }
            else if (category === 'reminder') await Reminder.destroy({ where: { id: recordId, userId } });
            else if (category === 'notification') await Notification.destroy({ where: { id: recordId, userId } });
            else if (category === 'session') await Session.destroy({ where: { id: recordId, userId } });
            else if (category === 'push') await PushSubscription.destroy({ where: { id: recordId, userId } });
            else if (category === 'roblox') await RobloxVerify.destroy({ where: { id: recordId, userId } });
            else if (category === 'hosted_bot') {
                await CustomCommand.destroy({ where: { botId: recordId } });
                await HostedBot.destroy({ where: { id: recordId, ownerId: userId } });
            }
            else if (category === 'topgg') await TopggConnection.destroy({ where: { id: recordId, ownerId: userId } });
            else if (category === 'vote_reminder') await VoteReminder.destroy({ where: { id: recordId, userId } });
            else if (category === 'vote_streak') await UserVoteStreak.destroy({ where: { id: recordId, userId } });
            else if (category === 'inventory') await UserInventoryItem.destroy({ where: { id: recordId, userId } });
            return res.json({ success: true, message: 'Specific record permanently erased.' });
        }

        return res.status(400).json({ error: 'Invalid purge request parameters.' });
    } catch (e) {
        handleRouteError(res, e, '/api/user/privacy/purge-selective');
    }
});

// Generate dynamic pairing code for mobile authentication
app.post('/api/auth/pairing-code', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);

        // Generate a unique 6-digit code
        let code;
        do {
            code = crypto.randomInt(100000, 1000000).toString();
        } while (pairingCodes.has(code));

        const ua = req.headers['user-agent'] || '';
        const { deviceName } = req.body || {};
        pairingCodes.set(code, {
            token,
            userId: user.id,
            expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes validity
            primaryDevice: {
                name: deviceName && deviceName.trim() ? deviceName.trim() : parseDeviceName(ua),
                userAgent: ua,
                ip: req.ip
            }
        });

        res.json({ success: true, code });
    } catch (e) {
        handleRouteError(res, e, '/api/auth/pairing-code');
    }
});

// Pending pairings memory store (held requests)
const pendingPairings = new Map();

// Periodic cleanup of pending pairings
setInterval(() => {
    const now = Date.now();
    for (const [userId, pending] of pendingPairings.entries()) {
        if (now > pending.expiresAt) {
            try {
                pending.res.status(408).json({ error: 'Pairing request timed out. Primary device did not confirm.' });
            } catch (e) { }
            pendingPairings.delete(userId);
        }
    }
}, 10000);

// Exchange pairing code for an active Discord token
app.post('/api/auth/pair', async (req, res) => {
    try {
        const { code } = req.body;
        if (!code) return res.status(400).json({ error: 'Code is required' });

        const cleanCode = code.toString().trim();
        const data = pairingCodes.get(cleanCode);

        if (!data || Date.now() > data.expiresAt) {
            if (data) pairingCodes.delete(cleanCode);
            return res.status(400).json({ error: 'Invalid or expired pairing code' });
        }

        // Record the secondary device info
        const ua = req.headers['user-agent'] || '';
        const { deviceName } = req.body || {};
        const secondaryDevice = {
            name: deviceName && deviceName.trim() ? deviceName.trim() : parseDeviceName(ua),
            userAgent: ua,
            ip: req.ip
        };

        // Intercept and hold in pending state (Operational rule: thread safety/ordering)
        const pendingData = {
            res,
            code: cleanCode,
            discordToken: data.token,
            userId: data.userId,
            secondaryDevice,
            expiresAt: Date.now() + 30000 // 30 seconds to confirm
        };

        const existingPending = pendingPairings.get(data.userId);
        if (existingPending) {
            try {
                existingPending.res.status(408).json({ error: 'New pairing request initiated' });
            } catch (e) { }
            pendingPairings.delete(data.userId);
        }

        pendingPairings.set(data.userId, pendingData);

        // We do NOT call res.json() yet. We wait for /api/auth/pair/confirm!
    } catch (e) {
        console.error('Error in /api/auth/pair:', e);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Confirm or deny a pending pairing request (Primary device action)
app.post('/api/auth/pair/confirm', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const { confirm } = req.body; // true or false

        const pending = pendingPairings.get(user.id);
        if (!pending) {
            return res.status(404).json({ error: 'No pending pairing request found' });
        }

        // Clean up code and pending list
        pairingCodes.delete(pending.code);
        pendingPairings.delete(user.id);

        if (confirm) {
            const crypto = require('crypto');
            const secondaryToken = 'nora_sess_' + crypto.randomBytes(32).toString('hex');
            const secondaryTokenHash = crypto.createHash('sha256').update(secondaryToken).digest('hex');

            const Session = require('./database/models/Session');
            // Zero-Access Privacy: Never track location
            const location = null;

            const UserPrefs = require('./database/models/UserPrefs');
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
            if (!prefs.sessionGenerationMarker) {
                prefs.sessionGenerationMarker = require('uuid').v4();
                await prefs.save();
            }

            await Session.create({
                id: secondaryTokenHash,
                userId: user.id,
                discordToken: pending.discordToken, // Save primary device's Discord token (encrypted)
                ipAddress: null,
                userAgent: pending.secondaryDevice.userAgent,
                location: null,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
                sessionGenerationMarker: prefs.sessionGenerationMarker
            });

            pending.res.json({
                success: true,
                token: secondaryToken,
                deviceName: pending.secondaryDevice.name
            });

            res.json({ success: true, message: 'Pairing request confirmed' });
        } else {
            pending.res.status(403).json({ error: 'Pairing request denied by owner' });
            res.json({ success: true, message: 'Pairing request denied' });
        }
    } catch (e) {
        console.error('Error confirming pairing request:', e);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get paired devices info for the current user (polls from active sessions)
app.get('/api/auth/paired-devices', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const Session = require('./database/models/Session');
        const sessions = await Session.findAll({ where: { userId: user.id } });

        const crypto = require('crypto');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

        const currentUA = req.headers['user-agent'] || '';
        const isCurrent = (s) => s.id === tokenHash;

        const devices = sessions.map(s => {
            const role = s.id === tokenHash ? 'primary' : 'secondary';
            return {
                role,
                sessionId: s.id,
                name: s.userAgent ? parseDeviceName(s.userAgent) : 'Unknown Device',
                userAgent: s.userAgent || '',
                ip: null, // Zero-Access: No IP exposed
                isCurrent: isCurrent(s),
                pairedAt: s.createdAt
            };
        });

        // Check for any pending pairing requests
        const pending = pendingPairings.get(user.id);
        const pendingInfo = pending ? {
            deviceName: pending.secondaryDevice.name,
            ip: pending.secondaryDevice.ip,
            userAgent: pending.secondaryDevice.userAgent
        } : null;

        res.json({
            paired: devices.length > 1,
            devices,
            pending: pendingInfo
        });
    } catch (e) {
        handleRouteError(res, e, '/api/auth/paired-devices');
    }
});

// Disconnect a specific secondary device or all other devices
app.post('/api/auth/paired-devices/disconnect', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const { sessionId } = req.body || {};

        const Session = require('./database/models/Session');
        const crypto = require('crypto');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

        if (sessionId) {
            // Revoke target session
            await Session.destroy({ where: { id: sessionId, userId: user.id } });
        } else {
            // Generational Eviction: Mint fresh marker in user profile
            const UserPrefs = require('./database/models/UserPrefs');
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
            const freshMarker = require('uuid').v4();
            await prefs.update({ sessionGenerationMarker: freshMarker });

            // Keep current session active by updating its marker
            await Session.update(
                { sessionGenerationMarker: freshMarker },
                { where: { id: tokenHash, userId: user.id } }
            );

            // Destroy all other sessions (whose markers are now invalid/old)
            const { Op } = require('sequelize');
            await Session.destroy({
                where: {
                    userId: user.id,
                    id: { [Op.ne]: tokenHash }
                }
            });
        }
        res.json({ success: true });
    } catch (e) {
        handleRouteError(res, e, '/api/auth/paired-devices/disconnect');
    }
});



app.get('/api/bot/guild-ids', (req, res) => {
    try {
        const ids = req.client ? Array.from(req.client.guilds.cache.keys()) : [];
        res.json({ success: true, guildIds: ids, total: ids.length });
    } catch (e) {
        res.json({ success: false, guildIds: [], total: 0 });
    }
});


// ─────────────────────────────────────────────────────────────────────────────
// 🎮 ROBLOX USER PROFILE & VERIFICATION API ROUTES (Refer to main handlers below)
// ─────────────────────────────────────────────────────────────────────────────
const RobloxVerify = require('./database/models/RobloxVerify');

app.get('/api/user/guilds', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const UserPrefs = require('./database/models/UserPrefs');
        const prefs = await UserPrefs.findOne({
            where: { userId: user.id },
            attributes: ['userId', 'isTerminated', 'tempBlacklistExpiresAt', 'terminationReason', 'isPremium', 'isManualPremium', 'paidExpiresAt']
        });
        const isTerminated = prefs && (prefs.isTerminated || (prefs.tempBlacklistExpiresAt && new Date() < new Date(prefs.tempBlacklistExpiresAt)));
        if (isTerminated) {
            return res.status(403).json({ error: 'Terminated', reason: prefs.terminationReason || 'Violation of terms of service.' });
        }

        const { getCachedUserGuilds } = require('./api/middleware/auth');
        const guilds = await getCachedUserGuilds(token);

        // Filter guilds where user has Administrator (0x8) or Manage Guild (0x20) or is owner OR the bot is present
        const filteredGuilds = guilds.filter(g => {
            const perms = BigInt(g.permissions);
            const isAdminOrManager = (perms & BigInt(0x8)) === BigInt(0x8) || (perms & BigInt(0x20)) === BigInt(0x20) || g.owner;
            const isBotPresent = req.client.guilds.cache.has(g.id);
            return isAdminOrManager || isBotPresent;
        });

        const guildIds = filteredGuilds.map(g => g.id);
        const GuildSettings = require('./database/models/GuildSettings');
        const settingsRecords = await GuildSettings.findAll({
            where: { guildId: guildIds },
            attributes: ['guildId', 'isPremium', 'isManualPremium', 'paidExpiresAt', 'expandedTimeMs']
        });
        const settingsMap = new Map(settingsRecords.map(s => [s.guildId, s]));

        // Determine if user is bot owner/founder
        let isUserBotOwner = false;
        const APP_OWNER_IDS = ['1214048435632603137', '1366229304257544213'];
        if (APP_OWNER_IDS.includes(user.id)) {
            isUserBotOwner = true;
        }

        const premiumManager = require('./utils/premiumManager');
        await premiumManager.ensurePremiumCacheWarm();

        const managedGuilds = await Promise.all(filteredGuilds.map(async (g) => {
            const perms = BigInt(g.permissions);
            const isManaged = (perms & BigInt(0x8)) === BigInt(0x8) || (perms & BigInt(0x20)) === BigInt(0x20) || g.owner;

            // Direct cache lookup avoids Discord 404s and global bot REST API rate limits
            const liveGuild = req.client.guilds.cache.get(g.id) || null;

            const hasSettings = settingsMap.has(g.id);
            const hasNora = !!liveGuild || hasSettings;
            const settings = settingsMap.get(g.id);

            const premiumStatus = await premiumManager.resolveGuildPremiumStatus(liveGuild, settings, user);
            const userHasDirectPremium = Boolean(isUserBotOwner || premiumManager.isUserPremium(user.id) || (prefs && (prefs.isPremium || prefs.isManualPremium || (prefs.paidExpiresAt && new Date(prefs.paidExpiresAt).getTime() > Date.now()))));
            const isPremium = Boolean(hasNora || premiumStatus.isPremium || isUserBotOwner || userHasDirectPremium);

            let memberCount = liveGuild ? (liveGuild.memberCount || liveGuild.approximateMemberCount || (liveGuild.members?.cache?.size || 0)) : 0;
            if (!memberCount && g.approximate_member_count) {
                memberCount = g.approximate_member_count;
            }
            let onlineCount = 0;
            if (liveGuild) {
                if (liveGuild.approximatePresenceCount) {
                    onlineCount = liveGuild.approximatePresenceCount;
                } else if (liveGuild.presences && liveGuild.presences.cache && liveGuild.presences.cache.size > 0) {
                    onlineCount = liveGuild.presences.cache.filter(p => p.status && p.status !== 'offline').size;
                } else if (liveGuild.members && liveGuild.members.cache && liveGuild.members.cache.size > 0) {
                    onlineCount = liveGuild.members.cache.filter(m => m.presence && m.presence.status !== 'offline').size;
                }
            }
            if (!onlineCount && g.approximate_presence_count) {
                onlineCount = g.approximate_presence_count;
            }

            let ownerName = g.owner ? (user.global_name || user.username || 'You') : null;
            let ownerId = g.owner ? user.id : (liveGuild?.ownerId || null);
            if (!ownerName && liveGuild && liveGuild.ownerId) {
                const cachedOwnerMember = liveGuild.members?.cache?.get(liveGuild.ownerId);
                const cachedOwnerUser = cachedOwnerMember?.user || req.client.users?.cache?.get(liveGuild.ownerId);
                if (cachedOwnerUser) {
                    ownerName = cachedOwnerMember?.displayName || cachedOwnerUser.globalName || cachedOwnerUser.username;
                }
            }

            return {
                id: g.id,
                name: g.name,
                icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png',
                hasNora,
                owner: Boolean(g.owner),
                ownerId,
                ownerName,
                memberCount: memberCount,
                onlineCount: onlineCount,
                permissions: g.permissions,
                topggVerified: false,
                topggBotId: null,
                topggLegacyOwnerId: null,
                isPremium,
                tierTag: isPremium ? 'PRO' : 'FREE',
                maxSavedWebhooks: isPremium ? 10 : 3,
                premiumSponsors: premiumStatus.sponsors || [],
                isManaged
            };
        }));

        res.json(managedGuilds);
    } catch (e) {
        handleRouteError(res, e, '/api/user/guilds');
    }
});

// GET /api/user/roblox/accounts
app.get('/api/user/roblox/accounts', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const records = await RobloxVerify.findAll({ where: { userId: user.id } });

        const userIds = records.map(r => parseInt(r.robloxId)).filter(id => !isNaN(id));
        let profileMap = new Map();
        let avatarMap = new Map();
        if (userIds.length > 0) {
            try {
                const [usersRes, thumbsRes] = await Promise.all([
                    fetchRoblox('https://users.roblox.com/v1/users', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userIds, excludeBannedUsers: false })
                    }).catch(e => null),
                    fetchRoblox(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userIds.join(',')}&size=150x150&format=Png&isCircular=false`).catch(e => null)
                ]);

                if (usersRes && usersRes.ok) {
                    const usersData = await usersRes.json();
                    if (usersData.data) {
                        for (const u of usersData.data) {
                            profileMap.set(u.id.toString(), u);
                        }
                    }
                }

                if (thumbsRes && thumbsRes.ok) {
                    const thumbsData = await thumbsRes.json();
                    if (thumbsData.data) {
                        for (const t of thumbsData.data) {
                            if (t.imageUrl && t.targetId) {
                                avatarMap.set(t.targetId.toString(), t.imageUrl);
                                setCachedAvatar(t.targetId.toString(), t.imageUrl);
                            }
                        }
                    }
                }
            } catch (e) {
                console.error('Failed to batch fetch Roblox users & thumbnails:', e);
            }
        }

        const accounts = records.map(r => {
            const profile = profileMap.get(r.robloxId);
            const directAvatar = avatarMap.get(r.robloxId) || getCachedAvatar(r.robloxId) || `/api/user/roblox/avatar?userId=${r.robloxId}`;
            return {
                id: r.id,
                robloxId: r.robloxId,
                robloxUsername: profile ? profile.name : r.robloxId,
                robloxDisplayName: profile ? profile.displayName : (profile ? profile.name : r.robloxId),
                avatar: directAvatar,
                avatarUrl: directAvatar,
                status: r.status,
                verified: r.status === 'VERIFIED',
                isActive: r.isActive !== false,
                verifyCode: r.verifyCode
            };
        });

        if (req.query.format === 'object') {
            return res.json({ success: true, accounts });
        }
        res.json(accounts);
    } catch (e) {
        handleRouteError(res, e, '/api/user/roblox/accounts');
    }
});

// POST /api/user/roblox/link (Manual username link)
app.post('/api/user/roblox/link', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
        const token = authHeader.split(' ')[1];
        const user = await getDiscordUser(token);
        if (!user) return res.status(401).json({ error: 'Invalid token' });

        const { username } = req.body || {};
        if (!username || typeof username !== 'string') {
            return res.status(400).json({ error: 'Please provide a valid Roblox username.' });
        }

        const lookupRes = await fetchRoblox('https://users.roblox.com/v1/usernames/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usernames: [username.trim()], excludeBannedUsers: false })
        });

        if (!lookupRes.ok) {
            return res.status(500).json({ error: 'Roblox API lookup failed.' });
        }

        const lookupData = await lookupRes.json();
        if (!lookupData.data || lookupData.data.length === 0) {
            return res.status(404).json({ error: `Could not find Roblox account with username "${username}".` });
        }

        const robloxUser = lookupData.data[0];
        const robloxId = String(robloxUser.id);
        const robloxName = robloxUser.name;
        const verifyCode = `Nora-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

        let existing = await RobloxVerify.findOne({ where: { userId: user.id, robloxId } });
        if (existing) {
            existing.verifyCode = verifyCode;
            await existing.save();
        } else {
            const count = await RobloxVerify.count({ where: { userId: user.id } });
            existing = await RobloxVerify.create({
                userId: user.id,
                robloxId,
                verifyCode,
                status: 'PENDING',
                isActive: count === 0
            });
        }

        const avatarUrl = getCachedAvatar(robloxId) || `/api/user/roblox/avatar?userId=${robloxId}`;

        res.json({
            success: true,
            account: {
                id: existing.id,
                robloxId,
                robloxUsername: robloxName,
                robloxDisplayName: robloxUser.displayName || robloxName,
                avatar: avatarUrl,
                avatarUrl,
                status: existing.status,
                verified: existing.status === 'VERIFIED',
                verifyCode: existing.verifyCode,
                isActive: existing.isActive
            }
        });
    } catch (e) {
        handleRouteError(res, e, '/api/user/roblox/link');
    }
});

// POST /api/user/roblox/check (Check description for manual verify code)
app.post('/api/user/roblox/check', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
        const token = authHeader.split(' ')[1];
        const user = await getDiscordUser(token);
        if (!user) return res.status(401).json({ error: 'Invalid token' });

        const { robloxId, guildId } = req.body || {};
        if (!robloxId) return res.status(400).json({ error: 'Missing robloxId' });

        const record = await RobloxVerify.findOne({ where: { userId: user.id, robloxId: String(robloxId) } });
        if (!record) return res.status(404).json({ error: 'Roblox verification record not found.' });

        // If already verified, immediately trigger role sync
        if (record.status === 'VERIFIED') {
            await syncUserRolesAcrossGuilds(user.id, record.robloxId, guildId);
            return res.json({ success: true, verified: true, message: 'Account is verified and roles are synced!' });
        }

        // Query Roblox profile description
        const profileRes = await fetchRoblox(`https://users.roblox.com/v1/users/${robloxId}`);
        if (!profileRes.ok) return res.status(500).json({ error: 'Failed to contact Roblox API' });
        const profileData = await profileRes.json();
        const description = profileData.description || '';

        if (description.includes(record.verifyCode)) {
            record.status = 'VERIFIED';
            record.isActive = true;
            await record.save();

            // Deactivate other profiles
            await RobloxVerify.update({ isActive: false }, {
                where: {
                    userId: user.id,
                    robloxId: { [require('sequelize').Op.ne]: String(robloxId) }
                }
            });

            await syncUserRolesAcrossGuilds(user.id, record.robloxId, guildId);
            return res.json({ success: true, verified: true, message: 'Roblox account successfully verified and server roles assigned!' });
        } else {
            return res.status(400).json({
                success: false,
                verified: false,
                message: `Verification code "${record.verifyCode}" was not found in your Roblox "About" description. Please update your profile description and try again.`
            });
        }
    } catch (e) {
        handleRouteError(res, e, '/api/user/roblox/check');
    }
});

// Helper function to sync roles for a user across guilds
async function syncUserRolesAcrossGuilds(userId, robloxId, specificGuildId = null) {
    const robloxSystem = require('./utils/robloxSystem');
    const settingsCache = require('./utils/settingsCache');
    const guilds = specificGuildId
        ? [client.guilds.cache.get(specificGuildId)].filter(Boolean)
        : Array.from(client.guilds.cache.values());

    for (const guild of guilds) {
        try {
            const member = await guild.members.fetch(userId).catch(() => null);
            if (member) {
                const settings = await settingsCache.get(guild.id);
                if (settings && (settings.robloxVerifyEnabled || settings.verifyRoleId || settings.robloxVerifyRoleId)) {
                    const verifyEngine = require('./bot/engines/verify');
                    await verifyEngine.grantVerificationRoles(member, settings, {}, 'Roblox Link Verification');

                    let groupBindings = [];
                    try { groupBindings = JSON.parse(settings.robloxGroupBindings || '[]'); } catch (e) { }
                    if (groupBindings.length > 0) {
                        await robloxSystem.syncRobloxRolesWithBackoff(member, robloxId, groupBindings);
                    }
                }
            }
        } catch (err) {
            console.error(`[Roblox API Sync] Guild roles sync failed for guild ${guild.id}:`, err.message);
        }
    }
}

// POST /api/user/roblox/sync
app.post('/api/user/roblox/sync', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    const { guildId } = req.body || {};
    try {
        const user = await getDiscordUser(token);
        const record = await RobloxVerify.findOne({
            where: { userId: user.id, status: 'VERIFIED', isActive: true }
        }) || await RobloxVerify.findOne({
            where: { userId: user.id, status: 'VERIFIED' }
        });

        if (!record) {
            return res.status(400).json({ error: 'No verified Roblox account linked. Please connect your Roblox account first.' });
        }

        await syncUserRolesAcrossGuilds(user.id, record.robloxId, guildId);

        let targetGuildName = null;
        if (guildId) {
            const g = client.guilds.cache.get(guildId);
            if (g) targetGuildName = g.name;
        }

        res.json({
            success: true,
            message: targetGuildName
                ? `Roles successfully synced in ${targetGuildName}!`
                : 'Roles successfully synced across all connected servers!'
        });
    } catch (e) {
        handleRouteError(res, e, '/api/user/roblox/sync');
    }
});

const handleRobloxSetActive = async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    const robloxId = req.params.robloxId || req.body?.robloxId;
    if (!robloxId) return res.status(400).json({ error: 'Missing robloxId' });

    try {
        const user = await getDiscordUser(token);
        if (!user || !user.id) return res.status(401).json({ error: 'Invalid Discord session' });

        const targetRecord = await RobloxVerify.findOne({ where: { userId: user.id, robloxId: String(robloxId) } });
        if (!targetRecord) {
            return res.status(404).json({ error: 'Roblox account verification record not found' });
        }
        if (targetRecord.status !== 'VERIFIED') {
            return res.status(400).json({ error: 'Account must be verified before activation' });
        }

        // Toggle isActive: make all other accounts inactive
        await RobloxVerify.update(
            { isActive: false },
            { where: { userId: user.id } }
        );

        // Update target to active
        targetRecord.isActive = true;
        await targetRecord.save();

        // Immediately trigger role sync
        try {
            await syncUserRolesAcrossGuilds(user.id, targetRecord.robloxId);
        } catch (syncErr) {
            console.error('[Roblox Active Sync Error]:', syncErr.message);
        }

        res.json({ success: true, isActive: true, message: 'Switched active Roblox account' });
    } catch (e) {
        handleRouteError(res, e, '/api/user/roblox/accounts/toggle');
    }
};

app.post('/api/user/roblox/accounts/toggle', handleRobloxSetActive);
app.post('/api/user/roblox/active/:robloxId', handleRobloxSetActive);
app.post('/api/user/roblox/active', handleRobloxSetActive);

// State mapping for Roblox OAuth2 handshake
const robloxStateMap = new Map(); // state -> { userId, token, guildId }
const robloxMockCodes = new Map(); // code -> { robloxId, robloxUsername }

// Profile Telemetry Cache
const robloxTelemetryCache = new Map(); // robloxId -> { data, timestamp }

// GET /api/user/roblox/oauth-link
app.get('/api/user/roblox/oauth-link', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    const guildId = req.query.guild || null;
    try {
        const user = await getDiscordUser(token);
        const state = crypto.randomBytes(8).toString('hex');
        robloxStateMap.set(state, { userId: user.id, token, guildId });

        // Timeout to clean up state after 15 minutes
        setTimeout(() => robloxStateMap.delete(state), 15 * 60 * 1000);

        let oauthUrl;
        if (process.env.ROBLOX_CLIENT_ID) {
            const redirectUri = encodeURIComponent(process.env.ROBLOX_REDIRECT_URI || `${process.env.API_BASE_URL || 'http://localhost:3000'}/api/user/roblox/callback`);
            oauthUrl = `https://authorize.roblox.com/?client_id=${process.env.ROBLOX_CLIENT_ID}&response_type=code&redirect_uri=${redirectUri}&scope=openid+profile&state=${state}`;
        } else {
            oauthUrl = `/api/auth/roblox/mock-authorize?state=${state}`;
        }

        res.json({ success: true, url: oauthUrl });
    } catch (e) {
        handleRouteError(res, e, '/api/user/roblox/oauth-link');
    }
});

// GET /api/auth/roblox/mock-authorize
app.get('/api/auth/roblox/mock-authorize', (req, res) => {
    res.sendFile(require('path').join(__dirname, 'web', 'roblox_mock_auth.html'));
});

// POST /api/auth/roblox/mock-authorize-submit
app.post('/api/auth/roblox/mock-authorize-submit', express.urlencoded({ extended: true }), async (req, res) => {
    const { state, robloxId, robloxUsername } = req.body;
    if (!state || !robloxId || !robloxUsername) {
        return res.status(400).send('Missing required fields');
    }
    const code = 'mock_code_' + crypto.randomBytes(6).toString('hex');
    robloxMockCodes.set(code, { robloxId, robloxUsername });

    // Timeout mock code after 5 minutes
    setTimeout(() => robloxMockCodes.delete(code), 5 * 60 * 1000);

    res.redirect(`/api/user/roblox/callback?code=${code}&state=${state}`);
});

// GET /api/public/roblox/search
app.get('/api/public/roblox/search', async (req, res) => {
    const { username } = req.query;
    if (!username) return res.status(400).json({ error: 'Missing username' });
    try {
        const searchRes = await fetchRoblox('https://users.roblox.com/v1/usernames/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usernames: [username], excludeBannedUsers: true })
        });
        if (!searchRes.ok) return res.status(500).json({ error: 'Roblox API error' });
        const searchData = await searchRes.json();
        if (!searchData.data || searchData.data.length === 0) return res.status(404).json({ error: 'User not found' });
        const userObj = searchData.data[0];

        // Fetch extra profile info for telemetry/age
        const profileRes = await fetchRoblox(`https://users.roblox.com/v1/users/${userObj.id}`);
        const profileData = profileRes.ok ? await profileRes.json() : {};

        // Fetch avatar thumbnail
        const thumbRes = await fetchRoblox(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${userObj.id}&size=150x150&format=Png&isCircular=false`);
        const thumbData = thumbRes.ok ? await thumbRes.json() : {};
        const avatarUrl = thumbData.data?.[0]?.imageUrl || 'https://cdn.discordapp.com/embed/avatars/0.png';

        res.json({
            id: userObj.id,
            name: userObj.name,
            displayName: userObj.displayName,
            created: profileData.created || new Date().toISOString(),
            avatarUrl
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

// GET /api/user/roblox/callback
app.get('/api/user/roblox/callback', async (req, res) => {
    const { code, state } = req.query;
    if (!state) return res.status(400).send('Missing state parameter');

    const session = robloxStateMap.get(state);
    if (!session) return res.status(400).send('Invalid or expired verification session');

    try {
        let robloxId, robloxUsername;

        if (code && code.startsWith('mock_code_')) {
            const mockData = robloxMockCodes.get(code);
            if (!mockData) return res.status(400).send('Invalid or expired authentication code');
            robloxId = mockData.robloxId;
            robloxUsername = mockData.robloxUsername;
            robloxMockCodes.delete(code);
        } else {
            // Real OAuth2 token exchange and userinfo call
            if (!process.env.ROBLOX_CLIENT_ID) {
                return res.status(400).send('Roblox Client ID is not configured on this server');
            }
            const tokenResponse = await fetch('https://apis.roblox.com/oauth/v1/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    client_id: process.env.ROBLOX_CLIENT_ID,
                    client_secret: process.env.ROBLOX_CLIENT_SECRET,
                    grant_type: 'authorization_code',
                    code,
                    redirect_uri: process.env.ROBLOX_REDIRECT_URI || `${process.env.API_BASE_URL || 'http://localhost:3000'}/api/user/roblox/callback`
                })
            });
            if (!tokenResponse.ok) {
                const errText = await tokenResponse.text();
                throw new Error(`Token exchange failed: ${errText}`);
            }
            const tokenData = await tokenResponse.json();

            const userInfoResponse = await fetch('https://apis.roblox.com/oauth/v1/userinfo', {
                headers: { 'Authorization': `Bearer ${tokenData.access_token}` }
            });
            if (!userInfoResponse.ok) throw new Error('Failed to retrieve Roblox user information');
            const userInfo = await userInfoResponse.json();

            robloxId = userInfo.sub;
            robloxUsername = userInfo.preferred_username || userInfo.nickname || `RobloxUser_${robloxId}`;
        }

        const requestedGuildId = session.guildId || null;
        robloxStateMap.delete(state);

        // Bind Roblox Account in DB
        const [record] = await RobloxVerify.findOrCreate({
            where: { userId: session.userId, robloxId: robloxId.toString() },
            defaults: {
                verifyCode: 'OAUTH',
                status: 'VERIFIED',
                isActive: true
            }
        });

        if (record.status !== 'VERIFIED') {
            record.status = 'VERIFIED';
            await record.save();
        }

        // Deactivate other linked accounts
        await RobloxVerify.update({ isActive: false }, {
            where: {
                userId: session.userId,
                robloxId: { [require('sequelize').Op.ne]: robloxId.toString() }
            }
        });

        record.isActive = true;
        await record.save();

        // Add to UserPrefs.auxiliaryRobloxHandles
        const UserPrefs = require('./database/models/UserPrefs');
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: session.userId } });
        let handles = [];
        try { handles = JSON.parse(prefs.auxiliaryRobloxHandles || '[]'); } catch (e) { }
        if (!handles.includes(record.robloxId)) {
            handles.push(record.robloxId);
            await prefs.update({ auxiliaryRobloxHandles: JSON.stringify(handles) });
        }

        // Execute role synchronization across guilds
        await syncUserRolesAcrossGuilds(session.userId, record.robloxId, requestedGuildId);

        let targetGuild = null;
        if (requestedGuildId) {
            targetGuild = client.guilds.cache.get(requestedGuildId);
        }

        const safeGuildId = (requestedGuildId && /^\d{17,20}$/.test(String(requestedGuildId))) ? String(requestedGuildId) : null;
        const returnUrl = safeGuildId
            ? `https://vaztinix.dev/verify?guild=${encodeURIComponent(safeGuildId)}&verified=true`
            : `https://vaztinix.dev/verify?verified=true`;

        res.send(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Verification Complete • Nora Studio</title>
                <link rel="preconnect" href="https://fonts.googleapis.com">
                <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
                <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                <style>
                    :root {
                        --bg: #070706;
                        --surface: #111110;
                        --border: #191918;
                        --primary: #5865F2;
                        --success: #10b981;
                    }
                    body {
                        font-family: 'Plus Jakarta Sans', sans-serif;
                        background: var(--bg);
                        color: #ffffff;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        min-height: 100vh;
                        margin: 0;
                        padding: 20px;
                        box-sizing: border-box;
                    }
                    .card {
                        background: var(--surface);
                        border: 1px solid var(--border);
                        border-radius: 20px;
                        padding: 36px 32px;
                        max-width: 440px;
                        width: 100%;
                        text-align: center;
                        box-shadow: 0 20px 50px rgba(0,0,0,0.5);
                    }
                    .check-badge {
                        width: 64px;
                        height: 64px;
                        border-radius: 50%;
                        background: rgba(16, 185, 129, 0.12);
                        color: var(--success);
                        border: 1px solid rgba(16, 185, 129, 0.3);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        font-size: 1.8rem;
                        margin: 0 auto 20px auto;
                    }
                    .guild-tag {
                        display: inline-flex;
                        align-items: center;
                        gap: 8px;
                        background: rgba(255,255,255,0.04);
                        border: 1px solid var(--border);
                        padding: 6px 14px;
                        border-radius: 99px;
                        font-size: 0.82rem;
                        font-weight: 700;
                        margin-bottom: 16px;
                    }
                    .roblox-box {
                        background: rgba(0,0,0,0.3);
                        border: 1px solid var(--border);
                        border-radius: 14px;
                        padding: 14px;
                        display: flex;
                        align-items: center;
                        gap: 14px;
                        text-align: left;
                        margin: 20px 0;
                    }
                    .roblox-avatar {
                        width: 46px;
                        height: 46px;
                        border-radius: 50%;
                        border: 1px solid var(--border);
                        background: #000;
                    }
                    .btn-primary {
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 8px;
                        width: 100%;
                        padding: 14px;
                        background: #ffffff;
                        color: #000000;
                        font-weight: 800;
                        font-size: 0.92rem;
                        border-radius: 12px;
                        text-decoration: none;
                        transition: 0.2s;
                        box-sizing: border-box;
                    }
                    .btn-primary:hover {
                        opacity: 0.9;
                        transform: translateY(-1px);
                    }
                </style>
            </head>
            <body>
                <div class="card">
                    <div class="check-badge">
                        <i class="fas fa-check"></i>
                    </div>

                    ${targetGuild ? `
                        <div class="guild-tag">
                            <img src="${targetGuild.iconURL({ size: 32 }) || 'https://cdn.discordapp.com/embed/avatars/0.png'}" style="width: 18px; height: 18px; border-radius: 50%;">
                            <span>Verified for ${String(targetGuild.name).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span>
                        </div>
                    ` : ''}

                    <h1 style="font-size: 1.45rem; font-weight: 800; margin: 0 0 8px 0;">Verification Complete!</h1>
                    <p style="color: #9d9d9d; font-size: 0.88rem; line-height: 1.5; margin: 0;">Your Roblox identity has been successfully authenticated and server roles have been granted.</p>

                    <div class="roblox-box">
                        <img class="roblox-avatar" src="/api/user/roblox/avatar?userId=${encodeURIComponent(String(record.robloxId || ''))}" alt="Avatar">
                        <div>
                            <div style="font-weight: 700; font-size: 0.95rem; color: #fff;">@${String(robloxUsername || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
                            <div style="font-size: 0.75rem; color: var(--success); font-weight: 600;"><i class="fas fa-shield-check"></i> Roles Synchronized</div>
                        </div>
                    </div>

                    <a href="${encodeURI(returnUrl)}" class="btn-primary">
                        <i class="fas fa-arrow-left"></i> Return to Nora Portal
                    </a>
                </div>
            </body>
            </html>
        `);
    } catch (e) {
        console.error('Error in Roblox OAuth callback:', e);
        res.status(500).type('text/plain').send('Verification failed. Please try again or contact support.');
    }
});

// Fetch detailed Roblox profile telemetry (caching to prevent rate limits)
app.get('/api/user/roblox/profile/:robloxId', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const { robloxId } = req.params;

    // Check cache (1 hour TTL)
    const cached = robloxTelemetryCache.get(robloxId);
    if (cached && (Date.now() - cached.timestamp < 60 * 60 * 1000)) {
        return res.json(cached.data);
    }

    try {
        const userRes = await fetchRoblox(`https://users.roblox.com/v1/users/${robloxId}`);
        if (!userRes.ok) return res.status(userRes.status).json({ error: 'Failed to fetch Roblox user details' });
        const userData = await userRes.json();

        const groupsRes = await fetchRoblox(`https://groups.roblox.com/v2/users/${robloxId}/groups/roles`);
        const groupsData = groupsRes.ok ? await groupsRes.json() : { data: [] };

        const badgesRes = await fetchRoblox(`https://badges.roblox.com/v1/users/${robloxId}/badges?limit=10&sortOrder=Desc`);
        const badgesData = badgesRes.ok ? await badgesRes.json() : { data: [] };

        const thumbRes = await fetchRoblox(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${robloxId}&size=150x150&format=Png&isCircular=false`);
        const thumbData = thumbRes.ok ? await thumbRes.json() : {};
        const avatarUrl = thumbData.data?.[0]?.imageUrl || 'https://cdn.discordapp.com/embed/avatars/0.png';

        const telemetry = {
            id: userData.id,
            name: userData.name,
            displayName: userData.displayName,
            created: userData.created,
            groupsCount: groupsData.data?.length || 0,
            groups: groupsData.data?.map(g => ({
                id: g.group.id,
                name: g.group.name,
                role: g.role.name,
                rank: g.role.rank
            })) || [],
            badgesCount: badgesData.data?.length || 0,
            avatarUrl
        };

        robloxTelemetryCache.set(robloxId, {
            data: telemetry,
            timestamp: Date.now()
        });

        res.json(telemetry);
    } catch (e) {
        console.error(`Error in Roblox telemetry fetch:`, e);
        res.status(500).json({ error: e.message });
    }
});

const handleRobloxUnlink = async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    const robloxId = req.params.robloxId || req.body?.robloxId || req.query?.robloxId;
    try {
        const user = await getDiscordUser(token);
        if (!user || !user.id) return res.status(401).json({ error: 'Invalid Discord session' });

        if (robloxId) {
            await RobloxVerify.destroy({ where: { userId: user.id, robloxId: String(robloxId) } });

            const UserPrefs = require('./database/models/UserPrefs');
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
            let handles = [];
            try { handles = JSON.parse(prefs.auxiliaryRobloxHandles || '[]'); } catch (e) { }
            handles = handles.filter(h => String(h) !== String(robloxId));
            await prefs.update({ auxiliaryRobloxHandles: JSON.stringify(handles) });

            const remainingActive = await RobloxVerify.findOne({ where: { userId: user.id, isActive: true } });
            if (!remainingActive) {
                const nextActive = await RobloxVerify.findOne({ where: { userId: user.id, status: 'VERIFIED' } });
                if (nextActive) {
                    nextActive.isActive = true;
                    await nextActive.save();
                }
            }
        } else {
            await RobloxVerify.destroy({ where: { userId: user.id } });
            const UserPrefs = require('./database/models/UserPrefs');
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId: user.id } });
            await prefs.update({ auxiliaryRobloxHandles: '[]' });
        }
        res.json({ success: true, message: 'Roblox account unlinked successfully' });
    } catch (e) {
        handleRouteError(res, e, '/api/user/roblox/unlink');
    }
};

app.delete('/api/user/roblox/accounts/:robloxId', handleRobloxUnlink);
app.delete('/api/user/roblox/accounts', handleRobloxUnlink);
app.post('/api/user/roblox/unlink', handleRobloxUnlink);
app.delete('/api/user/roblox/unlink', handleRobloxUnlink);

app.get('/api/user/roblox/avatar', async (req, res) => {
    const rawUserId = String(req.query.userId || '1').trim();
    if (!/^\d{1,20}$/.test(rawUserId)) {
        return res.status(400).json({ error: 'Invalid user ID format' });
    }
    const userId = encodeURIComponent(rawUserId);

    // Check cache first — avoids hitting Roblox API entirely
    const cached = getCachedAvatar(userId);
    if (cached) {
        res.setHeader('Cache-Control', 'public, max-age=14400, stale-while-revalidate=3600'); // 4h cache, 1h stale OK
        res.setHeader('X-Cache', 'HIT');
        return res.redirect(cached);
    }

    try {
        const robloxRes = await fetchRoblox(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=false`);
        if (robloxRes.ok) {
            const data = await robloxRes.json();
            if (data.data && data.data.length > 0) {
                const imageUrl = data.data[0].imageUrl;
                setCachedAvatar(userId, imageUrl);
                res.setHeader('Cache-Control', 'public, max-age=14400, stale-while-revalidate=3600');
                res.setHeader('X-Cache', 'MISS');
                return res.redirect(imageUrl);
            }
        }
    } catch (e) {
        console.error('Failed to proxy Roblox avatar headshot:', e.message);
    }
    // Fallback — also cache the fallback to prevent retrying on missing users
    const fallback = 'https://cdn.discordapp.com/embed/avatars/0.png';
    setCachedAvatar(userId, fallback);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.redirect(fallback);
});

app.get('/api/user/roblox/presence', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const record = await RobloxVerify.findOne({ where: { userId: user.id, isActive: true } }) ||
            await RobloxVerify.findOne({ where: { userId: user.id, status: 'VERIFIED' } });

        if (!record || record.status !== 'VERIFIED') {
            return res.json({ error: 'Not linked' });
        }

        let robloxId = record.robloxId;

        if (!/^\d+$/.test(robloxId)) {
            try {
                const searchRes = await fetchRoblox('https://users.roblox.com/v1/usernames/users', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ usernames: [robloxId], excludeBannedUsers: true })
                });
                if (searchRes.ok) {
                    const searchData = await searchRes.json();
                    if (searchData.data && searchData.data.length > 0) {
                        robloxId = searchData.data[0].id.toString();
                        record.robloxId = robloxId;
                        await record.save();
                    } else {
                        return res.json({ error: 'Roblox user not found' });
                    }
                } else {
                    return res.json({ error: 'Failed to contact Roblox API to resolve username' });
                }
            } catch (e) {
                console.error('Failed to resolve legacy Roblox username in presence:', e);
                return res.json({ error: 'Error resolving username' });
            }
        }

        // 1, 2, 3: Fetch profile, avatar (if not cached), and presence in parallel
        let displayName = record.robloxId;
        let username = record.robloxId;
        let avatarUrl = getCachedAvatar(robloxId) || `/api/user/roblox/avatar?userId=${robloxId}`;
        const avatarCached = !!getCachedAvatar(robloxId);
        let online = false;
        let status = 'Offline';
        let joinable = false;
        let placeId = null;
        let gameId = null;

        try {
            // Only fetch avatar from Roblox if not already in cache
            const fetchPromises = [
                fetchRoblox(`https://users.roblox.com/v1/users/${robloxId}`),
                avatarCached
                    ? Promise.resolve(null) // Skip avatar fetch — already cached
                    : fetchRoblox(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${robloxId}&size=150x150&format=Png&isCircular=false`),
                fetchRoblox('https://presence.roblox.com/v1/presence/users', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userIds: [parseInt(robloxId)] })
                })
            ];
            const [profileResResult, avatarResResult, presenceResResult] = await Promise.allSettled(fetchPromises);

            // Parse profile details
            if (profileResResult.status === 'fulfilled' && profileResResult.value.ok) {
                try {
                    const profileData = await profileResResult.value.json();
                    username = profileData.name;
                    displayName = profileData.displayName;
                } catch (e) {
                    console.error('Failed to parse Roblox profile response:', e);
                }
            } else if (profileResResult.status === 'rejected') {
                console.error('Failed to fetch Roblox profile:', profileResResult.reason);
            }

            // Parse avatar headshot (skipped if already cached)
            if (avatarResResult.status === 'fulfilled' && avatarResResult.value && avatarResResult.value.ok) {
                try {
                    const avatarData = await avatarResResult.value.json();
                    if (avatarData.data && avatarData.data.length > 0) {
                        avatarUrl = avatarData.data[0].imageUrl;
                        setCachedAvatar(robloxId, avatarUrl);
                    }
                } catch (e) {
                    console.error('Failed to parse Roblox avatar response:', e);
                }
            } else if (avatarResResult.status === 'rejected') {
                console.error('Failed to fetch Roblox avatar headshot:', avatarResResult.reason);
            }

            // Parse presence info
            if (presenceResResult.status === 'fulfilled' && presenceResResult.value.ok) {
                try {
                    const presenceData = await presenceResResult.value.json();
                    if (presenceData.userPresences && presenceData.userPresences.length > 0) {
                        const p = presenceData.userPresences[0];
                        const type = p.userPresenceType; // 0: Offline, 1: Online, 2: InGame, 3: InStudio
                        online = type > 0;
                        if (type === 1) {
                            status = 'Online on Website';
                        } else if (type === 2) {
                            status = p.lastLocation || 'Playing Roblox';
                            joinable = true;
                            placeId = p.rootPlaceId || p.placeId;
                            gameId = p.gameId;
                        } else if (type === 3) {
                            status = 'Editing in Studio';
                        }
                    }
                } catch (e) {
                    console.error('Failed to parse Roblox presence response:', e);
                }
            } else if (presenceResResult.status === 'rejected') {
                console.error('Failed to fetch Roblox presence:', presenceResResult.reason);
            }
        } catch (err) {
            console.error('General error during parallel Roblox fetches:', err);
        }

        res.json({
            username,
            displayName,
            avatar: avatarUrl,
            online,
            status,
            joinable,
            placeId,
            gameId
        });
    } catch (e) {
        handleRouteError(res, e, '/api/user/roblox/presence');
    }
});

// GET /api/user/roblox/groups/:robloxId - Fetch Roblox Groups & User Roles
app.get('/api/user/roblox/groups/:robloxId', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        await getDiscordUser(token);
        const axios = require('axios');
        const rawRobloxId = String(req.params.robloxId || '').trim();
        if (!/^\d{1,20}$/.test(rawRobloxId)) {
            return res.status(400).json({ error: 'Invalid Roblox ID' });
        }
        const parsedRobloxId = Number(rawRobloxId);
        if (!Number.isSafeInteger(parsedRobloxId) || parsedRobloxId <= 0) {
            return res.status(400).json({ error: 'Invalid Roblox ID' });
        }
        const safeIdStr = encodeURIComponent(String(parsedRobloxId));
        const groupsUrl = new URL('/v2/users/' + safeIdStr + '/groups/roles', 'https://groups.roblox.com');
        if (groupsUrl.hostname !== 'groups.roblox.com') {
            return res.status(400).json({ error: 'Invalid Roblox API target' });
        }

        const groupsRes = await axios.get(groupsUrl.href, { timeout: 7000 });
        const groupsData = groupsRes.data?.data || [];

        // Fetch group icons in bulk
        const groupIds = groupsData.map(g => g.group.id).slice(0, 50);
        let iconMap = {};
        if (groupIds.length > 0) {
            try {
                const iconRes = await axios.get(`https://thumbnails.roblox.com/v1/groups/icons?groupIds=${groupIds.join(',')}&size=150x150&format=Png&isCircular=false`, { timeout: 5000 });
                if (iconRes.data?.data) {
                    iconRes.data.data.forEach(item => {
                        if (item.targetId && item.imageUrl) {
                            iconMap[item.targetId] = item.imageUrl;
                        }
                    });
                }
            } catch (_) { }
        }

        const groups = groupsData.map(item => ({
            id: item.group.id,
            name: item.group.name,
            description: item.group.description || '',
            memberCount: item.group.memberCount || 0,
            icon: iconMap[item.group.id] || null,
            role: {
                id: item.role.id,
                name: item.role.name,
                rank: item.role.rank
            }
        }));

        res.json({ success: true, groups });
    } catch (e) {
        console.warn('[Roblox Groups API]:', e.message);
        res.status(500).json({ error: 'Failed to fetch Roblox groups', details: e.message });
    }
});

// POST /api/user/roblox/bind-group - Link Roblox Group to Server
app.post('/api/user/roblox/bind-group', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    try {
        const user = await getDiscordUser(token);
        const { guildId, groupId, groupName, roleId, roleName, minRank, maxRank } = req.body || {};
        if (!guildId || !groupId || !roleId) {
            return res.status(400).json({ error: 'Missing required binding parameters: guildId, groupId, roleId' });
        }

        const guild = client.guilds.cache.get(guildId);
        if (!guild) return res.status(404).json({ error: 'Server not found' });
        const member = await guild.members.fetch(user.id).catch(() => null);
        if (!member || (!member.permissions.has(PermissionsBitField.Flags.ManageGuild) && !member.permissions.has(PermissionsBitField.Flags.Administrator))) {
            return res.status(403).json({ error: 'Missing Manage Server permission' });
        }

        const GuildSettings = require('./database/models/GuildSettings');
        let settings = await GuildSettings.findOne({ where: { guildId } });
        let bindings = [];
        try {
            bindings = JSON.parse((settings && settings.robloxGroupBindings) || '[]');
        } catch (_) {
            bindings = [];
        }

        const existingIdx = bindings.findIndex(b => String(b.groupId) === String(groupId) && String(b.roleId) === String(roleId));
        const newBinding = {
            groupId: String(groupId),
            groupName: groupName || `Roblox Group ${groupId}`,
            roleId: String(roleId),
            roleName: roleName || `Role ${roleId}`,
            minRank: parseInt(minRank, 10) || 1,
            maxRank: parseInt(maxRank, 10) || 255
        };

        if (existingIdx >= 0) {
            bindings[existingIdx] = newBinding;
        } else {
            bindings.push(newBinding);
        }

        if (settings) {
            settings.robloxGroupBindings = JSON.stringify(bindings);
            await settings.save();
        } else {
            settings = await GuildSettings.create({
                guildId,
                robloxGroupBindings: JSON.stringify(bindings)
            });
        }

        const robloxSystem = require('./utils/robloxSystem');
        if (robloxSystem && typeof robloxSystem.syncGuild === 'function') {
            robloxSystem.syncGuild(client, guildId).catch(() => { });
        }

        res.json({ success: true, message: `Successfully linked group "${newBinding.groupName}" to server!`, bindings });
    } catch (e) {
        handleRouteError(res, e, '/api/user/roblox/bind-group');
    }
});

// Preloaded & auto-refreshed static i18n pack cache for /api/ai/translate (<1ms lookup for 5000+ strings)
const WEB_I18N_PACK_CACHE = new Map();
const AI_DYNAMIC_TRANS_CACHE = new Map();
function getDynamicLangCache(lang) {
    if (!AI_DYNAMIC_TRANS_CACHE.has(lang)) AI_DYNAMIC_TRANS_CACHE.set(lang, new Map());
    return AI_DYNAMIC_TRANS_CACHE.get(lang);
}
function setDynamicLangCache(lang, src, translated) {
    if (!lang || !src || !translated || src === translated) return;
    const m = getDynamicLangCache(lang);
    if (m.size >= 6000) {
        const oldestKey = m.keys().next().value;
        if (oldestKey) m.delete(oldestKey);
    }
    m.set(src, translated);
}

function getWebI18nPack(lang) {
    if (!lang || lang === 'en') return {};
    try {
        const packPath = path.join(__dirname, 'web', 'i18n', `${lang}.json`);
        if (!fs.existsSync(packPath)) return {};
        const mtimeMs = fs.statSync(packPath).mtimeMs;
        const cached = WEB_I18N_PACK_CACHE.get(lang);
        if (cached && cached.mtimeMs === mtimeMs) return cached.data;
        const parsed = JSON.parse(fs.readFileSync(packPath, 'utf8'));
        if (parsed && typeof parsed === 'object') {
            WEB_I18N_PACK_CACHE.set(lang, { mtimeMs, data: parsed });
            return parsed;
        }
    } catch (_) { }
    return {};
}

app.locals.noraI18nCache = {
    WEB_I18N_PACK_CACHE,
    AI_DYNAMIC_TRANS_CACHE,
    getStats() {
        let totalDynamicKeys = 0;
        const perLang = {};
        for (const [lang, m] of AI_DYNAMIC_TRANS_CACHE.entries()) {
            const count = m instanceof Map ? m.size : 0;
            totalDynamicKeys += count;
            perLang[lang] = count;
        }
        return {
            packLangs: WEB_I18N_PACK_CACHE.size,
            dynamicLangs: AI_DYNAMIC_TRANS_CACHE.size,
            totalDynamicKeys,
            perLang
        };
    },
    clear() {
        const prevDynamic = Array.from(AI_DYNAMIC_TRANS_CACHE.values()).reduce((acc, m) => acc + (m?.size || 0), 0);
        const prevPacks = WEB_I18N_PACK_CACHE.size;
        AI_DYNAMIC_TRANS_CACHE.clear();
        WEB_I18N_PACK_CACHE.clear();
        return { clearedDynamicKeys: prevDynamic, clearedPacks: prevPacks };
    }
};

// POST /api/ai/translate - AI & Global Multi-Lingual Translation Proxy (supports single string & batch array across all 11+ languages)
app.post('/api/ai/translate', async (req, res) => {
    try {
        const { text, texts, targetLang } = req.body || {};
        if ((!text && !Array.isArray(texts)) || !targetLang) {
            return res.status(400).json({ error: 'Missing text(s) or targetLang' });
        }

        const baseLang = String(targetLang).slice(0, 2).toLowerCase();
        const extraTranslations = {
            es: { "Servers": "Servidores", "Profile": "Perfil", "Notifications": "Notificaciones", "Settings": "Ajustes", "Save Changes": "Guardar Cambios", "Online": "En Línea", "Offline": "Desconectado", "Data Sovereignty": "Soberanía de Datos", "Connected": "Conectado", "Search": "Buscar", "Open Dashboard": "Abrir Panel" },
            fr: { "Servers": "Serveurs", "Profile": "Profil", "Notifications": "Notifications", "Settings": "Paramètres", "Save Changes": "Enregistrer", "Online": "En ligne", "Offline": "Hors ligne", "Data Sovereignty": "Souveraineté des Données", "Connected": "Connecté", "Search": "Rechercher", "Open Dashboard": "Ouvrir le tableau de bord" },
            de: { "Servers": "Server", "Profile": "Profil", "Notifications": "Benachrichtigungen", "Settings": "Einstellungen", "Save Changes": "Änderungen speichern", "Online": "Online", "Offline": "Offline", "Data Sovereignty": "Datensouveränität", "Connected": "Verbunden", "Search": "Suche", "Open Dashboard": "Dashboard öffnen" },
            pt: { "Servers": "Servidores", "Profile": "Perfil", "Notifications": "Notificações", "Settings": "Configurações", "Save Changes": "Salvar Alterações", "Online": "Online", "Offline": "Offline", "Data Sovereignty": "Soberania dos Dados", "Connected": "Conectado", "Search": "Buscar", "Open Dashboard": "Abrir Painel" },
            it: { "Servers": "Server", "Profile": "Profilo", "Notifications": "Notifiche", "Settings": "Impostazioni", "Save Changes": "Salva Modifiche", "Online": "Online", "Offline": "Disconnesso", "Data Sovereignty": "Sovranità dei Dati", "Connected": "Connesso", "Search": "Cerca", "Open Dashboard": "Apri Dashboard" },
            ru: { "Servers": "Серверы", "Profile": "Профиль", "Notifications": "Уведомления", "Settings": "Настройки", "Save Changes": "Сохранить", "Online": "В сети", "Offline": "Не в сети", "Data Sovereignty": "Суверенитет данных", "Connected": "Подключено", "Search": "Поиск", "Open Dashboard": "Открыть панель" },
            hi: { "Servers": "सर्वर", "Profile": "प्रोफ़ाइल", "Notifications": "सूचनाएं", "Settings": "सेटिंग्स", "Save Changes": "परिवर्तन सहेजें", "Online": "ऑनलाइन", "Offline": "ऑफ़लाइन", "Data Sovereignty": "डेटा संप्रभुता", "Connected": "कनेक्टेड", "Search": "खोजें", "Open Dashboard": "डैशबोर्ड खोलें" },
            ja: { "Servers": "サーバー", "Profile": "プロフィール", "Notifications": "通知", "Settings": "設定", "Save Changes": "変更を保存", "Online": "オンライン", "Offline": "オフライン", "Data Sovereignty": "データ主権", "Connected": "接続済み", "Search": "検索", "Open Dashboard": "ダッシュボードを開く" },
            ko: { "Servers": "서버", "Profile": "프로필", "Notifications": "알림", "Settings": "설정", "Save Changes": "변경 사항 저장", "Online": "온라인", "Offline": "오프라인", "Data Sovereignty": "데이터 주권", "Connected": "연결됨", "Search": "검색", "Open Dashboard": "대시보드 열기" },
            zh: { "Servers": "服务器", "Profile": "个人资料", "Notifications": "通知", "Settings": "设置", "Save Changes": "保存更改", "Online": "在线", "Offline": "离线", "Data Sovereignty": "数据主权", "Connected": "已连接", "Search": "搜索", "Open Dashboard": "打开控制台" }
        };
        const staticPack = getWebI18nPack(baseLang);
        const dict = Object.assign({}, extraTranslations[baseLang] || {}, staticPack);

        if (Array.isArray(texts)) {
            const cleanItems = texts.slice(0, 100).map(s => String(s || '').replace(/\s+/g, ' ').trim()).filter(s => s && s.length <= 1500);
            const results = {};
            const uncached = [];
            const dynCache = getDynamicLangCache(baseLang);
            for (const item of cleanItems) {
                if (dict[item] && dict[item] !== item) results[item] = dict[item];
                else if (dynCache.has(item)) results[item] = dynCache.get(item);
                else uncached.push(item);
            }
            if (uncached.length > 0 && baseLang !== 'en') {
                try {
                    const { getBuiltInResponse } = require('./utils/builtInBrain');
                    const chunkSize = 18;
                    const chunks = [];
                    for (let idx = 0; idx < uncached.length; idx += chunkSize) {
                        chunks.push(uncached.slice(idx, idx + chunkSize));
                    }
                    // Process all chunks in parallel waves of 4 so pages with 120+ phrases never leave English tails
                    for (let waveStart = 0; waveStart < chunks.length; waveStart += 4) {
                        const wave = chunks.slice(waveStart, waveStart + 4);
                        await Promise.all(wave.map(async (chunk) => {
                            try {
                                const indexedInput = {};
                                chunk.forEach((str, i) => { indexedInput[String(i)] = str; });
                                const aiRes = await getBuiltInResponse(
                                    JSON.stringify(indexedInput),
                                    {
                                        strictRemoteOnly: true,
                                        isTranslation: true,
                                        preferredLanguage: baseLang,
                                        customSystemPrompt: `You are a comprehensive JSON translator for the Nora Studio website and Discord dashboard. Translate EVERY entry of the input JSON object {"0": "...", "1": "..."} into natural ISO language "${baseLang}", returning a JSON object with those EXACT numeric string keys ("0", "1", ...). IMPORTANT: NEVER skip translating a phrase just because it contains proper brand nouns such as "Nora", "Nora Studio", "Nora Studios", "NoraAI", "Discord", "Roblox", "Top.gg", "BotBoard", "Gemini", "Aura", "Sentinel", or "Vaztinix" — always translate every surrounding word, verb, noun, and phrase cleanly into ISO language "${baseLang}" while keeping only those proper brand names, /commands, @mentions, #channels, URLs, numbers, and {placeholders} intact. Return ONLY valid JSON.`
                                    }
                                );
                                const jsonMatch = String(aiRes || '').match(/\{[\s\S]*\}/);
                                if (jsonMatch) {
                                    const parsed = JSON.parse(jsonMatch[0]);
                                    chunk.forEach((origStr, i) => {
                                        const candidate = parsed[String(i)] || parsed[origStr];
                                        if (typeof candidate === 'string' && candidate.trim()) {
                                            const val = candidate.trim();
                                            results[origStr] = val;
                                            setDynamicLangCache(baseLang, origStr, val);
                                        }
                                    });
                                }
                            } catch (_) { }
                        }));
                    }
                } catch (_) { }
            }
            cleanItems.forEach(k => { if (!results[k]) results[k] = k; });
            return res.json({ success: true, translations: results });
        }

        const safeText = String(text).replace(/\s+/g, ' ').trim();
        const dynSingle = getDynamicLangCache(baseLang);
        if (dict[safeText] && dict[safeText] !== safeText) {
            return res.json({ success: true, translation: dict[safeText], source: staticPack[safeText] ? 'pack' : 'dictionary' });
        }
        if (dynSingle.has(safeText)) {
            return res.json({ success: true, translation: dynSingle.get(safeText), source: 'cache' });
        }
        if (baseLang !== 'en') {
            try {
                const { getBuiltInResponse } = require('./utils/builtInBrain');
                const aiRes = await getBuiltInResponse(
                    safeText,
                    {
                        strictRemoteOnly: true,
                        preferredLanguage: baseLang,
                        customSystemPrompt: `Translate the user's text (UI label, user bio, reminder note, announcement, or guide text) naturally into ISO language "${baseLang}". IMPORTANT: NEVER refuse or skip translating surrounding English words when brand nouns (Nora, Nora Studio, Nora Studios, NoraAI, Discord, Roblox, Top.gg, BotBoard, Gemini, Aura, Sentinel, Vaztinix) appear inside the phrase — translate all surrounding words naturally and keep only the exact proper brand noun, /commands, @mentions, URLs, and {variables} intact. Return ONLY the translated text without quotes or commentary.`
                    }
                );
                if (aiRes && aiRes.trim() && aiRes.trim().length < 1800) {
                    const val = aiRes.trim();
                    setDynamicLangCache(baseLang, safeText, val);
                    return res.json({ success: true, translation: val, source: 'gemini' });
                }
            } catch (_) { }
        }
        return res.json({ success: true, translation: safeText, source: 'fallback' });
    } catch (e) {
        res.status(500).json({ error: 'Translation failed', details: e.message });
    }
});



const getWebFilePath = (filename) => {
    const srcPath = path.join(__dirname, 'web', filename);
    try {
        if (fs.existsSync(srcPath) && fs.statSync(srcPath).size > 0) {
            return srcPath;
        }
    } catch (_) { }
    return path.join(__dirname, '../dist', filename);
};

// Serve index.html (Vaztinix Bio landing page) at root '/'
app.get('/', ipRateLimiter, (req, res) => {
    // If request comes from Discord Activity proxy or iframe, redirect to Nora Games
    if (req.query && (req.query.frame_id || req.query.instance_id || req.query.platform)) {
        return res.redirect('/games' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''));
    }
    const rawHost = String(req.headers.host || '').split(':')[0].trim().toLowerCase();
    if (rawHost === 'discordsays.com' || rawHost.endsWith('.discordsays.com')) {
        return res.redirect('/games' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''));
    }
    res.sendFile(getWebFilePath('index.html'));
});

// Clean URLs for Nora Games Hub (merged /arcade -> /games)
app.get(['/games', '/games.html', '/game', '/play'], ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('games.html'));
});

app.get(['/arcade', '/arcade.html'], ipRateLimiter, (req, res) => {
    return res.redirect(301, '/games');
});

// Clean URLs for other subpages
app.get('/team', ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('team.html'));
});

app.get('/docs', ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('docs.html'));
});

app.get(['/slash-commands', '/slash-commands.html'], ipRateLimiter, (req, res) => {
    return res.redirect(301, '/docs#slash-commands');
});

app.get(['/ai', '/ai.html'], ipRateLimiter, (req, res) => {
    return res.redirect(301, '/docs#ai');
});

app.get('/ai-studio', ipRateLimiter, (req, res) => {
    res.status(404).sendFile(getWebFilePath('404.html'));
});

app.get('/install', ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('install.html'));
});

app.get('/api/install/preflight', ipRateLimiter, (req, res) => {
    return res.status(410).json({ status: 'discontinued', message: 'Self-hosting support has been discontinued. Add hosted Nora directly to Discord at /install.' });
});

app.get('/api/download/setup-assistant', ipRateLimiter, (req, res) => {
    return res.status(410).json({ status: 'discontinued', message: 'Nora Setup Assistant and self-hosting downloads have been discontinued.' });
});

app.get(['/legal', '/legal.html'], ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('legal.html'));
});

app.get(['/support', '/support.html'], ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('support.html'));
});

app.get(['/verify', '/verify.html'], ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('verify.html'));
});

// 🧪 Nora Studio Tester Application Portal & Verification Endpoints
app.get(['/tester-application', '/tester-application.html'], ipRateLimiter, (req, res) => {
    return res.redirect(301, '/tester');
});

app.get('/api/tester-application/check-eligibility', ipRateLimiter, async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Please connect your Discord account first.', eligible: false, inMilosWorld: false });
    }
    const token = authHeader.split(' ')[1];

    try {
        const user = await getDiscordUser(token);
        if (!user || !user.id) {
            return res.status(401).json({ error: 'Invalid or expired Discord session.', eligible: false, inMilosWorld: false });
        }

        const noraTesterManager = require('./utils/noraTesterManager');
        const inMilosWorld = await noraTesterManager.isUserInMilosWorld(client, user.id);

        return res.json({
            eligible: inMilosWorld,
            inMilosWorld,
            guildId: noraTesterManager.MILOS_WORLD_GUILD_ID,
            user: {
                id: user.id,
                username: user.username,
                global_name: user.global_name || user.username,
                avatar: user.avatar
            }
        });
    } catch (err) {
        return res.status(500).json({ error: 'Unable to check eligibility at this time.', details: err.message, eligible: false, inMilosWorld: false });
    }
});

const TESTER_APPLICATIONS_OPEN = String(process.env.NORA_TESTER_APPS_OPEN || '').toLowerCase() === 'true';

app.get('/api/tester-application/status', ipRateLimiter, (req, res) => {
    return res.json({
        open: TESTER_APPLICATIONS_OPEN,
        cycleStatus: TESTER_APPLICATIONS_OPEN ? 'OPEN' : 'CLOSED',
        servers: [
            { name: "Milo's World", invite: 'https://discord.gg/qCUxAWNB5X' },
            { name: "Nora's Hub", invite: 'https://discord.gg/m9WPYV287q' }
        ],
        message: TESTER_APPLICATIONS_OPEN
            ? 'Tester applications are open.'
            : "Tester applications are currently closed. Watch Milo's World and Nora's Hub Discord servers for when applications open again."
    });
});

app.post('/api/tester-application/submit', ipRateLimiter, async (req, res) => {
    if (!TESTER_APPLICATIONS_OPEN) {
        return res.status(403).json({
            closed: true,
            error: "Tester applications are currently closed. Keep an eye on Milo's World and Nora's Hub Discord servers for when Tester apps open again."
        });
    }
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Please connect your Discord account first.' });
    }
    const token = authHeader.split(' ')[1];

    try {
        const user = await getDiscordUser(token);
        if (!user || !user.id) {
            return res.status(401).json({ error: 'Invalid or expired Discord session.' });
        }

        const noraTesterManager = require('./utils/noraTesterManager');

        // 1. Verify Milo's World membership (1487342521133830174)
        const inMilosWorld = await noraTesterManager.isUserInMilosWorld(client, user.id);
        if (!inMilosWorld) {
            return res.status(403).json({
                error: "You must be a member of the Milo's World server (1487342521133830174) to submit a tester application."
            });
        }

        // 2. Verify password MILO
        const { password, age, devices, activity, motivation, experience, scenario1, scenario2, scenario3, scenario4, questionA, questionB, questionC, extraNotes } = req.body || {};
        if (!noraTesterManager.validatePassword(password)) {
            return res.status(400).json({
                error: 'Invalid access password. You must enter the correct password (MILO) to take this assessment.'
            });
        }

        // 3. Basic validation
        const parsedAge = parseInt(age, 10);
        if (isNaN(parsedAge) || parsedAge < 13 || parsedAge > 100) {
            return res.status(400).json({ error: 'Please provide a valid age (13 or older).' });
        }

        if (!motivation || motivation.trim().length < 10) {
            return res.status(400).json({ error: 'Please explain why you would like to be a tester (minimum 10 characters).' });
        }

        if (!scenario1 || !scenario2 || !scenario3 || !scenario4) {
            return res.status(400).json({ error: 'Please answer all scenario questions so we can assess your testing skills.' });
        }

        if (!questionA || !questionB || !questionC) {
            return res.status(400).json({ error: 'Please answer all 3 assessment multiple-choice questions.' });
        }

        // 4. Forward to Vaztinix's DMs
        const result = await noraTesterManager.submitApplication(client, {
            user,
            age: parsedAge,
            devices,
            activity,
            motivation,
            experience,
            scenario1,
            scenario2,
            scenario3,
            scenario4,
            questionA,
            questionB,
            questionC,
            extraNotes
        });

        if (!result.success) {
            return res.status(500).json({ error: 'Failed to deliver application to staff. Please try again later.' });
        }

        return res.json({
            success: true,
            message: 'Your tester application has been successfully forwarded to Vaztinix in his Discord DMs via Nora!'
        });
    } catch (err) {
        console.error('[TesterApp Submit Error]:', err);
        return res.status(500).json({ error: 'An unexpected error occurred while processing your application.' });
    }
});

app.get(['/status', '/status.html'], ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('status.html'));
});

app.get(['/idtk', '/idtk.html'], ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('idtk.html'));
});

app.get(['/hub', '/hub.html'], ipRateLimiter, (req, res) => {
    res.sendFile(getWebFilePath('hub.html'));
});

// Static 30-minute telemetry snapshot
app.get('/telemetry.json', ipRateLimiter, (req, res) => {
    const telemPath = getWebFilePath('telemetry.json');
    if (fs.existsSync(telemPath)) {
        res.setHeader('Cache-Control', 'public, max-age=1800');
        res.sendFile(telemPath);
    } else {
        res.json({
            serverCount: 90,
            memberCount: 9672,
            commandCount: require('./utils/commandStats').getAuthoritativeCommandCount(client),
            ping: 38,
            version: '5.0.0',
            founder: 'Demi (LunarzLynz)',
            systemStatus: 'online',
            statusText: 'Online'
        });
    }
});

function serveTesterPortal(req, res) {
    const filePath = getWebFilePath('tester.html');
    const apiBase = (process.env.API_BASE_URL || 'https://api.vaztinix.dev').replace(/\/+$/, '');
    const clientId = getResolvedClientId();
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    fs.readFile(filePath, 'utf8', (err, html) => {
        if (err) {
            return res.sendFile(filePath);
        }
        const injection = `\n<script>window.__NORA_API_BASE_URL__ = '${apiBase}'; window.__NORA_CLIENT_ID__ = '${clientId}';</script>\n`;
        return res.type('html').send(html.replace('</head>', `${injection}</head>`));
    });
}

app.get(['/tester', '/tester.html', '/tester-portal', '/tester-portal.html'], ipRateLimiter, serveTesterPortal);

// Robots.txt & Sitemap.xml for Search Engine Indexing (Demi / LunarzLynz / Nora 5.0)
app.get('/robots.txt', (req, res) => {
    const robotsPath = getWebFilePath('robots.txt');
    if (fs.existsSync(robotsPath)) {
        res.type('text/plain');
        return res.sendFile(robotsPath);
    }
    res.type('text/plain');
    res.send(`User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin/
Disallow: /owner
Disallow: /owner.html
Sitemap: https://vaztinix.dev/sitemap.xml`);
});

app.get('/sitemap.xml', (req, res) => {
    const smPath = getWebFilePath('sitemap.xml');
    if (fs.existsSync(smPath)) {
        res.type('application/xml');
        return res.sendFile(smPath);
    }
    res.type('application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://vaztinix.dev/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>
</urlset>`);
});

// GET /api/logs returns the buffered console output (Owner Only)
// Uses session lookup instead of a live Discord API call to avoid connection hangs on every terminal poll
app.get('/api/logs', ipRateLimiter, async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
    }
    const token = authHeader.split(' ')[1];
    try {
        // Fast path: look up session by token hash — avoids a slow Discord API call on every poll
        const crypto = require('crypto');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const Session = require('./database/models/Session');
        const session = await Session.findByPk(tokenHash);

        let userId = null;
        if (session && session.userId) {
            userId = session.userId;
        } else {
            // Fallback: validate token live (only if no session found)
            const user = await getDiscordUser(token);
            userId = user.id;
        }

        // Only the owner can view logs
        const OWNER_IDS = ['1214048435632603137', '1366229304257544213'];
        if (!OWNER_IDS.includes(userId)) {
            return res.status(403).json({ error: 'Forbidden: Owner-only access.' });
        }

        // Return logs safely — guard against any serialization issues
        try {
            res.json(systemLogs);
        } catch (jsonErr) {
            res.json([{ timestamp: new Date().toISOString(), type: 'ERROR', message: 'Log serialization error: ' + jsonErr.message }]);
        }
    } catch (e) {
        return handleRouteError(res, e, 'GET /api/logs');
    }
});




// Structured Express Global Error Handler (Clean JSON on /api/*, Graceful 404/Error Page otherwise)
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err?.status || (err?.type === 'entity.parse.failed' ? 400 : 500);
    const errId = 'nora_err_' + Date.now().toString(36);
    const errorCode = err?.errorCode || generateOwnerErrorCode('ERR');
    console.error('[Express Error][%s][%s] %s %s:', String(errorCode), String(errId), String(req.method || ''), String(req.path || ''), err?.message || err);
    if (status >= 500) {
        reportErrorToOwner({
            errorCode,
            source: 'Express Middleware',
            title: `Express ${status} Error`,
            message: err?.message || 'Unexpected Nora server error.',
            details: err?.stack || '',
            route: `${req.method || ''} ${req.path || ''}`.trim()
        }).catch(() => { });
    }
    if (req.path.startsWith('/api/')) {
        return res.status(status).json({
            error: status === 400 ? 'Malformed JSON payload.' : (status >= 500 ? 'Unexpected Nora server error.' : err.message),
            requestId: errId,
            errorCode,
            status
        });
    }
    return res.status(status).sendFile(path.join(__dirname, 'web', '404.html'));
});

// Serve 404 page for unmatched routes (also feeds Fail2ban tracker for non-asset scans)
app.use((req, res) => {
    recordFail2ban404(getRealIP(req), req.path);
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found.', status: 404 });
    }
    res.status(404).sendFile(path.join(__dirname, 'web', '404.html'));
});

let cloudflareTunnelProcess = null;
const TUNNEL_PID_FILE = path.join(__dirname, '../.nora_tunnel.pid');

function startCloudflareTunnel() {
    if (process.env.WEB_ONLY === 'true' || process.env.LOCAL_DEV === 'true' || process.env.NO_TUNNEL === 'true') {
        console.log('⚡ [Cloudflare Tunnel] Suppressed (WEB_ONLY / LOCAL_DEV mode active). Localhost only.');
        return;
    }
    try {
        const { spawn, execSync } = require('child_process');

        // Check if an existing managed tunnel connector process is already running via PID file
        if (fs.existsSync(TUNNEL_PID_FILE)) {
            const oldTunnelPidStr = fs.readFileSync(TUNNEL_PID_FILE, 'utf8').trim();
            const oldTunnelPid = parseInt(oldTunnelPidStr, 10);
            if (!isNaN(oldTunnelPid) && oldTunnelPid > 0) {
                let isAlive = false;
                try {
                    process.kill(oldTunnelPid, 0);
                    isAlive = true;
                } catch (e) { }

                if (isAlive) {
                    console.log(`[Cloudflare Tunnel] Active managed tunnel connector process (PID ${oldTunnelPid}) is already running.`);
                    return;
                }
            }
        }

        // Check for conflicting cloudflared Windows service on system
        if (process.platform === 'win32') {
            try {
                const checkOut = execSync('sc.exe query cloudflared 2>nul', { encoding: 'utf8' });
                if (checkOut && checkOut.includes('RUNNING')) {
                    console.warn('\n⚠️  [Cloudflare Tunnel WARNING] A separate "cloudflared" Windows Service is running!');
                    console.warn('⚠️  This service causes duplicate connector routing conflicts and 503 errors on api.vaztinix.dev.');
                    console.warn('⚠️  To fix: Right-click "scripts/disable-cloudflared-service.bat" and choose "Run as administrator".\n');
                }
            } catch (e) { }

            // Clean up stale connections on startup
            try {
                execSync('cloudflared tunnel cleanup noraapi 2>nul', { stdio: 'ignore' });
            } catch (e) { }
        }

        const cfDir = path.join(process.env.USERPROFILE || 'C:\\Users\\dxa73', '.cloudflared');
        const configPath = path.join(cfDir, 'config.yml');
        const credPath = path.join(cfDir, '72332848-a868-4cfc-83f8-2fda33d9f865.json');
        const token = "eyJhIjoiNTk0Nzk4OWE0OTlmODZjNDZhY2ZhNTRjMmRmODFkZjYiLCJ0IjoiNzIzMzI4NDgtYTg2OC00Y2ZjLTgzZjgtMmZkYTMzZDlmODY1IiwicyI6IjNZNzkrRnhMcU5GRmsrdUcvRVhiM1hWT1luUTBWR00zWm5FRldjK1dYcmc9In0=";

        if (!fs.existsSync(configPath)) {
            try {
                fs.mkdirSync(cfDir, { recursive: true });
                const decoded = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
                if (!fs.existsSync(credPath)) {
                    fs.writeFileSync(credPath, JSON.stringify({
                        AccountTag: decoded.a,
                        TunnelSecret: decoded.s,
                        TunnelID: decoded.t
                    }, null, 2));
                }
                const yamlContent = [
                    `tunnel: ${decoded.t}`,
                    `credentials-file: ${credPath}`,
                    '',
                    'ingress:',
                    '  - hostname: api.vaztinix.dev',
                    `    service: http://localhost:${PORT}`,
                    '  - hostname: vaztinix.dev',
                    `    service: http://localhost:${PORT}`,
                    `  - service: http://localhost:${PORT}`,
                    ''
                ].join('\n');
                fs.writeFileSync(configPath, yamlContent);
            } catch (e) { }
        }

        const localCloudflared = path.join(__dirname, '../cloudflared.exe');
        const cloudflaredBin = fs.existsSync(localCloudflared) ? localCloudflared : 'cloudflared';
        const args = fs.existsSync(configPath)
            ? ['tunnel', '--config', configPath, 'run']
            : ['tunnel', 'run', '--url', `http://localhost:${PORT}`, '--token', token];

        console.log(`[Cloudflare Tunnel] Executing cloudflared tunnel with ${fs.existsSync(configPath) ? 'local config: ' + configPath : 'remote token'}...`);
        cloudflareTunnelProcess = spawn(cloudflaredBin, args, { windowsHide: true });

        if (cloudflareTunnelProcess.pid) {
            try {
                fs.writeFileSync(TUNNEL_PID_FILE, String(cloudflareTunnelProcess.pid));
            } catch (e) { }
        }

        if (cloudflareTunnelProcess.stdout) {
            cloudflareTunnelProcess.stdout.on('data', (data) => {
                const line = data.toString().trim();
                if (line) console.log(`[Cloudflare Tunnel] ${line}`);
            });
        }

        if (cloudflareTunnelProcess.stderr) {
            cloudflareTunnelProcess.stderr.on('data', (data) => {
                const line = data.toString().trim();
                if (line && !line.includes('ERR')) {
                    console.log(`[Cloudflare Tunnel] ${line}`);
                } else if (line) {
                    console.warn(`[Cloudflare Tunnel Info] ${line}`);
                }
            });
        }

        cloudflareTunnelProcess.on('error', (err) => {
            console.error('[Cloudflare Tunnel Error] Failed to launch cloudflared:', err.message);
        });

        cloudflareTunnelProcess.on('exit', (code, signal) => {
            cloudflareTunnelProcess = null;
            try { fs.unlinkSync(TUNNEL_PID_FILE); } catch (e) { }
            if (code !== 0 && signal !== 'SIGTERM' && signal !== 'SIGINT') {
                console.warn(`[Cloudflare Tunnel] Process exited (code: ${code}, signal: ${signal}). Checking to re-establish in 5s...`);
                setTimeout(startCloudflareTunnel, 5000);
            }
        });
    } catch (err) {
        console.error('[Cloudflare Tunnel Error] Exception launching cloudflared:', err.message);
    }
}

// Bind HTTP Server to both IPv4 (0.0.0.0) AND IPv6 (::1) explicitly for 100% Cloudflare Tunnel compatibility
const http = require('http');

if (process.env.WEB_DISABLED === 'true' || process.env.BOT_ONLY === 'true') {
    console.log('[Nora Web] Web server suppressed (BOT_ONLY / WEB_DISABLED mode active).');
} else {
    const mainServer = app.listen(PORT, '0.0.0.0', () => {
        console.log(`[System] Primary Web Dashboard listening on IPv4 port ${PORT} (0.0.0.0)`);
        startCloudflareTunnel();
    });
    mainServer.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.error(`[System Error] Port ${PORT} is in use by another process! Identifying occupying process...`);
            const stalePid = findPidByPort(PORT);
            if (stalePid && stalePid !== process.pid) {
                console.log(`[System Recovery] Freeing port ${PORT} by terminating stale process (PID ${stalePid})...`);
                killPid(stalePid, `Port ${PORT} collision recovery`);
                setTimeout(() => {
                    try {
                        mainServer.close();
                        mainServer.listen(PORT, '0.0.0.0');
                    } catch (_) { }
                }, 600);
            }
        } else {
            console.error('[System Error] Primary Web Dashboard server error:', err.message);
        }
    });

    try {
        const v6Server = http.createServer(app);
        v6Server.listen(PORT, '::1', () => {
            console.log(`[System] Primary Web Dashboard listening on IPv6 loopback port ${PORT} (::1)`);
        });
        v6Server.on('error', () => { });
    } catch (e) { }
}

module.exports = { client };





