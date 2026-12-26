const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits
} = require('discord.js');
const noraVoiceAIManager = require('../../utils/noraVoiceAIManager');
const geminiKeyManager = require('../../utils/geminiKeyManager');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('voice-ai')
        .setDescription('Summon Nora Voice AI (Speech-to-Text & Real-Time Spoken Audio) into your voice channel')
        .addSubcommand(sub =>
            sub.setName('join')
                .setDescription('Summon Nora Voice AI into your current voice channel')
        )
        .addSubcommand(sub =>
            sub.setName('leave')
                .setDescription('Disconnect Nora Voice AI from the voice channel')
        )
        .addSubcommand(sub =>
            sub.setName('status')
                .setDescription('View active voice AI pipeline, audio visualizer, and quota status')
        )
        .setDMPermission(false),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

        // 1. Execute Subcommands
        if (subcommand === 'join') {
            const voiceChannel = interaction.member?.voice?.channel;
            if (!voiceChannel) {
                return interaction.reply({
                    content: '❌ **You must be in a Voice Channel** before summoning Nora Voice AI!',
                    ephemeral: true
                });
            }

            await interaction.deferReply();

            const result = await noraVoiceAIManager.joinVoice(voiceChannel, interaction.channel, interaction.member);
            if (!result.success) {
                return interaction.editReply({ content: result.message || '❌ Failed to connect to voice channel.' });
            }

            const successEmbed = new EmbedBuilder()
                .setTitle('🎙️ Nora Voice AI — Visual Studio Connected')
                .setDescription(
                    `✨ Joined **${voiceChannel.name}**!\n\n` +
                    `• **Speech-to-Text:** Gemini Transcribe (Volatile RAM)\n` +
                    `• **Voice Synthesis:** Real-Time Neural Audio\n` +
                    `• **Live Visual Hub:** Active in text channel below\n\n` +
                    `*Unmute and speak naturally anytime!*`
                )
                .setColor(0x38BDF8)
                .setFooter({ text: 'Nora Voice AI • Visual Studio' });

            return interaction.editReply({ embeds: [successEmbed] });
        }

        if (subcommand === 'leave') {
            const session = noraVoiceAIManager.getSession(guildId);
            if (!session) {
                return interaction.reply({
                    content: 'ℹ️ Nora Voice AI is not currently connected to any voice channel in this community.',
                    ephemeral: true
                });
            }

            noraVoiceAIManager.leaveVoice(guildId, true);
            return interaction.reply({
                content: '🛑 Nora Voice AI disconnected cleanly and cleared volatile audio buffers.',
                ephemeral: true
            });
        }

        if (subcommand === 'status') {
            const session = noraVoiceAIManager.getSession(guildId);
            const quotaStats = geminiKeyManager.getQuotaStats();

            const statusEmbed = new EmbedBuilder()
                .setTitle('📊 Nora Voice AI — Visual Studio Status')
                .setColor(session ? 0x4CB782 : 0x5E6AD2)
                .addFields(
                    {
                        name: '🎙️ Voice Session',
                        value: session
                            ? `🟢 **Online** in \`${session.voiceChannel.name}\`\nInitiator: <@${session.initiatorMember.id}>`
                            : '⚪ **Standby** (Not connected to voice)',
                        inline: true
                    },
                    {
                        name: '⚡ Gemini Quota Headroom',
                        value: `**~${quotaStats.wordsRemainingInWindow.toLocaleString()} words** left in window\nDaily Headroom: ~${quotaStats.wordsRemainingDaily.toLocaleString()} words`,
                        inline: true
                    },
                    {
                        name: '🔑 Multi-Key Pool',
                        value: `Active Keys: **${quotaStats.availableKeys}/${quotaStats.totalKeys}**\nTotal Requests: **${quotaStats.totalRequests}**`,
                        inline: true
                    }
                )
                .setFooter({ text: 'Nora Voice AI • Community Manager Controls' })
                .setTimestamp();

            return interaction.reply({ embeds: [statusEmbed], ephemeral: true });
        }
    }
};
