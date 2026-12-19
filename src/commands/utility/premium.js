const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const GuildSettings = require('../../database/models/GuildSettings');
const UserPrefs = require('../../database/models/UserPrefs');
const { getLocalizedStudioProPricing, DISCORD_STORE_URL } = require('../../utils/premiumManager');
const { replySmart, SIGNATURE_QUOTES, PUBLIC_ORIGIN } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    data: new SlashCommandBuilder()
        .setName('premium')
        .setDescription('View honest Free vs Studio Pro plans—core safety & privacy are never paywalled.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true),

    async execute(interaction) {
        let isPremium = false;
        if (interaction.guildId) {
            const gs = await GuildSettings.findOne({ where: { guildId: interaction.guildId } }).catch(() => null);
            if (gs && (gs.isPremium || gs.isManualPremium || (gs.paidExpiresAt && new Date(gs.paidExpiresAt).getTime() > Date.now()))) {
                isPremium = true;
            }
        }
        const userPref = await UserPrefs.findOne({ where: { userId: interaction.user.id } }).catch(() => null);
        const userIsPremium = userPref && (userPref.isPremium || userPref.isManualPremium || (userPref.paidExpiresAt && new Date(userPref.paidExpiresAt).getTime() > Date.now()));

        const activeLang = (typeof interaction._getNoraLanguage === 'function' ? await interaction._getNoraLanguage() : interaction.noraLang) || interaction.locale || 'en-US';
        const pricing = getLocalizedStudioProPricing(activeLang);
        const statusLabel = isPremium
            ? 'Studio Pro Active on This Community'
            : (userIsPremium ? 'Studio Pro Active on Your Account' : 'Free Community Tier (Full Essentials Included)');

        return replySmart(interaction, {
            tone: (isPremium || userIsPremium) ? 'success' : 'purple',
            header: 'Nora Honest Value Plans',
            title: statusLabel,
            summary: `*"${SIGNATURE_QUOTES.worth}"*\nEvery security shield, moderation suite, AutoMod rule, ticket system, and 11-language experience works **free out of the box**.`,
            details: [
                '**Always Free:** Full AutoMod & Anti-Nuke, 72 commands, Visual Voice AI, 1,000 Gemini credits/day (12 RPM), random SFW GIF chat (up to 35%), and 1-click `/mycard` erasure.',
                `**Studio Pro (${pricing.monthlyLabel}):** 5,000 Gemini credits/day (60 RPM), unlocks \`gemini-3.8-flash\`, animated GIF Rank Card uploads, instant Roblox group sync, and extended automation slots.`
            ],
            nextSteps: 'Manage Gemini limits or view full plan transparency on the web.',
            quoteKey: 'worth',
            actions: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setLabel(`Studio Pro (${pricing.short})`).setStyle(ButtonStyle.Link).setURL(DISCORD_STORE_URL || `${PUBLIC_ORIGIN}/billing`),
                    new ButtonBuilder().setLabel('Compare Free vs Pro').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/billing`)
                )
            ],
            ephemeral: false
        });
    }
};
