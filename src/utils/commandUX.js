/**
 * Nora 5.0 Intelligent Command UX & Context Concierge
 * Provides unified Components V2 layouts, warm "built to feel like home" voice,
 * signature quote accents, transparent pre-flight permission/config diagnostics,
 * fair-value awareness, and 11-language localization across all 72 commands.
 */

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const { COLORS, buildEmbedV2Container } = require('./embeds');
const I18n = require('./i18n');

const SIGNATURE_QUOTES = Object.freeze({
    stars: 'When we think big, we think beyond the stars',
    home: 'Built to feel like home, wherever your community gathers',
    worth: 'Real worth without the bloat, the noise, or the paywall',
    privacy: 'Your data stays yours—protected at every step',
    global: 'Connected across every language, built to bring people closer'
});

const PUBLIC_ORIGIN = process.env.SITE_PUBLIC_URL || 'https://vaztinix.dev';

/**
 * Resolves the user/guild active 11-language code seamlessly.
 */
async function resolveLang(interaction) {
    if (!interaction) return 'en';
    if (interaction._forcedNoraLang) return interaction._forcedNoraLang;
    if (typeof interaction._getNoraLanguage === 'function') {
        try {
            return await interaction._getNoraLanguage();
        } catch (_) {}
    }
    return I18n.normalizeCode(interaction.noraLang || interaction.locale) || 'en';
}

/**
 * Dispatches a clean, scannable Components V2 notice with zero channel noise.
 */
async function replySmart(interaction, {
    tone = 'default',
    header = 'Nora Studio',
    title = '',
    summary = '',
    details = [],
    nextSteps = '',
    quoteKey = null,
    quote = null,
    actions = [],
    files = [],
    ephemeral = true
} = {}) {
    const colorMap = {
        default: COLORS.DEFAULT,
        success: COLORS.SUCCESS,
        error: COLORS.ERROR,
        warning: COLORS.WARNING,
        info: COLORS.INFO,
        purple: COLORS.PURPLE
    };
    const accent = colorMap[tone] || COLORS.DEFAULT;
    const footerQuote = quote || (quoteKey && SIGNATURE_QUOTES[quoteKey]) || null;

    const descLines = [];
    if (summary) descLines.push(String(summary).trim());
    if (Array.isArray(details) && details.length > 0) {
        const cleanDetails = details.filter(Boolean).map(d => `• ${d}`);
        if (cleanDetails.length > 0) descLines.push(cleanDetails.join('\n'));
    }
    if (nextSteps) {
        descLines.push(`\n**Next Step:** ${nextSteps}`);
    }

    const clientUser = interaction?.client?.user;
    const embed = new EmbedBuilder()
        .setColor(accent)
        .setAuthor({
            name: header,
            iconURL: clientUser?.displayAvatarURL?.({ dynamic: true }) || undefined
        });

    if (title) embed.setTitle(title);
    if (descLines.length > 0) embed.setDescription(descLines.join('\n'));

    embed.setFooter({
        text: footerQuote ? `Nora 5.0 • "${footerQuote}"` : 'Nora 5.0 • Engineered by Nora Studios',
        iconURL: clientUser?.displayAvatarURL?.({ dynamic: true }) || undefined
    }).setTimestamp();

    const v2 = buildEmbedV2Container(embed, actions);
    const payload = {
        components: v2.components,
        flags: v2.flags
    };
    if (Array.isArray(files) && files.length > 0) payload.files = files;
    if (ephemeral) payload.ephemeral = true;

    const lang = await resolveLang(interaction);
    const localized = I18n.localizePayload(payload, lang);

    if (interaction.replied || interaction.deferred) {
        return interaction.editReply(localized);
    }
    return interaction.reply(localized);
}

/**
 * Checks required bot permissions, hierarchy, or channel/module readiness before running a command.
 * Returns { ok: true } or sends an intent-aware diagnostic guide with direct action links and returns { ok: false }.
 */
async function preflightDiagnostics(interaction, {
    requireGuild = false,
    botPermissions = [],
    targetMember = null,
    requireConfig = []
} = {}) {
    if (requireGuild && !interaction.guild) {
        await replySmart(interaction, {
            tone: 'info',
            header: 'Server Command',
            title: 'Available Inside Any Discord Server',
            summary: 'This command manages server tools and needs a Discord server context rather than Direct Messages.',
            nextSteps: 'Run this command inside one of your servers, or open Community Manager to manage everything remotely.',
            quoteKey: 'home',
            actions: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('Open Community Manager')
                        .setStyle(ButtonStyle.Link)
                        .setURL(`${PUBLIC_ORIGIN}/dashboard`)
                )
            ],
            ephemeral: true
        });
        return { ok: false };
    }

    const me = interaction.guild?.members?.me;
    if (interaction.guild && me && Array.isArray(botPermissions) && botPermissions.length > 0) {
        const missing = [];
        for (const perm of botPermissions) {
            if (!me.permissions.has(perm.flag || perm)) {
                missing.push(perm.label || 'Required Permission');
            }
        }
        if (missing.length > 0) {
            await replySmart(interaction, {
                tone: 'warning',
                header: 'Permission Check',
                title: 'Missing Bot Permission',
                summary: `Nora needs **${missing.join(', ')}** in **${interaction.guild.name}** to complete this action safely.`,
                details: [
                    'Open **Server Settings -> Roles -> Nora** in Discord and grant the needed permission.',
                    'Minimal Gateway Mode stays respected—zero extra message reading is requested.'
                ],
                nextSteps: 'Update Nora\'s role permissions or review setup diagnostics.',
                quoteKey: 'privacy',
                actions: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setLabel('Support & Permissions Guide')
                            .setStyle(ButtonStyle.Link)
                            .setURL(`${PUBLIC_ORIGIN}/support`)
                    )
                ],
                ephemeral: true
            });
            return { ok: false };
        }
    }

    if (targetMember && me && targetMember.id !== interaction.guild?.ownerId) {
        if (me.roles?.highest && targetMember.roles?.highest && me.roles.highest.position <= targetMember.roles.highest.position) {
            await replySmart(interaction, {
                tone: 'warning',
                header: 'Role Hierarchy Check',
                title: 'Target Role Above Nora',
                summary: `<@${targetMember.id}> currently holds a role equal to or higher than Nora's highest role (**${me.roles.highest.name}**).`,
                nextSteps: 'Drag the **Nora** role above target member roles under **Server Settings -> Roles**, then run the command again.',
                ephemeral: true
            });
            return { ok: false };
        }
    }

    for (const check of requireConfig) {
        if (check && !check.configured) {
            await replySmart(interaction, {
                tone: 'info',
                header: 'Quick Setup Needed',
                title: check.title || 'Feature Not Configured Yet',
                summary: check.reason || 'This module needs one quick channel or rule before running.',
                nextSteps: check.hint || 'Use `/setup` inside Discord or configure it visually in Community Manager.',
                quoteKey: 'worth',
                actions: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setLabel('Configure in Community Manager')
                            .setStyle(ButtonStyle.Link)
                            .setURL(`${PUBLIC_ORIGIN}/dashboard`)
                    )
                ],
                ephemeral: true
            });
            return { ok: false };
        }
    }

    return { ok: true };
}

/**
 * Sends a calm, respectful, transparent DM when moderation action is applied (respecting user prefs/DMs off).
 */
async function sendWarmModDM(targetUser, guild, { actionTitle, reason, duration, moderatorTag, caseId, color = COLORS.WARNING } = {}) {
    if (!targetUser || typeof targetUser.send !== 'function') return false;
    try {
        const fields = [
            { name: 'Community', value: guild?.name || 'Discord Server', inline: true }
        ];
        if (caseId) fields.push({ name: 'Case ID', value: `\`#${caseId}\``, inline: true });
        if (duration) fields.push({ name: 'Duration', value: String(duration), inline: true });
        fields.push({ name: 'Reason', value: reason || 'No specific reason recorded.' });

        const embed = new EmbedBuilder()
            .setColor(color)
            .setAuthor({ name: `${guild?.name || 'Community'} • Safety Notice` })
            .setTitle(actionTitle || 'Moderation Notice')
            .setDescription('This notice explains the moderation update applied in your server so nothing happens silently or unclearly.')
            .addFields(fields)
            .setFooter({ text: `Nora 5.0 • ${SIGNATURE_QUOTES.privacy}` })
            .setTimestamp();

        const v2 = buildEmbedV2Container(embed);
        await targetUser.send({ components: v2.components, flags: v2.flags });
        return true;
    } catch (_) {
        return false;
    }
}

module.exports = {
    SIGNATURE_QUOTES,
    PUBLIC_ORIGIN,
    resolveLang,
    replySmart,
    preflightDiagnostics,
    sendWarmModDM
};
