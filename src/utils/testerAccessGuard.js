/**
 * Nora Studio — Tester-Only Bot & Community Lock Guard
 * Ensures bot communities, background schedulers, and Discord events cannot run
 * unless the server is owned by one of the 3 authorized tester IDs OR an
 * authorized tester executes a command.
 */

const ALLOWED_TESTER_IDS = Object.freeze([
    '1214048435632603137',
    '930089787052916797',
    '1367049859114205234'
]);

const ALLOWED_TESTER_SET = new Set(ALLOWED_TESTER_IDS);

function isCommunityLockActive() {
    return process.env.NORA_COMMUNITY_LOCK !== 'false';
}

function isAllowedTester(userId) {
    if (!userId) return false;
    return ALLOWED_TESTER_SET.has(String(userId).trim());
}

function resolveGuildObject(guildOrId, client = null) {
    if (!guildOrId) return null;
    if (typeof guildOrId === 'object' && guildOrId.id) return guildOrId;
    if (client && client.guilds && client.guilds.cache) {
        return client.guilds.cache.get(String(guildOrId)) || null;
    }
    return null;
}

function isAllowedGuild(guildOrId, client = null) {
    if (!isCommunityLockActive()) return true;
    const guild = resolveGuildObject(guildOrId, client);
    if (!guild || !guild.ownerId) return false;
    return ALLOWED_TESTER_SET.has(String(guild.ownerId).trim());
}

function isAllowedGuildId(client, guildId) {
    if (!isCommunityLockActive()) return true;
    if (!guildId || !client || !client.guilds || !client.guilds.cache) return false;
    const guild = client.guilds.cache.get(String(guildId));
    return isAllowedGuild(guild, client);
}

function isPrefixCommandMessage(message, client = null) {
    if (!message || typeof message.content !== 'string') return false;
    const trimmed = message.content.trim();
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('n!') || lower.startsWith('n?') || lower.startsWith('!bl') || lower.startsWith('!unbl')) {
        return true;
    }
    const botId = client?.user?.id || message.client?.user?.id;
    if (botId && new RegExp(`^<@!?${botId}>\\s+`, 'i').test(trimmed)) {
        return true;
    }
    return false;
}

function extractGuildAndUserFromArgs(args = [], client = null) {
    const a0 = args[0];
    const a1 = args[1];

    let guild = null;
    let userId = null;

    if (a0) {
        if (a0.guild) guild = a0.guild;
        else if (a0.message && a0.message.guild) guild = a0.message.guild;
        else if (typeof a0.first === 'function') {
            // messageDeleteBulk passes Collection<Snowflake, Message> + GuildTextBasedChannel
            const firstMsg = a0.first();
            guild = firstMsg?.guild || a1?.guild || null;
        } else if (a0.id && typeof a0.ownerId === 'string') {
            // guildCreate / guildDelete pass Guild directly
            guild = a0;
        }

        userId = a0.user?.id || a0.author?.id || a0.member?.user?.id || a0.userId || null;
    }

    if (!guild && a1 && a1.guild) guild = a1.guild;
    if (!guild && a1 && a1.id && typeof a1.ownerId === 'string') guild = a1;

    if (!userId && a1) {
        userId = a1.id || a1.user?.id || a1.author?.id || a1.userId || null;
    }

    if (!guild && a0?.guildId) {
        guild = resolveGuildObject(a0.guildId, client);
    }

    return { guild, userId };
}

const LIFECYCLE_EVENTS = new Set([
    'ready',
    'clientReady',
    'error',
    'warn',
    'shardReady',
    'shardDisconnect',
    'shardReconnecting',
    'shardResume',
    'shardError'
]);

function canRunEvent(eventName, args = [], client = null) {
    if (!isCommunityLockActive()) return true;
    if (LIFECYCLE_EVENTS.has(eventName)) return true;

    const { guild, userId } = extractGuildAndUserFromArgs(args, client);

    // Interactions (slash commands, buttons, selects, modals, autocomplete)
    if (eventName === 'interactionCreate') {
        return isAllowedTester(userId) || isAllowedGuild(guild, client);
    }

    // MessageCreate: allow if inside an allowlisted tester-owned guild, in an allowlisted DM,
    // OR an allowlisted tester explicitly running a prefix command in another server.
    if (eventName === 'messageCreate') {
        const msg = args[0];
        if (!msg) return false;
        if (!msg.guild) {
            return isAllowedTester(msg.author?.id);
        }
        if (isAllowedGuild(msg.guild, client)) return true;
        return isAllowedTester(msg.author?.id) && isPrefixCommandMessage(msg, client);
    }

    // All other events (member join/remove, voice updates, automod, spam, counting, chatAI,
    // channel/role updates, guildCreate, reactions, etc.) ONLY run in tester-owned guilds.
    return isAllowedGuild(guild, client);
}

function canExecuteCommandInContext(guild, userId, client = null) {
    if (!isCommunityLockActive()) return true;
    return isAllowedTester(userId) || isAllowedGuild(guild, client);
}

module.exports = {
    ALLOWED_TESTER_IDS,
    ALLOWED_TESTER_SET,
    isCommunityLockActive,
    isAllowedTester,
    isAllowedGuild,
    isAllowedGuildId,
    isPrefixCommandMessage,
    canRunEvent,
    canExecuteCommandInContext
};
