const { Events, ActivityType, REST, Routes } = require('discord.js');
const voiceTracker = require('../utils/voiceTracker');
const { syncDowntime, updateHeartbeat } = require('../utils/resync');
const { updateBotStatus } = require('../utils/statusManager');

module.exports = {
    name: Events.ClientReady,
    once: true,
    async execute(client) {
        console.log(`[System] Ready! Initializing Nora Mainframe as ${client.user.tag}`);

        // Initialize Animated Cool Name & Status system
        const { startNameAnimator } = require('../utils/nameAnimator');
        startNameAnimator(client);

        // Update Bot Global Display Name to Cat Bot font style (𝗡𝗼𝗿𝗮)
        try {
            await client.rest.patch(Routes.user(), {
                body: { global_name: '𝗡𝗼𝗿𝗮' }
            });
            console.log('[System] Updated Bot Global Display Name to: 𝗡𝗼𝗿𝗮');
        } catch (err) {
            console.log('[System] Global display name update info:', err.message);
        }

        // 1. 🌍 Immediate Global Command Sync: Register commands first before background operations
        const I18n = require('../utils/i18n');
        const commands = client.commands.map(cmd => I18n.localizeCommandDefinition(cmd.data.toJSON()));

        try {
            // Preserve Discord Activity / App Launcher Entry Point commands (Type 4) to avoid DiscordAPIError[50240]
            const existing = await client.rest.get(Routes.applicationCommands(client.user.id)).catch(() => []);
            const entryPointCmd = existing.find(c => c.type === 4 || c.handler === 2);
            if (entryPointCmd && !commands.some(c => c.name === entryPointCmd.name || c.type === 4)) {
                commands.push({
                    name: entryPointCmd.name,
                    description: entryPointCmd.description || 'Launch Nora Activity',
                    type: entryPointCmd.type,
                    handler: entryPointCmd.handler
                });
            }

            if (process.env.NORA_DEPLOY_COMMANDS_LIVE === 'true') {
                await client.rest.put(
                    Routes.applicationCommands(client.user.id),
                    { body: commands },
                );
                const { getAuthoritativeCommandCount } = require('../utils/commandStats');
                const coreCount = getAuthoritativeCommandCount(client);
                console.log(`[System Sync] Global Command Matrix synchronized LIVE. Badge eligibility: ACTIVE (${coreCount} command modules + ${Math.max(0, commands.length - coreCount)} entry point).`);
            } else {
                const { getAuthoritativeCommandCount } = require('../utils/commandStats');
                const coreCount = getAuthoritativeCommandCount(client);
                console.log(`[System Sync] Validated ${commands.length} command payloads locally (${coreCount} grouped command modules). Live Discord REST push gated (set NORA_DEPLOY_COMMANDS_LIVE=true to push).`);
            }
        } catch (error) {
            console.error(`[System Fatal] Critical Sync Failure:`, error);
        }

        // 2. ⚡ Non-blocking Background Tasks (Invite caching, banner updates, status, duplicate purging)
        (async () => {
            // Initialize always-on invite tracker cache in background
            try {
                const { initInviteCache } = require('../utils/inviteTracker');
                await initInviteCache(client);
            } catch (invInitErr) {
                console.error('[Invite Tracker] Failed to initialize invite cache:', invInitErr.message);
            }

            // Initialize AFK cache
            try {
                await require('../utils/afkManager').loadAll();
            } catch (e) {
                console.error('[AFK Manager] Failed to initialize AFK cache on ready:', e.message);
            }

            // Optics Maintenance: Set Banner in background
            try {
                const axios = require('axios');
                const fs = require('fs');
                const path = require('path');
                const METADATA_PATH = path.join(__dirname, '..', '..', 'nora_metadata.json');

                let metadata = { lastBannerUpdate: 0 };
                if (fs.existsSync(METADATA_PATH)) {
                    try { metadata = JSON.parse(fs.readFileSync(METADATA_PATH)); } catch (e) { }
                }

                const now = Date.now();
                const TEN_MINUTES = 10 * 60 * 1000;

                if (now - metadata.lastBannerUpdate > TEN_MINUTES) {
                    const BANNER_URL = 'https://cdn.discordapp.com/attachments/1484684098994835579/1492306353916612728/Nora_Banner_UPD_680_x_240_px.gif?ex=69dada18&is=69d98898&hm=ee425538cef2762d6b919ac0b40bb472d82ee8fbab101de65a9e25ea72e897b2&';
                    const bannerRes = await axios.get(BANNER_URL, { responseType: 'arraybuffer', timeout: 4000 }).catch(() => null);
                    if (bannerRes && bannerRes.data) {
                        await client.user.setBanner(bannerRes.data).catch(() => { });
                        metadata.lastBannerUpdate = now;
                        fs.writeFileSync(METADATA_PATH, JSON.stringify(metadata, null, 2));
                    }
                }
            } catch (e) { }

            // Clear guild-local commands safely in background
            const guildsToPurge = Array.from(client.guilds.cache.keys());
            for (let i = 0; i < guildsToPurge.length; i += 5) {
                const chunk = guildsToPurge.slice(i, i + 5);
                await Promise.all(chunk.map(async (guildId) => {
                    try {
                        const guildObj = client.guilds.cache.get(guildId);
                        if (guildObj) {
                            const testerAccessGuard = require('../utils/testerAccessGuard');
                            if (!testerAccessGuard.isAllowedGuild(guildObj, client)) return;
                            const localCmds = await guildObj.commands.fetch().catch(() => null);
                            if (localCmds && localCmds.size > 0) {
                                await client.rest.put(Routes.applicationGuildCommands(client.user.id, guildId), { body: [] });
                            }
                        }
                    } catch (e) { }
                }));
                if (i + 5 < guildsToPurge.length) {
                    await new Promise(r => setTimeout(r, 400));
                }
            }
        })();

        // 🤖 Nora System Detection: Identity-Linked Status Engine initialized by startNameAnimator

        // System Re-Sync: Award Catch-Up XP for downtime - V17.3
        try {
            await syncDowntime(client);
        } catch (e) {
            console.error('[System Re-Sync Fault]:', e.message);
        }

        // Start autonomous voice tracking engine
        voiceTracker.start(client);

        // Start System Heartbeat (5 min intervals)
        setInterval(async () => {
            try {
                // Heartbeat Pulse: Physically probe the SQL Registry
                const GlobalSettings = require('../database/models/GlobalSettings');
                await GlobalSettings.findByPk(1);
            } catch (e) {
                console.error('[System Safeguard ALERT]: Database Lock Detected. Initiating Emergency Pulse.');

                // 🔥 Master Red Alert Webhook
                const MASTER_WEBHOOK_URL = 'https://discord.com/api/webhooks/1446358991075676172/zlAPHTkqBdjw-8ilFOjGXvgVf3PgKLkWbVK8gYZcNibhTGGsXAH6aVGXnrh29PzsgBUP';
                const { WebhookClient, EmbedBuilder } = require('discord.js');
                const masterWebhook = new WebhookClient({ url: MASTER_WEBHOOK_URL });

                const embed = new EmbedBuilder()
                    .setTitle('⚠️ System Safeguard Alert')
                    .setDescription("Nora's database heartbeat has detected a lock state. Initiating emergency recovery pulse.")
                    .addFields({ name: 'Error / Reason', value: `\`${e.message}\`` })
                    .setColor(0xffaa00)
                    .setTimestamp();

                await masterWebhook.send({
                    embeds: [embed],
                    username: 'Nora Alert',
                    avatarURL: client.user.displayAvatarURL()
                }).catch(() => { });
            }
        }, 300000);

        // Ticket Auto-Archive Scheduler: runs every 15 minutes (900000 ms)
        setInterval(async () => {
            try {
                const ticketsEngine = require('../bot/engines/tickets');
                await ticketsEngine.autoArchiveTickets(client);
            } catch (err) {
                console.error('[Ticket Auto-Archive Scheduler Error]:', err);
            }
        }, 900000);

        // Top.gg Auto-Post Scheduler: runs every 2 hours
        try {
            const { postToTopgg } = require('../utils/topggPoster');
            await postToTopgg(client, true);
            setInterval(async () => {
                await postToTopgg(client, true);
            }, 7200000);
        } catch (err) {
            console.error('[Top.gg Auto-Post Startup Error]:', err);
        }

        // BotBoard.gg Auto-Post Scheduler: runs on startup and every 30 minutes
        try {
            const { postToBotBoard } = require('../utils/botboardPoster');
            await postToBotBoard(client, true);
            setInterval(async () => {
                await postToBotBoard(client, true);
            }, 1800000);
        } catch (err) {
            console.error('[BotBoard.gg Auto-Post Startup Error]:', err);
        }

        // Underage Member Sweep Scheduler: runs every 1 hour (plus initial 10s check)
        try {
            const { startUnderageSweepScheduler } = require('../utils/underageSweep');
            startUnderageSweepScheduler(client);
        } catch (err) {
            console.error('[Underage Sweep Startup Error]:', err);
        }

        // Reaction Role & Verification Catch-Up Scheduler: runs on startup and every 15 minutes (silent, no logs)
        try {
            const { startReactionCatchUpScheduler } = require('../utils/reactionCatchUp');
            startReactionCatchUpScheduler(client);
        } catch (_) { }

        // 🗳️ Top.gg 12-Hour Vote Reminder Scheduler: checks every 60 seconds and DMs eligible voters
        try {
            const voteReminderManager = require('../utils/voteReminderManager');
            voteReminderManager.startScheduler(client);
        } catch (err) {
            console.error('[Vote Reminder Scheduler Startup Error]:', err.message);
        }

        // 📊 30-Minute Static Telemetry & Ping Scheduler (keeps static website updated even if API goes offline)
        try {
            const { startTelemetryScheduler } = require('../utils/telemetrySnapshot');
            startTelemetryScheduler(client);
        } catch (err) {
            console.error('[Telemetry Scheduler Startup Error]:', err.message);
        }

        console.log(`[System Check] Keeping an eye on things! Heartbeat active.`);
    },
};
