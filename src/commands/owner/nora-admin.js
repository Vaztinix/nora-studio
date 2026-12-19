const { SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const { exportData } = require('../../utils/persistence');
const { buildEmbedV2Container } = require('../../utils/embeds');
const { replySmart, SIGNATURE_QUOTES } = require('../../utils/commandUX');

module.exports = {
    category: 'owner',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('nora-admin')
        .setDescription('Nora Systems Control Unit (Owner Only)')
        .setDefaultMemberPermissions(0)
        .setDMPermission(true)
        .addSubcommand(sub =>
            sub.setName('backup')
                .setDescription('Generate a physical JSON export of all system leveling and configuration data.')
        )
        .addSubcommand(sub =>
            sub.setName('broadcast')
                .setDescription('Broadcast a custom site alert message to all dashboard users (Owner only)')
                .addStringOption(opt =>
                    opt.setName('message')
                        .setDescription('The alert message content to broadcast to all site users')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('title')
                        .setDescription('Custom title for the site alert / push notification')
                        .setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('setname')
                .setDescription('Update Nora\'s Discord Username to a custom or cool font name (Owner only)')
                .addStringOption(opt =>
                    opt.setName('name')
                        .setDescription('The new name / cool font for Nora (e.g. 𝗡𝗼𝗿𝗮 ✦)')
                        .setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('statusflag')
                .setDescription('Publish a status incident flag on vaztinix.dev/status (Owner only)')
                .addStringOption(opt =>
                    opt.setName('title')
                        .setDescription('Incident summary title')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('message')
                        .setDescription('Detailed operational note')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('severity')
                        .setDescription('Severity level')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Info / Note', value: 'info' },
                            { name: 'Degraded Performance', value: 'degraded' },
                            { name: 'Service Outage', value: 'outage' },
                            { name: 'Scheduled Maintenance', value: 'maintenance' }
                        ))
        ),

    async execute(interaction) {
        if (interaction.guild) {
            return await interaction.reply({ content: '⛔ This control command can only be executed in private Direct Messages with Nora.', ephemeral: true });
        }
        const APP_OWNER_ID = '1214048435632603137';
        if (interaction.user.id !== APP_OWNER_ID) {
            const { handleError } = require('../../utils/embeds');
            return handleError(interaction, 'Unauthorized Access', 'This system is physically locked to **Vaztinix**. The event has been logged.');
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'backup') {
            await interaction.deferReply({ ephemeral: true });

            const startTime = Date.now();
            console.log(`[Backup System] Initiating physical data export requested by ${interaction.user.tag} (${interaction.user.id})...`);

            const data = await exportData();
            if (!data) {
                console.error('[Backup System] Export Fault: Data manifest could not be generated.');
                return interaction.editReply({ content: 'System Export Fault: I could not generate the backup manifest.' });
            }

            const buffer = Buffer.from(JSON.stringify(data, null, 2));
            const attachment = new AttachmentBuilder(buffer, { name: `nora_backup_${new Date().toISOString().split('T')[0]}.json` });
            
            const execTime = Date.now() - startTime;
            const fileSizeKB = (buffer.length / 1024).toFixed(2);
            
            const userLevelsCount = data.data.userLevels?.length || 0;
            const guildSettingsCount = data.data.guildSettings?.length || 0;

            console.log(`[Backup System] Export Success ✅`);
            console.log(`┣ Size: ${fileSizeKB} KB`);
            console.log(`┣ Profiles: ${userLevelsCount}`);
            console.log(`┣ Environments: ${guildSettingsCount}`);
            console.log(`┗ Time: ${execTime}ms`);

            const v2 = buildEmbedV2Container({
                color: 0x38BDF8,
                title: 'System Data Export Complete',
                description: 'Full leveling and server configuration manifest generated safely.',
                fields: [
                    { name: 'Exported Records', value: `Profiles: **${userLevelsCount}** • Guilds: **${guildSettingsCount}**`, inline: true },
                    { name: 'Package Metrics', value: `${fileSizeKB} KB • ${execTime}ms • \`${data.version}\``, inline: true }
                ],
                footer: { text: `Executed by ${interaction.user.tag} • ${SIGNATURE_QUOTES.privacy}` }
            });
            await interaction.editReply({ components: v2.components, flags: v2.flags, files: [attachment] });
        } else if (subcommand === 'broadcast') {
            await interaction.deferReply({ ephemeral: true });
            const message = interaction.options.getString('message');
            const title = interaction.options.getString('title') || '📢 Nora Site Announcement';
            const { broadcastSiteAlert } = require('../../utils/pushManager');
            const { sentPushCount } = await broadcastSiteAlert(title, message, 'announcement', interaction.user.id);

            const v2 = buildEmbedV2Container({
                color: 0xA78BFA,
                title: 'Site Broadcast Published',
                description: 'Published to active workspace visitors and Web Push subscribers.',
                fields: [
                    { name: 'Title & Deliveries', value: `\`${title}\` • **${sentPushCount}** device(s)`, inline: false },
                    { name: 'Message', value: `"${message}"`, inline: false }
                ],
                footer: { text: SIGNATURE_QUOTES.home }
            });
            await interaction.editReply({ components: v2.components, flags: v2.flags });
        } else if (subcommand === 'setname') {
            await interaction.deferReply({ ephemeral: true });
            const newName = interaction.options.getString('name');
            const { Routes } = require('discord.js');
            try {
                await interaction.client.rest.patch(Routes.user(), { body: { global_name: newName } });
                return replySmart(interaction, {
                    tone: 'success',
                    header: 'Identity Update',
                    title: 'Bot Display Name Updated',
                    summary: `Global Display Name is now \`${newName}\`.`,
                    quoteKey: 'beyond',
                    ephemeral: true
                });
            } catch (err) {
                return replySmart(interaction, { tone: 'error', header: 'Identity Update', title: 'Update Failed', summary: err.message, ephemeral: true });
            }
        } else if (subcommand === 'statusflag') {
            await interaction.deferReply({ ephemeral: true });
            const title = interaction.options.getString('title');
            const message = interaction.options.getString('message');
            const severity = interaction.options.getString('severity');
            const StatusFlag = require('../../database/models/StatusFlag');
            const flag = await StatusFlag.create({
                title, message, severity, shardId: 0, author: `${interaction.user.username} (Owner)`, isResolved: false
            });
            const v2 = buildEmbedV2Container({
                color: 0x38BDF8,
                title: 'Status Flag Published',
                description: `Published operational note to [vaztinix.dev/status](https://vaztinix.dev/status).`,
                fields: [
                    { name: 'Flag & Severity', value: `\`#${flag.id}\` • \`${severity.toUpperCase()}\``, inline: false },
                    { name: title, value: message, inline: false }
                ],
                footer: { text: SIGNATURE_QUOTES.privacy }
            });
            await interaction.editReply({ components: v2.components, flags: v2.flags });
        }
    },
};
