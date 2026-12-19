const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const afkManager = require('../../utils/afkManager');
const { replySmart, preflightDiagnostics } = require('../../utils/commandUX');

module.exports = {
    category: 'moderation',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('afkclear')
        .setDescription('Clear the AFK status of a server member.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addUserOption(opt =>
            opt.setName('user')
                .setDescription('The member whose AFK status you want to clear')
                .setRequired(true)),

    async execute(interaction) {
        const check = await preflightDiagnostics(interaction, {
            requireGuild: true,
            userPermissions: [{ flag: PermissionFlagsBits.ManageMessages, label: 'Manage Messages' }]
        });
        if (!check.ok) return;

        const targetUser = interaction.options.getUser('user');
        const afkData = afkManager.getAfk(interaction.guild.id, targetUser.id);

        if (!afkData) {
            return replySmart(interaction, {
                tone: 'info',
                header: 'AFK Check',
                title: 'Already Active',
                summary: `<@${targetUser.id}> does not have an active AFK status right now.`,
                ephemeral: true
            });
        }

        await afkManager.clearUserAfk(interaction.guild, targetUser.id, {
            reason: `AFK cleared by staff: ${interaction.user.tag}`
        });

        return replySmart(interaction, {
            tone: 'success',
            header: 'Member Status',
            title: 'AFK Status Cleared',
            summary: `Removed the AFK notice for <@${targetUser.id}>.`,
            details: [`Cleared by: ${interaction.user.tag}`],
            quoteKey: 'home',
            ephemeral: true
        });
    }
};
