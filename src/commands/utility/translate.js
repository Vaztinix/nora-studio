const { SlashCommandBuilder } = require('discord.js');
const axios = require('axios');
const { replySmart, SIGNATURE_QUOTES } = require('../../utils/commandUX');

const LANG_NAMES = {
    en: 'English', es: 'Spanish', fr: 'French', de: 'German',
    ja: 'Japanese', zh: 'Chinese', ru: 'Russian', it: 'Italian',
    pt: 'Portuguese', ar: 'Arabic', ko: 'Korean', hi: 'Hindi',
    nl: 'Dutch', tr: 'Turkish', pl: 'Polish', vi: 'Vietnamese'
};

module.exports = {
    category: 'utility',
    data: new SlashCommandBuilder()
        .setName('translate')
        .setDescription('Translate messages cleanly across global languages in volatile memory.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true)
        .addStringOption(opt => opt.setName('text').setDescription('Source text to translate').setRequired(true))
        .addStringOption(opt =>
            opt.setName('language')
                .setDescription('Target language')
                .setRequired(true)
                .addChoices(
                    { name: 'English', value: 'en' }, { name: 'Spanish', value: 'es' },
                    { name: 'French', value: 'fr' }, { name: 'German', value: 'de' },
                    { name: 'Japanese', value: 'ja' }, { name: 'Chinese', value: 'zh' },
                    { name: 'Russian', value: 'ru' }, { name: 'Italian', value: 'it' },
                    { name: 'Portuguese', value: 'pt' }, { name: 'Arabic', value: 'ar' },
                    { name: 'Korean', value: 'ko' }, { name: 'Hindi', value: 'hi' },
                    { name: 'Dutch', value: 'nl' }, { name: 'Turkish', value: 'tr' },
                    { name: 'Polish', value: 'pl' }, { name: 'Vietnamese', value: 'vi' }
                )
        ),

    async execute(interaction) {
        await interaction.deferReply().catch(() => {});
        const text = interaction.options.getString('text');
        const targetLang = interaction.options.getString('language');

        try {
            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
            const response = await axios.get(url, { timeout: 8000 });
            if (!response.data || !response.data[0]) throw new Error('Invalid translation response.');

            const translatedText = response.data[0].map(x => x[0]).join('');
            const detectedCode = (response.data[2] || 'auto').toLowerCase();
            const sourceName = LANG_NAMES[detectedCode] || detectedCode.toUpperCase();
            const targetName = LANG_NAMES[targetLang] || targetLang.toUpperCase();

            return replySmart(interaction, {
                tone: 'info',
                header: `Translation • ${sourceName} -> ${targetName}`,
                title: targetName,
                summary: translatedText.length > 1000 ? translatedText.slice(0, 997) + '...' : translatedText,
                details: [
                    `Original (${sourceName}): ${text.length > 180 ? text.slice(0, 177) + '...' : text}`,
                    `*"${SIGNATURE_QUOTES.global}"*`
                ],
                quoteKey: 'privacy',
                ephemeral: false
            });
        } catch (error) {
            console.error('[Translate Command Error]:', error);
            return replySmart(interaction, {
                tone: 'error',
                header: 'Translation Unavailable',
                title: 'Could Not Translate Text Right Now',
                summary: 'The translation service timed out momentarily. Please try again in a second.',
                ephemeral: true
            });
        }
    }
};
