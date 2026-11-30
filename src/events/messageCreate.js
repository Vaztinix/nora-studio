const { Events, EmbedBuilder, PermissionFlagsBits, AttachmentBuilder } = require('discord.js');
const GuildSettings = require('../database/models/GuildSettings');
const GlobalSettings = require('../database/models/GlobalSettings');
const NoraLeveling = require('../utils/noraLeveling');
const { formatMessage } = require('../utils/messageFormatter');

const activityTracker = require('../utils/activityTracker');

module.exports = {
    name: Events.MessageCreate,
    async execute(message, client) {
        if (!message.author || message.author.bot) return;

        // 🛡️ Route Direct Messages cleanly (Support Relay & Two-Way DM Responses)
        if (!message.guild) {
            try {
                const dmRelayManager = require('../utils/dmRelayManager');
                const handled = await dmRelayManager.handleDirectMessage(message, client);
                if (handled) return;
            } catch (dmErr) {
                console.error('[DM Relay Error]:', dmErr);
            }

            if (/\bgolden\b/i.test(message.content)) {
                const { checkAndAwardGoldenEgg } = require('../utils/easterEggSystem');
                await checkAndAwardGoldenEgg(message);
            }
            return;
        }

        const testerAccessGuard = require('../utils/testerAccessGuard');
        if (message.guild && !testerAccessGuard.isAllowedGuild(message.guild, client)) {
            if (testerAccessGuard.isAllowedTester(message.author?.id) && testerAccessGuard.isPrefixCommandMessage(message, client)) {
                const prefixCommandHandler = require('../utils/prefixCommandHandler');
                await prefixCommandHandler.handlePrefixCommand(message, client);
            }
            return;
        }

        // 🧠 Ambient Channel History Recording for Nora AI (Staff Privacy Protected)
        try {
            const conversationHub = require('../utils/conversationHub');
            const authorDisplayName = message.member?.displayName || message.author.username;
            const everyonePerms = message.channel.permissionsFor(message.guild.roles.everyone);
            const isStaffOnly = everyonePerms ? !everyonePerms.has(PermissionFlagsBits.ViewChannel) : false;
            let contentToRecord = message.content || '';
            if (message.stickers && message.stickers.size > 0) {
                const stickerDescs = message.stickers.map(s => `[Sticker: "${s.name}"${s.description ? ` - ${s.description}` : ''}]`).join(' ');
                contentToRecord = contentToRecord ? `${contentToRecord} ${stickerDescs}` : stickerDescs;
            }
            if (contentToRecord) {
                conversationHub.addMessage(message.channel.id, authorDisplayName, contentToRecord, false, {
                    isStaffOnly,
                    authorId: message.author.id,
                    channelName: message.channel.name,
                    messageId: message.id
                });
            }
        } catch (e) {}

        // 📊 High-Performance Activity Tracking across all servers
        try {
            activityTracker.recordMessage(message);
        } catch (e) {
            console.error('[ActivityTracker Record Error]:', e.message);
        }

        // ⏱️ Adaptive Slowmode Dynamic Velocity Shield
        try {
            const adaptiveSlowmodeManager = require('../utils/adaptiveSlowmodeManager');
            adaptiveSlowmodeManager.recordMessage(message);
        } catch (e) {
            console.error('[AdaptiveSlowmode Record Error]:', e.message);
        }

        // ⚡ Universal Prefix Command Engine (n!<command>, n?<command>, @Nora <command>)
        const prefixCommandHandler = require('../utils/prefixCommandHandler');
        const wasHandledByPrefix = await prefixCommandHandler.handlePrefixCommand(message, client);
        if (wasHandledByPrefix) return;

        // 💤 AFK System Handler
        try {
            const afkManager = require('../utils/afkManager');
            const settingsCache = require('../utils/settingsCache');
            const settings = await settingsCache.get(message.guild.id);
            const isAfkEnabled = settings ? settings.afkEnabled !== false : true;

            if (isAfkEnabled) {
                // 1. Check if the message author was AFK
                const authorAfk = afkManager.getAfk(message.guild.id, message.author.id);
                if (authorAfk) {
                    const elapsed = Date.now() - authorAfk.timestamp;
                    // 5-second grace period: ignore messages typed immediately after setting AFK
                    if (elapsed > 5000) {
                        await afkManager.clearUserAfk(message.guild, message.member || message.author.id, {
                            reason: 'User sent a message'
                        });

                        const welcomeMsg = await message.reply({
                            content: `Welcome back ${message.author}, your AFK status has been removed. *(Away <t:${Math.floor(authorAfk.timestamp / 1000)}:R>)*`,
                            allowedMentions: { repliedUser: false }
                        }).catch(() => null);

                        if (welcomeMsg && (settings?.afkCleanMessage !== false)) {
                            setTimeout(() => welcomeMsg.delete().catch(() => {}), 7000);
                        }
                    }
                }

                // 2. Check if this message was triggered by a user running an interaction on ANY bot / application
                const interactingUser = message.interaction?.user || message.interactionMetadata?.user;
                if (interactingUser && !interactingUser.bot && interactingUser.id !== message.author.id) {
                    const interAfk = afkManager.getAfk(message.guild.id, interactingUser.id);
                    if (interAfk) {
                        const interElapsed = Date.now() - interAfk.timestamp;
                        if (interElapsed > 5000) {
                            await afkManager.clearUserAfk(message.guild, interactingUser.id, {
                                reason: 'Executed an application command'
                            });

                            const appWelcomeMsg = await message.channel.send({
                                content: `Welcome back <@${interactingUser.id}>, your AFK status has been removed because you used an application command. *(Away <t:${Math.floor(interAfk.timestamp / 1000)}:R>)*`,
                                allowedMentions: { users: [interactingUser.id] }
                            }).catch(() => null);

                            if (appWelcomeMsg && (settings?.afkCleanMessage !== false)) {
                                setTimeout(() => appWelcomeMsg.delete().catch(() => {}), 7000);
                            }
                        }
                    }
                }

                // 3. Check if the message mentioned any AFK users
                if (message.mentions && message.mentions.users && message.mentions.users.size > 0) {
                    for (const [mentionedId, mentionedUser] of message.mentions.users) {
                        if (mentionedId === message.author.id || mentionedUser.bot) continue;

                        const targetAfk = afkManager.getAfk(message.guild.id, mentionedId);
                        if (targetAfk) {
                            if (afkManager.checkMentionCooldown(message.guild.id, mentionedId, message.channel.id)) {
                                const targetMember = message.guild.members.cache.get(mentionedId);
                                const displayName = targetMember ? targetMember.displayName.replace(/^(\[AFK\]|\{AFK\]|\{AFK\})\s*/i, '') : mentionedUser.username;
                                const timeTag = `<t:${Math.floor(targetAfk.timestamp / 1000)}:R>`;
                                const backTag = targetAfk.expiresAt ? ` *(Back <t:${Math.floor(targetAfk.expiresAt / 1000)}:R>)*` : '';

                                let cleanStatusText = String(targetAfk.status || 'AFK').replace(/(?:\*{1,3}|_{1,2}|~{2}|<)+(https?:\/\/[^\s<>"'`]+?)(?:\*{1,3}|_{1,2}|~{2}|>)+/gi, '$1');
                                let resolvedGifUrl = targetAfk.gifUrl ? String(targetAfk.gifUrl).replace(/^[\*_~<>`'"]+|[\*_~<>`'"]+$/g, '').trim() : null;
                                const inlineUrlMatch = cleanStatusText.match(/(https?:\/\/[^\s<>*"'`]+)/i);
                                if (!resolvedGifUrl && inlineUrlMatch) {
                                    resolvedGifUrl = inlineUrlMatch[1].replace(/[\*_~<>`'"]+$/, '');
                                    cleanStatusText = cleanStatusText.replace(inlineUrlMatch[0], '');
                                }
                                cleanStatusText = cleanStatusText.replace(/\*{2,}/g, '').replace(/\s+/g, ' ').trim() || 'AFK';
                                const gifSuffix = resolvedGifUrl ? `\n${resolvedGifUrl}` : '';
                                const hasDetail = cleanStatusText && cleanStatusText !== 'AFK';
                                const noticeContent = hasDetail
                                    ? `**${displayName}** is AFK: **${cleanStatusText}** — Away ${timeTag}${backTag}${gifSuffix}`
                                    : `**${displayName}** is AFK — Away ${timeTag}${backTag}${gifSuffix}`;

                                const noticeMsg = await message.reply({
                                    content: noticeContent,
                                    allowedMentions: { repliedUser: false, parse: [] }
                                }).catch(() => message.channel.send({
                                    content: noticeContent,
                                    allowedMentions: { parse: [] }
                                }).catch(() => null));

                                if (noticeMsg && (settings?.afkCleanMessage !== false)) {
                                    setTimeout(() => noticeMsg.delete().catch(() => {}), 10000);
                                }
                            }
                        }
                    }
                }
            }
        } catch (err) {
            console.error('[AFK Event Error]:', err.message);
        }

        // 🤫 Secret VC Summon — mommyiloveyou
        if (message.content.trim() === 'mommyiloveyou') {
            const voiceChannel = message.member?.voice?.channel;
            if (!voiceChannel) {
                return message.reply({ content: '❌ You need to be in a voice channel first!', allowedMentions: { repliedUser: false } })
                    .then(m => setTimeout(() => m.delete().catch(() => {}), 4000));
            }
            try {
                // Ensure FFMPEG_PATH is available for audio transcoding
                try {
                    const ffmpegPath = require('ffmpeg-static');
                    if (ffmpegPath) process.env.FFMPEG_PATH = ffmpegPath;
                } catch (_) {}

                const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus } = require('@discordjs/voice');
                const fs = require('fs');
                const path = require('path');

                if (!message.client.vajjyVC) message.client.vajjyVC = new Map();

                // Clean up any existing connection for this user
                if (message.client.vajjyVC.has(message.author.id)) {
                    const existing = message.client.vajjyVC.get(message.author.id);
                    try { existing.player?.stop(true); } catch (_) {}
                    try { existing.connection?.destroy(); } catch (_) {}
                    message.client.vajjyVC.delete(message.author.id);
                }

                // Pick a random sound from src/assets/sounds/
                const soundsDir = path.join(__dirname, '..', 'assets', 'sounds');
                let soundFiles = [];
                if (fs.existsSync(soundsDir)) {
                    soundFiles = fs.readdirSync(soundsDir).filter(f => f.endsWith('.mp3') || f.endsWith('.wav') || f.endsWith('.ogg'));
                }

                const chosenFile = soundFiles.length
                    ? path.join(soundsDir, soundFiles[Math.floor(Math.random() * soundFiles.length)])
                    : null;

                const connection = joinVoiceChannel({
                    channelId: voiceChannel.id,
                    guildId: message.guild.id,
                    adapterCreator: message.guild.voiceAdapterCreator,
                    selfDeaf: false,
                    selfMute: false,
                });

                let player = null;
                if (chosenFile) {
                    player = createAudioPlayer();

                    const playLoop = () => {
                        try {
                            const resource = createAudioResource(chosenFile);
                            player.play(resource);
                        } catch (e) {
                            console.error('[VajjyVC] Resource creation error:', e.message);
                        }
                    };

                    player.on(AudioPlayerStatus.Idle, () => {
                        playLoop();
                    });

                    player.on('error', (err) => {
                        console.error('[VajjyVC] Audio player error:', err.message);
                        setTimeout(playLoop, 1000);
                    });

                    connection.subscribe(player);
                    playLoop();
                }

                message.client.vajjyVC.set(message.author.id, { connection, player, guildId: message.guild.id });
                await message.react('👀').catch(() => {});
                message.delete().catch(() => {});
            } catch (err) {
                console.error('[VajjyVC] Failed to join VC / play sound:', err.message);
            }
            return;
        }

        // 🎙️ Nora Voice AI Text Summon & Dismiss Triggers (JoinNoraAI & LeaveNoraAI; n! prefixes retire Dec 30)
        const trimmedContent = message.content.trim();
        if (/^(JoinNoraAI|join\s*nora\s*ai|n!joinai|!joinnoraai)\b/i.test(trimmedContent)) {
            const { isLegacyPrefixAllowed, appendLegacyPrefixNotice, buildPrefixDeprecationNoticeText } = require('../utils/prefixCommandHandler');
            const usedLegacyVoicePrefix = /^(n!joinai|!joinnoraai)\b/i.test(trimmedContent);
            if (usedLegacyVoicePrefix && !isLegacyPrefixAllowed()) {
                return message.reply({
                    content: buildPrefixDeprecationNoticeText('voice-ai', 'en', true),
                    allowedMentions: { repliedUser: false }
                });
            }
            const noraVoiceAIManager = require('../utils/noraVoiceAIManager');
            const voiceChannel = message.member?.voice?.channel;
            if (!voiceChannel) {
                const payload = usedLegacyVoicePrefix
                    ? appendLegacyPrefixNotice({ content: '❌ **You must be in a Voice Channel** before summoning Nora Voice AI!', allowedMentions: { repliedUser: false } }, { cmdName: 'voice-ai' })
                    : { content: '❌ **You must be in a Voice Channel** before summoning Nora Voice AI!', allowedMentions: { repliedUser: false } };
                return message.reply(payload);
            }

            const result = await noraVoiceAIManager.joinVoice(voiceChannel, message.channel, message.member);
            if (!result.success) {
                const errPayload = usedLegacyVoicePrefix
                    ? appendLegacyPrefixNotice({ content: result.message || '❌ Failed to connect to voice channel.', allowedMentions: { repliedUser: false } }, { cmdName: 'voice-ai' })
                    : { content: result.message || '❌ Failed to connect to voice channel.', allowedMentions: { repliedUser: false } };
                return message.reply(errPayload);
            }
            if (usedLegacyVoicePrefix) {
                await message.reply({
                    content: `🎙️ Nora Voice AI connected!\n\n-# ${buildPrefixDeprecationNoticeText('voice-ai', 'en', false)}`,
                    allowedMentions: { repliedUser: false }
                }).catch(() => {});
            }
            return message.react('🎙️').catch(() => {});
        }

        if (/^(LeaveNoraAI|leave\s*nora\s*ai|n!leaveai|!leavenoraai)\b/i.test(trimmedContent)) {
            const { isLegacyPrefixAllowed, appendLegacyPrefixNotice, buildPrefixDeprecationNoticeText } = require('../utils/prefixCommandHandler');
            const usedLegacyVoicePrefix = /^(n!leaveai|!leavenoraai)\b/i.test(trimmedContent);
            if (usedLegacyVoicePrefix && !isLegacyPrefixAllowed()) {
                return message.reply({
                    content: buildPrefixDeprecationNoticeText('voice-ai', 'en', true),
                    allowedMentions: { repliedUser: false }
                });
            }
            const noraVoiceAIManager = require('../utils/noraVoiceAIManager');
            const session = noraVoiceAIManager.getSession(message.guild.id);
            if (!session) {
                const payload = usedLegacyVoicePrefix
                    ? appendLegacyPrefixNotice({ content: 'ℹ️ Nora Voice AI is not currently active in any voice channel in this server.', allowedMentions: { repliedUser: false } }, { cmdName: 'voice-ai' })
                    : { content: 'ℹ️ Nora Voice AI is not currently active in any voice channel in this server.', allowedMentions: { repliedUser: false } };
                return message.reply(payload);
            }

            noraVoiceAIManager.leaveVoice(message.guild.id, true);
            if (usedLegacyVoicePrefix) {
                await message.reply({
                    content: `👋 Nora Voice AI disconnected.\n\n-# ${buildPrefixDeprecationNoticeText('voice-ai', 'en', false)}`,
                    allowedMentions: { repliedUser: false }
                }).catch(() => {});
            }
            return message.react('👋').catch(() => {});
        }

        // 🛡️ Proactive Nora AutoMod & Threat Engine
        try {
            const settingsCache = require('../utils/settingsCache');
            const guildSettings = await settingsCache.get(message.guild.id);
            const isAutoModActive = Boolean(
                guildSettings &&
                guildSettings.moderationEnabled !== false &&
                guildSettings.autoModActive === true
            );
            if (isAutoModActive) {
                const { assessMessageThreatContext } = require('../bot/engines/moderation');
                const threat = await assessMessageThreatContext(guildSettings, message);

                if (threat && threat.actionRequired) {
                    // 1. Delete the violating message immediately
                    await message.delete().catch(() => {});

                    // 2. Execute timeout if recommended
                    if (threat.recommendedAction === 'DELETE_AND_TIMEOUT' && message.member?.moderatable) {
                        const duration = threat.durationMs || 60000;
                        await message.member.timeout(duration, `Nora AutoMod: ${threat.reason}`).catch(() => {});
                    }

                    // 3. Send direct message notice to user if enabled
                    if (guildSettings.sendModDms !== false) {
                        const dmEmbed = new EmbedBuilder()
                            .setTitle(`🛡️ Nora AutoMod Alert • ${message.guild.name}`)
                            .setColor(0xff4444)
                            .setDescription(`Your message was automatically removed for violating server safety rules.\n\n**Reason:** ${threat.reason}\n**Action Taken:** \`${threat.recommendedAction.replace(/_/g, ' ')}\``)
                            .setFooter({ text: 'Please adhere to the server guidelines.' })
                            .setTimestamp();
                        await message.author.send({ embeds: [dmEmbed] }).catch(() => {});
                    }

                    // 4. Temporary channel notification
                    const warnNotice = await message.channel.send({
                        content: `🛡️ **AutoMod**: ${message.author}, your message was removed: *${threat.reason}*`
                    }).catch(() => null);
                    if (warnNotice) setTimeout(() => warnNotice.delete().catch(() => {}), 6000);

                    // 5. Send Audit Log to dedicated Mod Log or Logging Channel
                    const modLogId = guildSettings.modLogChannelId || guildSettings.loggingChannelId;
                    if (modLogId) {
                        const logChannel = message.guild.channels.cache.get(modLogId);
                        if (logChannel) {
                            const modLogEmbed = new EmbedBuilder()
                                .setTitle(`🛡️ AutoMod Violation: ${threat.contextClassification || 'Safety Trigger'}`)
                                .setColor(0xff3333)
                                .addFields(
                                    { name: 'Target User', value: `${message.author.tag} (\`${message.author.id}\`)`, inline: true },
                                    { name: 'Channel', value: `${message.channel}`, inline: true },
                                    { name: 'Action', value: `\`${threat.recommendedAction}\``, inline: true },
                                    { name: 'Reason', value: threat.reason || 'AutoMod Rule Violation' },
                                    { name: 'Content Snippet', value: message.content ? `\`\`\`${message.content.slice(0, 900)}\`\`\`` : '*Empty/Embed*' }
                                )
                                .setTimestamp();
                            await logChannel.send({ embeds: [modLogEmbed] }).catch(() => {});
                        }
                    }

                    return; // Stop further processing (leveling/autoresponder) for violating message
                }
            }
        } catch (autoModErr) {
            console.error('[AutoMod messageCreate Error]:', autoModErr.message);
        }

        // 🤖 Autoresponder Hook
        try {
            const Autoresponder = require('../database/models/Autoresponder');
            const responders = await Autoresponder.findAll({ where: { guildId: message.guild.id } });
            const content = message.content.toLowerCase().trim();
            for (const responder of responders) {
                const trigger = responder.trigger.toLowerCase().trim();
                let isMatch = false;
                if (responder.matchType === 'exact' && content === trigger) {
                    isMatch = true;
                } else if (responder.matchType === 'startsWith' && content.startsWith(trigger)) {
                    isMatch = true;
                } else if (responder.matchType === 'contains' && content.includes(trigger)) {
                    isMatch = true;
                }

                if (isMatch) {
                    // 🛡️ Filter checks
                    if (responder.ignoreStaffAndBots && message.member) {
                        if (message.member.permissions.has(PermissionFlagsBits.ManageMessages) || message.member.permissions.has(PermissionFlagsBits.Administrator)) {
                            continue;
                        }
                    }

                    if (responder.ignoredChannels) {
                        try {
                            const chans = JSON.parse(responder.ignoredChannels || '[]');
                            if (chans.includes(message.channel.id)) continue;
                        } catch (e) {}
                    }

                    if (responder.ignoredRoles && message.member) {
                        try {
                            const igRoles = JSON.parse(responder.ignoredRoles || '[]');
                            if (igRoles.some(roleId => message.member.roles.cache.has(roleId))) continue;
                        } catch (e) {}
                    }

                    if (responder.allowedRoles && message.member) {
                        try {
                            const alRoles = JSON.parse(responder.allowedRoles || '[]');
                            if (alRoles.length > 0 && !alRoles.some(roleId => message.member.roles.cache.has(roleId))) continue;
                        } catch (e) {}
                    }
                    const formattedResponse = responder.response
                        .replace(/{user}/g, `<@${message.author.id}>`)
                        .replace(/{username}/g, message.author.username)
                        .replace(/{id}/g, message.author.id)
                        .replace(/{guild}/g, message.guild.name)
                        .replace(/{membercount}/g, message.guild.memberCount);

                    if (responder.isEmbed) {
                        const { EmbedBuilder } = require('discord.js');
                        const { buildEmbedV2Container } = require('../utils/embeds');
                        const embed = new EmbedBuilder()
                            .setDescription(formattedResponse)
                            .setColor(message.guild.members.me?.roles.highest.color || 0x4F46E5);
                        try {
                            const v2 = buildEmbedV2Container(embed);
                            await message.reply({ ...v2 });
                        } catch (_) {
                            await message.reply({ embeds: [embed] }).catch(() => {});
                        }
                    } else {
                        await message.reply(formattedResponse).catch(() => {});
                    }
                    return; // Match found, exit processing
                }
            }
        } catch (err) {
            console.error('[Autoresponder Event Error]:', err);
        }

        // ⚡ Custom Commands & /tag Macro Vault Runner
        try {
            const settingsCache = require('../utils/settingsCache');
            const cfg = await settingsCache.get(message.guild.id);
            if (cfg && cfg.extendedModulesConfig) {
                let ext = {};
                try {
                    ext = typeof cfg.extendedModulesConfig === 'string'
                        ? JSON.parse(cfg.extendedModulesConfig || '{}')
                        : (cfg.extendedModulesConfig || {});
                } catch (_) { ext = {}; }

                const rawMsg = message.content.trim();
                const lowerMsg = rawMsg.toLowerCase();
                const customCmds = Array.isArray(ext.customCommands) ? ext.customCommands : [];
                let matchedCmd = null;
                let cmdArgs = '';
                let customUsedLegacyPrefix = false;
                const mentionCustRegex = client.user?.id ? new RegExp(`^<@!?${client.user.id}>\\s+`, 'i') : null;
                const afterMentionMsg = mentionCustRegex && mentionCustRegex.test(rawMsg)
                    ? rawMsg.replace(mentionCustRegex, '').trim()
                    : null;
                const lowerAfterMention = afterMentionMsg ? afterMentionMsg.toLowerCase() : '';

                for (const cmd of customCmds) {
                    if (!cmd || cmd.enabled === false || !cmd.trigger || !cmd.response) continue;
                    const trig = String(cmd.trigger).trim().toLowerCase();
                    if (!trig) continue;
                    const mode = cmd.matchType || 'prefix';
                    if (mode === 'prefix') {
                        const withBang = lowerMsg.startsWith('!' + trig) ? '!' + trig : (lowerMsg.startsWith('n!' + trig) ? 'n!' + trig : '');
                        if (withBang && (lowerMsg.length === withBang.length || /\s/.test(lowerMsg[withBang.length]))) {
                            matchedCmd = cmd;
                            customUsedLegacyPrefix = true;
                            cmdArgs = rawMsg.slice(withBang.length).trim();
                            break;
                        }
                        if (lowerAfterMention && lowerAfterMention.startsWith(trig) && (lowerAfterMention.length === trig.length || /\s/.test(lowerAfterMention[trig.length]))) {
                            matchedCmd = cmd;
                            customUsedLegacyPrefix = false;
                            cmdArgs = afterMentionMsg.slice(trig.length).trim();
                            break;
                        }
                    } else if (mode === 'exact' && lowerMsg === trig) {
                        matchedCmd = cmd;
                        break;
                    } else if (mode === 'contains' && lowerMsg.includes(trig)) {
                        matchedCmd = cmd;
                        break;
                    }
                }

                // Also resolve @Nora tag <key> (plus legacy n!tag / !tag until Dec 30) from utility.tagDefinitions when tagsEnabled !== false
                const tagLookupText = afterMentionMsg || rawMsg;
                const isLegacyTagMatch = !afterMentionMsg && /^n?!tag\s+\S+/i.test(rawMsg);
                const isMentionTagMatch = Boolean(afterMentionMsg && /^tag\s+\S+/i.test(afterMentionMsg));
                if (!matchedCmd && ext.utility?.tagsEnabled !== false && (isLegacyTagMatch || isMentionTagMatch) && ext.utility?.tagDefinitions) {
                    const tagKey = tagLookupText.replace(/^(?:n?!tag|tag)\s+/i, '').trim().split(/\s+/)[0].toLowerCase();
                    const lines = String(ext.utility.tagDefinitions).split(/\r?\n/);
                    for (const line of lines) {
                        const eqIdx = line.indexOf('=');
                        if (eqIdx > 0 && line.slice(0, eqIdx).trim().toLowerCase() === tagKey) {
                            matchedCmd = {
                                trigger: tagKey,
                                response: line.slice(eqIdx + 1).trim(),
                                isEmbed: false
                            };
                            customUsedLegacyPrefix = isLegacyTagMatch;
                            break;
                        }
                    }
                }

                if (matchedCmd) {
                    const ignoredChans = Array.isArray(matchedCmd.ignoredChannels) ? matchedCmd.ignoredChannels : [];
                    if (!ignoredChans.includes(message.channel.id)) {
                        const reqRoles = Array.isArray(matchedCmd.allowedRoles) ? matchedCmd.allowedRoles : [];
                        const hasRole = reqRoles.length === 0 || (message.member && reqRoles.some(rid => message.member.roles.cache.has(rid)));
                        if (hasRole) {
                            const { isLegacyPrefixAllowed, appendLegacyPrefixNotice, buildPrefixDeprecationNoticeText } = require('../utils/prefixCommandHandler');
                            if (customUsedLegacyPrefix && !isLegacyPrefixAllowed()) {
                                await message.reply({
                                    content: buildPrefixDeprecationNoticeText(matchedCmd.trigger, settings?.language || 'en', true),
                                    allowedMentions: { repliedUser: false }
                                }).catch(() => {});
                                return;
                            }
                            const formatted = String(matchedCmd.response)
                                .replace(/{user}/g, `<@${message.author.id}>`)
                                .replace(/{username}/g, message.author.username)
                                .replace(/{server}/g, message.guild.name)
                                .replace(/{guild}/g, message.guild.name)
                                .replace(/{channel}/g, `<#${message.channel.id}>`)
                                .replace(/{membercount}/g, String(message.guild.memberCount || 0))
                                .replace(/{args}/g, cmdArgs || '');

                            let outPayload;
                            if (matchedCmd.isEmbed) {
                                const { EmbedBuilder } = require('discord.js');
                                const embed = new EmbedBuilder().setDescription(formatted).setColor(0x5e6ad2);
                                outPayload = { embeds: [embed], allowedMentions: { repliedUser: false } };
                            } else {
                                outPayload = { content: formatted, allowedMentions: { repliedUser: false } };
                            }
                            if (customUsedLegacyPrefix) {
                                outPayload = appendLegacyPrefixNotice(outPayload, {
                                    cmdName: matchedCmd.trigger,
                                    lang: settings?.language || 'en'
                                });
                            }
                            await message.reply(outPayload).catch(() => {});
                            return;
                        }
                    }
                }
            }
        } catch (customCmdErr) {
            console.error('[Custom Command Event Error]:', customCmdErr.message);
        }

        try {
            // Robust High-Performance Settings Fetch
            let settings = await GuildSettings.findOne({ where: { guildId: message.guild.id } });

            // Forward-only timeline privacy check
            const botJoinTime = settings && settings.installedAt ? new Date(settings.installedAt).getTime() : Date.now();
            const messageTime = new Date(message.createdAt).getTime();
            if (messageTime < botJoinTime) return;

            // If the guild is new, we fallback to Default-OFF
            const levelingEnabled = settings ? settings.levelingEnabled : false;
            if (!levelingEnabled) return;

            // 🛡️ AutoMod Priority: If member is timed out (likely by Discord AutoMod), skip bot-level processing
            if (message.member?.communicationDisabledUntilTimestamp > Date.now()) return;

            // Global Status Check: High-Performance Registry Pass
            const globalSettings = await GlobalSettings.findByPk(1);
            if (globalSettings) {
                const disabledCats = JSON.parse(globalSettings.disabledFeatures || '[]');
                if (disabledCats.includes('leveling')) return;
            }

            // 🛡️ Privacy Telemetry Opt-Out check
            const UserPrefs = require('../database/models/UserPrefs');
            const userPrefs = await UserPrefs.findOne({ where: { userId: message.author.id } });
            if (userPrefs && userPrefs.dashboardSettings) {
                try {
                    const parsedSettings = JSON.parse(userPrefs.dashboardSettings);
                    if (parsedSettings.nora_telemetry_enabled === 'false') {
                        return;
                    }
                } catch (e) {
                    console.error('[Telemetry Opt-Out Check Error]:', e);
                }
            }

            // 🚫 Blacklist Checks (Ignored Channels & Ignored Roles)
            if (settings?.levelingIgnoredChannels) {
                try {
                    const ignoredChannels = typeof settings.levelingIgnoredChannels === 'string'
                        ? JSON.parse(settings.levelingIgnoredChannels || '[]')
                        : (settings.levelingIgnoredChannels || []);
                    if (Array.isArray(ignoredChannels) && (ignoredChannels.includes(message.channel.id) || (message.channel.parentId && ignoredChannels.includes(message.channel.parentId)))) {
                        return;
                    }
                } catch (_) {}
            }

            if (settings?.levelingIgnoredRoles && message.member) {
                try {
                    const ignoredRoles = typeof settings.levelingIgnoredRoles === 'string'
                        ? JSON.parse(settings.levelingIgnoredRoles || '[]')
                        : (settings.levelingIgnoredRoles || []);
                    if (Array.isArray(ignoredRoles) && ignoredRoles.some(roleId => message.member.roles.cache.has(roleId))) {
                        return;
                    }
                } catch (_) {}
            }

            // 🛡️ Minimum Message Length Anti-Spam Check
            const minMsgLen = settings?.levelingMinMsgLength !== undefined && settings?.levelingMinMsgLength !== null ? parseInt(settings.levelingMinMsgLength, 10) : 1;
            if (minMsgLen > 1 && (!message.content || message.content.trim().length < minMsgLen)) {
                return;
            }

            // Get or create XP record retries
            let userLevel = null;
            for (let attempt = 1; attempt <= 3; attempt++) {
                userLevel = await NoraLeveling.getOrInitializeUser(message.author.id, message.guild.id);
                if (userLevel) break;
                if (attempt < 3) await new Promise(r => setTimeout(r, 200));
            }
            if (!userLevel) return;

            // Cooldown Monitor (Customizable Anti-Farming Cooldown)
            const cdSec = settings?.levelingCooldownSec !== undefined && settings?.levelingCooldownSec !== null ? parseInt(settings.levelingCooldownSec, 10) : 15;
            const lastMs = userLevel.lastMessageTimestamp ? new Date(userLevel.lastMessageTimestamp).getTime() : 0;
            const isOffCooldown = NoraLeveling.checkCooldown(lastMs, cdSec);
            if (!isOffCooldown) return;

            // Check for XP Multipliers (Role-based, Channel-based, Promoter)
            const isGuildPremium = settings && (settings.isPremium || settings.isManualPremium || (settings.paidExpiresAt && new Date(settings.paidExpiresAt).getTime() > Date.now()));
            const maxAllowedMultiplier = isGuildPremium ? 10.0 : 2.0;

            let multiplier = 1.0;
            if (settings?.promoterRoleId && message.member?.roles.cache.has(settings.promoterRoleId)) {
                multiplier = Math.max(multiplier, 1.5);
            }

            if (settings?.xpRoleMultipliers) {
                try {
                    const rawMultipliers = typeof settings.xpRoleMultipliers === 'string' 
                        ? JSON.parse(settings.xpRoleMultipliers || '{}') 
                        : (settings.xpRoleMultipliers || {});
                    
                    for (const [targetId, multVal] of Object.entries(rawMultipliers)) {
                        const parsedMult = parseFloat(multVal);
                        if (isNaN(parsedMult) || parsedMult <= 0) continue;

                        // Check Role match
                        if (message.member?.roles.cache.has(targetId)) {
                            multiplier = Math.max(multiplier, parsedMult);
                        }
                        // Check Channel or Parent Category match
                        if (message.channel.id === targetId || message.channel.parentId === targetId) {
                            multiplier = Math.max(multiplier, parsedMult);
                        }
                    }
                } catch (e) {
                    console.warn('[XP Multiplier Error]:', e.message);
                }
            }

            // Cap at tier maximum (Free: 2.0x, Studio Plus: 10.0x)
            multiplier = Math.min(multiplier, maxAllowedMultiplier);

            // Atomic Progress Processor with Custom Min/Max XP Bounds
            const minXp = settings?.levelingMinXp !== undefined && settings?.levelingMinXp !== null ? parseInt(settings.levelingMinXp, 10) : 15;
            const maxXp = settings?.levelingMaxXp !== undefined && settings?.levelingMaxXp !== null ? parseInt(settings.levelingMaxXp, 10) : 25;
            const res = await NoraLeveling.addExperience(userLevel, null, multiplier, minXp, maxXp);
            await userLevel.save();

            // 🎭 Dynamic Role Reward Sync (Free: 5 roles, Studio Plus: 25 roles)
            if (settings && settings.roleRewards) {
                try {
                    const rewards = JSON.parse(settings.roleRewards || '{}');
                    const member = message.member;
                    if (member && message.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
                        const myHighest = message.guild.members.me.roles.highest.position;
                        const shouldStack = settings.roleRewardsStack !== false; // Default true
                        const maxRoleRewards = isGuildPremium ? 25 : 5;

                        const allMilestones = Object.keys(rewards)
                            .map(n => parseInt(n, 10))
                            .filter(n => !isNaN(n))
                            .sort((a, b) => a - b);

                        const sortedMilestones = allMilestones.slice(0, maxRoleRewards);

                        const earnedMilestones = sortedMilestones.filter(m => userLevel.level >= m);
                        const highestEarnedLevel = earnedMilestones.length > 0 ? Math.max(...earnedMilestones) : null;

                        for (const milestone of sortedMilestones) {
                            const roleId = rewards[milestone];
                            if (!roleId) continue;
                            const role = message.guild.roles.cache.get(roleId);
                            if (!role || role.position >= myHighest) continue;

                            if (userLevel.level >= milestone) {
                                if (shouldStack || milestone === highestEarnedLevel) {
                                    if (!member.roles.cache.has(roleId)) {
                                        await member.roles.add(role).catch(() => {});
                                    }
                                } else if (!shouldStack && milestone < highestEarnedLevel) {
                                    // Remove lower milestone role if stacking is disabled
                                    if (member.roles.cache.has(roleId)) {
                                        await member.roles.remove(role).catch(() => {});
                                    }
                                }
                            }
                        }
                    }
                } catch (e) { }
            }

            // Level-Up Notification
            if (res.didLevelUp) {
                const level = res.newLevel;
                const announceMode = settings?.levelingAnnounceMode || 'channel'; // 'channel', 'current', 'dm', 'disabled'
                
                let notifyChannel = null;
                if (announceMode === 'current') {
                    notifyChannel = message.channel;
                } else if (announceMode === 'channel' && settings?.levelUpChannelId) {
                    notifyChannel = message.guild.channels.cache.get(settings.levelUpChannelId) || null;
                }

                const template = settings?.levelUpMessage;
                let desc = template ? formatMessage(template, message.member || message.author, level) : `<@${message.author.id}> has reached level **${level}**. GG!`;
                
                // AI Enhance: Celebratory AI title/accolade on level up (10s fallback to normal announcement)
                if (settings?.noraAiEnabled !== false && settings?.levelingAiEnabled !== false) {
                    try {
                        const AIFeatureEnhancer = require('../utils/aiFeatureEnhancer');
                        const aiPromise = AIFeatureEnhancer.getLevelUpAccolade(message.author.username, level);
                        const accolade = await Promise.race([
                            aiPromise,
                            new Promise(resolve => setTimeout(() => resolve(null), 10000))
                        ]);
                        if (accolade) desc += `\n✨ *"${accolade}"*`;
                    } catch (_) {}
                }

                const showPfp = settings?.levelingPfpEnabled !== false;

                if (announceMode !== 'disabled' && announceMode !== 'dm' && notifyChannel && settings?.levelUpNotificationsEnabled !== false) {
                    try {
                        const { generateLevelUpCard } = require('../utils/levelUpGenerator');
                        const imageBuffer = await generateLevelUpCard({
                            oldLevel: level - 1,
                            newLevel: level,
                            avatarUrl: message.author.displayAvatarURL({ extension: 'png', size: 128 }),
                            showPfp: showPfp,
                            bgColor: settings?.levelingCardBgColor || '#111217',
                            accentColor: settings?.levelingCardAccentColor || '#7c3aed',
                            borderColor: settings?.levelingCardBorderColor || '#23252e'
                        });

                        await notifyChannel.send({ content: desc, files: [{ attachment: imageBuffer, name: 'level-up.png' }] }).catch(() => { });
                    } catch (err) {
                        console.error('Error generating level-up card:', err);
                        await notifyChannel.send({ content: desc }).catch(() => { });
                    }
                }

                // Send DM notification if user opted in, or if server default is enabled and user didn't opt out
                const isUserOptedOut = userPrefs && (userPrefs.dmNotificationsEnabled === false || userPrefs.dmNotifLevels === false);
                const isUserOptedIn = userPrefs && userPrefs.dmNotificationsEnabled && userPrefs.dmNotifLevels;
                const shouldSendDm = isUserOptedIn || (settings?.levelUpDmEnabled && !isUserOptedOut);

                if (shouldSendDm) {
                    try {
                        const dmDesc = `🎉 **Congratulations!** You leveled up in **${message.guild.name}**!\n${desc}`;
                        const { generateLevelUpCard } = require('../utils/levelUpGenerator');
                        const imageBuffer = await generateLevelUpCard({
                            oldLevel: level - 1,
                            newLevel: level,
                            avatarUrl: message.author.displayAvatarURL({ extension: 'png', size: 128 }),
                            showPfp: showPfp,
                            bgColor: settings?.levelingCardBgColor || '#111217',
                            accentColor: settings?.levelingCardAccentColor || '#7c3aed',
                            borderColor: settings?.levelingCardBorderColor || '#23252e'
                        }).catch(() => null);

                        const payload = { content: dmDesc };
                        if (imageBuffer) {
                            payload.files = [{ attachment: imageBuffer, name: 'level-up.png' }];
                        }
                        await message.author.send(payload).catch(() => {});
                    } catch (dmErr) {
                        console.error('Failed to send level-up DM:', dmErr.message);
                    }
                }
            }
        } catch (error) {
            console.error('[System Leveling Error] Global Fault:', error.message);
        }
    },
};
