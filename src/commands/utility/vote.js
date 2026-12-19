const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const voteReminderManager = require('../../utils/voteReminderManager');
const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
const { replySmart, SIGNATURE_QUOTES } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    data: new SlashCommandBuilder()
        .setName('vote')
        .setDescription('Support Nora on Top.gg and receive voter perks with automatic 12-hour DM reminders.')
        .addBooleanOption(option =>
            option.setName('test_reminder')
                .setDescription('Simulate an immediate vote reminder test DM')
                .setRequired(false)
        )
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true),

    async execute(interaction) {
        const botName = interaction.client.user.username || 'Nora';
        const targetBotId = interaction.client.user.id || '740998573237825536';
        const isTest = interaction.options.getBoolean('test_reminder');

        if (isTest) {
            await interaction.deferReply({ ephemeral: true });
            // Schedule an immediate test reminder for 2 seconds from now
            await voteReminderManager.recordVote(
                interaction.user.id,
                targetBotId,
                botName,
                interaction.guildId,
                0.0005 // ~2 seconds
            );
            setTimeout(() => {
                voteReminderManager.checkAndSendReminders(interaction.client).catch(() => {});
            }, 2500);

            return replySmart(interaction, {
                tone: 'success',
                header: 'Vote Reminder',
                title: 'Test DM Scheduled',
                summary: `Check your DMs in ~3 seconds for a sample reminder for **${botName}**.`,
                ephemeral: true
            });
        }

        const cooldown = await voteReminderManager.getVoteCooldown(interaction.user.id, targetBotId);
        const statusBlock = !cooldown.canVote
            ? `⏳ **Next Vote Available:** <t:${Math.floor(cooldown.remindAt.getTime() / 1000)}:R>\n🔔 **Auto DM Alert:** Nora will DM you when your 12-hour timer resets.`
            : `✨ **Ready to Vote Now!** Earn **150–300+ XP** across participating servers & automatic 12-hour DM reminders.`;

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setLabel(`Vote for ${botName}`).setURL(`https://top.gg/bot/${targetBotId}/vote`).setStyle(ButtonStyle.Link).setEmoji('🗳️'),
            new ButtonBuilder().setLabel('Website').setURL('https://vaztinix.dev').setStyle(ButtonStyle.Link),
            new ButtonBuilder().setLabel('Support').setURL('https://discord.gg/m9WPYV287q').setStyle(ButtonStyle.Link)
        );

        const v2 = buildEmbedV2Container({
            color: COLORS.ERROR,
            title: `Vote for ${botName} on Top.gg`,
            description: `Support helps communities discover Nora without bloated ads or paywalls.\n\n${statusBlock}`,
            footer: { text: `Top.gg Integration • ${SIGNATURE_QUOTES.worth}` }
        }, [row]);

        await interaction.reply({ components: v2.components, flags: v2.flags });
    }
};
