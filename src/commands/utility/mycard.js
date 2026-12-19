const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const UserLevel = require('../../database/models/UserLevel');
const GuildSettings = require('../../database/models/GuildSettings');
const UserPrefs = require('../../database/models/UserPrefs');
const RobloxVerify = require('../../database/models/RobloxVerify');
const Warning = require('../../database/models/Warning');
const EasterEgg = require('../../database/models/EasterEgg');
const { handleError } = require('../../utils/embeds');
const axios = require('axios');

function generateProgressBar(current, goal, size = 10) {
    if (goal <= 0) goal = 1;
    const percentage = Math.min(100, Math.max(0, Math.floor((current / goal) * 100)));
    const filled = Math.round((percentage / 100) * size);
    const empty = size - filled;
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    return `[\`${bar}\`] **${percentage}%**`;
}

async function buildMyCardPayload({ interaction, targetUser }) {
    const isDM = !interaction.guild;
    const member = isDM ? null : await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    const targetPrefs = await UserPrefs.findOne({ where: { userId: targetUser.id } });

    const APP_OWNER_IDS = [process.env.APP_OWNER_ID || '1214048435632603137', '1366229304257544213'];
    const isOwner = APP_OWNER_IDS.includes(targetUser.id);
    const checkPremium = (prefs) => {
        if (isOwner) return true;
        if (!prefs) return false;
        if (prefs.isManualPremium || prefs.isPremium) return true;
        const paidTime = prefs.paidExpiresAt ? new Date(prefs.paidExpiresAt).getTime() : 0;
        const expandedMs = prefs.expandedTimeMs ? Number(prefs.expandedTimeMs) : 0;
        return (paidTime + expandedMs) > Date.now();
    };
    const isPremium = checkPremium(targetPrefs);

    let level = 0;
    let xp = 0;
    let totalXpRaw = 0;
    let nextLevelXp = 100;
    let serverRank = 'N/A';

    if (!isDM) {
        const { getXPForLevel, getTotalXPForLevel } = require('../../utils/noraLeveling');
        const userLevel = await UserLevel.findOne({
            where: { userId: targetUser.id, guildId: interaction.guild.id }
        });
        if (userLevel) {
            level = userLevel.level || 0;
            totalXpRaw = userLevel.totalXp || userLevel.xp || 0;
            const xpFloor = getTotalXPForLevel(level);
            xp = Math.max(0, totalXpRaw - xpFloor);
            nextLevelXp = getXPForLevel(level);
            try {
                const { Op } = require('sequelize');
                const higherXpCount = await UserLevel.count({
                    where: {
                        guildId: interaction.guild.id,
                        totalXp: { [Op.gt]: totalXpRaw }
                    }
                });
                serverRank = `#${higherXpCount + 1}`;
            } catch (_) {
                serverRank = 'N/A';
            }
        }
    }

    let permissionText = 'Member';
    if (!isDM && member) {
        const keyPerms = [];
        if (member.permissions.has(PermissionFlagsBits.Administrator)) keyPerms.push('Administrator');
        else {
            if (member.permissions.has(PermissionFlagsBits.ManageGuild)) keyPerms.push('Manager');
            if (member.permissions.has(PermissionFlagsBits.ModerateMembers) || member.permissions.has(PermissionFlagsBits.BanMembers) || member.permissions.has(PermissionFlagsBits.KickMembers)) keyPerms.push('Moderator');
            if (member.permissions.has(PermissionFlagsBits.ManageMessages)) keyPerms.push('Chat Mod');
        }
        if (keyPerms.length > 0) permissionText = keyPerms[0];
    }

    const settings = isDM ? null : await GuildSettings.findOne({ where: { guildId: interaction.guild.id } });
    const isPromoting = settings?.promoterRoleId && member ? member.roles.cache.has(settings.promoterRoleId) : false;

    const badgesList = [];
    if (isOwner) badgesList.push('Founder');
    if (isPremium) badgesList.push('Studio Pro');
    if (isPromoting) badgesList.push('Promoter');
    if (targetUser.flags) {
        const flags = targetUser.flags.toArray();
        const badgeMap = {
            Staff: 'Discord Staff',
            Partner: 'Partner',
            BugHunterLevel1: 'Bug Hunter',
            BugHunterLevel2: 'Bug Hunter II',
            PremiumEarlySupporter: 'Early Supporter',
            VerifiedDeveloper: 'Developer',
            ActiveDeveloper: 'Active Dev'
        };
        flags.forEach(f => {
            if (badgeMap[f]) badgesList.push(badgeMap[f]);
        });
    }

    let equippedTitle = '';
    try {
        const { getUserTitleState, unlockTitle } = require('../../utils/titlesManager');
        try {
            const eggDoc = await EasterEgg.findOne({ where: { userId: targetUser.id } }).catch(() => null);
            if (eggDoc && eggDoc.roleAwarded) {
                await unlockTitle(targetUser.id, 'easter_2026_master', false).catch(() => {});
            }
        } catch (_) {}
        const titleState = await getUserTitleState(targetUser.id);
        if (titleState?.equipped?.label) equippedTitle = titleState.equipped.label;
    } catch (_) {}

    let parsedDashSettings = {};
    try {
        if (targetPrefs?.dashboardSettings) {
            parsedDashSettings = typeof targetPrefs.dashboardSettings === 'string'
                ? JSON.parse(targetPrefs.dashboardSettings)
                : targetPrefs.dashboardSettings;
        }
    } catch (_) {}
    const mcPrefs = (parsedDashSettings && typeof parsedDashSettings.mycardPrefs === 'object' && parsedDashSettings.mycardPrefs) || {};
    const displayPrefs = {
        showBio: mcPrefs.showBio !== false,
        showStats: mcPrefs.showStats !== false,
        showClearance: mcPrefs.showClearance !== false,
        showBadges: mcPrefs.showBadges !== false,
        showDates: mcPrefs.showDates !== false,
        showRoblox: targetPrefs?.robloxPublic !== false && mcPrefs.showRoblox !== false
    };

    // Resolve Roblox Identity strictly honoring user Profile privacy visibility
    let robloxText = displayPrefs.showRoblox ? 'Not Verified' : 'Hidden in Profile';
    if (displayPrefs.showRoblox) {
        const robloxRecord = await RobloxVerify.findOne({ where: { userId: targetUser.id, isActive: true } })
            || await RobloxVerify.findOne({ where: { userId: targetUser.id, status: 'VERIFIED' } });
        if (robloxRecord) {
            robloxText = robloxRecord.robloxUsername ? `@${robloxRecord.robloxUsername}` : `ID: ${robloxRecord.robloxId}`;
            try {
                const userResult = await axios.get(`https://users.roblox.com/v1/users/${robloxRecord.robloxId}`, { timeout: 1200 });
                if (userResult.data?.name) robloxText = `${userResult.data.displayName || userResult.data.name} (@${userResult.data.name})`;
            } catch (_) {}
        }
    }

    // Generate Card Image Only (all customization controlled in Profile on the site)
    const activeLang = (typeof interaction?._getNoraLanguage === 'function' ? await interaction._getNoraLanguage() : interaction?.noraLang) || 'en';
    const { generateUserIdCard } = require('../../utils/rankCardGenerator');
    let cardAttachment = null;
    try {
        const rawJoined = member && member.joinedAt ? member.joinedAt.toLocaleDateString() : 'N/A';
        const rawCreated = targetUser.createdAt.toLocaleDateString();

        const cardBuffer = await generateUserIdCard({
            username: targetUser.username,
            userId: targetUser.id,
            guildName: isDM ? 'Direct Messages' : interaction.guild.name,
            avatarUrl: targetUser.displayAvatarURL({ extension: 'png', size: 512 }),
            level: isDM ? 0 : level,
            currentXp: xp,
            nextLevelXp,
            totalXp: totalXpRaw,
            rank: isDM ? 'N/A' : serverRank,
            isPremium,
            isOwner,
            isPromoter: isPromoting,
            clearance: permissionText,
            joinedAt: rawJoined,
            createdAt: rawCreated,
            bio: targetPrefs?.bio || '',
            robloxText,
            badges: badgesList,
            equippedTitle,
            accentColor: targetPrefs?.rankCardCustomColor || '#5865F2',
            backgroundImageUrl: targetPrefs?.rankCardThemeMode === 'image' ? targetPrefs?.rankCardBackgroundImage : null,
            displayPrefs,
            lang: activeLang
        });

        cardAttachment = cardBuffer ? { attachment: cardBuffer, name: 'nora-id-card.png' } : null;
    } catch (e) {
        console.error('[ID Card Image Gen Error]:', e);
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`mycard_refresh_${targetUser.id}`)
            .setLabel('Refresh')
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setLabel('Customize Card')
            .setStyle(ButtonStyle.Link)
            .setURL('https://vaztinix.dev/dashboard#customize-card'),
        new ButtonBuilder()
            .setLabel('Delete Data')
            .setStyle(ButtonStyle.Link)
            .setURL('https://vaztinix.dev/dashboard#my-data')
    );

    return {
        content: cardAttachment ? '' : `Couldn't generate card preview for ${targetUser.username} right now.`,
        embeds: [],
        components: [row],
        files: cardAttachment ? [cardAttachment] : []
    };
}

module.exports = {
    category: 'utility',
    noAutoDefer: true,
    ephemeral: false,
    buildMyCardPayload,
    data: new SlashCommandBuilder()
        .setName('mycard')
        .setDescription('View your complete profile and server data in one card.')
        .addUserOption(option => option.setName('target').setDescription('The user to view (or leave blank for yourself)'))
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDefaultMemberPermissions(null),

    async execute(interaction) {
        await interaction.deferReply().catch(() => {});
        const target = interaction.options.getUser('target') || interaction.user;

        // We only exclude Nora herself from the profile system.
        if (target.id === interaction.client.user.id) {
            return handleError(interaction, 'Action Denied', 'I do not have a profile card; I am your assistant!');
        }

        try {
            // Fetch UserPrefs
            const targetPrefs = await UserPrefs.findOne({ where: { userId: target.id } });
            
            // Hand complete privacy control back to the user regarding what info is hidden or shared
            if (targetPrefs && !targetPrefs.profilePublic && target.id !== interaction.user.id) {
                return interaction.editReply({
                    content: '🔒 **Private Profile:** This profile has been set to private by the user.'
                });
            }

            const payload = await buildMyCardPayload({ interaction, targetUser: target });
            const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
            const { SIGNATURE_QUOTES } = require('../../utils/commandUX');
            if (payload.files && payload.files.length > 0) {
                const v2 = buildEmbedV2Container({
                    color: COLORS.INFO,
                    title: `${target.username} • Identity & Privacy Sovereignty`,
                    description: `*"${SIGNATURE_QUOTES.privacy}"*\nInspect every record stored for this profile below or erase your data in 1 click.`,
                    image: `attachment://${payload.files[0].name}`,
                    footer: { text: SIGNATURE_QUOTES.home }
                }, payload.components);
                return await interaction.editReply({ components: v2.components, flags: v2.flags, files: payload.files });
            }
            return await interaction.editReply(payload);
        } catch (err) {
            console.error('[MyCard Command Error]', err);
            await handleError(interaction, 'Profile Error', 'An error occurred while building your profile card. Please try again.');
        }
    },
    buildMyCardPayload
};
