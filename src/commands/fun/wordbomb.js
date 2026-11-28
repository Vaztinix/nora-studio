const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');

const SYLLABLES = [
    'TIC', 'PRO', 'VER', 'STR', 'EXP', 'CAT', 'MON', 'DRA', 'ENT', 'ING',
    'CON', 'DIS', 'PRE', 'TER', 'INT', 'SUB', 'TRA', 'COM', 'GRA', 'BLE',
    'PLA', 'STA', 'FOR', 'GEN', 'MAN', 'PAR', 'RES', 'SEN', 'SUR', 'TEN'
];

// Active game rooms by channel ID
const activeGames = new Map();

module.exports = {
    category: 'fun',
    data: new SlashCommandBuilder()
        .setName('wordbomb')
        .setDescription('Start a fast-paced Word Bomb syllable party game in chat or voice-text!')
        .addIntegerOption(opt =>
            opt.setName('timer')
                .setDescription('Time limit in seconds per round (default: 15s)')
                .setRequired(false)
                .setMinValue(8)
                .setMaxValue(30))
        .addIntegerOption(opt =>
            opt.setName('rounds')
                .setDescription('Number of automatic consecutive rounds (1-20, uses server setting if omitted)')
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(20)),

    async execute(interaction) {
        const channelId = interaction.channelId;
        if (activeGames.has(channelId)) {
            return interaction.reply({
                content: '💣 A Word Bomb game is already running in this channel! Finish the round or wait for the bomb to explode.',
                ephemeral: true
            });
        }

        const timerSec = interaction.options.getInteger('timer') || 15;
        let totalRounds = interaction.options.getInteger('rounds');
        if (!totalRounds && interaction.guildId) {
            try {
                const settingsCache = require('../../utils/settingsCache');
                const gs = await settingsCache.get(interaction.guildId);
                totalRounds = Math.max(1, Math.min(20, parseInt(gs?.wordbombAutoRounds || 1, 10) || 1));
            } catch (_) {
                totalRounds = 1;
            }
        }
        totalRounds = Math.max(1, Math.min(20, totalRounds || 1));

        const state = { stopRequested: false };
        activeGames.set(channelId, state);

        const runRound = async (roundNum) => {
            if (state.stopRequested) {
                activeGames.delete(channelId);
                return;
            }
            const syllable = SYLLABLES[Math.floor(Math.random() * SYLLABLES.length)];
            const startTime = Date.now();
            state.syllable = syllable;
            state.endTime = startTime + (timerSec * 1000);

            const embed = new EmbedBuilder()
                .setTitle(`💣 WORD BOMB • Round ${roundNum}/${totalRounds}`)
                .setColor(0xED4245)
                .setDescription(`Type an English word containing the letters:\n# **\`${syllable}\`**\n\n⏰ You have **${timerSec} seconds** before the bomb detonates!\nAnyone in this channel or voice text can answer.`)
                .addFields(
                    { name: 'Target Syllable', value: `\`${syllable}\``, inline: true },
                    { name: 'Timer', value: `\`${timerSec}s\``, inline: true },
                    { name: 'XP Bounty', value: '`+50 XP`', inline: true }
                )
                .setFooter({ text: totalRounds > 1 ? `Nora Party Games • Auto-Restart (${roundNum}/${totalRounds})` : 'Nora Party Games • Activities & Voice' })
                .setTimestamp();

            const components = totalRounds > 1 ? [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`wb_stop_${channelId}`).setLabel('Stop Auto-Rounds').setStyle(ButtonStyle.Danger)
                )
            ] : [];

            const msg = roundNum === 1
                ? await interaction.reply({ embeds: [embed], components, fetchReply: true })
                : await interaction.channel.send({ embeds: [embed], components }).catch(() => null);

            if (msg && totalRounds > 1) {
                const stopCol = msg.createMessageComponentCollector({ componentType: ComponentType.Button, time: timerSec * 1000 });
                stopCol.on('collect', async btn => {
                    if (btn.customId === `wb_stop_${channelId}`) {
                        state.stopRequested = true;
                        await btn.reply({ content: '🛑 Auto-rounds will stop after this round finishes.', ephemeral: true }).catch(() => {});
                    }
                });
            }

            const filter = m => !m.author.bot && m.content.toUpperCase().includes(syllable);
            const collector = interaction.channel.createMessageCollector({
                filter,
                time: timerSec * 1000,
                max: 1
            });

            collector.on('collect', async m => {
                const word = m.content.trim().toUpperCase();
                if (word.length < 3 || !/^[A-Z]+$/.test(word)) return;

                try {
                    const UserLevel = require('../../database/models/UserLevel');
                    const [userLevel] = await UserLevel.findOrCreate({
                        where: { userId: m.author.id, guildId: interaction.guildId },
                        defaults: { xp: 0, level: 1 }
                    });
                    await userLevel.increment('xp', { by: 50 });
                } catch (_) {}

                const hasNext = roundNum < totalRounds && !state.stopRequested;
                const winEmbed = new EmbedBuilder()
                    .setTitle('💥 Bomb Defused in the Nick of Time!')
                    .setColor(0x57F287)
                    .setDescription(`🏆 **${m.author.tag}** defused the bomb with the word **\`${word}\`**!\n\n✨ **+50 XP** awarded to <@${m.author.id}>!${hasNext ? `\n\n⏭️ Next round (${roundNum + 1}/${totalRounds}) starting in 3s...` : ''}`)
                    .addFields(
                        { name: 'Word Submitted', value: `\`${word}\``, inline: true },
                        { name: 'Syllable Defused', value: `\`${syllable}\``, inline: true },
                        { name: 'Time Elapsed', value: `${((Date.now() - startTime) / 1000).toFixed(1)}s`, inline: true }
                    )
                    .setFooter({ text: 'Nora Word Bomb Champion' })
                    .setTimestamp();

                await interaction.channel.send({ embeds: [winEmbed] }).catch(() => {});
            });

            collector.on('end', async (collected) => {
                if (collected.size === 0) {
                    const hasNext = roundNum < totalRounds && !state.stopRequested;
                    const explodeEmbed = new EmbedBuilder()
                        .setTitle('💥 BOOOOOOM! The Bomb Detonated!')
                        .setColor(0xED4245)
                        .setDescription(`Nobody submitted a word containing **\`${syllable}\`** in time!${hasNext ? `\n\n⏭️ Next round (${roundNum + 1}/${totalRounds}) starting in 3s...` : '\n\nBetter luck next round! Use `/wordbomb` to try again.'}`)
                        .setFooter({ text: 'Nora Party Games' })
                        .setTimestamp();
                    await interaction.channel.send({ embeds: [explodeEmbed] }).catch(() => {});
                }

                if (roundNum < totalRounds && !state.stopRequested) {
                    setTimeout(() => runRound(roundNum + 1), 3000);
                } else {
                    activeGames.delete(channelId);
                }
            });
        };

        await runRound(1);
    }
};

