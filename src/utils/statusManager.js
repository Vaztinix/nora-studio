const { ActivityType } = require('discord.js');

/**
 * Nora Dynamic Status & Presence Controller
 * Includes dynamic shard routing, personality/life statuses, motivational quotes,
 * site promotions, and feature tips.
 */

let statusIndex = 0;

const LIVELY_PERSONALITY_STATUSES = [
    'Drinking 🥛',
    '🌸 Humming quietly in voice chat',
    '☕ Sipping iced matcha & moderating chats',
    '✨ Zero-Access RAM Architecture • Ephemeral & Private',
    '🌍 Breaking Barriers • Commands & Cards in 11 Languages',
    '💬 Use @Nora <command> or /commands — Prefixes retire Feb 25, 2027!',
    '❄️ Winter Event Edition • Frosted Themes & Snowfall',
    '🎮 Exploring Roblox worlds with the community',
    '🎵 Vibing to lo-fi beats at Nora Studios',
    '💡 Powered by NoraAI & Google Gemini',
    '🤖 Nora Studios Ecosystem • Aura AI, Sentinel & Studio Bots',
    '📺 Helping communities stay connected cleanly',
    '🛡️ Watching over servers with Nora Sentinel AI',
    '🐾 Patting cute dogs in Milo\'s World',
    '🧩 Solving math equations in counting channels',
    '💬 What\'s on your mind? Mention @Nora to chat or run commands!',
    '🌟 Level up your community with /setup',
    '⚡ Ultra-low latency | 6H Excellent Status HUD',
    '🔒 Inspect and erase your data anytime with /mycard',
    '🎨 Rendering translated rank, info & profile cards',
    '⭐ Watching the Starboard for top community moments',
    '🤝 Engineered with care by Nora Studios'
];

const MOTIVATIONAL_QUOTES = [
    '✨ "Small steps every day lead to big results."',
    '🌟 "Keep pushing forward — you\'re doing great!"',
    '💫 "The best way to predict the future is to create it."',
    '🎯 "Stay focused, stay positive, stay inspired."',
    '🚀 "Success starts with the courage to begin."',
    '⭐ "Believe you can and you\'re halfway there."',
    '🌱 "Every moment is a fresh beginning."',
    '🧠 "Your only limit is your mind."',
    '☀️ "Make today count!"',
    '🔥 "Dream big, work hard, stay humble."',
    '💡 "Turn obstacles into opportunities."',
    '🏆 "Consistency is the key to breakthrough."',
    '🌄 "Difficult roads often lead to beautiful destinations."',
    '🤝 "Great communities grow one kind message at a time."'
];

const SITE_PROMOTIONS = [
    '🌐 https://vaztinix.dev • Nora Studios',
    '⚙️ https://vaztinix.dev/dashboard • Glass UI & Server Hub',
    '🛡️ https://vaztinix.dev • Privacy-First Discord Bot',
    '📖 https://vaztinix.dev/slash-commands • @Nora & Slash Command Guide',
    '📊 https://vaztinix.dev/status • Live 6H Excellent Latency',
    '🎮 https://vaztinix.dev/verify • Roblox Open Cloud Portal',
    '👥 https://vaztinix.dev/team • Nora Studios Directory',
    '🌍 https://vaztinix.dev • Breaking Language Barriers Across Discord'
];

const COMPANION_ECOSYSTEM_STATUSES = [
    '🤖 Nora Sentinel • Real-Time Anti-Nuke & 4ms AutoMod',
    '✨ Aura AI Copilot • Server Config, Vision & Rollbacks',
    '⚙️ Build Your Own Companion Bot • vaztinix.dev/dashboard',
    '🎮 Nora Games • 5 Web & Activity Mini-Games',
    '📡 Nora Studio Hosted Bots • Orbiting the Nora Ecosystem'
];

const FEATURE_TIPS = [
    '📖 /help or @Nora help | Explore 72+ commands',
    '🌍 Set your Discord In-App Language at vaztinix.dev/dashboard',
    '🎨 Custom UI Opacity & Blur controls live in Settings!',
    '❄️ Hint: Toggle Winter Frost Mode on/off in Settings or Ctrl+K!',
    '🎁 Vote daily & hit Refresh in Profile to claim streaks!',
    '🔢 Play /counting with your server!',
    '📝 Play /onewordstory collaboratively!',
    '🏆 Earn chat XP and rank up with /rank',
    '🛡️ Native Discord AutoMod ready via /setup automod',
    '🎫 Private Support Tickets ready via /setup ticket',
    '⭐ Starboard community voting via /setup starboard',
    '🔗 Safe Roblox account linking via /verify',
    '🔒 1-Click Data Erasure available via /mycard'
];

function formatUptime(seconds) {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
}

async function updateBotStatus(client) {
    if (!client.user) return;

    try {
        // Dynamic Sharding Telemetry:
        // Ensures servers only see their shard specific metrics, working dynamically whether single or multi-shard
        const shardId = client.shard ? client.shard.ids[0] : 0;
        const totalShards = client.shard ? client.shard.count : 1;
        const shardServerCount = client.guilds.cache.size;

        let shardMemberSum = 0;
        const uniqueMembers = new Set();
        client.guilds.cache.forEach(g => {
            shardMemberSum += (g.memberCount || g.approximateMemberCount || 0);
            if (g.members && g.members.cache) {
                g.members.cache.forEach((_, id) => uniqueMembers.add(id));
            }
        });
        if (client.users && client.users.cache) {
            client.users.cache.forEach((_, id) => uniqueMembers.add(id));
        }
        const memberCount = Math.max(shardMemberSum, uniqueMembers.size, client.users?.cache?.size || 0);
        const pingMs = Math.round(client.ws.ping) || 0;
        const uptimeStr = formatUptime(process.uptime());

        const shardTag = totalShards > 1 ? `Shard #${shardId}/${totalShards}` : `Shard #${shardId}`;

        const totalCommands = client.commands ? client.commands.size : 72;

        const SHARD_METRICS = [
            `📡 ${shardTag} | Serving ${shardServerCount} servers`,
            `👥 ${shardTag} | Protecting ${memberCount.toLocaleString()} members`,
            `⚡ ${shardTag} | Ping: ${pingMs}ms • Uptime: ${uptimeStr}`,
            `🧩 ${shardTag} | ${totalCommands} Commands • Breaking Barriers`,
            `🛡️ ${shardTag} | Zero-Access Architecture 100% Online`
        ];

        // Group status pools with high weight on lively, companion bots, & new feature promos
        const pools = [
            LIVELY_PERSONALITY_STATUSES,
            SHARD_METRICS,
            LIVELY_PERSONALITY_STATUSES,
            COMPANION_ECOSYSTEM_STATUSES,
            SITE_PROMOTIONS,
            MOTIVATIONAL_QUOTES,
            FEATURE_TIPS
        ];

        // Cycle through categories evenly, picking next item
        const selectedPool = pools[statusIndex % pools.length];
        const currentStatus = selectedPool[Math.floor(statusIndex / pools.length) % selectedPool.length];
        statusIndex++;

        client.user.setPresence({
            activities: [
                {
                    name: 'Nora',
                    type: ActivityType.Playing
                },
                {
                    name: 'Custom Status',
                    type: ActivityType.Custom,
                    state: currentStatus
                }
            ],
            status: 'online'
        });
    } catch (error) {
        console.error('[Status Manager] Error updating status:', error?.message || error);
        try {
            client.user.setPresence({
                activities: [
                    {
                        name: 'Nora',
                        type: ActivityType.Playing
                    },
                    {
                        name: 'Custom Status',
                        type: ActivityType.Custom,
                        state: 'https://vaztinix.dev | /help'
                    }
                ],
                status: 'online'
            });
        } catch (_) { }
    }
}

module.exports = { updateBotStatus };
