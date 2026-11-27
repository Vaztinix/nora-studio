const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { handleError, handleSuccess, handleCasualNotice } = require('../../utils/embeds');
const Case = require('../../database/models/Case');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('unmute')
        .setDescription("Remove a user's timeout with secure hierarchy checks.")
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setDMPermission(false)
        .addUserOption(option => option.setName('target').setDescription('The user to unmute').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('Reason for the unmute')),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });
        const target = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason') ?? 'No reason provided';

        const member = await interaction.guild.members.fetch(target.id).catch(() => null);

        // 🛡️ Owner Immunity Guard
        if (target.id === interaction.guild.ownerId && interaction.user.id !== interaction.guild.ownerId) {
            return handleError(interaction, 'Owner Security Bypass', 'You cannot physically modify the Server Owner.');
        }

        if (!member) {
            return handleError(interaction, 'User Not Found', 'That user is not in this server.');
        }

        if (!member.isCommunicationDisabled()) {
            return handleCasualNotice(interaction, 'Already Free', `<@${target.id}> isn't timed out right now — they can already talk just fine!`);
        }

        if (interaction.member.roles.highest.position <= member.roles.highest.position && interaction.guild.ownerId !== interaction.user.id) {
            return handleError(interaction, 'Hierarchy Error', `You cannot unmute <@${target.id}> because their highest role is equal to or higher than yours.`);
        }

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
            let responseText = `${target.username} (<@${target.id}>) has been unmuted from ${interaction.guild.name}`;
            if (reason && reason !== 'No reason provided') {
                responseText += ` for: ${reason}`;
            }

            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ content: responseText, embeds: [] });
            } else {
                await interaction.reply({ content: responseText });
            }
        } catch (error) {
            console.error(error);
            await handleError(interaction, 'Execution Error', 'An unexpected error occurred while trying to unmute the user.');
        }
    },
};
