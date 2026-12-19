const { SlashCommandBuilder } = require('discord.js');
const UserPrefs = require('../../database/models/UserPrefs');
const GuildSettings = require('../../database/models/GuildSettings');
const I18n = require('../../utils/i18n');
const { replySmart, SIGNATURE_QUOTES } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    data: new SlashCommandBuilder()
        .setName('language')
        .setDescription('Switch your preferred language across Nora Discord commands and web Studio (11 languages).')
        .addStringOption(option =>
            option.setName('lang')
                .setDescription('Select your preferred language')
                .setRequired(true)
                .addChoices(
                    { name: 'English 🇺🇸', value: 'en' },
                    { name: 'Español 🇪🇸', value: 'es' },
                    { name: 'Français 🇫🇷', value: 'fr' },
                    { name: 'Deutsch 🇩🇪', value: 'de' },
                    { name: 'Português 🇵🇹', value: 'pt' },
                    { name: 'Italiano 🇮🇹', value: 'it' },
                    { name: 'Русский 🇷🇺', value: 'ru' },
                    { name: 'हिन्दी 🇮🇳', value: 'hi' },
                    { name: '日本語 🇯🇵', value: 'ja' },
                    { name: '한국어 🇰🇷', value: 'ko' },
                    { name: '中文 🇨🇳', value: 'zh' }
                )
        )
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDefaultMemberPermissions(null),

    async execute(interaction) {
        const selectedLang = interaction.options.getString('lang');
        const userId = interaction.user.id;

        try {
            const [prefs] = await UserPrefs.findOrCreate({ where: { userId } });
            prefs.language = selectedLang;
            let ds = {};
            try {
                ds = prefs.dashboardSettings ? JSON.parse(prefs.dashboardSettings) : {};
                if (!ds || typeof ds !== 'object') ds = {};
            } catch (_) { ds = {}; }
            ds.inAppLanguage = selectedLang;
            prefs.dashboardSettings = JSON.stringify(ds);
            await prefs.save();

            const settings = interaction.guild ? await GuildSettings.findOne({ where: { guildId: interaction.guild.id } }).catch(() => null) : null;
            const lang = I18n.getLanguage(settings, prefs, interaction);
            interaction._forcedNoraLang = lang;
            interaction.noraLang = lang;

            return replySmart(interaction, {
                tone: 'success',
                header: 'Nora Global • 11 Languages',
                title: I18n.t(selectedLang, 'lang_saved_title'),
                summary: `${I18n.t(selectedLang, 'lang_saved_desc')}\n\n*"${SIGNATURE_QUOTES.global}"*`,
                nextSteps: 'All 72 commands, image cards, and your dashboard preferences now speak your chosen language.',
                quoteKey: 'global',
                ephemeral: true
            });
        } catch (err) {
            console.error('[Language Command Error]:', err);
            return replySmart(interaction, {
                tone: 'error',
                header: 'Language Update Failed',
                title: 'Could Not Save Language Preference',
                summary: 'An unexpected database error occurred while updating your language profile.',
                ephemeral: true
            });
        }
    }
};
