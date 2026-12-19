const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { replySmart, preflightDiagnostics } = require('../../utils/commandUX');
const Case = require('../../database/models/Case');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('unmute')
        .setDescription("Restore a timed-out member's ability to chat with clean audit logging.")
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setDMPermission(false)
        .addUserOption(opt => opt.setName('target').setDescription('The member to unmute').setRequired(true))
        .addStringOption(opt => opt.setName('reason').setDescription('Optional note for audit trail')),

    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason') ?? 'No reason provided';

        if (target.id === interaction.guild.ownerId && interaction.user.id !== interaction.guild.ownerId) {
            return replySmart(interaction, { tone: 'error', header: 'Owner Immunity', title: 'Action Blocked', summary: 'The community owner cannot be modified.', ephemeral: true });
        }

        const member = await interaction.guild.members.fetch(target.id).catch(() => null);
        if (!member) {
            return replySmart(interaction, { tone: 'info', header: 'Member Lookup', title: 'Not in This Community', summary: `<@${target.id}> is not currently in this server.`, ephemeral: true });
        }
        if (!member.isCommunicationDisabled()) {
            return replySmart(interaction, { tone: 'info', header: 'All Clear', title: 'No Active Timeout', summary: `<@${target.id}> is already able to talk freely.`, ephemeral: true });
        }
        if (interaction.member.roles.highest.position <= member.roles.highest.position && interaction.guild.ownerId !== interaction.user.id) {
            return replySmart(interaction, { tone: 'warning', header: 'Hierarchy Check', title: 'Role Equal or Higher', summary: `<@${target.id}> holds a role equal to or higher than yours.`, ephemeral: true });
        }

        const check = await preflightDiagnostics(interaction, {
            requireGuild: true,
            botPermissions: [{ flag: PermissionFlagsBits.ModerateMembers, label: 'Moderate Members (Timeout)' }],
            targetMember: member
        });
        if (!check.ok) return;

        await interaction.deferReply({ ephemeral: true }).catch(() => {});
        try {
            await member.timeout(null, reason);
            const caseRecord = await Case.create({
                guildId: interaction.guild.id,
                userId: target.id,
                moderatorId: interaction.user.id,
                type: 'UNMUTE',
                reason,
                status: 'resolved'
            });
            return replySmart(interaction, {
                tone: 'success',
                header: 'Timeout Removed',
                title: `Restored Voice & Chat for ${target.username}`,
                summary: `<@${target.id}> can speak freely in **${interaction.guild.name}** again.`,
                details: [`Audit Case: **#${caseRecord.id}**`, `Reason: ${reason}`],
                quoteKey: 'home',
                ephemeral: true
            });
        } catch (error) {
            console.error('[Unmute Error]:', error);
            return replySmart(interaction, { tone: 'error', header: 'Execution Error', title: 'Could Not Remove Timeout', summary: 'Verify **Moderate Members** permission and role hierarchy.', ephemeral: true });
        }
    }
};
