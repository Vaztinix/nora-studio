const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
const { replySmart, preflightDiagnostics, sendWarmModDM, SIGNATURE_QUOTES } = require('../../utils/commandUX');
const Case = require('../../database/models/Case');
const GuildSettings = require('../../database/models/GuildSettings');

module.exports = {
    category: 'moderation',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Ban a member safely with transparent DM notice, optional purge, and audit case.')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .setDMPermission(false)
        .addUserOption(option => option.setName('target').setDescription('Member or user ID to ban').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('Clear reason shown in audit log & notice').setRequired(false))
        .addIntegerOption(option =>
            option.setName('delete_messages')
                .setDescription('Purge recent messages from this member')
                .setRequired(false)
                .addChoices(
                    { name: 'None (Keep all messages)', value: 0 },
                    { name: 'Previous 1 Hour', value: 3600 },
                    { name: 'Previous 6 Hours', value: 21600 },
                    { name: 'Previous 12 Hours', value: 43200 },
                    { name: 'Previous 24 Hours', value: 86400 },
                    { name: 'Previous 7 Days', value: 604800 }
                )
        ),

    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const deleteSeconds = interaction.options.getInteger('delete_messages') || 0;

        if (target.id === interaction.user.id || target.id === interaction.client.user.id) {
            return replySmart(interaction, {
                tone: 'warning',
                header: 'Safety Check',
                title: 'Invalid Ban Target',
                summary: target.id === interaction.user.id ? 'You cannot ban yourself.' : 'Nora cannot ban herself.',
                ephemeral: true
            });
        }
        if (target.id === interaction.guild.ownerId && interaction.user.id !== interaction.guild.ownerId) {
            return replySmart(interaction, {
                tone: 'error',
                header: 'Owner Immunity',
                title: 'Action Blocked',
                summary: 'The community owner cannot be banned or modified.',
                ephemeral: true
            });
        }

        const member = await interaction.guild.members.fetch(target.id).catch(() => null);
        if (member && interaction.member.roles.highest.position <= member.roles.highest.position && interaction.guild.ownerId !== interaction.user.id) {
            return replySmart(interaction, {
                tone: 'warning',
                header: 'Hierarchy Check',
                title: 'Target Role Equal or Higher',
                summary: `<@${target.id}> holds a role equal to or higher than your highest role.`,
                ephemeral: true
            });
        }

        const check = await preflightDiagnostics(interaction, {
            requireGuild: true,
            botPermissions: [{ flag: PermissionFlagsBits.BanMembers, label: 'Ban Members' }],
            targetMember: member
        });
        if (!check.ok) return;

        await interaction.deferReply({ ephemeral: true }).catch(() => {});
        const settings = await GuildSettings.findOne({ where: { guildId: interaction.guild.id } }).catch(() => null);

        if (!settings || settings.sendModDms !== false) {
            await sendWarmModDM(target, interaction.guild, {
                actionTitle: `Banned from ${interaction.guild.name}`,
                reason,
                color: COLORS.ERROR
            });
        }

        try {
            await interaction.guild.bans.create(target.id, {
                reason: `${reason} (Moderator: ${interaction.user.tag})`,
                deleteMessageSeconds: deleteSeconds
            });

            const caseRecord = await Case.create({
                guildId: interaction.guild.id,
                userId: target.id,
                moderatorId: interaction.user.id,
                type: 'BAN',
                reason,
                status: 'active'
            });

            const modLogId = settings?.modLogChannelId || settings?.loggingChannelId;
            if (modLogId) {
                const logChannel = interaction.guild.channels.cache.get(modLogId);
                if (logChannel) {
                    const logV2 = buildEmbedV2Container({
                        color: COLORS.ERROR,
                        title: `Member Banned • Case #${caseRecord.id}`,
                        fields: [
                            { name: 'Member', value: `${target.tag} (\`${target.id}\`)`, inline: true },
                            { name: 'Moderator', value: `${interaction.user.tag}`, inline: true },
                            { name: 'Message Purge', value: deleteSeconds > 0 ? `${deleteSeconds / 3600}h` : 'None', inline: true },
                            { name: 'Reason', value: reason }
                        ],
                        footer: { text: SIGNATURE_QUOTES.privacy }
                    });
                    await logChannel.send({ components: logV2.components, flags: logV2.flags }).catch(() => {});
                }
            }

            return replySmart(interaction, {
                tone: 'success',
                header: 'Moderation Executed',
                title: `Banned ${target.username}`,
                summary: `<@${target.id}> has been banned from **${interaction.guild.name}**.`,
                details: [
                    `Audit Case: **#${caseRecord.id}**`,
                    `Reason: ${reason}`,
                    deleteSeconds > 0 ? `Deleted recent messages: **${deleteSeconds / 3600}h**` : 'Message history kept'
                ],
                quoteKey: 'privacy',
                ephemeral: true
            });
        } catch (error) {
            console.error('[Ban Command Error]:', error);
            return replySmart(interaction, {
                tone: 'error',
                header: 'Execution Error',
                title: 'Ban Could Not Complete',
                summary: 'Discord rejected the ban request—verify role hierarchy and Ban Members permission.',
                ephemeral: true
            });
        }
    }
};
