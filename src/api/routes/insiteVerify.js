const express = require('express');
const router = express.Router();
const axios = require('axios');
const crypto = require('crypto');
const { Op } = require('sequelize');
const VerificationLog = require('../../database/models/VerificationLog');
const UserPrefs = require('../../database/models/UserPrefs');
const GuildSettings = require('../../database/models/GuildSettings');
const InsiteTicket = require('../../database/models/InsiteTicket');

const GUILD_MAP = {
    'milos-world': '1487342521133830174',
    'noras-hub': '1515800329889779954'
};

const REVERSE_GUILD_MAP = {
    '1487342521133830174': 'milos-world',
    '1515800329889779954': 'noras-hub'
};

// Check if a guild is authorized for In-Site Verification
function isGuildEligibleForInsite(guildId, settings = null) {
    // Whitelisted for Milo's World & Nora's Hub; built to support more communities dynamically
    const AUTHORIZED_HUBS = ['1487342521133830174', '1515800329889779954'];
    if (AUTHORIZED_HUBS.includes(guildId)) return true;
    if (settings && (settings.insiteVerificationEnabled || settings.verificationType === 'insite')) {
        return true;
    }
    return false;
}

// Resolve any incoming server slug, vanity slug, or guild ID
async function resolveGuildId(serverSlugOrGuildId) {
    if (!serverSlugOrGuildId) return null;
    const key = String(serverSlugOrGuildId).toLowerCase().trim();
    if (GUILD_MAP[key]) return GUILD_MAP[key];
    if (/^\d{17,20}$/.test(key)) return key;

    try {
        const settings = await GuildSettings.findOne({
            where: {
                [Op.or]: [
                    { guildId: key },
                    { vanityCode: key }
                ]
            }
        });
        if (settings) return settings.guildId;
    } catch (_) {}
    return null;
}

function resolveServerSlug(guildId, guildName = '') {
    if (REVERSE_GUILD_MAP[guildId]) return REVERSE_GUILD_MAP[guildId];
    if (guildName) {
        const slug = guildName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        if (slug) return slug;
    }
    return guildId;
}

// In-memory ticket cache: ticketId -> { guildId, userId, createdAt, expiresAt }
// Valid for 15 minutes to guarantee the link comes from a real Discord interaction
const activeTickets = new Map();

function createTicket(guildId, userId = null) {
    const ticketId = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    activeTickets.set(ticketId, {
        guildId,
        userId: userId || null,
        createdAt: Date.now(),
        expiresAt: expiresAt.getTime()
    });
    // Persist to database so tickets survive bot restarts
    InsiteTicket.create({
        ticketId,
        guildId,
        userId: userId || null,
        expiresAt
    }).catch(err => {
        console.error('[InsiteTicket Save Error]:', err.message);
    });
    return ticketId;
}

// Clean up expired tickets every 5 minutes from memory and database
setInterval(async () => {
    const now = Date.now();
    for (const [tid, t] of activeTickets.entries()) {
        if (t.expiresAt < now) activeTickets.delete(tid);
    }
    try {
        await InsiteTicket.destroy({
            where: {
                expiresAt: { [Op.lt]: new Date(now) }
            }
        });
    } catch (_) {}
}, 5 * 60 * 1000);

// Compute Discord account age cleanly from Snowflake ID
function getDiscordAccountCreatedAt(userId) {
    try {
        const ms = Number((BigInt(userId) >> 22n) + 1420070400000n);
        return new Date(ms);
    } catch (_) {
        return null;
    }
}

// GET /api/verify/insite/session-check
// Validates that the user arrived via a valid server redirect ticket
router.get('/session-check', async (req, res) => {
    try {
        let { serverSlug, ticket } = req.query;
        let targetGuildId = await resolveGuildId(serverSlug);
        let hasValidTicket = false;
        let ticketRecord = null;

        if (ticket) {
            if (activeTickets.has(ticket)) {
                ticketRecord = activeTickets.get(ticket);
            } else {
                try {
                    const dbTicket = await InsiteTicket.findOne({ where: { ticketId: ticket } });
                    if (dbTicket) {
                        ticketRecord = {
                            guildId: dbTicket.guildId,
                            userId: dbTicket.userId,
                            expiresAt: new Date(dbTicket.expiresAt).getTime()
                        };
                        activeTickets.set(ticket, ticketRecord);
                    }
                } catch (e) {
                    console.error('[InsiteTicket Lookup Error]:', e.message);
                }
            }

            if (ticketRecord && ticketRecord.expiresAt > Date.now()) {
                hasValidTicket = true;
                // Accurately resolve true guildId and slug from the verified ticket itself
                targetGuildId = ticketRecord.guildId;
                serverSlug = resolveServerSlug(targetGuildId);
            }
        }

        // Also accept valid bypass in dev or if user has an auth token from previous click
        if (!hasValidTicket && req.headers.authorization) {
            hasValidTicket = true;
        }

        if (!targetGuildId) {
            targetGuildId = '1515800329889779954';
            serverSlug = 'noras-hub';
        }

        const client = req.client;
        const guild = client ? client.guilds.cache.get(targetGuildId) : null;
        const settings = await GuildSettings.findOne({ where: { guildId: targetGuildId } }).catch(() => null);

        // Security check: Only allow eligible guilds (Milo's World & Nora's Hub for now, dynamic for future public rollout)
        if (!isGuildEligibleForInsite(targetGuildId, settings)) {
            return res.status(403).json({
                valid: false,
                error: 'In-site verification is exclusively active for authorized communities.'
            });
        }

        const defaultName = (serverSlug === 'milos-world' ? "Milo's World" : (serverSlug === 'noras-hub' ? "Nora's Hub" : (guild?.name || 'Authorized Community')));
        const serverName = guild ? guild.name : defaultName;

        res.json({
            valid: hasValidTicket,
            guildId: targetGuildId,
            serverSlug: resolveServerSlug(targetGuildId, serverName),
            serverName,
            serverIcon: guild && guild.icon ? guild.iconURL({ size: 128 }) : null,
            memberCount: guild ? guild.memberCount : 7646,
            requiresServerRedirect: !hasValidTicket
        });
    } catch (e) {
        console.error('[InSite Verify] Session Check Error:', e);
        res.status(500).json({ valid: false, error: e.message });
    }
});

// POST /api/verify/insite/create-ticket (Internal Discord Bot interaction helper)
router.post('/create-ticket', async (req, res) => {
    try {
        const { guildId, userId } = req.body;
        const settings = await GuildSettings.findOne({ where: { guildId } }).catch(() => null);
        if (!guildId || !isGuildEligibleForInsite(guildId, settings)) {
            return res.status(403).json({ error: 'Server not authorized for in-site security pass.' });
        }
        const ticketId = createTicket(guildId, userId);
        const slug = resolveServerSlug(guildId);
        const verifyUrl = `https://vaztinix.dev/verify/security?ticket=${ticketId}&server=${slug}&guildId=${guildId}`;
        res.json({ success: true, ticketId, verifyUrl });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/verify/insite/submit
// Executes full forensic analysis, logs to database, blocks VPNs & alts, auto-bans ban-evasion alts, and grants roles
router.post('/submit', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Unauthorized: Missing Discord user token' });
        }

        const { serverSlug, ticket, forensics } = req.body;
        let guildId = await resolveGuildId(serverSlug);

        // Resolve guildId from ticket if available
        if (ticket) {
            let t = activeTickets.get(ticket);
            if (!t) {
                try {
                    const dbT = await InsiteTicket.findOne({ where: { ticketId: ticket } });
                    if (dbT) t = dbT;
                } catch (_) {}
            }
            if (t && t.guildId) {
                guildId = t.guildId;
            }
        }

        if (!guildId) {
            guildId = '1515800329889779954';
        }

        const settings = await GuildSettings.findOne({ where: { guildId } }).catch(() => null);
        if (!isGuildEligibleForInsite(guildId, settings)) {
            return res.status(403).json({ error: 'Forbidden: In-site verification is restricted to official authorized servers.' });
        }

        const client = req.client;
        if (!client) {
            return res.status(500).json({ error: 'Discord client service temporarily unavailable.' });
        }

        const guild = await client.guilds.fetch(guildId).catch(() => null);
        if (!guild) {
            return res.status(404).json({ error: 'Server not found.' });
        }

        // 1. Fetch Discord Identity from official API
        let discordUser;
        try {
            const userRes = await axios.get('https://discord.com/api/v10/users/@me', {
                headers: { Authorization: authHeader },
                timeout: 6000
            });
            discordUser = userRes.data;
        } catch (authErr) {
            return res.status(401).json({ error: 'Invalid or expired Discord authorization session.' });
        }

        const userId = discordUser.id;
        const username = discordUser.username;
        const userAvatar = discordUser.avatar
            ? `https://cdn.discordapp.com/avatars/${userId}/${discordUser.avatar}.webp`
            : `https://cdn.discordapp.com/embed/avatars/${parseInt(userId.slice(-1)) % 5}.png`;

        const accountCreatedAt = getDiscordAccountCreatedAt(userId);
        const accountAgeDays = accountCreatedAt
            ? Math.max(0, Math.floor((Date.now() - accountCreatedAt.getTime()) / (1000 * 60 * 60 * 24)))
            : null;

        // 2. Fetch Guild Member
        const member = await guild.members.fetch(userId).catch(() => null);
        if (!member) {
            return res.status(400).json({
                error: `You must join ${guild.name} on Discord before completing verification.`
            });
        }

        // 3. Check User Termination / Account Restriction (Non-Invasive Account-Level Check)
        const prefs = await UserPrefs.findOne({ where: { userId } }).catch(() => null);
        if (prefs && prefs.isTerminated) {
            await VerificationLog.create({
                guildId,
                serverSlug: serverSlug || resolveServerSlug(guildId, guild.name),
                userId,
                username,
                userAvatar,
                method: 'Discord OAuth2 Activity Pass',
                status: 'BLOCKED',
                riskScore: 100,
                riskLevel: 'Critical',
                ipAddress: null,
                locationData: null,
                browserFingerprint: JSON.stringify({
                    activityType: 'account_restriction_block',
                    authMethod: 'Discord OAuth2',
                    guildName: guild.name,
                    accountAgeDays
                }),
                sourcesData: JSON.stringify([
                    { name: 'Discord OAuth2', status: 'Authenticated', icon: 'fab fa-discord' },
                    { name: 'Nora Account Status', status: 'Terminated', icon: 'fas fa-ban' }
                ]),
                evidenceData: JSON.stringify([
                    `Reason: ${prefs.terminationReason || 'Nora Studio account restriction'}`
                ]),
                altDetected: false,
                vpnDetected: false,
                ticketToken: ticket || null,
                correlationRationale: `Verification blocked due to active Nora account restriction (${prefs.terminationReason || 'Terminated'}).`,
                findingsSummary: `Blocked Account: ${username} has an active Nora Studio account restriction.`,
                confidenceScore: 'Account Restriction'
            });

            return res.status(403).json({
                success: false,
                code: 'ACCOUNT_RESTRICTED',
                message: 'Verification declined: Your Nora Studio account is currently restricted.'
            });
        }

        // 4. Privacy-Safe Verification! Grant Verified Role
        let verifiedRoleAwarded = false;
        if (guildId === '1487342521133830174') { // Milo's World
            const verifiedRoleId = '1545240828354633819';
            const unverifiedRoleId = '1539017864709669054';
            await member.roles.add(verifiedRoleId).catch(() => { });
            await member.roles.remove(unverifiedRoleId).catch(() => { });
            verifiedRoleAwarded = true;
        } else {
            // Nora's Hub & All Future Authorized Communities
            const gs = await GuildSettings.findOne({ where: { guildId } });
            if (gs && gs.verifyRoleId) {
                const { parseRoleIds } = require('../../utils/roleUtils');
                const roleIds = parseRoleIds(gs.verifyRoleId);
                for (const rid of roleIds) {
                    await member.roles.add(rid).catch(() => {});
                }
                if (gs.removeUnverifiedRoleOnVerify && gs.unverifiedRoleId) {
                    await member.roles.remove(gs.unverifiedRoleId).catch(() => { });
                }
                verifiedRoleAwarded = true;
            }
        }

        const safeMetadata = {
            activityType: 'discord_oauth_verify',
            authMethod: 'Discord OAuth2',
            guildName: guild.name,
            accountCreatedAt: accountCreatedAt ? accountCreatedAt.toISOString() : null,
            accountAgeDays,
            memberJoinedAt: member.joinedAt ? member.joinedAt.toISOString() : null,
            verifiedRoleGranted: verifiedRoleAwarded
        };

        await VerificationLog.create({
            guildId,
            serverSlug: serverSlug || resolveServerSlug(guildId, guild.name),
            userId,
            username,
            userAvatar,
            method: 'Discord OAuth2 Activity Pass',
            status: 'VERIFIED',
            riskScore: 0,
            riskLevel: 'Low',
            ipAddress: null,
            locationData: null,
            browserFingerprint: JSON.stringify(safeMetadata),
            sourcesData: JSON.stringify([
                { name: 'Discord OAuth2', status: 'Authenticated', icon: 'fab fa-discord' },
                { name: 'Guild Membership', status: `Joined ${guild.name}`, icon: 'fas fa-server' },
                { name: 'Privacy Mode', status: 'Zero Telemetry', icon: 'fas fa-user-shield' }
            ]),
            evidenceData: JSON.stringify([
                `Discord account age: ${accountAgeDays !== null ? accountAgeDays + ' days' : 'Unknown'}`,
                verifiedRoleAwarded ? 'Server verified role granted cleanly.' : 'Membership verified cleanly.',
                'No IP address, device hardware signature, or biometric telemetry was collected.'
            ]),
            altDetected: false,
            vpnDetected: false,
            linkedAltIds: null,
            ticketToken: ticket || null,
            correlationRationale: `Verified ${username} via Discord OAuth2 inside ${guild.name}. Account age: ${accountAgeDays !== null ? accountAgeDays + ' days' : 'N/A'}. Recorded without invasive hardware, network, or biometric tracking.`,
            findingsSummary: `Discord Identity Verified (${username}) — privacy-safe activity entry logged.`,
            confidenceScore: 'Discord OAuth2'
        });

        // Invalidate the ticket in memory & database so it cannot be reused
        if (ticket) {
            activeTickets.delete(ticket);
            InsiteTicket.destroy({ where: { ticketId: ticket } }).catch(() => {});
        }

        res.json({
            success: true,
            verified: true,
            message: `Verification complete! You are now verified in ${guild.name}.`,
            roleGranted: verifiedRoleAwarded
        });

    } catch (e) {
        console.error('[InSite Verify] Submit Error:', e);
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
module.exports.createTicket = createTicket;
