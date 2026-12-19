const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { replySmart, preflightDiagnostics } = require('../../utils/commandUX');
const { logServerAction } = require('../../utils/actionLogger');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('unlock')
        .setDescription('Restore normal messaging or voice access for a locked channel.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .setDMPermission(false)
        .addChannelOption(opt =>
            opt.setName('target')
                .setDescription('Channel to unlock (default: current channel)')
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.PublicThread, ChannelType.PrivateThread)
                .setRequired(false)
        )
        .addStringOption(opt => opt.setName('reason').setDescription('Reason for unlocking').setRequired(false)),

    async execute(interaction) {
        const targetChannel = interaction.options.getChannel('target') || interaction.channel;
        const reason = interaction.options.getString('reason') ?? 'No reason provided';

        const check = await preflightDiagnostics(interaction, {
            requireGuild: true,
            botPermissions: [{ flag: PermissionFlagsBits.ManageChannels, label: 'Manage Channels' }]
        });
        if (!check.ok) return;

        await interaction.deferReply({ ephemeral: true }).catch(() => {});

        try {
            const overwrites = {
                SendMessages: null,
                SendMessagesInThreads: null,
                CreatePublicThreads: null,
                CreatePrivateThreads: null
            };
            if (targetChannel.type === ChannelType.GuildVoice) overwrites.Connect = null;

            await targetChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, overwrites, {
                reason: `Unlocked by ${interaction.user.tag}: ${reason}`
            });

            await logServerAction({
                guildId: interaction.guild.id,
                userId: interaction.user.id,
                username: interaction.user.tag,
                userAvatar: interaction.user.displayAvatarURL(),
                action: 'UNLOCK_CHANNEL',
                details: `Unlocked #${targetChannel.name} (${targetChannel.id}). Reason: ${reason}`
            }).catch(() => {});

            return replySmart(interaction, {
                tone: 'success',
                header: 'Channel Restored',
                title: `Unlocked #${targetChannel.name}`,
                summary: `Members can participate normally in <#${targetChannel.id}> again.`,
                details: [`Reason: ${reason}`],
                quoteKey: 'home',
                ephemeral: true
            });
        } catch (error) {
            console.error('[Unlock Command Error]:', error);
            return replySmart(interaction, {
                tone: 'error',
                header: 'Unlock Check',
                title: 'Could Not Modify Channel Overwrites',
                summary: 'Ensure Nora has **Manage Channels** on this channel and try again.',
                ephemeral: true
            });
        }
    }
};
