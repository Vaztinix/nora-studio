const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
const { replySmart, SIGNATURE_QUOTES } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    ephemeral: true,
    data: new SlashCommandBuilder()
        .setName('poll-end')
        .setDescription('End a poll by locking in the final results')
        .addStringOption(option =>
            option.setName('message_id')
                .setDescription('The ID of the poll message')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setDMPermission(false),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });
        const messageId = interaction.options.getString('message_id');

        try {
            const message = await interaction.channel.messages.fetch(messageId).catch(() => null);

            if (!message) {
                return replySmart(interaction, { tone: 'warning', header: 'Poll Lookup', title: 'Message Not Found', summary: 'Could not find a message with that ID in this channel.', ephemeral: true });
            }

            const hasV2 = message.components && message.components.length > 0;
            if (message.author.id !== interaction.client.user.id || (message.embeds.length === 0 && !hasV2)) {
                return replySmart(interaction, { tone: 'warning', header: 'Poll Validation', title: 'Invalid Poll Message', summary: 'Target message is not a Nora poll.', ephemeral: true });
            }

            let question = message.embeds[0]?.title || 'Community Poll';
            if (!message.embeds[0] && hasV2) {
                const textDump = JSON.stringify(message.components);
                const m = textDump.match(/"content":"(?:###\s*|##\s*)?📊\s*([^"\\]+)/);
                if (m && m[1]) question = m[1];
            }

            const reactions = message.reactions.cache;
            const emojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
            const results = [];
            for (const emoji of emojis) {
                const reaction = reactions.get(emoji);
                if (reaction) results.push({ emoji, count: Math.max(0, reaction.count - 1) });
            }

            if (results.length === 0) {
                return replySmart(interaction, { tone: 'warning', header: 'Poll Results', title: 'No Reactions Recorded', summary: 'No poll reactions were found on that message.', ephemeral: true });
            }

            const totalVotes = results.reduce((sum, r) => sum + r.count, 0);
            let resultsDescription = results.map(r => {
                const pct = totalVotes > 0 ? ((r.count / totalVotes) * 100).toFixed(1) : '0.0';
                return `${r.emoji} **${r.count}** vote(s) (${pct}%)`;
            }).join('\n');
            resultsDescription += `\n\n**Total Votes:** ${totalVotes}`;

            const v2Results = buildEmbedV2Container({
                color: COLORS.DEFAULT,
                title: `Poll Results — ${question}`,
                description: resultsDescription,
                footer: { text: `Poll Closed • ${SIGNATURE_QUOTES.home}` }
            });

            await message.reactions.removeAll().catch(() => {});
            await interaction.channel.send({ components: v2Results.components, flags: v2Results.flags });

            return replySmart(interaction, {
                tone: 'success',
                header: 'Poll Closed',
                title: 'Final Tally Posted',
                summary: `Compiled ${totalVotes} total vote(s) and published final results in this channel.`,
                ephemeral: true
            });
        } catch (err) {
            console.error('Error ending poll:', err);
            return replySmart(interaction, { tone: 'error', header: 'Poll Error', title: 'Could Not End Poll', summary: err.message, ephemeral: true });
        }
    }
};
