const { SlashCommandBuilder, PermissionFlagsBits, Collection } = require('discord.js');
const { replySmart, preflightDiagnostics } = require('../../utils/commandUX');

module.exports = {
    category: 'moderation',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Cleanly clear recent channel messages with smart keyword, user, or bot filtering.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setDMPermission(false)
        .addIntegerOption(opt => opt.setName('amount').setDescription('Messages to scan (1–250)').setRequired(true).setMinValue(1).setMaxValue(250))
        .addStringOption(opt => opt.setName('contains').setDescription('Only clear messages matching text').setRequired(false))
        .addStringOption(opt => opt.setName('filter').setDescription('Message author filter').setRequired(false).addChoices(
            { name: 'Everything', value: 'all' },
            { name: 'Only Bots', value: 'bots' },
            { name: 'Only Humans', value: 'users' }
        ))
        .addUserOption(opt => opt.setName('target').setDescription('Only clear messages from this member').setRequired(false))
        .setContexts(0)
        .setIntegrationTypes(0),

    async execute(interaction) {
        const amount = interaction.options.getInteger('amount');
        const contains = interaction.options.getString('contains');
        const filter = interaction.options.getString('filter') || 'all';
        const target = interaction.options.getUser('target');

        const check = await preflightDiagnostics(interaction, {
            requireGuild: true,
            botPermissions: [{ flag: PermissionFlagsBits.ManageMessages, label: 'Manage Messages' }]
        });
        if (!check.ok) return;

        if (!amount || amount < 1 || amount > 250) {
            return replySmart(interaction, { tone: 'warning', header: 'Invalid Range', title: 'Amount Out of Bounds', summary: 'Choose between `1` and `250` messages to scan.', ephemeral: true });
        }

        await interaction.deferReply({ ephemeral: true }).catch(() => {});

        try {
            let messages = new Collection();
            let remaining = amount;
            let lastId = null;

            while (remaining > 0) {
                const fetchLimit = Math.min(remaining, 100);
                const opts = { limit: fetchLimit };
                if (lastId) opts.before = lastId;
                const batch = await interaction.channel.messages.fetch(opts);
                if (!batch.size) break;
                for (const [id, msg] of batch) messages.set(id, msg);
                lastId = batch.lastKey();
                remaining -= batch.size;
                if (batch.size < fetchLimit) break;
            }

            let toDelete = messages;
            if (target) toDelete = toDelete.filter(m => m.author.id === target.id);
            else if (filter === 'bots') toDelete = toDelete.filter(m => m.author.bot);
            else if (filter === 'users') toDelete = toDelete.filter(m => !m.author.bot);

            if (contains) {
                const kw = contains.toLowerCase();
                toDelete = toDelete.filter(m => m.content && m.content.toLowerCase().includes(kw));
            }

            const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
            toDelete = toDelete.filter(m => m.createdTimestamp > fourteenDaysAgo);

            if (toDelete.size === 0) {
                return replySmart(interaction, {
                    tone: 'info',
                    header: 'Channel Purge',
                    title: 'Zero Matching Messages',
                    summary: `Scanned the last **${messages.size}** messages—none matched your filter within Discord's 14-day bulk-delete window.`,
                    ephemeral: true
                });
            }

            const arr = Array.from(toDelete.values());
            let totalDeleted = 0;
            for (let i = 0; i < arr.length; i += 100) {
                const chunk = arr.slice(i, i + 100);
                try {
                    const deletedBatch = await interaction.channel.bulkDelete(chunk, true);
                    totalDeleted += deletedBatch.size;
                    const delIds = new Set(deletedBatch.keys());
                    for (const msg of chunk) {
                        if (!delIds.has(msg.id)) {
                            await msg.delete().then(() => { totalDeleted++; }).catch(() => {});
                        }
                    }
                } catch (_) {
                    for (const msg of chunk) {
                        await msg.delete().then(() => { totalDeleted++; }).catch(() => {});
                    }
                }
            }

            return replySmart(interaction, {
                tone: 'success',
                header: 'Channel Cleanup Complete',
                title: `Cleared ${totalDeleted} Messages`,
                summary: `Removed **${totalDeleted}** messages from <#${interaction.channel.id}>.`,
                details: [
                    `Target Scope: **${target ? target.tag : filter}**`,
                    contains ? `Matched Keyword: \`${contains}\`` : 'Keyword Filter: None',
                    'Scanned in RAM — zero message text stored.'
                ],
                quoteKey: 'privacy',
                ephemeral: true
            });
        } catch (error) {
            console.error('[Purge Fault]:', error);
            return replySmart(interaction, {
                tone: 'error',
                header: 'Purge Error',
                title: error.code === 50034 ? 'Messages Too Old (>14 Days)' : 'Could Not Complete Purge',
                summary: error.code === 50034
                    ? 'Discord prevents bulk deleting messages older than 14 days.'
                    : 'Please ensure Nora has **Manage Messages** and **Read Message History** in this channel.',
                ephemeral: true
            });
        }
    }
};
