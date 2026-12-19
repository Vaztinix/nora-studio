const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const noraVoiceAIManager = require('../../utils/noraVoiceAIManager');
const geminiKeyManager = require('../../utils/geminiKeyManager');
const { replySmart, preflightDiagnostics, SIGNATURE_QUOTES, PUBLIC_ORIGIN } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    data: new SlashCommandBuilder()
        .setName('voice-ai')
        .setDescription('Summon real-time Visual Voice AI into your voice channel (RAM-only audio).')
        .addSubcommand(sub =>
            sub.setName('join').setDescription('Join your active voice channel with live 3D Visual Studio HUD'))
        .addSubcommand(sub =>
            sub.setName('leave').setDescription('Leave voice cleanly and purge all volatile RAM audio buffers'))
        .addSubcommand(sub =>
            sub.setName('status').setDescription('Inspect live Voice AI status and Gemini quota headroom'))
        .setDMPermission(false),

    async execute(interaction) {
        const check = await preflightDiagnostics(interaction, { requireGuild: true });
        if (!check.ok) return;

        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

        if (subcommand === 'join') {
            const voiceChannel = interaction.member?.voice?.channel;
            if (!voiceChannel) {
                return replySmart(interaction, {
                    tone: 'warning',
                    header: 'Voice Channel Required',
                    title: 'Join a Voice Channel First',
                    summary: 'Hop into any voice channel in this community, then run `/voice-ai join` so Nora can connect beside you.',
                    quoteKey: 'home',
                    ephemeral: true
                });
            }

            await interaction.deferReply().catch(() => {});
            const result = await noraVoiceAIManager.joinVoice(voiceChannel, interaction.channel, interaction.member);
            if (!result.success) {
                return replySmart(interaction, {
                    tone: 'error',
                    header: 'Voice AI Connection Check',
                    title: 'Could Not Connect to Voice Channel',
                    summary: result.message || 'Nora lacked Connect or Speak permissions in that channel.',
                    nextSteps: 'Verify Connect + Speak permissions on the voice channel or toggle Voice AI inside Settings.',
                    quoteKey: 'privacy',
                    actions: [
                        new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setLabel('Open AI Studio Settings').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/dashboard`)
                        )
                    ],
                    ephemeral: false
                });
            }

            return replySmart(interaction, {
                tone: 'info',
                header: 'VOICE AI • LIVE',
                title: `Connected to ${voiceChannel.name}`,
                summary: 'Speak naturally anytime. Nora processes speech strictly in volatile RAM and renders live Listening, Thinking & Speaking HUD updates.',
                details: [
                    '**Zero Voice Disk Logs:** Audio leaves RAM immediately after responding.',
                    '**Instant Stop:** Use `/voice-ai leave` or disconnect anytime.'
                ],
                quoteKey: 'privacy',
                ephemeral: false
            });
        }

        if (subcommand === 'leave') {
            const session = noraVoiceAIManager.getSession(guildId);
            if (!session) {
                return replySmart(interaction, {
                    tone: 'info',
                    header: 'VOICE AI',
                    title: 'Already Disconnected',
                    summary: 'Nora Voice AI is not active in any voice channel in this server right now.',
                    ephemeral: true
                });
            }
            noraVoiceAIManager.leaveVoice(guildId, true);
            return replySmart(interaction, {
                tone: 'success',
                header: 'VOICE AI',
                title: 'Disconnected & RAM Buffers Cleared',
                summary: `Left voice cleanly and purged all temporary audio state. *"${SIGNATURE_QUOTES.privacy}"*`,
                ephemeral: true
            });
        }

        if (subcommand === 'status') {
            const session = noraVoiceAIManager.getSession(guildId);
            const quotaStats = geminiKeyManager.getQuotaStats();
            return replySmart(interaction, {
                tone: session ? 'success' : 'default',
                header: 'VOICE AI • STATUS',
                title: session ? `Active in #${session.voiceChannel.name}` : 'Standby Mode',
                summary: session
                    ? `Started by <@${session.initiatorMember.id}> • Live latency: \`${session.lastLatencyMs || 0} ms\``
                    : 'Run `/voice-ai join` inside any voice channel to start real-time spatial voice conversation.',
                details: [
                    `Gemini Quota Window: **~${quotaStats.wordsRemainingInWindow.toLocaleString()} words** remaining`,
                    `Healthy Model Keys: **${quotaStats.availableKeys}/${quotaStats.totalKeys}**`,
                    `Audio Storage: **0 bytes persisted to disk**`
                ],
                actions: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setLabel('Voice & Gemini Settings').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/dashboard`)
                    )
                ],
                quoteKey: 'privacy',
                ephemeral: true
            });
        }
    }
};
