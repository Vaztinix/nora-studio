const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { replySmart, preflightDiagnostics } = require('../../utils/commandUX');
const { logServerAction } = require('../../utils/actionLogger');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('lock')
        .setDescription('Temporarily lock a text or voice channel for standard members.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .setDMPermission(false)
        .addChannelOption(opt =>
            opt.setName('target')
                .setDescription('Channel to lock (default: current channel)')
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.PublicThread, ChannelType.PrivateThread)
                .setRequired(false)
        )
        .addStringOption(opt => opt.setName('reason').setDescription('Reason for locking').setRequired(false)),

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
                SendMessages: false,
                SendMessagesInThreads: false,
                CreatePublicThreads: false,
                CreatePrivateThreads: false
            };
            if (targetChannel.type === ChannelType.GuildVoice) overwrites.Connect = false;

            await targetChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, overwrites, {
                reason: `Locked by ${interaction.user.tag}: ${reason}`
            });

            await logServerAction({
                guildId: interaction.guild.id,
                userId: interaction.user.id,
                username: interaction.user.tag,
                userAvatar: interaction.user.displayAvatarURL(),
                action: 'LOCK_CHANNEL',
                details: `Locked #${targetChannel.name} (${targetChannel.id}). Reason: ${reason}`
            }).catch(() => {});

            return replySmart(interaction, {
                tone: 'warning',
                header: 'Channel Lockdown',
                title: `Locked #${targetChannel.name}`,
                summary: `<#${targetChannel.id}> is now restricted for \`@everyone\` until unlocked.`,
                details: [`Reason: ${reason}`],
                nextSteps: 'Run `/unlock` anytime to restore normal member messaging.',
                quoteKey: 'privacy',
                ephemeral: true
            });
        } catch (error) {
            console.error('[Lock Command Error]:', error);
            return replySmart(interaction, {
                tone: 'error',
                header: 'Lock Check',
                title: 'Could Not Modify Channel Overwrites',
                summary: 'Ensure Nora has **Manage Channels** on this channel and sits above existing role overwrites.',
                ephemeral: true
            });
        }
    }
};
