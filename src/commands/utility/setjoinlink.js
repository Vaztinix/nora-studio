const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const UserPrefs = require('../../database/models/UserPrefs');
const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
const { replySmart, SIGNATURE_QUOTES } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('setjoinlink')
        .setDescription('Save, update, or clear your Roblox experience invite link for others to join you.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true)
        .addStringOption(option => 
            option.setName('link')
                .setDescription('The Roblox share URL or code (or "clear" to remove)')
                .setRequired(true)
        ),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true }).catch(() => {});
        const link = interaction.options.getString('link').trim();
        const userId = interaction.user.id;

        try {
            let [prefs] = await UserPrefs.findOrCreate({ where: { userId } });

            if (!link || link.toLowerCase() === 'clear' || link.toLowerCase() === 'remove') {
                await prefs.update({ joinLink: null });
                return replySmart(interaction, {
                    tone: 'info',
                    header: 'Roblox Profile Link',
                    title: 'Join Link Cleared',
                    summary: 'Removed your Roblox experience link from your Nora card.',
                    quoteKey: 'privacy',
                    ephemeral: true
                });
            }

            const valid = /roblox\.com\/share\?code=|roblox:\/\/experiences\/start|roblox\.com\/games\//i.test(link);
            if (!valid) {
                return replySmart(interaction, {
                    tone: 'warning',
                    header: 'URL Validation',
                    title: 'Unrecognized Roblox Link',
                    summary: 'Provide a valid Roblox Share URL, Experience URL, or `roblox://` deep link — or type `clear`.',
                    details: [
                        '• `https://www.roblox.com/share?code=...`',
                        '• `https://www.roblox.com/games/12345/...`',
                        '• `roblox://experiences/start?placeId=...`'
                    ],
                    ephemeral: true
                });
            }

            await prefs.update({ joinLink: link });

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setLabel('Test Link').setURL(link.startsWith('http') ? link : 'https://www.roblox.com').setStyle(ButtonStyle.Link)
            );

            const v2 = buildEmbedV2Container({
                color: COLORS.SUCCESS,
                title: 'Roblox Join Link Saved',
                description: 'When members view your profile via `/mycard`, a quick **Join Game** button will be shown.',
                fields: [
                    { name: 'Saved Link', value: `\`${link.length > 80 ? link.substring(0, 77) + '...' : link}\``, inline: false }
                ],
                footer: { text: `Roblox Integration • ${SIGNATURE_QUOTES.home}` }
            }, [row]);

            return interaction.editReply({ components: v2.components, flags: v2.flags });
        } catch (e) {
            console.error('setjoinlink error', e);
            return replySmart(interaction, { tone: 'error', header: 'Roblox Profile Link', title: 'Save Failed', summary: 'Could not save your join link right now.', ephemeral: true });
        }
    }
};
