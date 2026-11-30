const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const UserLevel = require('../../database/models/UserLevel');
const { handleError } = require('../../utils/embeds');

module.exports = {
    category: 'leveling',
    noAutoDefer: true,
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('View the most active users in the server with rankings and XP progression.')
        .addIntegerOption(option => 
            option.setName('page')
            .setDescription('Page number to view (10 users per page)')
            .setMinValue(1))
        .setContexts(0)
        .setIntegrationTypes(0)
        .setDMPermission(false)
        .setDefaultMemberPermissions(null),
    
    async execute(interaction) {
        await interaction.deferReply().catch(() => {});
        let currentPage = interaction.options.getInteger('page') || 1;
        const usersPerPage = 10;

        const renderPage = async (pg) => {
            const offset = (pg - 1) * usersPerPage;
            const { count, rows: topUsers } = await UserLevel.findAndCountAll({
                where: { guildId: interaction.guild.id },
                order: [['totalXp', 'DESC']],
                limit: usersPerPage,
                offset: offset
            });

            const totalPages = Math.max(1, Math.ceil(count / usersPerPage));
            const clampedPage = Math.min(Math.max(1, pg), totalPages);

            // Fetch caller rank
            const callerInfo = await UserLevel.findOne({
                where: { userId: interaction.user.id, guildId: interaction.guild.id }
            });
            const callerXp = callerInfo ? (callerInfo.totalXp || 0) : 0;
            const callerRank = callerInfo
                ? (await UserLevel.count({
                    where: { guildId: interaction.guild.id, totalXp: { [require('sequelize').Op.gt]: callerXp } }
                  })) + 1
                : 'Unranked';

            // Fast parallel fetch for top 10 member usernames/avatars
            const userIds = topUsers.map(u => u.userId);
            const memberMap = new Map();
            try {
                const fetchedMembers = await interaction.guild.members.fetch({ user: userIds }).catch(() => null);
                if (fetchedMembers) {
                    fetchedMembers.forEach(m => memberMap.set(m.id, m));
                }
            } catch (e) {}

            const resolvedUsers = topUsers.map((u, idx) => {
                const member = memberMap.get(u.userId) || interaction.guild.members.cache.get(u.userId);
                const rank = offset + idx + 1;
                return {
                    userId: u.userId,
                    username: member ? member.user.username : `User ${u.userId.slice(-4)}`,
                    avatarUrl: member ? member.user.displayAvatarURL({ extension: 'png', size: 128 }) : null,
                    level: u.level || 0,
                    totalXp: u.totalXp || 0,
                    rank: rank
                };
            });

            const paginationRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`lb_prev_${clampedPage}`)
                    .setLabel('◀ Previous')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(clampedPage <= 1),
                new ButtonBuilder()
                    .setCustomId(`lb_page_indicator`)
                    .setLabel(`Page ${clampedPage} / ${totalPages}`)
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(true),
                new ButtonBuilder()
                    .setCustomId(`lb_next_${clampedPage}`)
                    .setLabel('Next ▶')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(clampedPage >= totalPages)
            );

            const statsText = callerInfo 
                ? `🏆 **Your Stats:** Rank **#${callerRank}** | Level **${callerInfo.level || 0}** | **${callerXp.toLocaleString()} XP**`
                : `🏆 **Your Stats:** Rank **Unranked** (Chat to earn XP!)`;

            // Try image render with timeout safeguard
            try {
                const GuildSettings = require('../../database/models/GuildSettings');
                const settings = await GuildSettings.findOne({ where: { guildId: interaction.guild.id } });

                if (settings?.levelingUseImages !== false) {
                    const activeLang = (typeof interaction._getNoraLanguage === 'function' ? await interaction._getNoraLanguage() : interaction.noraLang) || 'en';
                    const { generateLeaderboard } = require('../../utils/leaderboardGenerator');
                    const imageBuffer = await Promise.race([
                        generateLeaderboard({
                            guildName: interaction.guild.name,
                            page: clampedPage,
                            totalPages: totalPages,
                            users: resolvedUsers,
                            bgColor: settings?.levelingCardBgColor || '#090a10',
                            accentColor: settings?.levelingCardAccentColor || '#6366f1',
                            borderColor: settings?.levelingCardBorderColor || '#232538',
                            lang: activeLang
                        }),
                        new Promise((_, r) => setTimeout(() => r(new Error('Image render timeout')), 12000))
                    ]);

                    const { AttachmentBuilder } = require('discord.js');
                    const attachment = new AttachmentBuilder(imageBuffer, { name: `leaderboard-p${clampedPage}.png` });

                    return {
                        content: statsText,
                        embeds: [],
                        files: [attachment],
                        components: [paginationRow]
                    };
                }
            } catch (imgErr) {
                console.warn('[Leaderboard] Image generation fallback to Embed:', imgErr.message);
            }

            // Rich Embed Fallback (separating Top 3 Podium on Page 1 cleanly from remaining ranks)
            const topThreeText = (clampedPage === 1 && resolvedUsers.some(u => u.rank <= 3))
                ? resolvedUsers.filter(u => u.rank <= 3).map(u => {
                    const medal = u.rank === 1 ? '🥇 #1 Champion' : u.rank === 2 ? '🥈 #2 Runner-Up' : '🥉 #3 Third Place';
                    return `**${medal}** — <@${u.userId}> • Level **${u.level}** (**${u.totalXp.toLocaleString()} XP**)`;
                }).join('\n')
                : null;
            const listRows = clampedPage === 1 ? resolvedUsers.filter(u => u.rank > 3) : resolvedUsers;
            const leaderboardText = listRows.length > 0
                ? listRows.map(u => `**#${u.rank}** <@${u.userId}> — Level **${u.level}** (${u.totalXp.toLocaleString()} XP)`).join('\n')
                : (topThreeText ? '*Climb to join the leaderboard below the podium!*' : '*No XP recorded in this server yet.*');

            const embed = new EmbedBuilder()
                .setTitle(`🏆 Server XP Leaderboard — ${interaction.guild.name}`)
                .setColor(0x5e6ad2)
                .setDescription(topThreeText ? `**Server Champions Podium**\n${topThreeText}\n\n**Rankings**\n${leaderboardText}` : leaderboardText)
                .addFields({ name: 'Your Progress', value: statsText })
                .setFooter({ text: `Page ${clampedPage} of ${totalPages} • Total Members Tracked: ${count}` })
                .setTimestamp();

            return {
                embeds: [embed],
                components: [paginationRow]
            };
        };

        const initialPayload = await renderPage(currentPage);
        const responseMsg = await interaction.editReply(initialPayload);

        // Interactive Button Collector (5m active duration)
        if (responseMsg && typeof responseMsg.createMessageComponentCollector === 'function') {
            const collector = responseMsg.createMessageComponentCollector({
                componentType: ComponentType.Button,
                time: 300000
            });

            collector.on('collect', async (i) => {
                if (i.user.id !== interaction.user.id) {
                    return i.reply({ content: '❌ Only the command initiator can navigate pages.', ephemeral: true });
                }

                if (i.customId.startsWith('lb_prev_')) {
                    currentPage = Math.max(1, currentPage - 1);
                } else if (i.customId.startsWith('lb_next_')) {
                    currentPage++;
                }

                await i.deferUpdate().catch(() => {});
                const updatedPayload = await renderPage(currentPage);
                await interaction.editReply(updatedPayload).catch(() => {});
            });

            collector.on('end', async () => {
                // Disable pagination buttons when collector expires
                try {
                    const disabledRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('prev_dis').setLabel('◀ Previous').setStyle(ButtonStyle.Primary).setDisabled(true),
                        new ButtonBuilder().setCustomId('page_dis').setLabel(`Leaderboard Expired`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                        new ButtonBuilder().setCustomId('next_dis').setLabel('Next ▶').setStyle(ButtonStyle.Primary).setDisabled(true)
                    );
                    await interaction.editReply({ components: [disabledRow] }).catch(() => {});
                } catch (e) {}
            });
        }
    },
};

