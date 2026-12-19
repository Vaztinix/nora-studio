const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { replySmart, SIGNATURE_QUOTES, PUBLIC_ORIGIN } = require('../../utils/commandUX');

function buildSmartGuide(prompt) {
    const p = prompt.toLowerCase().trim();
    if (/(level|xp|rank|multiplier)/.test(p)) {
        return {
            title: 'Leveling & 3D Rank Progression',
            summary: 'Members earn XP organically through active chat (15–25 XP / 60s cooldown) and unmuted voice activity (10 XP/min).',
            details: [
                'Configure role rewards, multipliers, and server shapes cleanly in Community Manager.',
                'Inspect your personal 3D Rank Card via `/rank` or customize colors & GIF backdrops via `/mycard`.'
            ],
            nextSteps: 'Run `/setup leveling` to set reward roles without cluttering public channels.'
        };
    }
    if (/(mod|automod|mute|ban|warn|filter|nuke|raid)/.test(p)) {
        return {
            title: 'Zero-Access Moderation & AutoMod',
            summary: 'Safety runs strictly inside volatile RAM (< 4ms fast-path) so regular member messages are never logged to disk.',
            details: [
                'Staff actions (`/warn`, `/mute`, `/kick`, `/ban`, `/purge`) create clear traceable Case IDs and transparent DMs.',
                'Adaptive Slowmode automatically clamps chat bursts smoothly and relaxes once chat calms down.'
            ],
            nextSteps: 'Test high-impact moderation actions safely first using Dry-Run Simulation in Community Manager.'
        };
    }
    if (/(voice|gif|ai|gemini|limit|credit)/.test(p)) {
        return {
            title: 'Gemini AI, Voice AI & Smart GIF Chat',
            summary: 'Real intelligence without bloat or paywalls: Free communities get 1,000 Gemini credits/day (12 RPM), Studio Pro unlocks 5,000/day (60 RPM).',
            details: [
                'Summon real-time Visual Voice AI into voice channels via `/voice-ai join`.',
                'In text chat, Nora reads incoming GIFs in RAM and replies with safe SFW GIFs at random (~28% default, configurable in Settings).'
            ],
            nextSteps: 'Tune Voice AI, GIF probability, and plan limits cleanly in Settings -> Gemini Limits.'
        };
    }
    if (/(privacy|data|delete|erase|mycard|safe)/.test(p)) {
        return {
            title: 'Zero-Access Architecture & User Sovereignty',
            summary: `"${SIGNATURE_QUOTES.privacy}"`,
            details: [
                'Chat streams exist strictly in volatile memory during AutoMod triage—never logged or sold.',
                'Any user can inspect or permanently purge personal XP, bio, and link data in 1 click via `/mycard`.'
            ],
            nextSteps: 'Review our plain-English 2027 Privacy Charter anytime at `/legal`.'
        };
    }
    if (/(verify|roblox|ticket|setup|perm|hierarchy|role)/.test(p)) {
        return {
            title: 'Onboarding, Roblox Sync & Permissions',
            summary: 'Smooth verification (1-Click, Visual CAPTCHA, Reaction, or passwordless Roblox Open Cloud OAuth2) paired with clean support tickets.',
            details: [
                'Ensure the **Nora** role sits above target member roles under **Server Settings -> Roles**.',
                'Self-hosting and Minimal-Intent modes run all 72 commands cleanly without reading channel chatter.'
            ],
            nextSteps: 'Run `/setup` for an interactive server health check or visit `/support`.'
        };
    }
    return {
        title: 'Nora Studio Assistant',
        summary: `Here is a concise guide for **"${prompt.length > 90 ? prompt.slice(0, 87) + '...' : prompt}"**:`,
        details: [
            '**Safety & Home Comfort:** Zero-Access AutoMod, transparent moderation cases, and warm onboarding.',
            '**Interactive AI & Media:** `/voice-ai` live 3D studio HUD, probabilistic GIF chat, and `/rank` 3D cards.',
            '**Full Sovereignty:** Global 11-language parity (`/language`) and 1-click user erasure (`/mycard`).'
        ],
        nextSteps: 'Use `/help` for role-aware command discovery or open Community Manager.'
    };
}

module.exports = {
    category: 'utility',
    data: new SlashCommandBuilder()
        .setName('ask')
        .setDescription('Ask Nora for clear, privacy-safe guidance across features, safety, or setup.')
        .addStringOption(opt => opt.setName('prompt').setDescription('What would you like help with?').setRequired(true))
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true),

    async execute(interaction) {
        const query = interaction.options?.getString?.('prompt')?.trim() || 'How does Nora work?';
        const guide = buildSmartGuide(query);
        return replySmart(interaction, {
            tone: 'info',
            header: 'Nora Studio Assistant',
            title: guide.title,
            summary: guide.summary,
            details: guide.details,
            nextSteps: guide.nextSteps,
            quoteKey: 'home',
            actions: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setLabel('Community Manager').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/dashboard`),
                    new ButtonBuilder().setLabel('Self-Serve Support').setStyle(ButtonStyle.Link).setURL(`${PUBLIC_ORIGIN}/support`)
                )
            ],
            ephemeral: true
        });
    }
};
