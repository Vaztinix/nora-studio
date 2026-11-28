const express = require('express');
const router = express.Router();
const { EmbedBuilder } = require('discord.js');
const axios = require('axios');
const GuildSettings = require('../../database/models/GuildSettings');
const UserPrefs = require('../../database/models/UserPrefs');
const UserLevel = require('../../database/models/UserLevel');
const { getDiscordUser } = require('../../utils/security');

function formatTopggTemplate(template, ctx) {
    if (!template) return '';
    return template
        .replace(/{user}/gi, ctx.userMention || `<@${ctx.voterId}>`)
        .replace(/{username}/gi, ctx.username || ctx.voterTag?.split('#')[0] || 'Voter')
        .replace(/{userTag}/gi, ctx.voterTag || `@User`)
        .replace(/{userMention}/gi, ctx.userMention || `<@${ctx.voterId}>`)
        .replace(/{server}/gi, ctx.serverName || 'Server')
        .replace(/{serverName}/gi, ctx.serverName || 'Server')
        .replace(/{channel}/gi, ctx.channelMention || '#votes')
        .replace(/{bot}/gi, ctx.botName || 'Nora')
        .replace(/{botMention}/gi, ctx.botMention || ctx.botName || 'Nora')
        .replace(/{streak}/gi, `${ctx.streak || 1}`)
        .replace(/{multiplier}/gi, ctx.multiplierText || (ctx.isWeekend ? '⭐ 2x Weekend' : '⚡ 1x Standard'))
        .replace(/{rewards}/gi, ctx.rewards || 'Vote Verified')
        .replace(/{xp}/gi, `${ctx.earnedXP || 150}`)
        .replace(/{role}/gi, ctx.roleMention || 'Voter Role');
}

/**
 * Resilient Discord announcement dispatcher.
 * Attempts direct message sending; if Discord returns Missing Permissions (common in restricted announcement/vote channels),
 * seamlessly uses or creates a Webhook in the target channel to deliver the announcement.
 */
async function deliverVoteToDiscordChannel(client, channelId, embed, fallbackText, botName = 'Top.gg Vote Tracker', avatarUrl = 'https://discord.do/wp-content/uploads/2023/08/Top.gg_.jpg') {
    if (!channelId || !client) return { success: false, reason: 'No channel or client specified' };

    try {
        const channel = client.channels.cache.get(channelId) || await client.channels.fetch(channelId).catch(() => null);
        if (!channel) {
            return { success: false, reason: `Channel ${channelId} could not be fetched` };
        }

        const guild = channel.guild;
        const me = guild?.members?.me || (guild ? await guild.members.fetch(client.user.id).catch(() => null) : null);
        const perms = me ? channel.permissionsFor(me) : null;

        // 1. Direct message attempt if bot has SendMessages
        if (perms && perms.has('SendMessages')) {
            try {
                if (perms.has('EmbedLinks')) {
                    await channel.send({ embeds: [embed] });
                    return { success: true, method: 'direct_embed' };
                } else {
                    await channel.send({ content: fallbackText });
                    return { success: true, method: 'direct_text' };
                }
            } catch (sendErr) {
                console.warn(`[Top.gg Delivery] Direct channel.send failed (${sendErr.message}), falling back to Webhook...`);
            }
        }

        // 2. Webhook fallback if channel restricts standard user/bot sending
        if (perms && (perms.has('ManageWebhooks') || perms.has('Administrator'))) {
            try {
                const webhooks = await channel.fetchWebhooks().catch(() => null);
                let targetWebhook = webhooks ? (webhooks.find(w => w.owner?.id === client.user.id || w.name.toLowerCase().includes('top.gg') || w.name.toLowerCase().includes('nora')) || webhooks.first()) : null;

                if (!targetWebhook && webhooks && webhooks.size < 10) {
                    targetWebhook = await channel.createWebhook({
                        name: botName || 'Top.gg Vote Tracker',
                        avatar: avatarUrl || 'https://discord.do/wp-content/uploads/2023/08/Top.gg_.jpg',
                        reason: 'Automated Top.gg Vote Announcements'
                    }).catch(whCreateErr => {
                        console.warn('[Top.gg Webhook Create Error]:', whCreateErr.message);
                        return null;
                    });
                }

                if (targetWebhook) {
                    await targetWebhook.send({
                        username: botName || 'Top.gg Vote Tracker',
                        avatarURL: avatarUrl || 'https://discord.do/wp-content/uploads/2023/08/Top.gg_.jpg',
                        embeds: [embed]
                    });
                    return { success: true, method: 'webhook' };
                }
            } catch (whErr) {
                console.warn('[Top.gg Webhook Dispatch Error]:', whErr.message);
            }
        }

        // 3. Fallback raw send
        try {
            await channel.send({ embeds: [embed] });
            return { success: true, method: 'fallback_embed' };
        } catch (rawErr) {
            await channel.send({ content: fallbackText });
            return { success: true, method: 'fallback_text' };
        }
    } catch (finalErr) {
        console.error('[Top.gg Delivery Error in %s]:', channelId, finalErr.message);
        return { success: false, reason: finalErr.message };
    }
}


module.exports = (client) => {
    /**
     * Top.gg Inbound Webhook Listener
     * Supports both modern Top.gg v2 webhooks and legacy webhook payloads.
     * Top.gg sends verification ping on creation and "vote.created" / "upvote" on votes.
     */
    const TOPGG_WEBHOOK_PATHS = [
        '/webhooks/topgg',
        '/webhooks/topgg/',
        '/webhooks/topgg/:guildId',
        '/api/webhooks/topgg',
        '/api/webhooks/topgg/',
        '/api/webhooks/topgg/:guildId',
        '/api/topgg/webhook',
        '/api/topgg/webhook/',
        '/api/topgg',
        '/api/topgg/'
    ];

    // Handle GET, HEAD, OPTIONS for Top.gg reachability checks
    router.all(TOPGG_WEBHOOK_PATHS, (req, res, next) => {
        if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
            return res.status(200).json({
                status: 'ok',
                service: 'Nora Top.gg Webhook Gateway',
                active: true,
                timestamp: new Date().toISOString()
            });
        }
        next();
    });

    router.post(TOPGG_WEBHOOK_PATHS, async (req, res) => {
        try {
            const authHeader = req.headers.authorization || req.headers.Authorization || req.query.auth || req.headers['x-topgg-signature'];
            const payload = req.body || {};
            
            let voterId = null;
            let voterName = null;
            let targetBotId = null;
            let isWeekend = false;
            let isTest = false;

            // 1. Check Modern Top.gg v1/v2 Webhook Event (type: "vote.create" or "webhook.test")
            if (payload.type === 'vote.create' || payload.type === 'webhook.test' || payload.event === 'vote.create' || payload.event === 'webhook.test') {
                if (payload.type === 'webhook.test' || payload.event === 'webhook.test') isTest = true;
                const d = payload.data || {};
                
                if (d.user) {
                    if (typeof d.user === 'object' && d.user !== null) {
                        voterId = d.user.platform_id || d.user.id;
                        voterName = d.user.name || d.user.username;
                    } else if (typeof d.user === 'string') {
                        voterId = d.user;
                    }
                }
                
                if (d.project) {
                    if (typeof d.project === 'object' && d.project !== null) {
                        targetBotId = d.project.platform_id || d.project.id;
                    } else if (typeof d.project === 'string') {
                        targetBotId = d.project;
                    }
                }
                
                if (d.weight !== undefined) {
                    isWeekend = Number(d.weight) > 1;
                }
            }

            // 2. Check Legacy Top.gg / Standard Flat Format
            if (!voterId) {
                const d = payload.data || payload;
                if (typeof d.user === 'object' && d.user !== null) {
                    voterId = d.user.platform_id || d.user.id;
                    voterName = d.user.name || d.user.username;
                } else if (typeof d.user === 'string') {
                    voterId = d.user;
                } else if (d.userId) {
                    voterId = d.userId;
                } else if (d.voterId) {
                    voterId = d.voterId;
                }

                if (typeof d.bot === 'object' && d.bot !== null) {
                    targetBotId = d.bot.platform_id || d.bot.id;
                } else if (typeof d.bot === 'string') {
                    targetBotId = d.bot;
                } else if (d.botId) {
                    targetBotId = d.botId;
                }

                if (d.isWeekend !== undefined) isWeekend = Boolean(d.isWeekend);
                if (d.type === 'test' || payload.type === 'test' || payload.event === 'test' || payload.event === 'ping') {
                    isTest = true;
                }
            }

            // 3. Handle reachability ping with no voter payload
            if (!voterId) {
                console.log('[Top.gg Webhook Reachability Ping] Successfully verified reachability:', payload);
                return res.status(200).json({
                    success: true,
                    message: 'Top.gg webhook endpoint verified successfully',
                    ping: true,
                    receivedAt: new Date().toISOString()
                });
            }

            targetBotId = targetBotId || client?.user?.id || '1375943730951098549';
            const isNoraBot = (!targetBotId || targetBotId === '1375943730951098549' || targetBotId === '593420060990005248' || targetBotId === client?.user?.id);

            // Find matching guild(s) configured for this bot or specific guild route
            let targetGuilds = [];
            const specificGuildId = req.params.guildId;

            if (specificGuildId) {
                const setting = await GuildSettings.findByPk(specificGuildId);
                if (setting) targetGuilds.push(setting);
            } else {
                // Find all guilds tracking this bot ID, or all guilds with Top.gg configured
                const allSettings = await GuildSettings.findAll();
                targetGuilds = allSettings.filter(s => {
                    // Match bot ID if configured as primary
                    if (targetBotId && s.topggBotId === targetBotId) return true;

                    // Match multi-bots array
                    if (s.topggMultiBots) {
                        try {
                            const mb = typeof s.topggMultiBots === 'string' ? JSON.parse(s.topggMultiBots) : s.topggMultiBots;
                            if (Array.isArray(mb) && mb.some(b => b.id === targetBotId)) return true;
                        } catch (e) { }
                    }

                    // Match secret if provided
                    if (authHeader && s.topggWebhookAuth && s.topggWebhookAuth === authHeader) return true;

                    // Match Nora primary bot if guild has any Top.gg config active
                    if (isNoraBot && (s.topggVoteChannelId || s.topggRewardRoleId || s.topggVerified)) {
                        return true;
                    }

                    return false;
                });

                // Fallback: If no server explicitly configured for this custom bot, check if voter is in any guild where Nora is present
                if (targetGuilds.length === 0 && voterId && client?.guilds?.cache) {
                    for (const [, g] of client.guilds.cache) {
                        const m = g.members?.cache?.get(voterId);
                        if (m) {
                            const s = await GuildSettings.findByPk(g.id);
                            if (s && (s.topggVoteChannelId || s.topggRewardRoleId)) {
                                targetGuilds.push(s);
                                break;
                            }
                        }
                    }
                }

                // If still empty and there are guilds with vote channels, use them
                if (targetGuilds.length === 0) {
                    targetGuilds = allSettings.filter(s => s.topggVoteChannelId);
                }
            }

            if (targetGuilds.length === 0) {
                console.log(`[Top.gg Webhook] Received vote for voter ${voterId} (${voterName || 'N/A'}), bot ${targetBotId || 'default'} (No matching guild configured yet)`);
                return res.status(200).json({ status: 'received_unmatched', voter: voterId, bot: targetBotId });
            }

            let results = [];

            for (const setting of targetGuilds) {
                const guildId = setting.guildId;
                const guild = client?.guilds?.cache?.get(guildId);

                // Calculate Streak & Multiplier
                let voteLogs = [];
                try {
                    voteLogs = typeof setting.topggVoteLogs === 'string' ? JSON.parse(setting.topggVoteLogs || '[]') : (setting.topggVoteLogs || []);
                } catch (e) { voteLogs = []; }

                const userPreviousVotes = voteLogs.filter(v => v.voterId === voterId);
                const lastVote = userPreviousVotes[0];
                let currentStreak = 1;

                if (lastVote && lastVote.timestamp) {
                    const diffHours = (Date.now() - new Date(lastVote.timestamp).getTime()) / (1000 * 60 * 60);
                    if (diffHours <= 36) {
                        currentStreak = (lastVote.streak || 1) + 1;
                    }
                }

                const multiplier = (isWeekend && setting.topggWeekendMultiplier !== false) ? 2 : 1;
                const baseXP = setting.topggRewardXp || 150;
                const earnedXP = baseXP * multiplier + (currentStreak > 1 && setting.topggStreakBonusEnabled ? (currentStreak * 25) : 0);

                let rewardStatus = [];

                // 1. Assign Reward Role in Discord Guild
                if (guild && setting.topggRewardRoleId) {
                    try {
                        const member = await guild.members.fetch(voterId).catch(() => null);
                        if (member && !member.roles.cache.has(setting.topggRewardRoleId)) {
                            await member.roles.add(setting.topggRewardRoleId, 'Top.gg Vote Reward');
                            rewardStatus.push(`Role Assigned (<@&${setting.topggRewardRoleId}>)`);
                        } else if (member) {
                            rewardStatus.push(`Role Retained`);
                        }
                    } catch (roleErr) {
                        console.error('[Top.gg Role Error in %s]', String(guildId || ''), roleErr.message);
                    }
                }

                // 2. Award Leveling XP
                if (earnedXP > 0) {
                    rewardStatus.push(`+${earnedXP} XP`);
                    try {
                        if (UserLevel) {
                            const [userXpRecord] = await UserLevel.findOrCreate({
                                where: { userId: voterId, guildId: guildId },
                                defaults: { xp: 0, level: 0, totalXp: 0, voteCount: 0 }
                            });
                            userXpRecord.xp = (userXpRecord.xp || 0) + earnedXP;
                            userXpRecord.totalXp = (userXpRecord.totalXp || 0) + earnedXP;
                            userXpRecord.voteCount = (userXpRecord.voteCount || 0) + 1;
                            userXpRecord.lastVoteTimestamp = new Date();
                            await userXpRecord.save();
                        }
                    } catch (xpErr) {
                        console.error('[Top.gg XP Error in %s]', String(guildId || ''), xpErr.message);
                    }
                }

                // 3. Dispatch Announcement Embed to Channel
                if (setting.topggVoteChannelId && client) {
                    const voterUser = client.users?.cache?.get(voterId) || await client.users?.fetch(voterId).catch(() => null);
                    const voterTag = voterUser ? voterUser.tag : `@User (${voterId})`;
                    const voterAvatar = voterUser ? voterUser.displayAvatarURL({ dynamic: true }) : 'https://cdn.discordapp.com/embed/avatars/0.png';

                    const templateCtx = {
                        voterId,
                        username: voterUser ? voterUser.username : voterTag.split('#')[0],
                        voterTag,
                        userMention: `<@${voterId}>`,
                        serverName: guild ? guild.name : 'Server',
                        channelMention: `<#${setting.topggVoteChannelId}>`,
                        botName: client.user?.username || 'Nora',
                        streak: currentStreak,
                        isWeekend,
                        multiplierText: isWeekend ? '⭐ 2x Weekend' : '⚡ 1x Standard',
                        rewards: rewardStatus.join(' • ') || 'Vote Verified',
                        earnedXP,
                        roleMention: setting.topggRewardRoleId ? `<@&${setting.topggRewardRoleId}>` : 'Voter Role'
                    };

                    const defaultDesc = isTest
                        ? `Test ping from **Top.gg Developer Portal** received for <@${voterId}>!\nYour Discord vote channel is actively connected and listening.`
                        : `Thank you <@${voterId}> for supporting **${guild ? guild.name : 'our server'}** on **Top.gg**!`;

                    const customDesc = setting.topggVoteMessage
                        ? formatTopggTemplate(setting.topggVoteMessage, templateCtx)
                        : defaultDesc;

                    const embed = new EmbedBuilder()
                        .setTitle(isTest ? '🧪 Top.gg Webhook Test Payload Received!' : '🎉 New Top.gg Upvote Received!')
                        .setURL(`https://top.gg/bot/${targetBotId || client.user?.id || '1375943730951098549'}/vote`)
                        .setColor('#FF3366') // Top.gg Signature Pink
                        .setThumbnail(voterAvatar)
                        .setDescription(customDesc)
                        .addFields(
                            { name: 'Voter', value: `\`${voterTag}\``, inline: true },
                            { name: 'Streak', value: `🔥 **${currentStreak}** Consecutive`, inline: true },
                            { name: 'Multiplier', value: isWeekend ? '⭐ **2x Weekend Multiplier**' : '⚡ **1x Standard**', inline: true },
                            { name: 'Rewards Granted', value: rewardStatus.join(' • ') || 'Vote Verified', inline: false }
                        )
                        .setFooter({ text: 'Top.gg Official Integration • Nora Studio', iconURL: 'https://discord.do/wp-content/uploads/2023/08/Top.gg_.jpg' })
                        .setTimestamp();

                    const fallbackText = `🎉 **${isTest ? 'Top.gg Webhook Test Payload Received' : 'New Top.gg Upvote Received!'}**\n${customDesc}\n\n🔥 **Streak:** ${currentStreak} • ⭐ **Multiplier:** ${isWeekend ? '2x Weekend' : '1x Standard'}\n🎁 **Rewards:** ${rewardStatus.join(' • ') || 'Vote Verified'}`;

                    await deliverVoteToDiscordChannel(
                        client,
                        setting.topggVoteChannelId,
                        embed,
                        fallbackText,
                        'Top.gg Vote Tracker',
                        'https://discord.do/wp-content/uploads/2023/08/Top.gg_.jpg'
                    );
                }


                // 4. Send Direct Message to Voter & Schedule 12-Hour Return Vote Reminder
                const targetBotName = client.user?.username || 'Nora';
                try {
                    const voterUser = client.users?.cache?.get(voterId) || await client.users?.fetch(voterId).catch(() => null);
                    if (voterUser) {
                        const dmEmbed = new EmbedBuilder()
                            .setTitle('💖 Thank you for voting on Top.gg!')
                            .setColor('#FF3366')
                            .setDescription(`Your vote for **${guild ? guild.name : targetBotName}** was received!\n\n**Rewards Earned:** ${rewardStatus.join(' • ')}\n**Current Streak:** 🔥 ${currentStreak} vote(s) in a row!\n\n🔔 I will automatically send you a DM in 12 hours saying **"You can vote for \\"${targetBotName}\\" again!"** so you never miss your streak!`)
                            .setFooter({ text: 'You can vote again in 12 hours.' })
                            .setTimestamp();
                        await voterUser.send({ embeds: [dmEmbed] }).catch(() => { });
                    }
                } catch (dmErr) { }

                // Schedule automated 12-hour DM notification
                try {
                    const voteReminderManager = require('../../utils/voteReminderManager');
                    await voteReminderManager.recordVote(
                        voterId,
                        targetBotId || client.user?.id,
                        targetBotName,
                        guildId,
                        isTest ? 0.005 : 12
                    );
                } catch (remErr) {
                    console.error('[Top.gg Route] Failed to schedule vote reminder:', remErr.message);
                }

                // 5. Append to Persistent Inbound Log
                const voterUser = client.users?.cache?.get(voterId);
                const logEntry = {
                    id: 'vote_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
                    voterId,
                    voterTag: voterUser ? voterUser.tag : `@User (${voterId.substring(0, 6)}...)`,
                    voterAvatar: voterUser ? voterUser.displayAvatarURL({ dynamic: true }) : 'https://cdn.discordapp.com/embed/avatars/0.png',
                    targetBotId: targetBotId || client.user?.id || '593420060990005248',
                    isWeekend,
                    multiplier,
                    streak: currentStreak,
                    rewards: rewardStatus.join(', ') || 'Vote Verified',
                    timestamp: new Date().toISOString(),
                    status: 'Processed'
                };

                voteLogs.unshift(logEntry);
                if (voteLogs.length > 100) voteLogs = voteLogs.slice(0, 100);

                setting.topggVoteLogs = JSON.stringify(voteLogs);
                setting.topggVerified = true;
                await setting.save();

                results.push({ guildId, streak: currentStreak, rewards: rewardStatus });
            }

            return res.json({ success: true, processedGuilds: results.length, details: results });
        } catch (e) {
            console.error('[Top.gg Webhook Error]:', e);
            res.status(500).json({ error: e.message });
        }
    });

    /**
     * GET /api/guilds/:guildId/topgg
     * Fetch all Top.gg configuration, connected bots, and vote logs
     */
    router.get('/api/guilds/:guildId/topgg', async (req, res) => {
        try {
            const { guildId } = req.params;
            const settings = await GuildSettings.findByPk(guildId);
            if (!settings) return res.status(404).json({ error: 'Guild not found' });

            let multiBots = [];
            let voteLogs = [];
            try {
                multiBots = typeof settings.topggMultiBots === 'string' ? JSON.parse(settings.topggMultiBots || '[]') : (settings.topggMultiBots || []);
            } catch (e) { multiBots = []; }

            try {
                voteLogs = typeof settings.topggVoteLogs === 'string' ? JSON.parse(settings.topggVoteLogs || '[]') : (settings.topggVoteLogs || []);
            } catch (e) { voteLogs = []; }

            res.json({
                success: true,
                config: {
                    topggVerified: settings.topggVerified || false,
                    topggBotId: settings.topggBotId || client?.user?.id || '593420060990005248',
                    topggWebhookAuth: settings.topggWebhookAuth || 'nora_auth_' + Math.random().toString(36).substring(2, 10),
                    topggVoteChannelId: settings.topggVoteChannelId || null,
                    topggRewardRoleId: settings.topggRewardRoleId || null,
                    topggRewardXp: settings.topggRewardXp || 150,
                    topggWeekendMultiplier: settings.topggWeekendMultiplier !== false,
                    topggStreakBonusEnabled: settings.topggStreakBonusEnabled !== false,
                    topggReminders: settings.topggReminders !== false,
                    topggVoteMessage: settings.topggVoteMessage || 'Thank you {user} for upvoting {bot}! You gained {rewards}.',
                    multiBots,
                    voteLogs
                }
            });
        } catch (e) {
            console.error('[Get Top.gg Config Error]:', e);
            res.status(500).json({ error: e.message });
        }
    });

    /**
     * POST /api/guilds/:guildId/topgg
     * Save Top.gg configuration and multi-bot list
     */
    router.post('/api/guilds/:guildId/topgg', async (req, res) => {
        try {
            const { guildId } = req.params;
            const settings = await GuildSettings.findByPk(guildId);
            if (!settings) return res.status(404).json({ error: 'Guild not found' });

            const {
                topggBotId,
                topggWebhookAuth,
                topggApiToken,
                topggVoteChannelId,
                topggRewardRoleId,
                topggRewardXp,
                topggWeekendMultiplier,
                topggStreakBonusEnabled,
                topggReminders,
                topggVoteMessage,
                multiBots
            } = req.body;

            if (topggBotId !== undefined) settings.topggBotId = topggBotId;
            if (topggWebhookAuth !== undefined) settings.topggWebhookAuth = topggWebhookAuth;
            if (topggApiToken !== undefined) settings.topggApiToken = topggApiToken;
            if (topggVoteChannelId !== undefined) settings.topggVoteChannelId = topggVoteChannelId || null;
            if (topggRewardRoleId !== undefined) settings.topggRewardRoleId = topggRewardRoleId || null;
            if (topggRewardXp !== undefined) settings.topggRewardXp = parseInt(topggRewardXp, 10) || 150;
            if (topggWeekendMultiplier !== undefined) settings.topggWeekendMultiplier = Boolean(topggWeekendMultiplier);
            if (topggStreakBonusEnabled !== undefined) settings.topggStreakBonusEnabled = Boolean(topggStreakBonusEnabled);
            if (topggReminders !== undefined) settings.topggReminders = Boolean(topggReminders);
            if (topggVoteMessage !== undefined) settings.topggVoteMessage = topggVoteMessage;
            if (multiBots !== undefined) settings.topggMultiBots = typeof multiBots === 'object' ? JSON.stringify(multiBots) : multiBots;

            settings.topggVerified = true;
            await settings.save();

            res.json({ success: true, message: 'Top.gg integration settings updated.' });
        } catch (e) {
            console.error('[Save Top.gg Config Error]:', e);
            res.status(500).json({ error: e.message });
        }
    });

    /**
     * POST /api/guilds/:guildId/topgg/test
     * Simulates an official Top.gg webhook payload to test reward delivery and log streaming
     */
    router.post('/api/guilds/:guildId/topgg/test', async (req, res) => {
        try {
            const { guildId } = req.params;
            const settings = await GuildSettings.findByPk(guildId);
            if (!settings) return res.status(404).json({ error: 'Guild not found' });

            const voterId = req.body.voterId || (client?.user?.id || '593420060990005248');
            const voterTag = req.body.voterTag || 'TestVoter#0001';
            const isWeekend = req.body.isWeekend !== undefined ? Boolean(req.body.isWeekend) : true;

            // If test payload provided latest UI settings, sync them
            if (req.body.channelId !== undefined && req.body.channelId) {
                settings.topggVoteChannelId = req.body.channelId;
            }
            if (req.body.voteMessage !== undefined) {
                settings.topggVoteMessage = req.body.voteMessage;
            }
            if (req.body.rewardRoleId !== undefined) {
                settings.topggRewardRoleId = req.body.rewardRoleId;
            }
            if (req.body.rewardXp !== undefined) {
                settings.topggRewardXp = parseInt(req.body.rewardXp, 10) || 150;
            }

            let voteLogs = [];
            try {
                voteLogs = typeof settings.topggVoteLogs === 'string' ? JSON.parse(settings.topggVoteLogs || '[]') : (settings.topggVoteLogs || []);
            } catch (e) { voteLogs = []; }

            const multiplier = (isWeekend && settings.topggWeekendMultiplier !== false) ? 2 : 1;
            const baseXP = settings.topggRewardXp || 150;
            const earnedXP = baseXP * multiplier;

            const testEntry = {
                id: 'test_' + Date.now(),
                voterId: voterId,
                voterTag: voterTag,
                voterAvatar: 'https://vaztinix.dev/nora.png',
                targetBotId: settings.topggBotId || client?.user?.id || '593420060990005248',
                isWeekend: isWeekend,
                multiplier: multiplier,
                streak: 1,
                rewards: `+${earnedXP} XP${settings.topggRewardRoleId ? ', Role Assigned' : ''}`,
                timestamp: new Date().toISOString(),
                status: 'Simulated Test ✔'
            };

            voteLogs.unshift(testEntry);
            if (voteLogs.length > 100) voteLogs = voteLogs.slice(0, 100);

            settings.topggVoteLogs = JSON.stringify(voteLogs);
            settings.topggVerified = true;
            await settings.save();

            let deliveryResult = { success: false, reason: 'No channel configured' };

            // Broadcast test embed if channel is set
            const targetChannelId = req.body.channelId || settings.topggVoteChannelId;
            if (targetChannelId && client) {
                const guild = client.guilds?.cache?.get(guildId) || await client.guilds?.fetch(guildId).catch(() => null);

                const templateCtx = {
                    voterId,
                    username: voterTag.split('#')[0],
                    voterTag,
                    userMention: `<@${voterId}>`,
                    serverName: guild ? guild.name : 'Server',
                    channelMention: `<#${targetChannelId}>`,
                    botName: client.user?.username || 'Nora',
                    streak: 1,
                    isWeekend,
                    multiplierText: isWeekend ? '⭐ 2x Weekend' : '⚡ 1x Standard',
                    rewards: `+${earnedXP} XP${settings.topggRewardRoleId ? ', Role Assigned' : ''}`,
                    earnedXP,
                    roleMention: settings.topggRewardRoleId ? `<@&${settings.topggRewardRoleId}>` : 'Voter Role'
                };

                const defaultDesc = `Test simulation fired from **Nora Studio** for **${voterTag}**.\nWebhook pipeline is operational and listening for live upvotes!`;
                const customDesc = (req.body.voteMessage || settings.topggVoteMessage)
                    ? formatTopggTemplate(req.body.voteMessage || settings.topggVoteMessage, templateCtx)
                    : defaultDesc;

                const testEmbed = new EmbedBuilder()
                    .setTitle('🧪 Top.gg Webhook Test Payload Received!')
                    .setColor('#38BDF8')
                    .setDescription(customDesc)
                    .addFields(
                        { name: 'Simulated Voter', value: `\`${voterTag}\``, inline: true },
                        { name: 'Multiplier Mode', value: isWeekend ? '⭐ 2x Weekend Active' : '1x Standard', inline: true },
                        { name: 'Calculated Rewards', value: `+${earnedXP} XP`, inline: true }
                    )
                    .setFooter({ text: 'Top.gg Webhook Simulator • Nora Studio', iconURL: 'https://discord.do/wp-content/uploads/2023/08/Top.gg_.jpg' })
                    .setTimestamp();

                const fallbackText = `🧪 **Top.gg Webhook Test Payload Received!**\n${customDesc}\n\n🔥 **Multiplier:** ${isWeekend ? '2x Weekend' : '1x Standard'} • 🎁 **Rewards:** +${earnedXP} XP`;

                deliveryResult = await deliverVoteToDiscordChannel(
                    client,
                    targetChannelId,
                    testEmbed,
                    fallbackText,
                    'Top.gg Vote Tracker',
                    'https://discord.do/wp-content/uploads/2023/08/Top.gg_.jpg'
                );
            }

            res.json({
                success: true,
                log: testEntry,
                channelDelivered: deliveryResult.success,
                deliveryMethod: deliveryResult.method,
                channelWarning: deliveryResult.success ? null : deliveryResult.reason
            });
        } catch (e) {
            console.error('[Top.gg Test Webhook Error]:', e);
            res.status(500).json({ error: e.message });
        }
    });

    /**
     * POST /api/guilds/:guildId/topgg/validate-token
     * Validates a Top.gg Bot Token by querying the Top.gg v2 API
     */
    router.post('/api/guilds/:guildId/topgg/validate-token', async (req, res) => {
        try {
            const { token, botId } = req.body;
            if (!token) return res.status(400).json({ valid: false, error: 'Token is required' });

            const safeBotId = (typeof botId === 'string' && /^\d{17,20}$/.test(botId.trim()))
                ? encodeURIComponent(botId.trim())
                : '593420060990005248';
            const safeToken = typeof token === 'string' ? token.replace(/[\r\n]/g, '').trim() : '';
            const topggEndpoint = new URL(`https://top.gg/api/bots/${safeBotId}/stats`);
            const response = await axios.get(topggEndpoint.toString(), {
                headers: { Authorization: safeToken },
                timeout: 5000
            }).catch(err => {
                return err.response ? err.response : { status: 500, data: { error: err.message } };
            });

            if (response.status === 200) {
                return res.json({ valid: true, data: response.data });
            } else if (response.status === 401 || response.status === 403) {
                return res.json({ valid: false, error: 'Invalid or unauthorized Top.gg API Token.' });
            } else {
                return res.json({ valid: false, error: `Top.gg returned status ${response.status}` });
            }
        } catch (e) {
            res.status(500).json({ valid: false, error: e.message });
        }
    });

    return router;
};
