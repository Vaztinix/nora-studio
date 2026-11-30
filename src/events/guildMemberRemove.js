const { Events, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const GuildSettings = require('../database/models/GuildSettings');
const { formatMessage } = require('../utils/messageFormatter');
const activityTracker = require('../utils/activityTracker');
const { generateWelcomeCard } = require('../utils/welcomeCardGenerator');

module.exports = {
    name: Events.GuildMemberRemove,
    async execute(member) {
        try {
            // Track leave for daily/weekly server activity analytics
            if (member.guild) {
                activityTracker.recordLeave(member.guild.id);
            }

            const settings = await GuildSettings.findOne({ where: { guildId: member.guild.id } });
            // console.log(`[Logger DEBUG] MemberLeave event in ${member.guild.name}. LogChannelSet: ${!!settings?.loggingChannelId}, Toggle: ${settings?.logMemberLeaves}, WelcomeChannelSet: ${!!settings?.welcomeChannelId}, Toggle: ${settings?.welcomerEnabled}`);
            if (!settings) return;

            // ─── Role Recovery save logic ───
            try {
                const MemberRolesHistory = require('../database/models/MemberRolesHistory');
                const UNDERAGE_ROLE_ID = '1539395288811446302';
                const roleIds = member.roles.cache
                    .filter(role => role.id !== member.guild.id && role.id !== UNDERAGE_ROLE_ID)
                    .map(role => role.id);
                
                if (roleIds.length > 0) {
                    await MemberRolesHistory.upsert({
                        userId: member.id,
                        guildId: member.guild.id,
                        roles: JSON.stringify(roleIds)
                    });
                }
            } catch (roleSaveErr) {
                console.error('[Role Recovery Error] Failed to save roles on leave:', roleSaveErr.message);
            }

            // ─── Leveling/XP Privacy Reset logic ───
            try {
                const UserLevel = require('../database/models/UserLevel');
                const deletedCount = await UserLevel.destroy({
                    where: {
                        userId: member.id,
                        guildId: member.guild.id
                    }
                });
                if (deletedCount > 0) {
                    console.log(`[Privacy Reset] Successfully deleted level/XP data for user ${member.id} who left guild ${member.guild.id}.`);
                }
            } catch (xpResetErr) {
                console.error('[Privacy Reset Error] Failed to reset user leveling data:', xpResetErr.message);
            }

            // 1. Goodbye Announcement System (Decoupled from Welcomer)
            const isGoodbyeActive = settings.goodbyeEnabled === true || 
                (settings.goodbyeEnabled !== false && settings.welcomerEnabled && (settings.goodbyeChannelId || settings.welcomeChannelId));
            const goodbyeChannelTargetId = settings.goodbyeChannelId || settings.welcomeChannelId;
            const template = settings.goodbyeMessage || settings.logLeaveMessage;
            const desc = template ? formatMessage(template, member) : `<@${member.id}> has left the server. See you later!`;
            const goodbyeFormat = settings.goodbyeType || 'image';

            if (isGoodbyeActive && goodbyeChannelTargetId) {
                let goodbyeChannel = member.guild.channels.cache.get(goodbyeChannelTargetId);
                if (!goodbyeChannel) goodbyeChannel = await member.guild.channels.fetch(goodbyeChannelTargetId).catch(() => null);
                
                if (goodbyeChannel) {
                    if (goodbyeFormat === 'image') {
                        try {
                            const cardBuffer = await generateWelcomeCard({
                                member,
                                guild: member.guild,
                                isExit: true,
                                customMessage: template ? formatMessage(template, member) : null,
                                customAccent: settings.goodbyeCardAccentColor,
                                customBgUrl: settings.goodbyeCardBgUrl,
                                serverShape: settings.serverCardShape || 'rounded-rect',
                                memberCount: member.guild.memberCount,
                                lang: settings.language || 'en'
                            });
                            const attachment = new AttachmentBuilder(cardBuffer, { name: 'goodbye-card.png' });
                            await goodbyeChannel.send({ content: desc, files: [attachment] }).catch(async (sendErr) => {
                                console.error(`[Goodbye Error] Could not send exit card: ${sendErr.message}, falling back to embed/text...`);
                                const fallbackEmbed = new EmbedBuilder()
                                    .setTitle(`Goodbye from ${member.guild.name}`)
                                    .setDescription(desc)
                                    .setColor(0x57acf2)
                                    .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
                                    .setFooter({ text: `Member Count: ${member.guild.memberCount}` })
                                    .setTimestamp();
                                await goodbyeChannel.send({ embeds: [fallbackEmbed] }).catch(async () => {
                                    await goodbyeChannel.send({ content: desc }).catch(() => {});
                                });
                            });
                        } catch (cardErr) {
                            console.error('[Goodbye Error] Exit card generation failed, falling back to embed/text:', cardErr.message);
                            const fallbackEmbed = new EmbedBuilder()
                                .setTitle(`Goodbye from ${member.guild.name}`)
                                .setDescription(desc)
                                .setColor(0x57acf2)
                                .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
                                .setFooter({ text: `Member Count: ${member.guild.memberCount}` })
                                .setTimestamp();
                            await goodbyeChannel.send({ embeds: [fallbackEmbed] }).catch(async () => {
                                await goodbyeChannel.send({ content: desc }).catch(() => {});
                            });
                        }
                    } else if (goodbyeFormat === 'text') {
                        await goodbyeChannel.send({ content: desc }).catch((err) => {
                            console.error(`[Goodbye Error] Could not send goodbye text in channel ${goodbyeChannelTargetId}:`, err.message);
                        });
                    } else {
                        // Embed format
                        const embed = new EmbedBuilder()
                            .setTitle(`Goodbye from ${member.guild.name}`)
                            .setDescription(desc)
                            .setColor(0x57acf2)
                            .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
                            .setFooter({ text: `Member Count: ${member.guild.memberCount}` })
                            .setTimestamp();

                        const { buildEmbedV2Container } = require('../utils/embeds');
                        try {
                            const v2 = buildEmbedV2Container(embed);
                            await goodbyeChannel.send({ ...v2 });
                        } catch (_) {
                            await goodbyeChannel.send({ embeds: [embed] }).catch(() => {});
                        }
                    }
                }
            }

            // 1.5. Goodbye Direct Message Alert
            if (settings.goodbyeDmEnabled) {
                try {
                    const dmEmbed = new EmbedBuilder()
                        .setTitle(`Goodbye from ${member.guild.name}`)
                        .setDescription(desc)
                        .setColor(0x57acf2)
                        .setThumbnail(member.guild.iconURL({ dynamic: true, size: 256 }))
                        .setFooter({ text: `Server: ${member.guild.name}` })
                        .setTimestamp();
                    await member.send({ embeds: [dmEmbed] }).catch(() => {});
                } catch (dmErr) {}
            }

            // 2. Logging Module (Audit Logs)
            const loggerUtil = require('../utils/logger');
            const logEmbed = new EmbedBuilder()
                .setTitle('Member Left')
                .setColor(0xff4b4b)
                .setAuthor({ name: member.user.tag, iconURL: member.user.displayAvatarURL() })
                .addFields(
                    { name: 'User', value: `<@${member.id}>`, inline: true },
                    { name: 'ID', value: `\`${member.id}\``, inline: true }
                )
                .setTimestamp();

            await loggerUtil.sendEventLog(member.guild, 'memberLeave', logEmbed, settings);
        } catch (error) {
            console.error('[Logger] Error in MemberLeave:', error);
        }
    },
};
