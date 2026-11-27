const { SlashCommandBuilder } = require('discord.js');
const { buildEmbedV2Container, COLORS } = require('../../utils/embeds');
const { unlockTitle, getUserTitleState } = require('../../utils/titlesManager');

const SECRETS_LORE = [
    'Enter the Konami sequence anywhere on Nora web pages to reveal the Obsidian Seeker easter egg.',
    'Type "christmas" into the Dashboard Copilot to preview upcoming Dec 2026 event rewards.',
    'Click the Nora emblem 5 times on the top navigation bar to unlock the Founder Vault.',
    'Run /christmas to inspect seasonal holiday countdowns and claim your Winter Vanguard title.',
    'Ask the Dashboard Copilot to "do a barrel roll" or say "marco" for hidden diagnostics.'
];

module.exports = {
    category: 'fun',
    aliases: ['easteregg', 'vault', 'nora'],
    data: new SlashCommandBuilder()
        .setName('secret')
        .setDescription('Uncover a hidden Nora Studio vault transmission and unlock an equippable /mycard title.'),
    async execute(interaction) {
        const userId = interaction.user.id;
        const res = await unlockTitle(userId, 'obsidian_seeker', true);
        const state = await getUserTitleState(userId);
        const hint = SECRETS_LORE[Math.floor(Math.random() * SECRETS_LORE.length)];

        const payload = buildEmbedV2Container({
            title: res.newlyUnlocked ? 'Secret Unlocked: Obsidian Seeker' : 'Obsidian Seeker Vault',
            description: [
                res.newlyUnlocked
                    ? 'You uncovered a concealed telemetry frequency inside Nora 5.0 and unlocked **`Obsidian Seeker`**!'
                    : 'Your **`Obsidian Seeker`** clearance is already verified in your Zero-Access vault.',
                '',
                `• **Equipped Title:** ${state.equipped ? `\`[${state.equipped.label}]\`` : '`None`'}`,
                `• **Unlocked Titles:** ${state.unlockedObjects.length}`,
                `• **Field Clues:** ${hint}`
            ].join('\n'),
            color: COLORS.PURPLE,
            footer: {
                text: 'Run /mycard anytime to equip your unlocked special titles'
            }
        });

        return interaction.reply({ ...payload, ephemeral: true });
    }
};
