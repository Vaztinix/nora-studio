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
            .setTitle('Command Not Found')
            .setDescription(`No command matched \`${query}\`.\n\nUse \`/help\` or mention \`@Nora help\` to browse commands cleanly.`)
            .setColor(0xEB5757);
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
            const { SIGNATURE_QUOTES, PUBLIC_ORIGIN } = require('../../utils/commandUX');
            const embed = new EmbedBuilder()
                .setColor(getRoleColor())
                .setTimestamp()
                .setFooter({ text: `Nora 5.0 • "${SIGNATURE_QUOTES.home}"` });

            if (category === 'main') {
                embed.setTitle('Nora Studio • Command Concierge')
                    .setDescription(
                        `Welcome home! Run any tool via **\`/\` (Slash)** or **\`@Nora <command>\`**—privacy-first with Zero-Access RAM processing.\n\n` +
                        `• **Quick Lookup:** \`/help command:<name>\` or \`@Nora help <cmd>\`\n` +
                        `• **Prefix Transition:** Legacy \`n!\` / \`n?\` prefixes retire **Feb 25, 2027** ([Guide](${PUBLIC_ORIGIN}/slash-commands))\n` +
                        `• **Community Manager:** [vaztinix.dev/dashboard](${PUBLIC_ORIGIN}/dashboard)\n\n` +
                        `${isMod ? '*(Showing Staff & Member sections based on your server role.)*' : '*(Showing Member sections. Server Staff can use Moderation & Setup categories below.)*'}`
                    )
                    .addFields(
                        ...(isMod ? [
                            { name: 'Moderation & Safety', value: '`/warn`, `/case`, `/ban`, `/tempban`, `/kick`, `/mute`, `/purge`, `/bulkrole`, `/lock`, `/unlock`' },
                            { name: 'Setup & Automation', value: '`/setup`, `/verify`, `/activities`, `/adaptiveslowmode`, `/autoresponder`, `/reactionrole`' }
                        ] : []),
                        { name: 'Profiles, Leveling & Language', value: '`/rank`, `/leaderboard`, `/mycard`, `/afk`, `/language`, `/invites`, `/translate`' },
                        { name: 'Voice AI, Games & Giveaways', value: '`/voice-ai`, `/ask`, `/arcade`, `/giveaway`, `/counting`, `/starboard`, `/poll`, `/rps`' },
                        { name: 'Privacy & Support', value: `\`/ticket\`, \`/info\`, \`/ping\`, \`/premium\`, \`/apply\` • [Privacy Charter](${PUBLIC_ORIGIN}/legal)` }
                    );
            } else if (category === 'privacy') {
                embed.setTitle('Zero-Access Privacy & Data Sovereignty')
                    .setDescription(`*"${SIGNATURE_QUOTES.privacy}"*\nYour community shouldn\'t trade safety for comfort.`)
                    .addFields(
                        { name: 'Ephemeral Volatile RAM (< 4 ms)', value: '• AutoMod, Voice VAD, and vision previews process strictly in RAM and vanish immediately.\n• Nora **never logs, sells, or mines** member chat.' },
                        { name: '1-Click Self-Service Control', value: `• Run \`/mycard\` anytime to inspect your data or click **Erase Data** immediately.\n• Plain-English 2027 Charter: [vaztinix.dev/legal](${PUBLIC_ORIGIN}/legal)` }
                    );
            } else if (category === 'counting') {
                embed.setTitle('Counting Game Guide')
                    .setDescription('Sequential counting with safe sandbox math evaluation, streak records, and automatic server backups.')
                    .addFields(
                        { name: 'Core Rules', value: '• Start at **1** and alternate members each turn.\n• Expressions (`5+5`, `2^4`, `42:7`) work naturally without breaking streaks.' },
                        { name: 'Commands', value: '`/counting stats`, `/counting leaderboard`, `/counting rules` (`@Nora counting`)' }
                    );
            } else if (category === 'safety') {
                embed.setTitle('Safety & Moderation Suite')
                    .setDescription('Transparent moderation cases, hierarchy checks, and warm user notices.')
                    .addFields(
                        { name: 'Sanctions & Audits', value: '`/warn`, `/case`, `/ban`, `/tempban`, `/kick`, `/mute`, `/unmute`, `/note`, `/user`' },
                        { name: 'Channel & Role Control', value: '`/purge`, `/lock`, `/unlock`, `/slowmode`, `/adaptiveslowmode`, `/bulkrole`, `/agesuspension`' }
                    );
            } else if (category === 'profile') {
                embed.setTitle('Profiles, 3D Rank Cards & AFK')
                    .setDescription('Personal 3D Rank Cards, global podium leaderboards, Roblox link status, and AFK alerts.')
                    .addFields(
                        { name: 'Identity & Progression', value: '`/rank [@user]`, `/leaderboard`, `/mycard [@user]`, `/afk [status]`, `/levelupdms`, `/invites`' }
                    );
            } else if (category === 'games') {
                embed.setTitle('Community Games, Giveaways & AI')
                    .setDescription('Live Voice AI, playful engagement, and cross-device web games.')
                    .addFields(
                        { name: 'Interactive Features', value: '`/voice-ai`, `/ask`, `/arcade`, `/giveaway`, `/starboard`, `/story`, `/guess`, `/rps`, `/wordbomb`, `/trivia`, `/poll`' }
                    );
            } else if (category === 'setup') {
                embed.setTitle('Setup, Verification & Onboarding')
                    .setDescription('Configure gates cleanly inside Discord or remotely in Community Manager.')
                    .addFields(
                        { name: 'Setup Entry Points', value: '`/setup dashboard`, `/setup verify`, `/setup welcomer`, `/setup automod`, `/setup leveling`, `/setup logging`, `/setup ai`' }
                    );
            } else if (category === 'utility') {
                embed.setTitle('Support, Translation & Tools')
                    .setDescription(`*"${SIGNATURE_QUOTES.global}"*`)
                    .addFields(
                        { name: 'Daily Utilities', value: '`/ticket`, `/apply`, `/roblox`, `/verify`, `/language`, `/translate`, `/info`, `/ping`, `/premium`, `/invite`, `/time`' }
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
