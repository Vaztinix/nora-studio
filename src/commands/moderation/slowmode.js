const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { replySmart, preflightDiagnostics } = require('../../utils/commandUX');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('slowmode')
        .setDescription('Set or clear message cooldown interval on a channel.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .setDMPermission(false)
        .addIntegerOption(opt => opt.setName('duration').setDescription('Cooldown in seconds (0 disables slowmode)').setRequired(true).setMinValue(0).setMaxValue(21600))
        .addChannelOption(opt => opt.setName('channel').setDescription('Channel to adjust (default: current channel)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(false)),

    async execute(interaction) {
        const duration = interaction.options.getInteger('duration');
        const targetChannel = interaction.options.getChannel('channel') || interaction.channel;

        const check = await preflightDiagnostics(interaction, {
            requireGuild: true,
            botPermissions: [{ flag: PermissionFlagsBits.ManageChannels, label: 'Manage Channels' }]
        });
        if (!check.ok) return;

        if (!targetChannel?.isTextBased?.()) {
            return replySmart(interaction, { tone: 'warning', header: 'Channel Check', title: 'Text Channel Required', summary: 'Slowmode applies only to text or announcement channels.', ephemeral: true });
        }

        await interaction.deferReply({ ephemeral: true }).catch(() => {});
        try {
            await targetChannel.setRateLimitPerUser(duration, `Requested by ${interaction.user.tag}`);
            return replySmart(interaction, {
                tone: 'success',
                header: 'Channel Pacing Updated',
                title: duration === 0 ? `Slowmode Disabled in #${targetChannel.name}` : `Slowmode Set to ${duration}s`,
                summary: duration === 0
                    ? `<#${targetChannel.id}> no longer has a message cooldown.`
                    : `<#${targetChannel.id}> now paces messages at **${duration} seconds** per post.`,
                nextSteps: 'Want automatic flood protection? Enable Velocity Slowmode inside `/setup adaptiveslowmode`.',
                quoteKey: 'home',
                ephemeral: true
            });
        } catch (error) {
            console.error('[Slowmode Command Error]:', error);
            return replySmart(interaction, { tone: 'error', header: 'Update Failed', title: 'Could Not Update Slowmode', summary: 'Verify channel permissions and try again.', ephemeral: true });
        }
    }
};
