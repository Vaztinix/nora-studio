const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
const { replySmart, preflightDiagnostics, sendWarmModDM, SIGNATURE_QUOTES } = require('../../utils/commandUX');
const Case = require('../../database/models/Case');
const GuildSettings = require('../../database/models/GuildSettings');

module.exports = {
    category: 'moderation',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('mute')
        .setDescription('Time out a member safely with duration formatting, DM notice, and audit case.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .setDMPermission(false)
        .addUserOption(opt => opt.setName('target').setDescription('The member to time out').setRequired(true))
        .addIntegerOption(opt => opt.setName('duration').setDescription('Duration in minutes (1 to 40,320 / 28 days)').setRequired(true).setMinValue(1).setMaxValue(40320))
        .addStringOption(opt => opt.setName('reason').setDescription('Clear reason for the timeout').setRequired(false)),

    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const duration = interaction.options.getInteger('duration');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        if (target.id === interaction.user.id || target.id === interaction.client.user.id) {
            return replySmart(interaction, { tone: 'warning', header: 'Safety Check', title: 'Invalid Target', summary: 'You cannot time out yourself or Nora.', ephemeral: true });
        }
        if (target.id === interaction.guild.ownerId && interaction.user.id !== interaction.guild.ownerId) {
            return replySmart(interaction, { tone: 'error', header: 'Owner Immunity', title: 'Action Blocked', summary: 'The community owner cannot be timed out.', ephemeral: true });
        }
        if (!duration || duration <= 0 || duration > 40320) {
            return replySmart(interaction, { tone: 'warning', header: 'Invalid Duration', title: 'Check Duration Range', summary: 'Duration must be between `1` and `40,320` minutes (28 days max).', ephemeral: true });
        }

        const member = await interaction.guild.members.fetch(target.id).catch(() => null);
        if (!member) {
            return replySmart(interaction, { tone: 'info', header: 'Member Lookup', title: 'Member Not Found', summary: `<@${target.id}> is not currently in this community.`, ephemeral: true });
        }
        if (member.isCommunicationDisabled()) {
            return replySmart(interaction, { tone: 'info', header: 'Already Active', title: 'Member Already Timed Out', summary: `<@${target.id}> already has an active timeout.`, ephemeral: true });
        }
        if (interaction.member.roles.highest.position <= member.roles.highest.position && interaction.guild.ownerId !== interaction.user.id) {
            return replySmart(interaction, { tone: 'warning', header: 'Hierarchy Check', title: 'Target Role Equal or Higher', summary: `<@${target.id}> holds a role equal to or higher than yours.`, ephemeral: true });
        }

        const check = await preflightDiagnostics(interaction, {
            requireGuild: true,
            botPermissions: [{ flag: PermissionFlagsBits.ModerateMembers, label: 'Moderate Members (Timeout)' }],
            targetMember: member
        });
        if (!check.ok) return;

        await interaction.deferReply({ ephemeral: true }).catch(() => {});
        const settings = await GuildSettings.findOne({ where: { guildId: interaction.guild.id } }).catch(() => null);

        let durationDisplay = `${duration} minute(s)`;
        if (duration >= 1440) durationDisplay = `${(duration / 1440).toFixed(1)} day(s)`;
        else if (duration >= 60) durationDisplay = `${(duration / 60).toFixed(1)} hour(s)`;

        if (!settings || settings.sendModDms !== false) {
            await sendWarmModDM(target, interaction.guild, {
                actionTitle: `Timed Out in ${interaction.guild.name}`,
                reason,
                duration: durationDisplay,
                color: COLORS.WARNING
            });
        }

        try {
            await member.timeout(duration * 60 * 1000, `${reason} (Moderator: ${interaction.user.tag})`);
            const caseRecord = await Case.create({
                guildId: interaction.guild.id,
                userId: target.id,
                moderatorId: interaction.user.id,
                type: 'MUTE',
                reason,
                status: 'active',
                duration: duration * 60 * 1000
            });

            const modLogId = settings?.modLogChannelId || settings?.loggingChannelId;
            if (modLogId) {
                const logChannel = interaction.guild.channels.cache.get(modLogId);
                if (logChannel) {
                    const logV2 = buildEmbedV2Container({
                        color: COLORS.WARNING,
                        title: `Member Timed Out • Case #${caseRecord.id}`,
                        fields: [
                            { name: 'Member', value: `${target.tag} (\`${target.id}\`)`, inline: true },
                            { name: 'Moderator', value: `${interaction.user.tag}`, inline: true },
                            { name: 'Duration', value: durationDisplay, inline: true },
                            { name: 'Reason', value: reason }
                        ],
                        footer: { text: SIGNATURE_QUOTES.privacy }
                    });
                    await logChannel.send({ components: logV2.components, flags: logV2.flags }).catch(() => {});
                }
            }

            return replySmart(interaction, {
                tone: 'success',
                header: 'Timeout Active',
                title: `Timed Out ${target.username}`,
                summary: `<@${target.id}> has been placed in timeout for **${durationDisplay}**.`,
                details: [`Audit Case: **#${caseRecord.id}**`, `Reason: ${reason}`],
                quoteKey: 'privacy',
                ephemeral: true
            });
        } catch (error) {
            console.error('[Mute Command Error]:', error);
            return replySmart(interaction, {
                tone: 'error',
                header: 'Execution Error',
                title: 'Timeout Could Not Complete',
                summary: 'Please verify **Moderate Members** permission and role hierarchy.',
                ephemeral: true
            });
        }
    }
};
