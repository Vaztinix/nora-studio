const {
    SlashCommandBuilder,
    ChannelType,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const ticketsEngine = require('../../bot/engines/tickets');
const ActiveTicket = require('../../database/models/ActiveTicket');
const settingsCache = require('../../utils/settingsCache');
const { replySmart, preflightDiagnostics, PUBLIC_ORIGIN } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Support ticket launcher panels, topic modal opening, claiming, closing & renaming.')
        .setDMPermission(false)
        .addSubcommand(sub => sub
            .setName('panel')
            .setDescription('Post a clean support ticket panel in a channel.')
            .addChannelOption(o => o.setName('channel').setDescription('Channel for ticket panel').addChannelTypes(ChannelType.GuildText))
            .addStringOption(o => o.setName('title').setDescription('Panel heading (e.g. Need Help?)'))
            .addStringOption(o => o.setName('button_label').setDescription('Launcher button text (e.g. Open a Ticket)'))
            .addRoleOption(o => o.setName('staff_role').setDescription('Support staff role alerted on new tickets')))
        .addSubcommand(sub => sub
            .setName('open')
            .setDescription('Open a private support ticket directly with a topic.')
            .addStringOption(o => o.setName('topic').setDescription('What do you need help with?').setRequired(true)))
        .addSubcommand(sub => sub
            .setName('claim')
            .setDescription('Claim the active ticket in this channel.'))
        .addSubcommand(sub => sub
            .setName('close')
            .setDescription('Close this ticket cleanly with a reason and optional transcript.')
            .addStringOption(o => o.setName('reason').setDescription('Resolution summary'))
            .addBooleanOption(o => o.setName('save_transcript').setDescription('Include readable summary in audit log')))
        .addSubcommand(sub => sub
            .setName('rename')
            .setDescription('Rename the active ticket channel.')
            .addStringOption(o => o.setName('name').setDescription('New channel name (e.g. ticket-12-fixed)').setRequired(true))),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (sub === 'panel') {
            const check = await preflightDiagnostics(interaction, { requireGuild: true, userPerms: ['ManageGuild'], botPerms: ['ManageChannels', 'SendMessages'] });
            if (!check.ok) return;
            const channel = interaction.options.getChannel('channel') || interaction.channel;
            const title = interaction.options.getString('title') || 'Need Help?';
            const buttonLabel = (interaction.options.getString('button_label') || 'Open a Ticket').slice(0, 60);
            const staffRole = interaction.options.getRole('staff_role');
            if (staffRole) await settingsCache.update(guild.id, { ticketStaffRoleId: staffRole.id });

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('nora_ticket_open_modal').setLabel(buttonLabel).setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setLabel('Self-Help Guide').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/support`)
            );

            await replySmart(
                { ...interaction, reply: (opts) => channel.send(opts), editReply: (opts) => channel.send(opts), replied: false, deferred: false },
                {
                    tone: 'info',
                    header: 'SUPPORT · TICKETS',
                    title,
                    summary: `Click **${buttonLabel}** below to open a private conversation with **${guild.name}** staff.`,
                    quoteKey: 'home',
                    actions: [row],
                    ephemeral: false
                }
            );
            return replySmart(interaction, { tone: 'success', header: 'TICKET · PANEL', title: 'Panel Published', summary: `Posted in <#${channel.id}>.`, ephemeral: true });
        }

        if (sub === 'open') {
            const check = await preflightDiagnostics(interaction, { requireGuild: true, botPerms: ['ManageChannels', 'SendMessages'] });
            if (!check.ok) return;
            const topic = interaction.options.getString('topic');
            const slug = `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'member'}`;
            const ch = await guild.channels.create({
                name: slug,
                type: ChannelType.GuildText,
                permissionOverwrites: [
                    { id: guild.roles.everyone.id, deny: ['ViewChannel'] },
                    { id: interaction.user.id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory'] },
                    { id: interaction.client.user.id, allow: ['ViewChannel', 'SendMessages', 'ManageChannels'] }
                ]
            });
            await ActiveTicket.create({ guildId: guild.id, channelId: ch.id, userId: interaction.user.id, reason: topic, priority: 'Normal' }).catch(() => {});
            const controls = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ticket_claim_btn').setLabel('Claim').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('ticket_close_modal_btn').setLabel('Close with Reason').setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('ticket_transcript_btn').setLabel('Save Transcript').setStyle(ButtonStyle.Secondary)
            );
            await ch.send({ content: `<@${interaction.user.id}> opened a support ticket.\n**Topic:** ${topic}`, components: [controls] });
            return replySmart(interaction, { tone: 'success', header: 'TICKET · OPENED', title: 'Private Ticket Ready', summary: `Created <#${ch.id}> cleanly.`, ephemeral: true });
        }

        const ticket = await ActiveTicket.findOne({ where: { channelId: interaction.channel.id, guildId: guild.id } }).catch(() => null);
        if (!ticket) {
            return replySmart(interaction, { tone: 'warning', header: 'TICKET CHECK', title: 'Run Inside a Ticket Channel', summary: 'Use `/ticket open` to start a ticket, or run `claim`, `rename`, and `close` inside an active ticket.', ephemeral: true });
        }

        if (sub === 'claim') {
            await ticket.update({ claimedBy: interaction.user.id });
            return replySmart(interaction, { tone: 'success', header: 'TICKET · CLAIMED', title: 'Assigned to Staff', summary: `<@${interaction.user.id}> claimed this ticket.`, ephemeral: false });
        }

        if (sub === 'rename') {
            const slug = interaction.options.getString('name').toLowerCase().replace(/[^a-z0-9-_]/g, '-').slice(0, 60);
            await interaction.channel.setName(slug || 'ticket');
            return replySmart(interaction, { tone: 'success', header: 'TICKET · RENAMED', title: `Renamed to #${slug}`, summary: 'Channel updated cleanly.', ephemeral: true });
        }

        if (sub === 'close') {
            const reasonArg = interaction.options.getString('reason');
            const saveTranscript = interaction.options.getBoolean('save_transcript') !== false;
            if (!reasonArg) {
                const modal = new ModalBuilder().setCustomId(`ticket_close_submit_${saveTranscript ? '1' : '0'}`).setTitle('Close Support Ticket');
                const input = new TextInputBuilder().setCustomId('close_reason').setLabel('Resolution Reason').setStyle(TextInputStyle.Paragraph).setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                return await interaction.showModal(modal);
            }
            if (typeof ticketsEngine?.closeTicket === 'function') {
                return await ticketsEngine.closeTicket(interaction, reasonArg);
            }
            await ticket.destroy().catch(() => {});
            await replySmart(interaction, {
                tone: 'success',
                header: 'TICKET · CLOSED',
                title: 'Ticket Archived',
                summary: `Closing shortly (${saveTranscript ? 'Transcript saved' : 'No transcript'}). Reason: **${reasonArg}**`,
                ephemeral: false
            });
            setTimeout(() => interaction.channel.delete().catch(() => {}), 3000);
        }
    }
};
