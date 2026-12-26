const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const tradeManager = require('../../utils/tradeManager');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('trade')
        .setDescription('Real-time player-to-player trading for inventory perks and special profile titles.')
        .addSubcommand(sub => sub
            .setName('send')
            .setDescription('Send a live trade request to another Discord player (forwarded via Notifications & DM).')
            .addUserOption(opt => opt
                .setName('player')
                .setDescription('Player to trade with')
                .setRequired(true))
            .addStringOption(opt => opt
                .setName('offer_item')
                .setDescription('Your inventory item ID to offer')
                .setRequired(false)
                .setAutocomplete(true))
            .addStringOption(opt => opt
                .setName('offer_title')
                .setDescription('Your unlocked special profile title to offer')
                .setRequired(false)
                .setAutocomplete(true))
            .addStringOption(opt => opt
                .setName('request_item')
                .setDescription('Partner inventory item ID to request in return')
                .setRequired(false))
            .addStringOption(opt => opt
                .setName('request_title')
                .setDescription('Partner unlocked profile title ID to request in return')
                .setRequired(false))
            .addStringOption(opt => opt
                .setName('note')
                .setDescription('Optional message for the other player')
                .setRequired(false)))
        .addSubcommand(sub => sub
            .setName('view')
            .setDescription('View your pending incoming & outgoing real-time trade requests and tradable items/titles.'))
        .addSubcommand(sub => sub
            .setName('accept')
            .setDescription('Accept an incoming trade request by Trade ID.')
            .addStringOption(opt => opt
                .setName('trade_id')
                .setDescription('Trade ID from your notifications or DMs')
                .setRequired(true)
                .setAutocomplete(true)))
        .addSubcommand(sub => sub
            .setName('decline')
            .setDescription('Decline or cancel a pending trade request by Trade ID.')
            .addStringOption(opt => opt
                .setName('trade_id')
                .setDescription('Trade ID to decline or cancel')
                .setRequired(true)
                .setAutocomplete(true))),

    async autocomplete(interaction) {
        try {
            const focused = interaction.options.getFocused(true);
            const q = String(focused.value || '').toLowerCase();

            if (focused.name === 'offer_item' || focused.name === 'offer_title') {
                const assets = await tradeManager.getPlayerTradableAssets(interaction.user.id, interaction.client);
                if (focused.name === 'offer_item') {
                    return interaction.respond(
                        assets.items
                            .filter(i => !q || i.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q))
                            .slice(0, 25)
                            .map(i => ({ name: `${i.name} (x${i.quantity})`, value: i.id }))
                    );
                }
                return interaction.respond(
                    assets.titles
                        .filter(t => !q || t.label.toLowerCase().includes(q) || t.id.toLowerCase().includes(q))
                        .slice(0, 25)
                        .map(t => ({ name: `${t.label} [${t.category}]`, value: t.id }))
                );
            }

            if (focused.name === 'trade_id') {
                const sub = interaction.options.getSubcommand(false);
                const trades = await tradeManager.getTradesForUser(interaction.user.id);
                const pool = sub === 'accept' ? trades.incoming : [...trades.incoming, ...trades.outgoing];
                return interaction.respond(
                    pool
                        .filter(t => !q || t.id.toLowerCase().includes(q) || (t.initiatorUsername || '').toLowerCase().includes(q) || (t.recipientUsername || '').toLowerCase().includes(q))
                        .slice(0, 25)
                        .map(t => ({
                            name: `${String(t.recipientId) === interaction.user.id ? 'From' : 'To'} ${String(t.recipientId) === interaction.user.id ? t.initiatorUsername : t.recipientUsername} • ${t.id.slice(0, 8)}`,
                            value: t.id
                        }))
                );
            }
        } catch (_) {
            return interaction.respond([]).catch(() => {});
        }
    },

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        await interaction.deferReply({ ephemeral: true });

        if (sub === 'send') {
            const partner = interaction.options.getUser('player', true);
            const offerItem = interaction.options.getString('offer_item');
            const offerTitle = interaction.options.getString('offer_title');
            const requestItem = interaction.options.getString('request_item');
            const requestTitle = interaction.options.getString('request_title');
            const note = interaction.options.getString('note') || '';

            try {
                const result = await tradeManager.createTradeRequest({
                    client: interaction.client,
                    initiatorUser: {
                        id: interaction.user.id,
                        username: interaction.user.username,
                        global_name: interaction.user.globalName || interaction.user.username,
                        avatar: interaction.user.avatar
                    },
                    recipientId: partner.id,
                    offerItems: offerItem ? [{ id: offerItem, quantity: 1 }] : [],
                    offerTitles: offerTitle ? [offerTitle] : [],
                    requestItems: requestItem ? [{ id: requestItem, quantity: 1 }] : [],
                    requestTitles: requestTitle ? [requestTitle] : [],
                    note
                });

                const dmNote = result.dmDelivered
                    ? 'Delivered live to their Dashboard Notifications and Discord DMs!'
                    : 'Delivered live to their Dashboard Notifications (their DMs may be closed).';

                return interaction.editReply({
                    content: `✅ Sent trade request \`${result.trade.id}\` to <@${partner.id}>. ${dmNote}`
                });
            } catch (err) {
                return interaction.editReply({ content: `⚠️ Could not send trade: ${err.message}` });
            }
        }

        if (sub === 'accept') {
            const tradeId = interaction.options.getString('trade_id', true);
            try {
                const result = await tradeManager.acceptTrade({
                    client: interaction.client,
                    tradeId,
                    actorUserId: interaction.user.id
                });
                return interaction.editReply({
                    content: `✅ Accepted trade \`${result.trade.id}\` with **${result.trade.initiatorUsername}**! Inventories & titles updated.`
                });
            } catch (err) {
                return interaction.editReply({ content: `⚠️ ${err.message}` });
            }
        }

        if (sub === 'decline') {
            const tradeId = interaction.options.getString('trade_id', true);
            try {
                const result = await tradeManager.declineTrade({
                    client: interaction.client,
                    tradeId,
                    actorUserId: interaction.user.id
                });
                return interaction.editReply({
                    content: `❌ Trade \`${result.trade.id}\` marked **${result.trade.status}**.`
                });
            } catch (err) {
                return interaction.editReply({ content: `⚠️ ${err.message}` });
            }
        }

        // 'view' subcommand
        const [trades, assets] = await Promise.all([
            tradeManager.getTradesForUser(interaction.user.id),
            tradeManager.getPlayerTradableAssets(interaction.user.id, interaction.client)
        ]);

        const embed = new EmbedBuilder()
            .setTitle('🔄 Nora Real-Time Player Trading')
            .setColor(0x38BDF8)
            .setDescription(`You have **${assets.items.length}** tradable inventory items and **${assets.titles.length}** unlocked titles.`)
            .addFields(
                {
                    name: `📥 Incoming Pending (${trades.incoming.length})`,
                    value: trades.incoming.length
                        ? trades.incoming.slice(0, 5).map(t => `• \`${t.id.slice(0, 8)}\` from **${t.initiatorUsername}**`).join('\n')
                        : 'No pending incoming requests.',
                    inline: true
                },
                {
                    name: `📤 Outgoing Pending (${trades.outgoing.length})`,
                    value: trades.outgoing.length
                        ? trades.outgoing.slice(0, 5).map(t => `• \`${t.id.slice(0, 8)}\` to **${t.recipientUsername}**`).join('\n')
                        : 'No pending outgoing requests.',
                    inline: true
                }
            )
            .setTimestamp();

        const components = [];
        if (trades.incoming.length > 0) {
            const first = trades.incoming[0];
            components.push(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`trade_accept_${first.id}`)
                        .setLabel(`Accept Latest (${first.initiatorUsername})`)
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId(`trade_decline_${first.id}`)
                        .setLabel('Decline Latest')
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setLabel('Open Web Trade Desk')
                        .setStyle(ButtonStyle.Link)
                        .setURL('https://vaztinix.dev/dashboard#my-trades')
                )
            );
        } else {
            components.push(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('Open Web Trade Desk')
                        .setStyle(ButtonStyle.Link)
                        .setURL('https://vaztinix.dev/dashboard#my-trades')
                )
            );
        }

        return interaction.editReply({ embeds: [embed], components });
    }
};
