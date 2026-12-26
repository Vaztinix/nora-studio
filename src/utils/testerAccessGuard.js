/**
 * Nora Studio — Tester-Only Bot & Community Lock Guard
 * Ensures bot communities, background schedulers, and Discord events cannot run
 * unless the server is owned by an authorized tester ID OR an authorized tester
 * executes a command. Dynamically backed by src/database/tester_allowlist.json.
 */

const fs = require('fs');
const path = require('path');

const PROTECTED_FOUNDER_ID = '1214048435632603137';
const MILOS_WORLD_GUILD_ID = '1487342521133830174';
const STAFF_ROLE_PATTERN = /\b(staff|mod|moderator|admin|administrator|owner|co-owner|helper|manager|trial|team|support|dev|developer|executive)\b/i;
const DEFAULT_TESTER_IDS = [
    PROTECTED_FOUNDER_ID,
    '930089787052916797',
    '1367049859114205234'
];

const ALLOWLIST_FILE = path.join(__dirname, '..', 'database', 'tester_allowlist.json');
const ALLOWED_TESTER_IDS = [...DEFAULT_TESTER_IDS];
const ALLOWED_TESTER_SET = new Set(ALLOWED_TESTER_IDS);

function syncAllowlistArrays(ids = []) {
    const cleanSet = new Set([PROTECTED_FOUNDER_ID]);
    for (const raw of ids) {
        const id = String(raw || '').trim();
        if (/^\d{15,22}$/.test(id)) cleanSet.add(id);
    }
    const nextList = Array.from(cleanSet);
    ALLOWED_TESTER_IDS.splice(0, ALLOWED_TESTER_IDS.length, ...nextList);
    ALLOWED_TESTER_SET.clear();
    for (const id of nextList) ALLOWED_TESTER_SET.add(id);
    return nextList;
}

function loadTesterAllowlistFromDisk() {
    try {
        if (!fs.existsSync(ALLOWLIST_FILE)) {
            fs.mkdirSync(path.dirname(ALLOWLIST_FILE), { recursive: true });
            const seeded = syncAllowlistArrays(DEFAULT_TESTER_IDS);
            fs.writeFileSync(ALLOWLIST_FILE, JSON.stringify({ testerIds: seeded, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
            return seeded;
        }
        const raw = fs.readFileSync(ALLOWLIST_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        const ids = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.testerIds) ? parsed.testerIds : DEFAULT_TESTER_IDS);
        return syncAllowlistArrays(ids);
    } catch (_) {
        return syncAllowlistArrays(DEFAULT_TESTER_IDS);
    }
}

function saveTesterAllowlistToDisk(ids) {
    const normalized = syncAllowlistArrays(ids);
    try {
        fs.mkdirSync(path.dirname(ALLOWLIST_FILE), { recursive: true });
        fs.writeFileSync(ALLOWLIST_FILE, JSON.stringify({
            testerIds: normalized,
            updatedAt: new Date().toISOString()
        }, null, 2), 'utf8');
    } catch (err) {
        console.error('[TesterAllowlist Save Error]:', err.message);
    }
    return normalized;
}

function getAllowedTesterIds() {
    loadTesterAllowlistFromDisk();
    return [...ALLOWED_TESTER_IDS];
}

function addAllowedTester(userId) {
    const id = String(userId || '').trim();
    if (!/^\d{15,22}$/.test(id)) {
        return { ok: false, error: 'Please provide a valid Discord User ID (15-22 digits).', testerIds: getAllowedTesterIds() };
    }
    const current = loadTesterAllowlistFromDisk();
    const alreadyPresent = current.includes(id);
    const updated = saveTesterAllowlistToDisk([...current, id]);
    return { ok: true, added: !alreadyPresent, userId: id, testerIds: updated };
}

function removeAllowedTester(userId) {
    const id = String(userId || '').trim();
    if (!id) {
        return { ok: false, error: 'Missing Discord User ID.', testerIds: getAllowedTesterIds() };
    }
    if (id === PROTECTED_FOUNDER_ID) {
        return { ok: false, error: 'Founder User ID cannot be removed from the bypass list.', testerIds: getAllowedTesterIds() };
    }
    const current = loadTesterAllowlistFromDisk();
    const existed = current.includes(id);
    const updated = saveTesterAllowlistToDisk(current.filter(x => x !== id));
    return { ok: true, removed: existed, userId: id, testerIds: updated };
}

// Seed on module load
loadTesterAllowlistFromDisk();

function isCommunityLockActive() {
    return process.env.NORA_COMMUNITY_LOCK !== 'false';
}

function memberHasStaffAccess(member, guild) {
    if (!member) return false;
    if (guild && String(guild.ownerId) === String(member.id)) return true;
    try {
        const perms = member.permissions;
        if (perms && (
            perms.has('Administrator') ||
            perms.has('ManageGuild') ||
            perms.has('ModerateMembers') ||
            perms.has('KickMembers') ||
            perms.has('BanMembers') ||
            perms.has('ManageMessages') ||
            perms.has('ManageRoles') ||
            perms.has('ManageChannels')
        )) {
            return true;
        }
    } catch (_) {}
    try {
        if (member.roles?.cache) {
            for (const role of member.roles.cache.values()) {
                if (role && role.name && STAFF_ROLE_PATTERN.test(role.name)) {
                    return true;
                }
            }
        }
    } catch (_) {}
    return false;
}

function isMilosWorldStaff(userId, client = null) {
    if (!userId || !client?.guilds?.cache) return false;
    const guild = client.guilds.cache.get(MILOS_WORLD_GUILD_ID);
    if (!guild) return false;
    const uid = String(userId).trim();
    if (String(guild.ownerId) === uid) return true;
    const member = guild.members?.cache?.get(uid);
    return memberHasStaffAccess(member, guild);
}

async function isMilosWorldStaffAsync(userId, client = null) {
    if (!userId || !client?.guilds?.cache) return false;
    const uid = String(userId).trim();
    const guild = client.guilds.cache.get(MILOS_WORLD_GUILD_ID) || await client.guilds.fetch(MILOS_WORLD_GUILD_ID).catch(() => null);
    if (!guild) return false;
    if (String(guild.ownerId) === uid) return true;
    const cached = guild.members?.cache?.get(uid);
    if (cached) return memberHasStaffAccess(cached, guild);
    const fetched = await guild.members.fetch(uid).catch(() => null);
    return memberHasStaffAccess(fetched, guild);
}

function isAllowedTester(userId, client = null) {
    if (!userId) return false;
    const uid = String(userId).trim();
    if (ALLOWED_TESTER_SET.has(uid)) return true;
    return isMilosWorldStaff(uid, client);
}

async function isAllowedTesterAsync(userId, client = null) {
    if (!userId) return false;
    const uid = String(userId).trim();
    if (ALLOWED_TESTER_SET.has(uid)) return true;
    return await isMilosWorldStaffAsync(uid, client);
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
    if (!guild) return false;
    if (String(guild.id) === MILOS_WORLD_GUILD_ID) return true;
    if (!guild.ownerId) return false;
    return isAllowedTester(guild.ownerId, client);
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
        return isAllowedTester(userId, client) || isAllowedGuild(guild, client);
    }

    // MessageCreate: allow if inside an allowlisted tester-owned guild, in an allowlisted DM,
    // OR an allowlisted tester/Milo's World staff explicitly running a prefix command in another server.
    if (eventName === 'messageCreate') {
        const msg = args[0];
        if (!msg) return false;
        if (!msg.guild) {
            return isAllowedTester(msg.author?.id, client);
        }
        if (isAllowedGuild(msg.guild, client)) return true;
        return isAllowedTester(msg.author?.id, client) && isPrefixCommandMessage(msg, client);
    }

    // All other events (member join/remove, voice updates, automod, spam, counting, chatAI,
    // channel/role updates, guildCreate, reactions, etc.) ONLY run in tester-owned guilds.
    return isAllowedGuild(guild, client);
}

function canExecuteCommandInContext(guild, userId, client = null) {
    if (!isCommunityLockActive()) return true;
    return isAllowedTester(userId, client) || isAllowedGuild(guild, client);
}

module.exports = {
    PROTECTED_FOUNDER_ID,
    MILOS_WORLD_GUILD_ID,
    DEFAULT_TESTER_IDS,
    ALLOWED_TESTER_IDS,
    ALLOWED_TESTER_SET,
    getAllowedTesterIds,
    addAllowedTester,
    removeAllowedTester,
    reloadTesterAllowlist: loadTesterAllowlistFromDisk,
    isCommunityLockActive,
    isMilosWorldStaff,
    isMilosWorldStaffAsync,
    isAllowedTester,
    isAllowedTesterAsync,
    isAllowedGuild,
    isAllowedGuildId,
    isPrefixCommandMessage,
    canRunEvent,
    canExecuteCommandInContext
};
