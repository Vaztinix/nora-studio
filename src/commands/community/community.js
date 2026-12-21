const {
    SlashCommandBuilder,
    AttachmentBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    PermissionFlagsBits
} = require('discord.js');
const { Op } = require('sequelize');
const UserLevel = require('../../database/models/UserLevel');
const UserPrefs = require('../../database/models/UserPrefs');
const Giveaway = require('../../database/models/Giveaway');
const Reminder = require('../../database/models/Reminder');
const settingsCache = require('../../utils/settingsCache');
const { generateRankCard } = require('../../utils/rankCardGenerator');
const { generateLeaderboardImage } = require('../../utils/leaderboardGenerator');
const { getTotalXPForLevel, getXPForLevel } = require('../../utils/noraLeveling');
const { parseDuration, buildGiveawayEmbed, buildGiveawayComponents, rerollGiveaway } = require('../../utils/giveawayManager');
const { replySmart, SIGNATURE_QUOTES, PUBLIC_ORIGIN } = require('../../utils/commandUX');

async function buildMyCardPayload({ interaction, targetUser }) {
    const guildId = interaction.guild?.id || null;
    const prefs = await UserPrefs.findOne({ where: { userId: targetUser.id } }).catch(() => null);
    const levelRow = guildId ? await UserLevel.findOne({ where: { userId: targetUser.id, guildId } }).catch(() => null) : null;
    const totalXp = levelRow?.totalXp || 0;
    const level = levelRow?.level || 0;
    const stepXp = getXPForLevel(level);
    const progress = Math.max(0, totalXp - getTotalXPForLevel(level));

    let rank = 'Unranked';
    if (guildId && levelRow) {
        const higher = await UserLevel.count({ where: { guildId, totalXp: { [Op.gt]: totalXp } } }).catch(() => 0);
        rank = `#${higher + 1}`;
    }

    const actions = [
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`mycard_refresh_${targetUser.id}`).setLabel('Refresh').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setLabel('Manage & Erase Data').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/dashboard#my-data`)
        )
    ];

    const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
    return buildEmbedV2Container({
        title: `${targetUser.username} · Nora Profile`,
        description: [
            `**Level & Rank:** Level \`${level}\` (${rank})`,
            `**XP Progress:** \`${progress.toLocaleString()} / ${stepXp.toLocaleString()}\` (${totalXp.toLocaleString()} total)`,
            `**Language:** \`${String(prefs?.language || 'en').toUpperCase()}\``,
            `*"${SIGNATURE_QUOTES.privacy}"*`
        ].join('\n'),
        color: COLORS.DEFAULT
    }, actions);
}

async function buildGiveawayManagerPanel(guild) {
    const rows = await Giveaway.findAll({ where: { guildId: guild.id }, order: [['createdAt', 'DESC']], limit: 8 });
    const active = rows.filter(g => !g.ended && new Date(g.endTime).getTime() > Date.now());
    const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('gw_panel_refresh').setLabel('Refresh').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setLabel('Server Manager').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/dashboard`)
    );
    return buildEmbedV2Container({
        title: `${guild.name} · Giveaways`,
        description: active.length
            ? active.map(g => `• **${g.title}** (<#${g.channelId}>) — ID \`${g.messageId}\``).join('\n')
            : 'No active giveaways running. Start one with `/community giveaway start`.',
        color: COLORS.DEFAULT
    }, [row]);
}

module.exports = {
    category: 'leveling',
    noAutoDefer: true,
    buildMyCardPayload,
    buildGiveawayManagerPanel,
    data: new SlashCommandBuilder()
        .setName('community')
        .setDescription('Rank cards, paginated leaderboards, starboard setup, live polls, giveaways & reminders.')
        .setDMPermission(false)
        .addSubcommand(sub => sub
            .setName('rank')
            .setDescription('Show a rounded rank card with level, XP bar & visibility toggle.')
            .addUserOption(o => o.setName('user').setDescription('Member to view')))
        .addSubcommand(sub => sub
            .setName('leaderboard')
            .setDescription('View top XP members with pagination and My Rank jump button.')
            .addIntegerOption(o => o.setName('page').setDescription('Page number').setMinValue(1)))
        .addSubcommandGroup(grp => grp
            .setName('starboard')
            .setDescription('Configure Starboard highlight channel and star threshold.')
            .addSubcommand(sub => sub
                .setName('setup')
                .setDescription('Set the Starboard channel and required star count.')
                .addChannelOption(o => o.setName('channel').setDescription('Starboard channel').addChannelTypes(ChannelType.GuildText).setRequired(true))
                .addIntegerOption(o => o.setName('threshold').setDescription('Stars needed to post (1-25)').setMinValue(1).setMaxValue(25))))
        .addSubcommand(sub => sub
            .setName('poll')
            .setDescription('Post an interactive button poll with live vote counts.')
            .addStringOption(o => o.setName('question').setDescription('Poll question').setRequired(true))
            .addStringOption(o => o.setName('options').setDescription('Comma-separated choices (e.g. Sci-Fi, Comedy, Mystery)').setRequired(true)))
        .addSubcommandGroup(grp => grp
            .setName('giveaway')
            .setDescription('Start giveaways or reroll a winner cleanly.')
            .addSubcommand(sub => sub
                .setName('start')
                .setDescription('Start a giveaway with an interactive Enter button.')
                .addStringOption(o => o.setName('prize').setDescription('Prize being given away').setRequired(true))
                .addStringOption(o => o.setName('duration').setDescription('Duration (e.g. 24h, 3d)').setRequired(true))
                .addIntegerOption(o => o.setName('winners').setDescription('Winner count (1-10)').setMinValue(1).setMaxValue(10))
                .addChannelOption(o => o.setName('channel').setDescription('Channel to host giveaway').addChannelTypes(ChannelType.GuildText)))
            .addSubcommand(sub => sub
                .setName('reroll')
                .setDescription('Draw a fresh winner for an ended giveaway by message ID.')
                .addStringOption(o => o.setName('message_id').setDescription('Giveaway message ID').setRequired(true))))
        .addSubcommand(sub => sub
            .setName('remind')
            .setDescription('Schedule a clean personal reminder without channel spam.')
            .addStringOption(o => o.setName('time').setDescription('Delay (e.g. 2h, 30m, 1d)').setRequired(true))
            .addStringOption(o => o.setName('note').setDescription('What to remind you about').setRequired(true))),

    async execute(interaction) {
        const group = interaction.options.getSubcommandGroup(false);
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (group === 'starboard' && sub === 'setup') {
            if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
                return replySmart(interaction, { tone: 'warning', header: 'PERMISSION CHECK', title: 'Manage Server Required', summary: 'You need Manage Server permission to configure Starboard.', ephemeral: true });
            }
            const ch = interaction.options.getChannel('channel');
            const threshold = interaction.options.getInteger('threshold') || 3;
            await settingsCache.update(guild.id, { starboardEnabled: true, starboardChannelId: ch.id, starboardThreshold: threshold });
            return replySmart(interaction, {
                tone: 'success',
                header: 'COMMUNITY · STARBOARD',
                title: 'Starboard Configured',
                summary: `Messages reaching **${threshold}** star(s) will highlight cleanly inside <#${ch.id}>.`,
                ephemeral: true
            });
        }

        if (group === 'giveaway') {
            if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) && !interaction.memberPermissions?.has(PermissionFlagsBits.ManageEvents)) {
                return replySmart(interaction, { tone: 'warning', header: 'PERMISSION CHECK', title: 'Staff Role Required', summary: 'You need **Manage Events** or **Manage Server** permission.', ephemeral: true });
            }
            if (sub === 'reroll') {
                const msgId = interaction.options.getString('message_id').trim();
                const res = typeof rerollGiveaway === 'function' ? await rerollGiveaway(interaction.client, msgId).catch(() => null) : null;
                return replySmart(interaction, {
                    tone: res?.success ? 'success' : 'info',
                    header: 'COMMUNITY · GIVEAWAY REROLL',
                    title: res?.success ? 'New Winner Selected' : 'Reroll Check',
                    summary: res?.message || `Checked giveaway message ID \`${msgId}\`.`,
                    ephemeral: true
                });
            }
            const prize = interaction.options.getString('prize');
            const dur = interaction.options.getString('duration');
            const winners = interaction.options.getInteger('winners') || 1;
            const ch = interaction.options.getChannel('channel') || interaction.channel;
            const ms = parseDuration(dur) || 3600000;
            const endTime = new Date(Date.now() + ms);

            const embed = buildGiveawayEmbed({ title: prize, description: `Hosted by <@${interaction.user.id}>`, winnerCount: winners, endTime, participantCount: 0, hostId: interaction.user.id });
            const comps = buildGiveawayComponents(false, 0);
            const msg = await ch.send({ embeds: [embed], components: comps });
            await Giveaway.create({
                guildId: guild.id,
                channelId: ch.id,
                messageId: msg.id,
                hostId: interaction.user.id,
                title: prize,
                winnerCount: winners,
                endTime,
                participants: '[]',
                ended: false
            });
            return replySmart(interaction, { tone: 'success', header: 'COMMUNITY · GIVEAWAY', title: `Started: ${prize}`, summary: `Live in <#${ch.id}> with **${winners}** winner(s).`, ephemeral: true });
        }

        if (sub === 'rank') {
            await interaction.deferReply().catch(() => {});
            const target = interaction.options.getUser('user') || interaction.user;
            const member = await guild.members.fetch(target.id).catch(() => null);
            const row = await UserLevel.findOne({ where: { userId: target.id, guildId: guild.id } });
            const totalXp = row?.totalXp || 0;
            const level = row?.level || 0;
            const higher = await UserLevel.count({ where: { guildId: guild.id, totalXp: { [Op.gt]: totalXp } } }).catch(() => 0);

            const buffer = await generateRankCard({
                username: target.username,
                discriminator: '0',
                avatarURL: target.displayAvatarURL({ extension: 'png', size: 256 }),
                level,
                xp: Math.max(0, totalXp - getTotalXPForLevel(level)),
                requiredXP: getXPForLevel(level),
                totalXp,
                rank: higher + 1,
                status: member?.presence?.status || 'online',
                isPremium: Boolean(row?.isPremium)
            });

            const visRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`rank_toggle_visibility_${target.id}`).setLabel('Toggle Card Visibility').setStyle(ButtonStyle.Secondary)
            );
            return interaction.editReply({
                content: `**${target.username}** · Level **${level}** (Rank #${higher + 1})`,
                files: [new AttachmentBuilder(buffer, { name: 'nora-rank.png' })],
                components: [visRow]
            });
        }

        if (sub === 'leaderboard') {
            await interaction.deferReply().catch(() => {});
            const page = interaction.options.getInteger('page') || 1;
            const perPage = 10;
            const offset = (page - 1) * perPage;
            const { count, rows } = await UserLevel.findAndCountAll({
                where: { guildId: guild.id },
                order: [['totalXp', 'DESC']],
                limit: perPage,
                offset
            });
            const totalPages = Math.max(1, Math.ceil(count / perPage));
            const users = await Promise.all(rows.map(async (r, i) => {
                const m = await guild.members.fetch(r.userId).catch(() => null);
                return {
                    rank: offset + i + 1,
                    userId: r.userId,
                    username: m ? m.user.username : `Member ${r.userId.slice(-4)}`,
                    avatarUrl: m ? m.user.displayAvatarURL({ extension: 'png', size: 128 }) : null,
                    level: r.level || 0,
                    totalXp: r.totalXp || 0
                };
            }));
            const buf = await generateLeaderboardImage({
                guildName: guild.name,
                guildIconURL: guild.iconURL({ extension: 'png', size: 128 }),
                users,
                page
            });
            const navRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`nora_lb_page_${Math.max(1, page - 1)}`).setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(page <= 1),
                new ButtonBuilder().setCustomId(`nora_lb_page_${Math.min(totalPages, page + 1)}`).setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages),
                new ButtonBuilder().setCustomId('nora_lb_my_rank').setLabel('My Rank').setStyle(ButtonStyle.Primary)
            );
            return interaction.editReply({
                content: `**${guild.name} Leaderboard** · Page ${page}/${totalPages}`,
                files: [new AttachmentBuilder(buf, { name: 'nora-leaderboard.png' })],
                components: [navRow]
            });
        }

        if (sub === 'poll') {
            const question = interaction.options.getString('question');
            const rawOpts = interaction.options.getString('options') || '';
            const choices = rawOpts.split(',').map(s => s.trim()).filter(Boolean).slice(0, 4);
            if (choices.length < 2) {
                return replySmart(interaction, { tone: 'warning', header: 'COMMUNITY · POLL', title: 'Add At Least 2 Choices', summary: 'Separate choices with commas, e.g. `Sci-Fi, Comedy, Mystery`.', ephemeral: true });
            }
            const voteRow = new ActionRowBuilder().addComponents(
                choices.map((label, idx) =>
                    new ButtonBuilder()
                        .setCustomId(`nora_poll_vote_${idx}`)
                        .setLabel(`${idx + 1}. ${label.slice(0, 56)} (0)`)
                        .setStyle(ButtonStyle.Secondary)
                )
            );
            return replySmart(interaction, {
                tone: 'info',
                header: 'COMMUNITY · POLL',
                title: question,
                summary: 'Vote live using the buttons below:',
                details: choices.map((c, idx) => `**${idx + 1}.** ${c} — \`0\` vote(s)`),
                actions: [voteRow],
                ephemeral: false
            });
        }

        if (sub === 'remind') {
            const rawTime = interaction.options.getString('time');
            const note = interaction.options.getString('note');
            const ms = parseDuration(rawTime) || 900000;
            const triggerAt = new Date(Date.now() + ms);
            await Reminder.create({
                userId: interaction.user.id,
                guildId: guild.id,
                channelId: interaction.channel.id,
                message: note,
                triggerTime: triggerAt,
                isTriggered: false
            });
            const unix = Math.floor(triggerAt.getTime() / 1000);
            return replySmart(interaction, { tone: 'success', header: 'COMMUNITY · REMINDER', title: 'Reminder Scheduled', summary: `I'll remind you <t:${unix}:R>: **${note}**`, ephemeral: true });
        }
    }
};
