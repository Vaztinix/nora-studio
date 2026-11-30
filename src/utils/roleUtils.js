/**
 * 🛠️ Nora Role Utilities
 * Universal snowflake extraction, sanitization, validation and role hierarchy helpers.
 */

/**
 * Extracts and sanitizes valid Discord snowflake role IDs from any representation
 * (JSON arrays, comma-delimited strings, raw arrays, dirty strings with quotes/brackets).
 * @param {any} raw
 * @returns {string[]} Array of clean 17-20 digit snowflake ID strings
 */
function parseRoleIds(raw) {
    if (!raw) return [];

    let candidateList = [];

    if (Array.isArray(raw)) {
        candidateList = raw;
    } else if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (!trimmed || trimmed === '[]' || trimmed === '""' || trimmed === "''") {
            return [];
        }

        // Try parsing JSON array format
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
            try {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed)) {
                    candidateList = parsed;
                }
            } catch (_) {}
        }

        // If not parsed as JSON array or parsing failed, extract via snowflake regex
        if (candidateList.length === 0) {
            const matches = trimmed.match(/\b\d{17,20}\b/g);
            if (matches && matches.length > 0) {
                return [...new Set(matches)];
            }
            candidateList = trimmed.split(',');
        }
    } else if (typeof raw === 'number' || typeof raw === 'bigint') {
        candidateList = [String(raw)];
    }

    const cleanSnowflakes = [];
    for (const item of candidateList) {
        if (!item) continue;
        const clean = String(item).replace(/[^0-9]/g, '');
        // Discord snowflakes are 17 to 20 digits long
        if (clean.length >= 17 && clean.length <= 20) {
            if (!cleanSnowflakes.includes(clean)) {
                cleanSnowflakes.push(clean);
            }
        }
    }

    return cleanSnowflakes;
}

/**
 * Normalizes any role input into a clean comma-separated string or null if empty
 * @param {any} raw
 * @param {number|null} maxLimit
 * @returns {string|null}
 */
function normalizeRoleIds(raw, maxLimit = null) {
    const list = parseRoleIds(raw);
    if (!list.length) return null;
    const final = (typeof maxLimit === 'number' && maxLimit > 0) ? list.slice(0, maxLimit) : list;
    return final.join(',');
}

/**
 * Determines whether a Discord role is auto-managed specifically for a bot integration.
 * @param {any} role
 * @returns {boolean}
 */
function isBotIntegrationRole(role) {
    if (!role) return false;
    if (role.isBotRole === true) return true;
    if (role.tags && role.tags.botId) return true;
    if (
        role.managed === true &&
        (!role.tags ||
            (!role.tags.premiumSubscriberRole &&
                !role.tags.guildConnections &&
                !role.tags.availableForPurchase &&
                !role.tags.subscriptionListingId))
    ) {
        return true;
    }
    return false;
}

/**
 * Generates a lighthearted non-error joke when someone attempts to use a bot-only role.
 * @param {any} role
 * @param {any} [target]
 * @returns {{ title: string, description: string, footer: string }}
 */
function getBotRoleJokeNotice(role, target = null) {
    const roleLabel = role?.id ? `<@&${role.id}>` : (role?.name ? `**${role.name}**` : 'That role');
    const targetLabel = target?.id
        ? `<@${target.id}>`
        : (typeof target === 'string' && target.trim() ? target.trim() : null);
    const notABotText = targetLabel ? `${targetLabel} is **not** a bot` : "they're **not** a bot";
    return {
        title: 'Nice Try, Human 🤖',
        description: `${roleLabel} is a role made for a bot — hate to break it to you, ${notABotText}! 😄\n\nIf you insist, you can keep trying, but the results won't differ.`,
        footer: 'Beep Boop • Not a Bot'
    };
}

/**
 * Helper to check if the bot can assign a role based on guild permissions & hierarchy
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').Role} role
 * @param {any} [target]
 * @returns {{ canAssign: boolean, isBotRole?: boolean, casualNotice?: boolean, title?: string, footer?: string, reason?: string }}
 */
function canBotAssignRole(guild, role, target = null) {
    if (!guild || !role) {
        return { canAssign: false, reason: 'Invalid guild or role provided.' };
    }

    if (isBotIntegrationRole(role)) {
        const joke = getBotRoleJokeNotice(role, target);
        return {
            canAssign: false,
            isBotRole: true,
            casualNotice: true,
            title: joke.title,
            footer: joke.footer,
            reason: joke.description
        };
    }

    const me = guild.members.me;
    if (!me) {
        return { canAssign: false, reason: 'Could not resolve bot member profile.' };
    }

    const { PermissionFlagsBits } = require('discord.js');
    if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return { canAssign: false, reason: 'Nora lacks the **Manage Roles** permission.' };
    }

    if (role.position >= me.roles.highest.position) {
        return { 
            canAssign: false, 
            reason: `Role <@&${role.id}> (${role.name}) is higher than or equal to Nora's highest role in Server Settings > Roles.` 
        };
    }

    if (role.managed) {
        return { canAssign: false, reason: `Role <@&${role.id}> (${role.name}) is managed by a server integration and cannot be assigned manually.` };
    }

    return { canAssign: true };
}

module.exports = {
    parseRoleIds,
    normalizeRoleIds,
    isBotIntegrationRole,
    getBotRoleJokeNotice,
    canBotAssignRole
};
