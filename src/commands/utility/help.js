const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ComponentType,
    PermissionsBitField,
    PermissionFlagsBits
} = require('discord.js');

const COMMAND_ALIASES = {
    'h': 'help',
    'p': 'ping',
    'lb': 'leaderboard',
    'top': 'leaderboard',
    'lvl': 'rank',
    'level': 'rank',
    'card': 'mycard',
    'profile': 'mycard',
    'info': 'botinfo',
    'bot': 'botinfo',
    'botinfo': 'info',
    'av': 'avatar',
    'pfp': 'avatar',
    'w': 'warn',
    'k': 'kick',
    'b': 'ban',
    't': 'timeout',
    'mute': 'timeout',
    'unmute': 'untimeout',
    'clear': 'purge',
    'clean': 'purge',
    'inv': 'invites',
    'invs': 'invites',
    'story': 'onewordstory',
    'count': 'counting',
    'cfg': 'setup',
    'config': 'setup',
    'settings': 'setup',
    'ticket': 'ticket',
    'tickets': 'ticket',
    'star': 'starboard',
    'tr': 'translate'
};

// Formats option type numbers into readable names
function getOptionTypeName(type) {
    const map = {
        1: 'Subcommand',
        2: 'SubcommandGroup',
        3: 'Text / String',
        4: 'Whole Number (Integer)',
        5: 'True / False (Boolean)',
        6: '@User / Member',
        7: '#Channel',
        8: '@Role',
        9: 'Mentionable',
        10: 'Decimal Number',
        11: 'File Attachment'
    };
    return map[type] || 'Value';
}

// Builds individual command help card
function buildSingleCommandHelp(client, query, guild) {
    const cleanQuery = query.toLowerCase().trim().replace(/^(n!|n\?|\/)/, '');
    const resolvedName = COMMAND_ALIASES[cleanQuery] || cleanQuery;
    const command = client.commands.get(resolvedName);

    if (!command) {
        return new EmbedBuilder()
            .setTitle('🔍 Command Not Found')
            .setDescription(`No command found matching \`${query}\`.\n\nType \`n!help\` or \`/help\` to browse all available commands by category.`)
            .setColor(0xED4245);
    }

    const name = command.data?.name || resolvedName;
    const desc = command.data?.description || 'No description provided.';
    const category = command.category || 'General';

    // Find all aliases pointing to this command
    const aliases = Object.entries(COMMAND_ALIASES)
        .filter(([alias, target]) => target === resolvedName || target === name)
        .map(([alias]) => `\`@Nora ${alias}\``);

    // Permission Requirements
    let permString = '🟢 Everyone (No special permissions)';
    if (command.data?.default_member_permissions) {
        try {
            const perms = new PermissionsBitField(BigInt(command.data.default_member_permissions));
            permString = `🛡️ **${perms.toArray().join(', ')}**`;
        } catch (e) {
            permString = '🛡️ Server Staff Only';
        }
    }

    const rawOptions = (command.data?.options || []).map(opt => (typeof opt.toJSON === 'function' ? opt.toJSON() : opt));
    const subcommands = rawOptions.filter(o => o.type === 1);
    const standardOptions = rawOptions.filter(o => o.type !== 1 && o.type !== 2);

    const embed = new EmbedBuilder()
        .setTitle(`📖 Command Help: \`/${name}\` / \`@Nora ${name}\``)
        .setDescription(`${desc}\n\n**Category:** \`${category.toUpperCase()}\` • **Required Permissions:** ${permString}\n\nℹ️ *Legacy \`n!\`/\`n?\` prefixes retire after February 25, 2027 due to updated Discord platform policy — use \`/${name}\` or \`@Nora ${name}\`. [Slash Commands Guide](https://vaztinix.dev/slash-commands) • [Docs](https://vaztinix.dev/docs#mention-commands)*`)
        .setColor(0x7C3AED)
        .setFooter({ text: 'Nora Command Manual • Slash (/) & @Nora Mentions supported' })
        .setTimestamp();

    if (aliases.length > 0) {
        embed.addFields({ name: '⚡ Shorthand Aliases', value: aliases.join(', '), inline: false });
    }

    if (subcommands.length > 0) {
        const subList = subcommands.map(sub => {
            const subOpts = (sub.options || []).map(o => o.required ? `<${o.name}>` : `[${o.name}]`).join(' ');
            return `• **\`/${name} ${sub.name}${subOpts ? ' ' + subOpts : ''}\`** or **\`@Nora ${name} ${sub.name}${subOpts ? ' ' + subOpts : ''}\`**\n  *${sub.description || 'No description'}*`;
        }).join('\n\n');

        embed.addFields({ name: '📂 Subcommands & Actions', value: subList, inline: false });
    } else if (standardOptions.length > 0) {
        const optList = standardOptions.map(opt => {
            const req = opt.required ? '🔴 Required' : '⚪ Optional';
            return `• **\`${opt.name}\`** (\`${getOptionTypeName(opt.type)}\` • ${req})\n  *${opt.description || 'No description'}*`;
        }).join('\n\n');

        const syntaxStr = standardOptions.map(o => o.required ? `<${o.name}>` : `[${o.name}]`).join(' ');
        embed.addFields(
            { name: '📝 Syntax Formats', value: `• **Slash (Recommended):** \`/${name} ${syntaxStr}\`\n• **Mention:** \`@Nora ${name} ${syntaxStr}\``, inline: false },
            { name: '⚙️ Parameters & Arguments', value: optList, inline: false }
        );
    } else {
        embed.addFields({
            name: '📝 Syntax Formats',
            value: `• **Slash (Recommended):** \`/${name}\`\n• **Mention:** \`@Nora ${name}\``,
            inline: false
        });
    }

    // Practical usage examples generator
    const examples = [];
    if (name === 'warn') {
        examples.push('`@Nora warn @User breaking rule 3`', '`@Nora warn list @User`', '`/warn`');
    } else if (name === 'afk') {
        examples.push('`@Nora afk studying for exams`', '`/afk`');
    } else if (name === 'timeout') {
        examples.push('`@Nora timeout @User 10m spamming chat`', '`@Nora untimeout @User`');
    } else if (name === 'ban') {
        examples.push('`@Nora ban @User raided general chat`', '`/ban`');
    } else if (name === 'kick') {
        examples.push('`@Nora kick @User advertising without permission`', '`/kick`');
    } else if (name === 'rank') {
        examples.push('`@Nora rank`', '`/rank`');
    } else if (name === 'mycard') {
        examples.push('`@Nora mycard`', '`/mycard`');
    } else if (name === 'setup') {
        examples.push('`@Nora setup`', '`/setup verify`', '`/setup automod`', '`/setup leveling`');
    } else if (name === 'verify') {
        examples.push('`@Nora verify link Lunar_Dev`', '`/verify check`');
    } else if (name === 'counting') {
        embed.addFields({
            name: '🧮 Advanced Mathematical Syntax Manual',
            value:
                '• **Division Operators:** Colon `:` (e.g. `(2^2^1+38):7-2 = 4`, `42:7 = 6`), `÷`, `/`, `∕`, `⁄`\n' +
                '• **Multiplication:** `*`, `×`, `•`, `·`, `⋅`, implicit `2(2) = 4`, algebraic `2x2 = 4`\n' +
                '• **Exponents & Superscripts:** `2^3 = 8`, `2**3 = 8`, `2² = 4`, `2³ = 8`, `10⁴ = 10000`, `2²⁺¹ = 8`\n' +
                '• **Grouping Symbols:** Parentheses `(...)`, brackets `[...]`, braces `{...}` (e.g. `[(2+3)*2]-6 = 4`)\n' +
                '• **Roots & Radicals:** `√16 = 4`, `∛8 = 2`, `∜16 = 2`, `nthRoot(81, 4) = 3`\n' +
                '• **Absolute Values & Rounding:** `|-4| = 4`, `abs(-4)`, `round()`, `floor()`, `ceil()`, `trunc()`\n' +
                '• **Combinatorics & Modulo:** `4 choose 2 = 6`, `4 nCr 2`, `4 nPr 2`, `4! = 24`, `10 % 3 = 1`, `10 mod 3`\n' +
                '• **Bases & Constants:** Hex `0x10 = 16`, Binary `0b100 = 4`, `pi` (`π`), `tau` (`τ`), `phi` (`ϕ`), `e`, `ln(e) = 1`\n' +
                '• **Advanced Functions:** `hypot(3, 4) = 5`, `gcd(12, 8) = 4`, `lcm(2, 4) = 4`, `sin(pi/2) = 1`, `cos(0) = 1`',
            inline: false
        });
        examples.push('`@Nora help counting`', '`@Nora counting`', '`/counting stats`', '`/counting top`', '`/counting channel`');
    } else if (name === 'onewordstory') {
        examples.push('`@Nora story start`', '`/story history`');
    } else if (name === 'ticket') {
        examples.push('`@Nora ticket`', '`/ticket`');
    } else if (name === 'starboard') {
        examples.push('`@Nora starboard`', '`/starboard top`', '`/starboard halloffame`');
    } else if (name === 'ask') {
        examples.push('`@Nora ask What is the weather in Tokyo?`', '`/ask`');
    } else if (name === 'avatar') {
        examples.push('`@Nora avatar`', '`/avatar`');
    } else if (name === 'purge') {
        examples.push('`@Nora purge 25`', '`/purge`');
    } else if (name === 'translate') {
        examples.push('`@Nora translate Spanish Hello world`', '`/translate`');
    }

    if (examples.length > 0) {
        embed.addFields({ name: '💡 Example Usages', value: examples.join('\n'), inline: false });
    }

    return embed;
}

module.exports = {
    category: 'utility',
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Explore all Nora commands, @Nora mentions, slash commands, and features.')
        .addStringOption(opt =>
            opt.setName('command')
                .setDescription('Look up detailed help, syntax, and examples for a specific command (e.g. warn, afk, rank)')
                .setRequired(false)),

    async execute(interaction) {
        const query = interaction.options?.getString?.('command');

        // Direct Command Lookup: @Nora help <command> or /help command:<command>
        if (query) {
            const singleEmbed = buildSingleCommandHelp(interaction.client, query, interaction.guild);
            return await interaction.reply({ embeds: [singleEmbed] });
        }

        const isMod = interaction.member && (
            interaction.member.permissions.has(PermissionFlagsBits.BanMembers) ||
            interaction.member.permissions.has(PermissionFlagsBits.KickMembers) ||
            interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers) ||
            interaction.member.permissions.has(PermissionFlagsBits.ManageMessages) ||
            interaction.member.permissions.has(PermissionFlagsBits.ManageRoles) ||
            interaction.member.permissions.has(PermissionFlagsBits.ManageGuild) ||
            interaction.member.permissions.has(PermissionFlagsBits.Administrator)
        );

        const getRoleColor = () => {
            if (!interaction.guild) return 0x7c3aed;
            const color = interaction.guild.members.me?.roles?.highest?.color;
            return (!color || color === 0) ? 0x7c3aed : color;
        };

        const getEmbed = (category) => {
            const embed = new EmbedBuilder()
                .setColor(getRoleColor())
                .setTimestamp()
                .setFooter({ text: `Nora Assistant • Use / or @Nora <command> (prefixes retire Feb 25, 2027)` });

            if (category === 'main') {
                embed.setTitle('Nora Help & Commands Manual')
                    .setDescription(
                        `**Welcome to Nora.** A streamlined community engagement, moderation, and automation assistant.\n\n` +
                        `• **Commands:** Use **\`/\`** (Slash) or mention **\`@Nora <command>\`**!\n` +
                        `• **Prefix Policy Update:** Legacy prefixes (\`n!\`, \`n?\`) retire after **February 25, 2027** due to mandatory Discord platform policy — [Slash Commands Guide](https://vaztinix.dev/slash-commands) • [Docs](https://vaztinix.dev/docs#mention-commands).\n` +
                        `• **Manual:** Type **\`@Nora help <command>\`** or **\`/help\`** for syntax & parameters.\n` +
                        `• **Web Dashboard:** [vaztinix.dev/dashboard](https://vaztinix.dev/dashboard)\n\n` +
                        `Select a category below to explore commands.`
                    )
                    .addFields(
                        {
                            name: 'Safety & Moderation',
                            value: '`/warn`, `/case`, `/ban`, `/tempban`, `/kick`, `/mute`, `/purge`, `/bulkrole`, `/lock`, `/unlock` (or `@Nora <cmd>`)'
                        },
                        {
                            name: 'Profiles, Leveling & AFK',
                            value: '`/rank`, `/leaderboard`, `/mycard`, `/afk`, `/levelupdms`, `/invites`, `/language`'
                        },
                        {
                            name: 'Counting Game',
                            value: '`/counting` (`@Nora counting`), sandboxed math parser, records & milestones'
                        },
                        {
                            name: 'Community & Giveaways',
                            value: '`/giveaway`, `/story`, `/guess`, `/rps`, `/ask`, `/poll`'
                        },
                        {
                            name: 'Server Setup & Verification',
                            value: '`/setup` (1-Click, CAPTCHA, Reaction, Roblox), Welcomer, AutoMod, Logging'
                        },
                        {
                            name: 'Support & Utility',
                            value: '`/ticket`, `/apply`, `/avatar`, `/info`, `/ping`, `/translate`, `/invite`'
                        },
                        {
                            name: '🔒 Privacy, Data Sovereignty & Conduct',
                            value: 'Zero-Access ephemeral RAM processing • `/mycard` inspection & 1-click erase • [vaztinix.dev/legal](https://vaztinix.dev/legal)'
                        }
                    );
            } else if (category === 'privacy') {
                embed.setTitle('🔒 Nora Privacy & Data Sovereignty Manual')
                    .setDescription(
                        'Nora is built upon an uncompromising **Zero-Access Architecture** designed to preserve privacy across all Discord servers.\n\n' +
                        '**Key Principles & Policies:**'
                    )
                    .addFields(
                        {
                            name: '🧠 Ephemeral Volatile RAM Processing',
                            value: '• Messages analyzed for AutoMod, AI chat, or moderation are processed strictly in volatile RAM and immediately discarded.\n' +
                                '• Nora **never logs, stores, archives, or sells** message content.'
                        },
                        {
                            name: '🗄️ Instant Self-Service Data Control',
                            value: '• Use **`/mycard`** to inspect every piece of data associated with your user ID.\n' +
                                '• Click **"Erase Data"** on your card for immediate, permanent, irreversible data erasure without needing to email staff.'
                        },
                        {
                            name: '📋 Expected Community Conduct',
                            value: '• Users are expected to respect Discord TOS and Community Guidelines.\n' +
                                '• Malicious exploitation, raid coordination, hate speech, and harassment are strictly prohibited.\n' +
                                '• Full Legal Center: [vaztinix.dev/legal](https://vaztinix.dev/legal)'
                        }
                    );
            } else if (category === 'counting') {
                embed.setTitle('Counting Game Guide')
                    .setDescription(
                        'Nora features a **sequential counting engine** with sandboxed math evaluation, server streak records, contributor leaderboards, and XP rewards.\n\n' +
                        '**How it works:** Members take turns counting up sequentially in the designated channel. Chat or emojis are ignored, but wrong numbers or counting twice in a row resets the count.'
                    )
                    .addFields(
                        {
                            name: 'Rules & Mechanics',
                            value: '• Start counting at **1** and increment by **1** with each message.\n' +
                                '• **Alternating Turns:** You cannot count twice in a row. Another member must count next.\n' +
                                '• Entering the wrong number or double counting resets the count to **0** while preserving the server record.'
                        },
                        {
                            name: 'Math Expression Support',
                            value: '• Nora evaluates mathematical expressions safely in a secure sandbox.\n' +
                                '• Supported operators: `+`, `-`, `*`, `/`, `^` (power), `%` (modulo), and parentheses `( )`.\n' +
                                '• Examples: `5 + 5` (=10), `10 * 2 + 5` (=25), `(8 - 2) * 4` (=24), `2^4` (=16).'
                        },
                        {
                            name: 'Counting Commands',
                            value: '• `n!counting` or `/counting stats` — Live count and server records.\n' +
                                '• `n!counting top` or `/counting leaderboard` — Top counting contributors.\n' +
                                '• `n!counting rules` — In-chat quick guide.\n' +
                                '• `n!counting channel <#channel>` — Set counting channel (Staff).\n' +
                                '• `n!counting reset [count]` — Calibrate count (Staff).'
                        }
                    );
            } else if (category === 'safety') {
                embed.setTitle('Safety & Moderation Commands')
                    .setDescription('Tools to keep your server secure, enforce rules, and audit member activity.\n*Type `n!help <command>` for detailed parameters.*')
                    .addFields(
                        { name: '`n!warn <add|view|remove|clear|edit>`', value: 'Manage formal server strikes and auto-moderation thresholds.' },
                        { name: '`n!case <view|edit|history|resolve>`', value: 'Inspect, edit, and track moderation audit cases.' },
                        { name: '`n!ban <user> [reason]`', value: 'Permanently ban a member with optional message purge.' },
                        { name: '`n!tempban <user> <duration> [reason]`', value: 'Temporarily ban a user with automated unban timer.' },
                        { name: '`n!kick <user> [reason]`', value: 'Kick a member from the server.' },
                        { name: '`n!timeout <user> <duration> [reason]`', value: 'Timeout / mute a member for up to 28 days.' },
                        { name: '`n!untimeout <user>`', value: 'Remove an active timeout from a member.' },
                        { name: '`n!purge <amount>`', value: 'Bulk delete up to 250 recent messages with keyword/user filters.' },
                        { name: '`n!bulkrole <add|remove|view|cancel>`', value: 'Bulk assign or remove roles from filtered members with live progress & audit logs.' },
                        { name: '`n!lock` / `n!unlock`', value: 'Lock or unlock the current channel for regular members.' },
                        { name: '`n!slowmode <seconds>`', value: 'Set static message cooldown interval on the current channel.' },
                        { name: '`n!adaptiveslowmode <status|enable|disable|config>`', value: 'Automatically regulate channel slowmode (0s quiet, 3s small, 5-10s large velocity).' }
                    );
            } else if (category === 'profile') {
                embed.setTitle('Profiles, Leveling & AFK Commands')
                    .setDescription('Member experience points, customized rank cards, and AFK status.')
                    .addFields(
                        { name: '`n!afk [status]`', value: 'Set AFK status (prefixes `[AFK]` to nickname, notifies on mention, auto-removes on return).' },
                        { name: '`n!rank [@user]`', value: 'Display current server level, XP progress, and rank card.' },
                        { name: '`n!leaderboard`', value: 'View server members ranked by total XP (Aliases: `n!lb`, `n!top`).' },
                        { name: '`n!mycard [@user]`', value: 'Display interactive digital profile pass with stats, badges, and Roblox identity.' },
                        { name: '`n!levelupdms`', value: 'Toggle direct message notifications upon leveling up.' },
                        { name: '`n!invites [@user]`', value: 'Check tracked server invites and statistics.' }
                    );
            } else if (category === 'games') {
                embed.setTitle('Community Games & Giveaways')
                    .setDescription('Interactive chat activities, games, and giveaway management.')
                    .addFields(
                        { name: '`n!giveaway [panel|start|end|reroll|list]`', value: 'Full Giveaway Manager to host, track, and conclude server giveaways.' },
                        { name: '`n!counting`', value: 'Sequential counting game with math evaluation and milestones.' },
                        { name: '`n!starboard`', value: 'Starboard system with dynamic star tiers and Hall of Fame.' },
                        { name: '`n!story`', value: 'Collaborative One Word Story game.' },
                        { name: '`n!guess <number>`', value: 'Number guessing game against Nora for XP.' },
                        { name: '`n!rps <choice>`', value: 'Rock Paper Scissors with optional XP bets.' },
                        { name: '`n!ask <prompt>`', value: 'Guidance and feature explanations from Nora.' },
                        { name: '`n!poll <question>`', value: 'Create interactive voting polls.' }
                    );
            } else if (category === 'setup') {
                embed.setTitle('Setup & Verification Commands')
                    .setDescription('Configure server features, automated verification gates, and logging.')
                    .addFields(
                        { name: '`n!setup`', value: 'Open the full server configuration menu (Manage Server only).' },
                        { name: '`n!setup verify`', value: 'Configure Verification: 1-Click Button, CAPTCHA, Reaction, or Roblox.' },
                        { name: '`n!setup welcomer`', value: 'Configure automated welcome cards, channel, and auto-roles.' },
                        { name: '`n!setup leveling`', value: 'Configure chat/voice XP rates, level-up channels, and rewards.' },
                        { name: '`n!setup automod`', value: 'Configure filters for profanity, slurs, spam, and invite links.' },
                        { name: '`n!setup logging`', value: 'Route audit logs across dedicated channels.' }
                    );
            } else if (category === 'utility') {
                embed.setTitle('Support & Utilities')
                    .setDescription('Support tickets, applications, translations, and bot information.')
                    .addFields(
                        { name: '`n!ticket`', value: 'Open a private support ticket with server staff.' },
                        { name: '`n!apply`', value: 'Submit custom application forms for server positions.' },
                        { name: '`n!verify link <username>`', value: 'Link Roblox account to gain verified server roles.' },
                        { name: '`n!verify check`', value: 'Finalize Roblox verification check.' },
                        { name: '`n!roblox profile <user>`', value: 'Inspect a Roblox user avatar and profile.' },
                        { name: '`n!avatar [@user]`', value: 'View high-resolution user avatars (Alias: `n!pfp`).' },
                        { name: '`n!info`', value: 'View Nora uptime, health metrics, and server count.' },
                        { name: '`n!ping`', value: 'Test Discord Gateway WebSocket ping and REST API latency.' },
                        { name: '`n!translate <text>`', value: 'Translate text across 100+ languages.' },
                        { name: '`n!invite`', value: 'Official invite link for Nora Bot.' }
                    );
            }
            return embed;
        };

        const dropdownOptions = [
            { label: 'Main Menu', value: 'main', description: 'Overview of all Nora features' },
            { label: 'Safety & Moderation', value: 'safety', description: 'Warns, cases, bans, timeouts, and bulk roles' },
            { label: 'Profiles & Leveling', value: 'profile', description: 'Rank cards, XP leaderboards, and AFK' },
            { label: 'Counting Game', value: 'counting', description: 'Rules, math expressions, and records' },
            { label: 'Community & Giveaways', value: 'games', description: 'Giveaway manager, story, and polls' },
            { label: 'Setup & Verification', value: 'setup', description: 'Server dashboard, 4 verification types, and logs' },
            { label: 'Support & Utility', value: 'utility', description: 'Tickets, applications, roblox, and info' }
        ];

        const dropdown = new StringSelectMenuBuilder()
            .setCustomId('help_select')
            .setPlaceholder('Select a help category...')
            .addOptions(dropdownOptions.map(opt => ({ ...opt, default: opt.value === 'main' })));

        const row = new ActionRowBuilder().addComponents(dropdown);

        const { buildEmbedV2Container } = require('../../utils/embeds');
        const initialV2 = buildEmbedV2Container(getEmbed('main'), [row]);

        const response = await interaction.reply({
            components: initialV2.components,
            flags: initialV2.flags
        });

        if (response && typeof response.createMessageComponentCollector === 'function') {
            const collector = response.createMessageComponentCollector({
                componentType: ComponentType.StringSelect,
                time: 600000
            });

            collector.on('collect', async i => {
                if (i.user.id !== interaction.user.id) {
                    return i.reply({ content: '⚠️ This help menu is controlled by another user.', ephemeral: true });
                }
                const selected = i.values[0];
                const updatedV2 = buildEmbedV2Container(getEmbed(selected), [
                    new ActionRowBuilder().addComponents(
                        dropdown.setOptions(dropdownOptions.map(opt => ({ ...opt, default: opt.value === selected })))
                    )
                ]);
                await i.update({
                    components: updatedV2.components,
                    flags: updatedV2.flags
                });
            });
        }
    }
};
