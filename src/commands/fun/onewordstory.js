const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits } = require('discord.js');
const oneWordStoryManager = require('../../utils/oneWordStoryManager');
const settingsCache = require('../../utils/settingsCache');
const { handleError, handleSuccess, handleCasualNotice } = require('../../utils/embeds');

module.exports = {
    category: 'fun',
    ephemeral: false,
    data: new SlashCommandBuilder()
        .setName('onewordstory')
        .setDescription('Collaborative one-word-at-a-time story game.')
        .setDMPermission(false)
        .addSubcommand(sub =>
            sub.setName('start')
                .setDescription('Start a new One Word Story game session.')
                .addChannelOption(opt =>
                    opt.setName('channel')
                        .setDescription('Channel to start the game in (defaults to current channel)')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(false))
                .addBooleanOption(opt =>
                    opt.setName('autostart')
                        .setDescription('Auto-restart when story completes? (overrides server default)')
                        .setRequired(false))
                .addIntegerOption(opt =>
                    opt.setName('rounds')
                        .setDescription('How many times to auto-restart (default: server setting)')
                        .setMinValue(1)
                        .setMaxValue(50)
                        .setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('end')
                .setDescription('Force-end the active story game session (cancels auto-restart).')
                .addChannelOption(opt =>
                    opt.setName('channel')
                        .setDescription('Channel of the game to end (defaults to current channel)')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('story')
                .setDescription('View the current story in progress.')
                .addChannelOption(opt =>
                    opt.setName('channel')
                        .setDescription('Channel to view story from (defaults to current channel)')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('rules')
                .setDescription('View the rules of One Word Story.')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const settings = await settingsCache.get(interaction.guild.id);

        if (!settings || settings.oneWordStoryEnabled === false) {
            return await handleError(
                interaction,
                'Feature Disabled',
                'The One Word Story game is currently disabled on this server. An administrator can enable it via `/setup` or the website dashboard.'
            );
        }

        const targetChannel = interaction.options.getChannel('channel') || 
            (settings.oneWordStoryChannelId ? interaction.guild.channels.cache.get(settings.oneWordStoryChannelId) : null) || 
            interaction.channel;

        if (subcommand === 'start') {
            // Determine auto-restart settings: command overrides > guild defaults
            const autoStartOverride = interaction.options.getBoolean('autostart');
            const roundsOverride = interaction.options.getInteger('rounds');

            let autoRestart = settings.oneWordStoryAutoRestart || false;
            let autoRestartRounds = settings.oneWordStoryAutoRestartRounds || 1;

            if (autoStartOverride !== null) autoRestart = autoStartOverride;
            if (roundsOverride !== null) {
                autoRestart = true; // specifying rounds implies autostart
                autoRestartRounds = roundsOverride;
            }

            const effectiveRounds = autoRestart ? autoRestartRounds : 0;

            const result = await oneWordStoryManager.startGame(interaction.guild.id, targetChannel.id, interaction.user.id, effectiveRounds);
            if (!result.success) {
                return await handleError(interaction, 'Game Already Active', result.error);
            }

            const allowConsecutive = !!settings.oneWordStoryAllowConsecutive;
            const maxSentences = settings.oneWordStoryMaxSentences || 10;

            const autoRestartLine = autoRestart
                ? `\n🔄 **Auto-restart:** Enabled (${autoRestartRounds} round${autoRestartRounds !== 1 ? 's' : ''} after this one)`
                : '';

            const startEmbed = new EmbedBuilder()
                .setTitle('📖 One Word Story — Game Started!')
                .setDescription(
                    `A new story has begun in <#${targetChannel.id}>!${autoRestartLine}\n\n` +
                    '**Rules:**\n' +
                    '1️⃣ Send **exactly ONE word** per message.\n' +
                    `2️⃣ ${allowConsecutive ? 'Consecutive turns allowed.' : 'You **cannot** post twice in a row — wait for someone else!'}\n` +
                    '3️⃣ No mentions (`@everyone`/`<@user>`), links, or commands.\n' +
                    '4️⃣ Add a period (`.`) at the end of a word or as a single message to **complete a sentence** (reacts with 📝).\n' +
                    `5️⃣ Story automatically finishes and compiles after **${maxSentences} sentences**!\n\n` +
                    '**Start the story now by typing the first word below!**'
                )
                .setColor('#7c3aed')
                .setFooter({ text: 'Nora One Word Story Game' })
                .setTimestamp();

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`onewordstory_end_btn_${targetChannel.id}`)
                    .setLabel('End Story')
                    .setStyle(ButtonStyle.Danger)
            );

            if (targetChannel.id !== interaction.channel.id) {
                await targetChannel.send({ embeds: [startEmbed], components: [row] }).catch(() => {});
                return await handleSuccess(interaction, 'Game Started', `One Word Story started in <#${targetChannel.id}>!`);
            } else {
                return await interaction.reply({ embeds: [startEmbed], components: [row] });
            }
        }

        if (subcommand === 'end') {
            const activeGame = await oneWordStoryManager.getActiveGame(targetChannel.id);
            if (!activeGame) {
                return await handleCasualNotice(interaction, 'No Active Game', `There's no One Word Story running in <#${targetChannel.id}> right now — feel free to kick one off!`);
            }

            const isStaff = interaction.member.permissions.has(PermissionFlagsBits.ManageGuild);
            const isCreator = activeGame.startedBy === interaction.user.id;
            if (!isStaff && !isCreator) {
                return await handleError(interaction, 'Permission Denied', 'Only server staff (Manage Server) or the user who started the game can end it.');
            }

            // Force stop — cancels any remaining auto-restarts
            const result = await oneWordStoryManager.endGame(interaction.guild.id, targetChannel.id, true);
            if (!result.success) {
                return await handleError(interaction, 'Error Ending Game', result.error);
            }

            const topList = result.topContributors.slice(0, 5).map((c, idx) => `${idx + 1}. **${c.username}**: ${c.count} words`).join('\n') || 'None';

            const endEmbed = new EmbedBuilder()
                .setTitle('📖 One Word Story Completed!')
                .setDescription(`**Completed Story:**\n>>> ${result.story}`)
                .setColor('#00b4d8')
                .addFields(
                    { name: 'Total Words', value: `${result.wordCount}`, inline: true },
                    { name: 'Total Sentences', value: `${result.sentenceCount || 0}`, inline: true },
                    { name: 'Contributors', value: `${result.contributorsCount}`, inline: true },
                    { name: 'Top Authors', value: topList, inline: false }
                )
                .setFooter({ text: `🛑 Force-ended by ${interaction.user.tag} — auto-restart cancelled` })
                .setTimestamp();

            return await interaction.reply({ embeds: [endEmbed] });
        }

        if (subcommand === 'story') {
            const activeGame = await oneWordStoryManager.getActiveGame(targetChannel.id);
            if (!activeGame) {
                return await handleCasualNotice(interaction, 'Blank Page', `There's no active One Word Story in <#${targetChannel.id}> right now — someone has to write word #1 first!`);
            }

            const storyText = await oneWordStoryManager.getStoryFormatted(targetChannel.id);
            const maxSentences = settings.oneWordStoryMaxSentences || 10;

            const autoRestartInfo = activeGame.autoRestartRemaining > 0
                ? `🔄 ${activeGame.autoRestartRemaining} auto-restart${activeGame.autoRestartRemaining !== 1 ? 's' : ''} remaining`
                : '';

            const storyEmbed = new EmbedBuilder()
                .setTitle('📖 One Word Story in Progress')
                .setDescription(`**Current Story:**\n>>> ${storyText}`)
                .setColor('#57acf2')
                .addFields(
                    { name: 'Word Count', value: `${activeGame.words.length}`, inline: true },
                    { name: 'Sentences Completed', value: `${activeGame.sentenceCount || 0} / ${maxSentences}`, inline: true },
                    { name: 'Last Contributor', value: activeGame.lastUserId ? `<@${activeGame.lastUserId}>` : 'None', inline: true }
                )
                .setFooter({ text: autoRestartInfo || 'Nora One Word Story Game' })
                .setTimestamp();

            return await interaction.reply({ embeds: [storyEmbed] });
        }

        if (subcommand === 'rules') {
            const maxSentences = settings.oneWordStoryMaxSentences || 10;
            const rulesEmbed = new EmbedBuilder()
                .setTitle('📖 One Word Story — Rules')
                .setDescription(
                    '**How to play:**\n' +
                    '• Type **one word at a time** in chat.\n' +
                    '• Work together with other members to build an epic, funny, or crazy story!\n\n' +
                    '**Game Rules:**\n' +
                    '1. Exactly **1 word** per message.\n' +
                    '2. No consecutive messages by the same player (unless configured).\n' +
                    '3. No `@everyone`, user mentions, links, or bot commands.\n' +
                    '4. End a sentence by adding a period (`.`) to a word or as a single message (reacts with 📝).\n' +
                    `5. Once **${maxSentences} sentences** are completed, Nora puts the entire story together and posts it!\n` +
                    '6. Anyone with Manage Server or the game host can also run `/onewordstory end` to finish early.\n' +
                    '7. If auto-restart is enabled, the game automatically starts a new round after completion!'
                )
                .setColor('#7c3aed');

            return await interaction.reply({ embeds: [rulesEmbed], ephemeral: true });
        }
    }
};
