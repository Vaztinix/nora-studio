const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const { replySmart, preflightDiagnostics, SIGNATURE_QUOTES, PUBLIC_ORIGIN } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    data: new SlashCommandBuilder()
        .setName('invite')
        .setDescription('Generate a custom community invite link or add Nora to another Discord server.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true)
        .addStringOption(opt =>
            opt.setName('type')
                .setDescription('Type of invite link to generate')
                .addChoices(
                    { name: 'Invite Nora to a Community (OAuth2)', value: 'bot' },
                    { name: 'Create Server / Channel Invite Link', value: 'channel' }
                )
                .setRequired(false)
        )
        .addIntegerOption(opt => opt.setName('max_uses').setDescription('Max uses for channel invite (0 for unlimited)').setRequired(false))
        .addStringOption(opt =>
            opt.setName('expiry')
                .setDescription('How long until the channel invite expires')
                .addChoices(
                    { name: '30 Minutes', value: '1800' },
                    { name: '1 Hour', value: '3600' },
                    { name: '6 Hours', value: '21600' },
                    { name: '12 Hours', value: '43200' },
                    { name: '24 Hours', value: '86400' },
                    { name: '7 Days', value: '604800' },
                    { name: 'Permanent (Never Expires)', value: '0' }
                )
                .setRequired(false)
        ),

    async execute(interaction) {
        const { checkAndAwardEgg } = require('../../utils/easterEggSystem');
        checkAndAwardEgg(interaction, 5);

        const type = interaction.options.getString('type') || (interaction.guild ? 'channel' : 'bot');
        const botId = interaction.client.user.id;
        const botInviteUrl = `https://discord.com/oauth2/authorize?client_id=${botId}&permissions=1102464543799&integration_type=0&scope=bot+applications.commands`;

        if (type === 'bot' || !interaction.guild) {
            return replySmart(interaction, {
                tone: 'info',
                header: 'Welcome to Nora Studio',
                title: 'Add Nora to Your Community',
                summary: `*"${SIGNATURE_QUOTES.home}"*\nPrivacy-first moderation, 3D Rank Cards, Voice AI, Roblox Open Cloud, and 11-language parity—free without paywalled safety.`,
                details: [
                    '**Recommended Permissions:** Standard moderation & channel safety (Zero message chat logging).',
                    '**Instant Onboarding:** Run `/setup` or open Community Manager after inviting.'
                ],
                quoteKey: 'worth',
                actions: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setLabel('Add Nora to Community').setURL(botInviteUrl).setStyle(ButtonStyle.Link),
                        new ButtonBuilder().setLabel('Explore Features').setURL(PUBLIC_ORIGIN).setStyle(ButtonStyle.Link)
                    )
                ],
                ephemeral: false
            });
        }

        const check = await preflightDiagnostics(interaction, {
            requireGuild: true,
            botPermissions: [{ flag: PermissionFlagsBits.CreateInstantInvite, label: 'Create Invite' }]
        });
        if (!check.ok) return;

        const maxUses = interaction.options.getInteger('max_uses') || 0;
        const expirySeconds = parseInt(interaction.options.getString('expiry') || '86400', 10);

        try {
            const invite = await interaction.channel.createInvite({
                maxAge: expirySeconds,
                maxUses,
                unique: true,
                reason: `Requested by ${interaction.user.tag}`
            });
            const expiryMap = { '1800': '30 Minutes', '3600': '1 Hour', '21600': '6 Hours', '43200': '12 Hours', '86400': '24 Hours', '604800': '7 Days', '0': 'Permanent' };
            return replySmart(interaction, {
                tone: 'success',
                header: interaction.guild.name,
                title: 'Community Invite Ready',
                summary: `Shareable link for <#${interaction.channel.id}>:\n${invite.url}`,
                details: [
                    `Expiration: **${expiryMap[String(expirySeconds)] || '24 Hours'}**`,
                    `Max Uses: **${maxUses === 0 ? 'Unlimited' : `${maxUses} member(s)`}**`
                ],
                quoteKey: 'home',
                actions: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setLabel('Open Invite').setURL(invite.url).setStyle(ButtonStyle.Link),
                        new ButtonBuilder().setLabel('Community Manager').setURL(`${PUBLIC_ORIGIN}/dashboard`).setStyle(ButtonStyle.Link)
                    )
                ],
                ephemeral: false
            });
        } catch (error) {
            console.error('[Invite Error]:', error);
            return replySmart(interaction, {
                tone: 'error',
                header: 'Invite Creation Check',
                title: 'Could Not Create Channel Invite',
                summary: 'Ensure Nora has **Create Invite** enabled on this specific channel.',
                ephemeral: true
            });
        }
    }
};
