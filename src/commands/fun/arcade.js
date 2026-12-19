const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const fs = require('fs').promises;
const path = require('path');
const { COLORS, buildEmbedV2Container } = require('../../utils/embeds');
const { SIGNATURE_QUOTES } = require('../../utils/commandUX');

module.exports = {
    category: 'fun',
    data: new SlashCommandBuilder()
        .setName('arcade')
        .setDescription('Launch Nora Overdrive: Cyber Assault arcade game and view top pilot rankings.')
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1),

    async execute(interaction, settings) {
        // Read top pilots from leaderboard
        let topPilotsText = '*No high scores logged yet. Be the first to conquer the grid!*';
        try {
            const lbPath = path.join(__dirname, '..', '..', '..', 'arcadeLeaderboard.json');
            const raw = await fs.readFile(lbPath, 'utf8');
            const list = JSON.parse(raw);
            if (Array.isArray(list) && list.length > 0) {
                const sorted = [...list].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5);
                topPilotsText = sorted.map((p, idx) => {
                    const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : `#${idx + 1}`));
                    return `${medal} **${p.username}** — **${(p.score || 0).toLocaleString()} pts** *(Wave ${p.wave || 1})*`;
                }).join('\n');
            }
        } catch (_) {}

        const arcadeUrl = process.env.BASE_URL 
            ? `${process.env.BASE_URL.replace(/\/$/, '')}/arcade` 
            : 'https://vaztinix.dev/arcade';

        const v2 = buildEmbedV2Container({
            color: COLORS.INFO,
            title: '🎮 Nora Games & Overdrive Arena',
            description:
                'Jump straight into **2048 Neon Merge, Cyber Serpent, Frost Memory, Reflex Blitz & Overdrive** on PC or mobile with synced Discord XP.\n\n' +
                `🏆 **Top Pilots**\n${topPilotsText}\n\n` +
                '💎 **Earn up to +500 XP** per run with full cross-device controls.',
            footer: { text: `Play Free Anytime • ${SIGNATURE_QUOTES.worth}` }
        }, [
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setLabel('🚀 Play Overdrive').setStyle(ButtonStyle.Link).setURL(arcadeUrl),
                new ButtonBuilder().setLabel('🎮 All 5 Nora Games').setStyle(ButtonStyle.Link).setURL(arcadeUrl.replace(/\/arcade$/, '/games')),
                new ButtonBuilder().setLabel('🏆 Global Standings').setStyle(ButtonStyle.Link).setURL(`${arcadeUrl}#rankings`)
            )
        ]);

        return await interaction.reply({ components: v2.components, flags: v2.flags });
    }
};

