const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
const { replySmart, preflightDiagnostics, sendWarmModDM, SIGNATURE_QUOTES } = require('../../utils/commandUX');
const Case = require('../../database/models/Case');
const GuildSettings = require('../../database/models/GuildSettings');

module.exports = {
    category: 'moderation',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Remove a member cleanly with audit case logging and optional DM notice.')
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
        .setDMPermission(false)
        .addUserOption(option => option.setName('target').setDescription('The member to kick').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('Clear reason for the removal')),

    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason') ?? 'No reason provided';

        if (target.id === interaction.user.id || target.id === interaction.client.user.id) {
            return replySmart(interaction, {
                tone: 'warning',
                header: 'Safety Check',
                title: 'Invalid Target',
                summary: 'You cannot kick yourself or Nora.',
                ephemeral: true
            });
        }

        const member = await interaction.guild.members.fetch(target.id).catch(() => null);
        if (!member) {
            return replySmart(interaction, {
                tone: 'info',
                header: 'Member Lookup',
                title: 'Not in This Community',
                summary: `<@${target.id}> is not currently a member of **${interaction.guild.name}**.`,
                ephemeral: true
            });
        }
        if (target.id === interaction.guild.ownerId && interaction.user.id !== interaction.guild.ownerId) {
            return replySmart(interaction, {
                tone: 'error',
                header: 'Owner Immunity',
                title: 'Action Blocked',
                summary: 'The community owner cannot be kicked.',
                ephemeral: true
            });
        }
        if (interaction.member.roles.highest.position <= member.roles.highest.position && interaction.guild.ownerId !== interaction.user.id) {
            return replySmart(interaction, {
                tone: 'warning',
                header: 'Hierarchy Check',
                title: 'Target Role Equal or Higher',
                summary: `<@${target.id}> has a role equal to or above your highest role.`,
                ephemeral: true
            });
        }

        const check = await preflightDiagnostics(interaction, {
            requireGuild: true,
            botPermissions: [{ flag: PermissionFlagsBits.KickMembers, label: 'Kick Members' }],
            targetMember: member
        });
        if (!check.ok) return;

        await interaction.deferReply({ ephemeral: true }).catch(() => {});
        const settings = await GuildSettings.findOne({ where: { guildId: interaction.guild.id } }).catch(() => null);
        if (!settings || settings.sendModDms !== false) {
            await sendWarmModDM(target, interaction.guild, {
                actionTitle: `Removed from ${interaction.guild.name}`,
                reason,
                color: COLORS.WARNING
            });
        }

        try {
            await member.kick(`${reason} (Moderator: ${interaction.user.tag})`);
            const caseRecord = await Case.create({
                guildId: interaction.guild.id,
                userId: target.id,
                moderatorId: interaction.user.id,
                type: 'KICK',
                reason,
                status: 'active'
            });

            const modLogId = settings?.modLogChannelId || settings?.loggingChannelId;
            if (modLogId) {
                const logChannel = interaction.guild.channels.cache.get(modLogId);
                if (logChannel) {
                    const logV2 = buildEmbedV2Container({
                        color: COLORS.WARNING,
                        title: `Member Kicked • Case #${caseRecord.id}`,
                        fields: [
                            { name: 'Member', value: `${target.tag} (\`${target.id}\`)`, inline: true },
                            { name: 'Moderator', value: `${interaction.user.tag}`, inline: true },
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
                title: `Kicked ${target.username}`,
                summary: `<@${target.id}> has been removed from **${interaction.guild.name}**.`,
                details: [`Audit Case: **#${caseRecord.id}**`, `Reason: ${reason}`],
                quoteKey: 'privacy',
                ephemeral: true
            });
        } catch (error) {
            console.error('[Kick Command Error]:', error);
            return replySmart(interaction, {
                tone: 'error',
                header: 'Execution Error',
                title: 'Kick Could Not Complete',
                summary: 'Please check Kick Members permission and role position, then try again.',
                ephemeral: true
            });
        }
    }
};
