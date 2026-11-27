/**
 * Nora Premium Management System - V18.5
 * Handles SKU recognition, Studio Pro entitlements, pre-hiatus grandfathering, and tier limit enforcement.
 */

const fs = require('fs');
const path = require('path');

const PREMIUM_SKU_ID = '1490857354609168534';
const APP_OWNER_IDS = ['1214048435632603137', '1366229304257544213'];
const STUDIO_PRO_BASE_USD = 4.99;
const HIATUS_CUTOFF_ISO = '2026-11-27T20:45:00.000Z';
const HIATUS_CUTOFF_MS = Date.parse(HIATUS_CUTOFF_ISO);
const POLICY_STATE_FILE = path.join(__dirname, '..', 'database', 'premium_policy_state.json');

function isPreHiatusTimestamp(val) {
    if (!val) return false;
    const ms = val instanceof Date ? val.getTime() : Date.parse(String(val));
    return Number.isFinite(ms) && ms <= HIATUS_CUTOFF_MS;
}

function readPremiumPolicyState() {
    try {
        if (fs.existsSync(POLICY_STATE_FILE)) {
            return JSON.parse(fs.readFileSync(POLICY_STATE_FILE, 'utf8'));
        }
    } catch (_) {}
    return {};
}

function writePremiumPolicyState(state) {
    try {
        fs.mkdirSync(path.dirname(POLICY_STATE_FILE), { recursive: true });
        fs.writeFileSync(POLICY_STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
    } catch (err) {
        console.warn('[Premium Policy] Failed to persist policy state:', err.message);
    }
}

/**
 * Mirrors Discord App Directory localized regional pricing tiers for a $4.99 USD SKU.
 * Unsupported billing currencies (e.g., INR, RUB, CNY) settle in USD at checkout.
 */
const DISCORD_LOCAL_PRICE_TABLE = {
    USD: { currency: 'USD', symbol: '$', amount: 4.99, decimals: 2, formatted: '$4.99', short: '$4.99/mo', isRegional: false },
    EUR: { currency: 'EUR', symbol: '€', amount: 4.99, decimals: 2, formatted: '€4.99', short: '€4.99/mo', isRegional: true },
    GBP: { currency: 'GBP', symbol: '£', amount: 4.29, decimals: 2, formatted: '£4.29', short: '£4.29/mo', isRegional: true },
    AUD: { currency: 'AUD', symbol: 'A$', amount: 6.99, decimals: 2, formatted: 'A$6.99', short: 'A$6.99/mo', isRegional: true },
    CAD: { currency: 'CAD', symbol: 'CA$', amount: 6.99, decimals: 2, formatted: 'CA$6.99', short: 'CA$6.99/mo', isRegional: true },
    JPY: { currency: 'JPY', symbol: '¥', amount: 639, decimals: 0, formatted: '¥639', short: '¥639/mo', isRegional: true },
    KRW: { currency: 'KRW', symbol: '₩', amount: 6650, decimals: 0, formatted: '₩6,650', short: '₩6,650/mo', isRegional: true },
    BRL: { currency: 'BRL', symbol: 'R$', amount: 25.99, decimals: 2, formatted: 'R$25.99', short: 'R$25.99/mo', isRegional: true },
    PLN: { currency: 'PLN', symbol: 'zł', amount: 23.78, decimals: 2, formatted: '23,78 zł', short: '23,78 zł/mo', isRegional: true },
    MXN: { currency: 'MXN', symbol: 'MX$', amount: 89.00, decimals: 2, formatted: 'MX$89.00', short: 'MX$89.00/mo', isRegional: true },
    TWD: { currency: 'TWD', symbol: 'NT$', amount: 150, decimals: 0, formatted: 'NT$150', short: 'NT$150/mo', isRegional: true }
};

function resolveDiscordPricingCurrency(localeOrLang) {
    const raw = String(localeOrLang || 'en-US').trim();
    const first = raw.split(',')[0].split(';')[0].trim().toLowerCase().replace(/_/g, '-');
    if (!first || first === 'en' || first === 'en-us') return 'USD';
    if (first === 'en-gb') return 'GBP';
    if (first === 'en-au') return 'AUD';
    if (first === 'en-ca' || first === 'fr-ca') return 'CAD';
    if (first === 'ja' || first.startsWith('ja-')) return 'JPY';
    if (first === 'ko' || first.startsWith('ko-')) return 'KRW';
    if (first === 'pt-br' || first === 'pt') return 'BRL';
    if (first === 'pl' || first.startsWith('pl-')) return 'PLN';
    if (first === 'es-mx' || first === 'es-419') return 'MXN';
    if (first === 'zh-tw' || first === 'zh-hk' || first === 'zh-hant') return 'TWD';
    if (first === 'de' || first.startsWith('de-') ||
        first === 'fr' || first.startsWith('fr-') ||
        first === 'it' || first.startsWith('it-') ||
        first === 'es' || first.startsWith('es-') ||
        first === 'pt-pt' || first.startsWith('nl') ||
        first.startsWith('fi') || first.startsWith('el') ||
        first.startsWith('sv-fi')) return 'EUR';
    return 'USD';
}

function getLocalizedStudioProPricing(localeOrLang = 'en-US') {
    const code = resolveDiscordPricingCurrency(localeOrLang);
    const tier = DISCORD_LOCAL_PRICE_TABLE[code] || DISCORD_LOCAL_PRICE_TABLE.USD;
    return {
        ...tier,
        baseUsd: STUDIO_PRO_BASE_USD,
        baseFormatted: '$4.99',
        locale: String(localeOrLang || 'en-US'),
        monthlyLabel: `${tier.formatted} / Month`,
        source: 'discord_app_directory_localized'
    };
}

// Lightweight in-memory cache to prevent N+1 full-table scans & OOM crashes
let _premUsersCache = {
    timestamp: 0,
    candidateUserIds: new Set(APP_OWNER_IDS),
    prefsByUserId: new Map(),
    boundGuildMap: new Map() // guildId -> Array of user pref rows
};
let _premGuildIdsCache = new Set();
let _cacheRefreshPromise = null;
const PREM_CACHE_TTL_MS = 30 * 1000;

async function ensurePremiumCacheWarm(force = false) {
    const now = Date.now();
    if (!force && _premUsersCache.timestamp > 0 && (now - _premUsersCache.timestamp < PREM_CACHE_TTL_MS)) {
        return _premUsersCache;
    }
    if (_cacheRefreshPromise) return _cacheRefreshPromise;

    _cacheRefreshPromise = (async () => {
        try {
            const sequelize = require('../database/db');
            // Select ONLY lightweight scalar columns (excludes 13MB+ base64 image columns!)
            const [rows] = await sequelize.query(`
                SELECT userId, isPremium, isManualPremium, paidExpiresAt, expandedTimeMs, premiumExpiresAt, displayName, boundGuildId
                FROM UserPrefs
                WHERE userId IS NOT NULL AND userId != ''
            `).catch(() => [[]]);

            const nextCandidateIds = new Set(APP_OWNER_IDS);
            const nextPrefsMap = new Map();
            const nextBoundMap = new Map();

            for (const p of rows) {
                const uid = String(p.userId);
                nextPrefsMap.set(uid, p);
                const activePaid = p.paidExpiresAt && (new Date(p.paidExpiresAt).getTime() + (p.expandedTimeMs ? Number(p.expandedTimeMs) : 0) > now);
                const activeLegacy = p.premiumExpiresAt && (new Date(p.premiumExpiresAt).getTime() > now);
                if (p.isPremium || p.isManualPremium || activePaid || activeLegacy) {
                    nextCandidateIds.add(uid);
                    if (p.boundGuildId) {
                        const gid = String(p.boundGuildId);
                        if (!nextBoundMap.has(gid)) nextBoundMap.set(gid, []);
                        nextBoundMap.get(gid).push(p);
                    }
                }
            }

            const [guildRows] = await sequelize.query(`
                SELECT guildId FROM GuildSettings
                WHERE isPremium = 1 OR isManualPremium = 1 OR paidExpiresAt IS NOT NULL
            `).catch(() => [[]]);
            const nextGuildIds = new Set();
            for (const g of guildRows) {
                if (g.guildId) nextGuildIds.add(String(g.guildId));
            }

            _premUsersCache = {
                timestamp: Date.now(),
                candidateUserIds: nextCandidateIds,
                prefsByUserId: nextPrefsMap,
                boundGuildMap: nextBoundMap
            };
            _premGuildIdsCache = nextGuildIds;
        } catch (e) {
            console.warn('[Premium Cache] Refresh warning:', e.message);
        } finally {
            _cacheRefreshPromise = null;
        }
        return _premUsersCache;
    })();

    return _cacheRefreshPromise;
}

module.exports = {
    PREMIUM_SKU_ID,
    APP_OWNER_IDS,
    STUDIO_PRO_BASE_USD,
    HIATUS_CUTOFF_ISO,
    HIATUS_CUTOFF_MS,
    isPreHiatusTimestamp,
    DISCORD_LOCAL_PRICE_TABLE,
    getLocalizedStudioProPricing,
    ensurePremiumCacheWarm,
    invalidatePremiumCache: () => {
        _premUsersCache.timestamp = 0;
    },

    /**
     * Check if a user or server interaction has an active premium entitlement.
     * @param {Object} interaction - The Discord interaction object.
     * @returns {Boolean}
     */
    isPremium: (interaction) => {
        if (!interaction) return false;

        // 1. Check if user is a bot owner/dev or has personal premium in warm cache
        const userId = interaction.user?.id || interaction.member?.user?.id;
        if (userId) {
            if (APP_OWNER_IDS.includes(String(userId))) return true;
            if (_premUsersCache.candidateUserIds.has(String(userId))) return true;
        }

        // 2. Check interaction entitlements (Discord App Subscriptions / SKUs)
        if (interaction.entitlements) {
            if (interaction.entitlements.cache && (
                interaction.entitlements.cache.has(PREMIUM_SKU_ID) ||
                interaction.entitlements.cache.some(e => e.skuId === PREMIUM_SKU_ID)
            )) {
                return true;
            }
            if (interaction.entitlements.some && interaction.entitlements.some(e => e.skuId === PREMIUM_SKU_ID)) {
                return true;
            }
        }

        // 3. Fallback: If we have a guild context, check warm guild cache & settingsCache synchronously
        if (interaction.guildId) {
            const gid = String(interaction.guildId);
            if (_premGuildIdsCache.has(gid)) return true;
            try {
                const settingsCache = require('./settingsCache');
                const s = settingsCache.cache ? settingsCache.cache.get(gid) : null;
                if (s && (s.isPremium || s.isManualPremium || (s.paidExpiresAt && new Date(s.paidExpiresAt).getTime() > Date.now()))) {
                    return true;
                }
            } catch (e) {}
        }

        return false;
    },

    /**
     * Check if a specific user ID is premium.
     * @param {String} userId 
     * @returns {Boolean}
     */
    isUserPremium: (userId) => {
        if (!userId) return false;
        const uid = String(userId);
        if (APP_OWNER_IDS.includes(uid)) return true;
        if (_premUsersCache.candidateUserIds.has(uid)) return true;
        return false;
    },

    /**
     * Get benefits configuration and feature limits based on premium status.
     * Matches the official Discord App Directory "Studio Pro" ($4.99/mo USD base, localized regionally by Discord) specification.
     * @param {Boolean} isPremium 
     * @param {String} locale
     * @returns {Object}
     */
    getBenefits: (isPremium, locale = 'en-US') => {
        const pricing = getLocalizedStudioProPricing(locale);
        return {
            tierName: isPremium ? 'Studio Pro' : 'Standard Free',
            tierPrice: isPremium ? pricing.monthlyLabel : '$0.00',
            pricing,
            // 1. Autoresponders: Free 5, Studio Pro 200
            autoresponderLimit: isPremium ? 200 : 5,
            regexAutoresponder: !!isPremium,
            granularRoleFilters: !!isPremium,

            // 2. Rank Cards: Custom GIF backdrops & HEX palette builder
            customRankCardGifs: !!isPremium,
            customHexColors: !!isPremium,

            // 3. Leveling: Free 5 role rewards & 2x multiplier, Studio Pro 25 role rewards & 10x multiplier
            roleRewardLimit: isPremium ? 25 : 5,
            maxMultiplier: isPremium ? 10.0 : 2.0,

            // 4. Rate Limits & Priority Sync
            rateLimitReductionFactor: isPremium ? 0.5 : 1.0,
            realtimeRobloxSync: !!isPremium,

            // 5. AutoMod, Logging & Backups
            maxLogChannels: isPremium ? 20 : 3,
            autoModThreatShield: !!isPremium,
            autoBackupRestore: !!isPremium,

            // 6. NoraAI 1.0.0 Vision & Per-Command Customization
            multimodalAiVision: !!isPremium,
            aiCopilotAutoPlanner: !!isPremium,
            customCommandOverrides: !!isPremium,

            // 7. SLA & Official Badges
            hasEarlyAccess: !!isPremium,
            hasBadge: !!isPremium,

            // 8. Saved Webhook Presets: Free 3, Studio Pro 10
            savedWebhookLimit: isPremium ? 10 : 3
        };
    },

    /**
     * Resolve whether a guild has active Premium (either directly or via Staff Premium Sponsorship),
     * and return the list of staff members whose Premium is sponsoring the server.
     * Uses warm memory cache and cached guild members to avoid OOM and Discord REST rate limits.
     * @param {Object} guild - Discord.js Guild instance (optional)
     * @param {Object} settings - GuildSettings instance or plain object (optional)
     * @param {Object} currentUser - Currently authenticated Discord user from OAuth (optional)
     * @returns {Promise<{ isPremium: boolean, tierTag: string, maxSavedWebhooks: number, directServerPremium: boolean, sponsors: Array }>}
     */
    resolveGuildPremiumStatus: async (guild, settings = null, currentUser = null) => {
        const now = Date.now();
        const guildId = guild ? String(guild.id) : (settings && settings.guildId ? String(settings.guildId) : null);

        const cache = await ensurePremiumCacheWarm();
        const { candidateUserIds, prefsByUserId, boundGuildMap } = cache;

        // 1. Direct server-level subscription / manual grant on GuildSettings
        const directServerPremium = Boolean(
            (guildId && _premGuildIdsCache.has(guildId)) ||
            (settings && (
                settings.isPremium ||
                settings.isManualPremium ||
                (settings.paidExpiresAt && (new Date(settings.paidExpiresAt).getTime() + (settings.expandedTimeMs ? Number(settings.expandedTimeMs) : 0) > now))
            ))
        );

        // 2. Parse any dashboard-whitelisted staff roles for this guild
        const whitelistedRoleIds = new Set();
        if (settings && settings.whitelistedRoles) {
            try {
                const parsed = typeof settings.whitelistedRoles === 'string'
                    ? JSON.parse(settings.whitelistedRoles)
                    : settings.whitelistedRoles;
                if (Array.isArray(parsed)) {
                    for (const item of parsed) {
                        if (typeof item === 'string') whitelistedRoleIds.add(item);
                        else if (item && item.roleId) whitelistedRoleIds.add(String(item.roleId));
                        else if (item && item.id) whitelistedRoleIds.add(String(item.id));
                    }
                }
            } catch (e) {}
        }

        const sponsors = [];
        const seenSponsorIds = new Set();

        if (guild) {
            // Check guild owner first
            if (guild.ownerId && candidateUserIds.has(String(guild.ownerId))) {
                const ownerId = String(guild.ownerId);
                const ownerMember = guild.members?.cache?.get(ownerId) || null;
                const userPref = prefsByUserId.get(ownerId);
                seenSponsorIds.add(ownerId);
                const username = ownerMember?.user?.username || userPref?.displayName || ('User ' + ownerId.slice(-4));
                const displayName = ownerMember?.displayName || ownerMember?.user?.globalName || username;
                const avatar = (ownerMember?.user && typeof ownerMember.user.displayAvatarURL === 'function')
                    ? ownerMember.user.displayAvatarURL({ extension: 'png', size: 64 })
                    : null;
                sponsors.push({
                    id: ownerId,
                    username,
                    displayName,
                    avatar,
                    roleLabel: 'Server Owner'
                });
            }

            // Check cached guild members (zero network requests!)
            if (guild.members && guild.members.cache) {
                for (const member of guild.members.cache.values()) {
                    const uid = String(member.id);
                    if (seenSponsorIds.has(uid) || !candidateUserIds.has(uid)) continue;

                    const isOwner = String(guild.ownerId) === uid;
                    const perms = member.permissions;
                    const hasDiscordStaffPerm = Boolean(perms && (
                        perms.has('Administrator') ||
                        perms.has('ManageGuild') ||
                        perms.has('ManageWebhooks') ||
                        perms.has('ManageChannels') ||
                        perms.has('ManageRoles') ||
                        perms.has('ModerateMembers') ||
                        perms.has('KickMembers') ||
                        perms.has('BanMembers')
                    ));
                    const hasWhitelistedStaffRole = Boolean(
                        whitelistedRoleIds.size > 0 &&
                        member.roles?.cache?.some(r => whitelistedRoleIds.has(String(r.id)))
                    );
                    const userPref = prefsByUserId.get(uid);
                    const isBoundToThisGuild = Boolean(userPref && guildId && String(userPref.boundGuildId) === guildId);

                    if (isOwner || hasDiscordStaffPerm || hasWhitelistedStaffRole || isBoundToThisGuild) {
                        seenSponsorIds.add(uid);
                        const username = member.user?.username || userPref?.displayName || ('User ' + uid.slice(-4));
                        const displayName = member.displayName || member.user?.globalName || username;
                        const avatar = (member.user && typeof member.user.displayAvatarURL === 'function')
                            ? member.user.displayAvatarURL({ extension: 'png', size: 64 })
                            : null;
                        sponsors.push({
                            id: uid,
                            username,
                            displayName,
                            avatar,
                            roleLabel: isOwner ? 'Server Owner' : 'Server Staff'
                        });
                    }
                }
            }

            // Check any users explicitly bound to this guild in UserPrefs
            if (guildId && boundGuildMap.has(guildId)) {
                for (const userPref of boundGuildMap.get(guildId)) {
                    const uid = String(userPref.userId);
                    if (seenSponsorIds.has(uid)) continue;
                    seenSponsorIds.add(uid);
                    const username = userPref.displayName || ('User ' + uid.slice(-4));
                    sponsors.push({
                        id: uid,
                        username,
                        displayName: username,
                        avatar: null,
                        roleLabel: 'Server Sponsor'
                    });
                }
            }
        }

        if (currentUser && currentUser.id && candidateUserIds.has(String(currentUser.id))) {
            const uid = String(currentUser.id);
            if (!seenSponsorIds.has(uid)) {
                seenSponsorIds.add(uid);
                sponsors.push({
                    id: uid,
                    username: currentUser.username || 'Staff',
                    displayName: currentUser.global_name || currentUser.username || 'Staff',
                    avatar: currentUser.avatar ? ('https://cdn.discordapp.com/avatars/' + uid + '/' + currentUser.avatar + '.png?size=64') : null,
                    roleLabel: 'Server Staff'
                });
            }
        }

        const isPremium = Boolean(directServerPremium || sponsors.length > 0);
        return {
            isPremium,
            tierTag: isPremium ? 'PREMIUM' : 'FREE',
            maxSavedWebhooks: isPremium ? 10 : 3,
            directServerPremium,
            sponsors
        };
    },

    /**
     * Platform Migration & Startup Enforcer (Idempotent Pre-Hiatus Gratitude Policy):
     * 1. Permanently revokes legacy free trials.
     * 2. Grants permanent free Studio Pro ONLY to pre-hiatus guilds and members (<= HIATUS_CUTOFF_ISO).
     * 3. Runs once and records state so owner revocations stay respected and new post-hiatus guilds/members stay Free unless paid or manually granted.
     */
    applyEarlyAdopterPremium: async (options = {}) => {
        try {
            const sequelize = require('../database/db');
            const existingState = readPremiumPolicyState();
            if (existingState?.hiatusGrandfatherApplied && !options?.force) {
                await ensurePremiumCacheWarm(true);
                return { success: true, alreadyApplied: true, hiatusCutoffIso: HIATUS_CUTOFF_ISO };
            }

            // 1. Revoke legacy free trials platform-wide
            await sequelize.query('UPDATE UserPrefs SET freeTrialClaimed = 0, freeTrialExpiresAt = NULL;').catch(() => {});

            // 2. Grant permanent Studio Pro ONLY to pre-hiatus configured servers in GuildSettings
            const [allGuilds] = await sequelize.query(`
                SELECT guildId, installedAt, createdAt, isPremium, isManualPremium
                FROM GuildSettings
                WHERE guildId IS NOT NULL AND guildId != '';
            `).catch(() => [[]]);

            const settingsCache = require('./settingsCache');
            let grandfatheredGuildsCount = 0;
            for (const g of allGuilds) {
                if (!isPreHiatusTimestamp(g.installedAt || g.createdAt)) continue;
                grandfatheredGuildsCount++;
                if (!g.isPremium || !g.isManualPremium) {
                    await sequelize.query(`
                        UPDATE GuildSettings
                        SET isPremium = 1, isManualPremium = 1, paidExpiresAt = NULL
                        WHERE guildId = ?;
                    `, { replacements: [String(g.guildId)] }).catch(() => {});
                }
                try {
                    const s = settingsCache.cache ? settingsCache.cache.get(String(g.guildId)) : null;
                    if (s) {
                        s.isPremium = true;
                        s.isManualPremium = true;
                        s.paidExpiresAt = null;
                    }
                } catch (_) {}
            }

            // 3. Grant permanent Studio Pro ONLY to pre-hiatus members across UserPrefs & UserLevels
            const [prefUsers] = await sequelize.query(`
                SELECT userId, createdAt, isPremium, isManualPremium
                FROM UserPrefs
                WHERE userId IS NOT NULL AND userId != '';
            `).catch(() => [[]]);

            const [levelUsers] = await sequelize.query(`
                SELECT userId, MIN(createdAt) as joinedAt
                FROM UserLevels
                WHERE userId IS NOT NULL AND userId != ''
                GROUP BY userId;
            `).catch(() => [[]]);

            const prefById = new Map();
            const earliestById = new Map();
            for (const p of prefUsers) {
                const uid = String(p.userId);
                prefById.set(uid, p);
                const ms = Date.parse(String(p.createdAt || ''));
                if (Number.isFinite(ms)) earliestById.set(uid, ms);
            }
            for (const u of levelUsers) {
                const uid = String(u.userId);
                const ms = Date.parse(String(u.joinedAt || ''));
                if (!Number.isFinite(ms)) continue;
                const prev = earliestById.get(uid);
                if (prev === undefined || ms < prev) earliestById.set(uid, ms);
            }

            const nowIso = new Date().toISOString();
            let grandfatheredUsersCount = 0;
            for (const [uid, earliestMs] of earliestById.entries()) {
                if (!Number.isFinite(earliestMs) || earliestMs > HIATUS_CUTOFF_MS) continue;
                grandfatheredUsersCount++;
                const existingPref = prefById.get(uid);
                if (existingPref) {
                    if (!existingPref.isPremium || !existingPref.isManualPremium) {
                        await sequelize.query(`
                            UPDATE UserPrefs
                            SET isPremium = 1, isManualPremium = 1, paidExpiresAt = NULL, freeTrialClaimed = 0, freeTrialExpiresAt = NULL
                            WHERE userId = ?;
                        `, { replacements: [uid] }).catch(() => {});
                    }
                } else {
                    const joinedIso = new Date(earliestMs).toISOString();
                    await sequelize.query(`
                        INSERT INTO UserPrefs (userId, isPremium, isManualPremium, paidExpiresAt, createdAt, updatedAt)
                        VALUES (?, 1, 1, NULL, ?, ?);
                    `, { replacements: [uid, joinedIso, nowIso] }).catch(() => {});
                }
            }

            writePremiumPolicyState({
                hiatusGrandfatherApplied: true,
                hiatusCutoffIso: HIATUS_CUTOFF_ISO,
                appliedAt: nowIso,
                grandfatheredGuildsCount,
                grandfatheredUsersCount
            });

            // Warm the in-memory cache immediately
            await ensurePremiumCacheWarm(true);

            console.log(`[Premium System] Pre-hiatus permanent Studio Pro applied (${grandfatheredGuildsCount} servers, ${grandfatheredUsersCount} members <= ${HIATUS_CUTOFF_ISO}).`);
            return { success: true, hiatusCutoffIso: HIATUS_CUTOFF_ISO, grandfatheredGuildsCount, grandfatheredUsersCount };
        } catch (err) {
            console.error('[Premium System] Failed to apply premium:', err.message);
            return null;
        }
    }
};
