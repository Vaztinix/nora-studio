const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { buildEmbedV2Container, COLORS } = require('../../utils/embeds');
const { getUserTitleState } = require('../../utils/titlesManager');

async function buildChristmasPayload(userId) {
    const titleState = await getUserTitleState(userId);
    const christmasTs = Math.floor(new Date('2026-12-25T00:00:00Z').getTime() / 1000);
    const relaunchTs = Math.floor(new Date('2027-01-05T00:00:00Z').getTime() / 1000);
    const joined = Array.isArray(titleState.unlocked) && titleState.unlocked.includes('winter_vanguard');
    const hasFrost = Array.isArray(titleState.unlocked) && titleState.unlocked.includes('frost_champion');
    const hasSecret = Array.isArray(titleState.unlocked) && titleState.unlocked.includes('obsidian_seeker');

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`christmas_claim_event_${userId}`)
            .setLabel(joined ? 'Winter Vanguard Claimed' : 'Join Christmas Event & Claim Title')
            .setStyle(joined ? ButtonStyle.Success : ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`christmas_secret_egg_${userId}`)
            .setLabel(hasFrost ? 'Frost Ornament Verified' : 'Inspect Frozen Ornament')
            .setStyle(ButtonStyle.Secondary)
    );

    const desc = [
        'Welcome to the **Nora Studio Christmas 2026 Event Hub** — celebrating community builders ahead of the **January 5, 2027 V3 Relaunch**.',
        '',
        '**Countdowns**',
        `• Christmas Day: <t:${christmasTs}:R> (<t:${christmasTs}:D>)`,
        `• Nora V3 Public Relaunch: <t:${relaunchTs}:R> (<t:${relaunchTs}:D>)`,
        '',
        '**Seasonal & Discovery Titles**',
        `• \`Winter Vanguard\` — ${joined ? 'Unlocked (Event Participation)' : 'Click **Join Christmas Event & Claim Title** below'}`,
        `• \`Frost Champion\` — ${hasFrost ? 'Unlocked (Frozen Ornament)' : 'Hidden Seasonal Ornament Challenge'}`,
        `• \`Obsidian Seeker\` — ${hasSecret ? 'Unlocked (/secret Discovery)' : 'Discover via \`/secret\` or site Konami code'}`,
        `• Equipped on your \`/mycard\`: ${titleState.equipped ? `\`[${titleState.equipped.label}]\`` : '*None equipped*'}`
    ].join('\n');

    return buildEmbedV2Container({
        title: 'Christmas 2026 Event & Equippable Titles',
        description: desc,
        color: COLORS.DEFAULT,
        fields: [
            {
                name: 'How Titles Work',
                value: 'Every user gets a personalized `/mycard`. Seasonal participants & event champions can equip unlocked titles directly on their `/mycard` selector.'
            }
        ],
        footer: {
            text: 'Nora 5.0 Winter Hub • Invoke /mycard to equip unlocked titles'
        }
    }, [actionRow]);
}

module.exports = {
    category: 'fun',
    aliases: ['xmas', 'winter', 'holiday'],
    data: new SlashCommandBuilder()
        .setName('christmas')
        .setDescription('Christmas 2026 Winter Event hub, seasonal challenges, and equippable /mycard titles.'),
    buildChristmasPayload,
    async execute(interaction) {
        const userId = interaction.user.id;
        const payload = await buildChristmasPayload(userId);
        return interaction.reply(payload);
    }
};
