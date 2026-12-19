const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { buildEmbedV2Container } = require('../../utils/embeds');
const { replySmart, SIGNATURE_QUOTES } = require('../../utils/commandUX');

const APP_OWNER_ID = '1214048435632603137';

module.exports = {
    category: 'owner',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('sitebroadcast')
        .setDescription('Broadcast a custom site alert to all web users and push subscribers (Owner Only)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .setDMPermission(true)
        .addStringOption(opt =>
            opt.setName('message')
                .setDescription('The alert message content to broadcast to all dashboard users')
                .setRequired(true))
        .addStringOption(opt =>
            opt.setName('title')
                .setDescription('Custom title for the site alert / push notification (default: 📢 Nora Announcement)')
                .setRequired(false))
        .addStringOption(opt =>
            opt.setName('type')
                .setDescription('Alert style category')
                .setRequired(false)
                .addChoices(
                    { name: '📢 Announcement', value: 'announcement' },
                    { name: 'ℹ️ Information', value: 'info' },
                    { name: '⚠️ Warning', value: 'warning' },
                    { name: '✅ Success / Feature', value: 'success' }
                )),

    async execute(interaction) {
        if (interaction.user.id !== APP_OWNER_ID) {
            const { handleError } = require('../../utils/embeds');
            return handleError(interaction, 'Unauthorized Access', 'This system broadcast control is physically restricted to **Vaztinix** (`1214048435632603137`).');
        }

        await interaction.deferReply({ ephemeral: true });

        const message = interaction.options.getString('message');
        const title = interaction.options.getString('title') || '📢 Nora Site Announcement';
        const type = interaction.options.getString('type') || 'announcement';

        try {
            const { broadcastSiteAlert } = require('../../utils/pushManager');
            const { alertRecord, sentPushCount } = await broadcastSiteAlert(title, message, type, interaction.user.id);

            const v2 = buildEmbedV2Container({
                color: 0x2DD4BF,
                title: 'Site Broadcast Published',
                description: 'Alert dispatched cleanly to web workspace visitors and Web Push subscribers.',
                fields: [
                    { name: 'Alert & Type', value: `\`${title}\` (${type})`, inline: true },
                    { name: 'Web Push Delivered', value: `**${sentPushCount}** device(s)`, inline: true },
                    { name: 'Content', value: `"${message}"`, inline: false }
                ],
                footer: { text: `ALERT-${alertRecord.id} • ${SIGNATURE_QUOTES.home}` }
            });
            return await interaction.editReply({ components: v2.components, flags: v2.flags });
        } catch (err) {
            console.error('[SiteBroadcast Command Error]:', err);
            return replySmart(interaction, { tone: 'error', header: 'Broadcast Error', title: 'Dispatch Failed', summary: err.message, ephemeral: true });
        }
    }
};
