const { SlashCommandBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const GuildSettings = require('../../database/models/GuildSettings');
const settingsCache = require('../../utils/settingsCache');
const { POPULAR_DISCORD_GAMES, parseRules } = require('../../utils/activityVoiceRouter');
const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
const { replySmart, SIGNATURE_QUOTES } = require('../../utils/commandUX');

module.exports = {
    category: 'setup',
    data: new SlashCommandBuilder()
        .setName('activities')
        .setDescription('Configure Current User Activities and Game Voice Channel Locks.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand(sub =>
            sub.setName('list')
                .setDescription('View all active game voice channel locks and configuration.')
        )
        .addSubcommand(sub =>
            sub.setName('add')
                .setDescription('Lock a game to a specific voice channel.')
                .addStringOption(opt =>
                    opt.setName('game')
                        .setDescription('The name of the game (e.g. Roblox, Rocket League, Minecraft)')
                        .setRequired(true)
                        .setAutocomplete(true)
                )
                .addChannelOption(opt =>
                    opt.setName('channel')
                        .setDescription('The voice channel users will be moved to when playing this game')
                        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('remove')
                .setDescription('Remove a game voice channel lock.')
                .addStringOption(opt =>
                    opt.setName('game')
                        .setDescription('The game to remove from voice channel locking')
                        .setRequired(true)
                        .setAutocomplete(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('toggle')
                .setDescription('Enable or disable the Current User Activities Voice Router.')
                .addBooleanOption(opt =>
                    opt.setName('enabled')
                        .setDescription('Enable or disable the system')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('notify')
                .setDescription('Toggle whether users receive a polite DM when automatically routed.')
                .addBooleanOption(opt =>
                    opt.setName('enabled')
                        .setDescription('Send a direct message when moved')
                        .setRequired(true)
                )
        ),

    /**
     * Autocomplete handler for Discord Game selections
     */
    async autocomplete(interaction) {
        try {
            const focusedOption = interaction.options.getFocused(true);
            const subcommand = interaction.options.getSubcommand();
            const query = (focusedOption.value || '').toLowerCase().trim();

            if (focusedOption.name === 'game') {
                if (subcommand === 'remove') {
                    // Autocomplete currently mapped games
                    const settings = await settingsCache.get(interaction.guildId);
                    const rules = parseRules(settings?.activityVcRules);
                    const choices = rules.map(r => r.gameName);
                    const filtered = choices
                        .filter(name => name.toLowerCase().includes(query))
                        .slice(0, 25);
                    return await interaction.respond(
                        filtered.map(name => ({ name, value: name }))
                    );
                } else {
                    // Autocomplete from popular Discord game library + query
                    const filtered = POPULAR_DISCORD_GAMES
                        .filter(game => game.toLowerCase().includes(query))
                        .slice(0, 25);
                    
                    // If user typed a unique custom game not in list, offer it as first choice
                    const results = filtered.map(game => ({ name: game, value: game }));
                    if (query && !POPULAR_DISCORD_GAMES.some(g => g.toLowerCase() === query)) {
                        results.unshift({ name: `Custom: "${focusedOption.value}"`, value: focusedOption.value });
                    }

                    return await interaction.respond(results.slice(0, 25));
                }
            }
        } catch (e) {
            console.error('[Activities Autocomplete Error]:', e.message);
        }
    },

    async execute(interaction, guildSettings) {
        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guildId;
        const [settings] = await GuildSettings.findOrCreate({ where: { guildId } });

        const rules = parseRules(settings.activityVcRules);

        if (subcommand === 'list') {
            const isEnabled = !!settings.activityVcLockEnabled;
            const notifyUser = settings.activityVcNotifyUser !== false;

            const rulesField = rules.length === 0
                ? { name: 'Configured Rules', value: '*No game locks configured yet. Run `/activities add` to link your first game.*' }
                : (() => {
                    const rulesList = rules.map((r, i) => {
                        const channel = interaction.guild.channels.cache.get(r.channelId);
                        const chName = channel ? `<#${r.channelId}>` : `*(Missing Channel: ${r.channelId})*`;
                        return `**${i + 1}.** 🎯 **${r.gameName}** → ${chName}`;
                    }).join('\n');
                    return { name: 'Active Game Voice Locks', value: rulesList.length > 1000 ? rulesList.substring(0, 996) + '...' : rulesList };
                })();

            const v2 = buildEmbedV2Container({
                color: isEnabled ? COLORS.SUCCESS : COLORS.INFO,
                title: 'Game Voice Routing Overview',
                description: 'Automatically moves members playing configured games into their squad voice channels.',
                fields: [
                    { name: 'System & DMs', value: `${isEnabled ? '🟢 Active' : '⚪ Paused'} • Alerts: ${notifyUser ? '🔔 On' : '🔕 Off'} • Rules: \`${rules.length}\``, inline: false },
                    rulesField
                ],
                footer: { text: SIGNATURE_QUOTES.home }
            });
            return await interaction.reply({ components: v2.components, flags: v2.flags, ephemeral: true });
        }

        if (subcommand === 'toggle') {
            const enabled = interaction.options.getBoolean('enabled', true);
            await settings.update({ activityVcLockEnabled: enabled });
            settingsCache.invalidate(guildId);
            return replySmart(interaction, {
                tone: enabled ? 'success' : 'info',
                header: 'Activity Routing',
                title: enabled ? 'Game Voice Routing Active' : 'Game Voice Routing Paused',
                summary: enabled
                    ? 'Playing members will automatically move into their designated game channels.'
                    : 'Automatic game presence voice routing has been paused.',
                quoteKey: 'home',
                ephemeral: true
            });
        }

        if (subcommand === 'notify') {
            const notify = interaction.options.getBoolean('enabled', true);
            await settings.update({ activityVcNotifyUser: notify });
            settingsCache.invalidate(guildId);
            return replySmart(interaction, {
                tone: 'info',
                header: 'Activity Routing',
                title: 'Notification Preference Saved',
                summary: notify
                    ? 'Members will receive a polite DM notice when moved to their game channel.'
                    : 'Members will be routed silently without DM notifications.',
                quoteKey: 'privacy',
                ephemeral: true
            });
        }

        if (subcommand === 'add') {
            const gameInput = interaction.options.getString('game', true).trim();
            const channel = interaction.options.getChannel('channel', true);

            if (rules.length >= 25 && !rules.some(r => r.gameName.toLowerCase() === gameInput.toLowerCase())) {
                return replySmart(interaction, {
                    tone: 'warning',
                    header: 'Rule Capacity',
                    title: '25-Rule Limit Reached',
                    summary: 'Remove an unused rule with `/activities remove` before adding a new game mapping.',
                    ephemeral: true
                });
            }

            const botMember = interaction.guild.members.me;
            if (!botMember.permissions.has(PermissionFlagsBits.MoveMembers)) {
                return replySmart(interaction, {
                    tone: 'warning',
                    header: 'Role & Permission Check',
                    title: 'Missing Move Members Permission',
                    summary: 'Nora needs **Move Members** permission to route members into game channels automatically.',
                    nextSteps: 'Grant **Move Members** in **Server Settings -> Roles** and try again.',
                    ephemeral: true
                });
            }

            const existingIndex = rules.findIndex(r => r.gameName.toLowerCase() === gameInput.toLowerCase());
            const newRule = {
                id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                gameName: gameInput,
                channelId: channel.id
            };
            if (existingIndex >= 0) rules[existingIndex] = newRule;
            else rules.push(newRule);

            await settings.update({ activityVcRules: JSON.stringify(rules), activityVcLockEnabled: true });
            settingsCache.invalidate(guildId);

            return replySmart(interaction, {
                tone: 'success',
                header: 'Game Voice Lock Saved',
                title: `Linked ${gameInput}`,
                summary: `Playing members will route to <#${channel.id}>.`,
                details: ['Router Status: Active', `Total Rules: ${rules.length}`],
                quoteKey: 'home',
                ephemeral: true
            });
        }

        if (subcommand === 'remove') {
            const gameInput = interaction.options.getString('game', true).trim();
            const initialLength = rules.length;
            const updatedRules = rules.filter(r => r.gameName.toLowerCase() !== gameInput.toLowerCase());

            if (updatedRules.length === initialLength) {
                return replySmart(interaction, {
                    tone: 'warning',
                    header: 'Rule Lookup',
                    title: `No Lock Found for ${gameInput}`,
                    summary: 'Run `/activities list` to inspect active game mappings.',
                    ephemeral: true
                });
            }

            await settings.update({ activityVcRules: JSON.stringify(updatedRules) });
            settingsCache.invalidate(guildId);

            return replySmart(interaction, {
                tone: 'info',
                header: 'Game Voice Lock Removed',
                title: `Unlinked ${gameInput}`,
                summary: 'Members playing this game will no longer be auto-moved.',
                quoteKey: 'home',
                ephemeral: true
            });
        }
    }
};
