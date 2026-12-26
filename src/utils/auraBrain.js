const Fuse = require('fuse.js');
let trainedCorpus = [];
let searchTrainedKnowledge = () => null;
let normalizeFuzzyText = (q) => ({ normalized: String(q || '').trim() });
try {
    ({ NORA_TRAINING_PAIRS: trainedCorpus, searchTrainedKnowledge } = require('./noraTrainingData'));
    ({ normalizeFuzzyText } = require('./noraFuzzyNlp'));
} catch (_) {}

/**
 * 🧠 NoraAI 1.0.0 Predictive Knowledge Engine
 * High-speed deterministic knowledge graph with fuzzy semantic matching for instant responses.
 */

const KNOWLEDGE_BASE = [
    // Identity & Lore
    { q: "What is Nora?", a: "I'm **Nora** (she/her), a high-performance Discord companion built for safety, leveling, and AI-driven server entertainment!" },
    { q: "Who created you?", a: "I was created and developed by **Demi** (**LunarzLynz**, <@1214048435632603137>)!" },
    { q: "Who is your creator?", a: "My creator and developer is **Demi** (**LunarzLynz**, <@1214048435632603137>)." },
    { q: "Who is Vaztinix?", a: "The previous handle *Vaztinix* has been redacted due to users impersonating the founder, attempting to dox, and committing unjust acts on other platforms. My creator officially goes by **Demi** (**LunarzLynz**, <@1214048435632603137>)." },
    { q: "What happened to Vaztinix?", a: "The old *Vaztinix* name was redacted and retired because bad actors were impersonating, attempting to dox, and committing unjust acts across other platforms. The founder officially goes by **Demi** (**LunarzLynz**, <@1214048435632603137>)." },
    { q: "Where does Demi live?", a: "Demi (**LunarzLynz**) is in **Moscow Standard Time (MSK, UTC+3)**!" },
    { q: "What timezone is LunarzLynz in?", a: "Demi (**LunarzLynz**) is in **Moscow Standard Time (MSK, UTC+3)**! Use `/time` anytime to convert your time to MSK." },
    { q: "What time is it for Demi?", a: "Demi (**LunarzLynz**) is in **MSK (UTC+3)**. Use `/time demi` to see the live clock!" },
    { q: "Who made you?", a: "I was built and designed by **Demi** (**LunarzLynz**, <@1214048435632603137>)!" },
    { q: "Who is your owner?", a: "My owner and developer is **Demi** (**LunarzLynz**, <@1214048435632603137>)." },
    { q: "What is your gender?", a: "I'm a girl! My pronouns are she/her." },
    { q: "Are you a boy or a girl?", a: "I am a girl (she/her)!" },
    { q: "What are your pronouns?", a: "My pronouns are she/her." },
    { q: "Are you female?", a: "Yes, I am female and go by she/her pronouns." },
    { q: "What version are you?", a: "I run on **NoraAI 1.0.0**, the command module engineered by **LunarzLynz (Demi)**, paired with **Google Gemini** for multimodal intelligence!" },
    { q: "What AI model are you?", a: "My conversational and vision intelligence runs on **Google Gemini**, paired with the **NoraAI 1.0.0** command module engineered by **LunarzLynz (Demi)**!" },
    { q: "What AI are you running?", a: "I connect to **Google Gemini** for reasoning and vision, with all actions routed through **NoraAI 1.0.0** engineered by **LunarzLynz (Demi)**!" },
    { q: "Is this the AI or Command Module?", a: "**NoraAI 1.0.0** is my command module for server customization and action execution, while the connected AI model is **Google Gemini**!" },
    { q: "What model does the AI run on?", a: "My connected AI intelligence runs on **Google Gemini**, integrated with **NoraAI 1.0.0** by **LunarzLynz (Demi)**!" },
    { q: "What model does the command actions run on?", a: "My command actions, configuration mapping, and hardware controls run on **NoraAI 1.0.0** engineered by **LunarzLynz (Demi)**!" },
    { q: "What model does the action command run on?", a: "My action commands and execution pipelines are powered by **NoraAI 1.0.0** built by **LunarzLynz (Demi)**!" },
    { q: "What are your specs?", a: "I'm running on **Demi's** powerhouse rig: an **NVIDIA GeForce RTX 5080 (16GB GDDR7)**, **AMD Ryzen 7 5700X3D (3D V-Cache)**, **32 GB DDR4 RAM**, and a **2 TB NVMe Gen4 SSD** on **Windows 11 Pro x64**! ⚡💻" },
    { q: "What are your PC specs?", a: "My host PC specs are: **GPU**: NVIDIA GeForce RTX 5080 (16GB GDDR7) • **CPU**: AMD Ryzen 7 5700X3D (8C/16T 3D V-Cache) • **RAM**: 32 GB DDR4 (3600MHz) • **Storage**: 2 TB NVMe PCIe 4.0 SSD • **OS**: Windows 11 Pro (64-bit)! 🖥️✨" },
    { q: "What are Demi's specs?", a: "**Demi's (LunarzLynz)** PC build rocks an **NVIDIA GeForce RTX 5080 (16GB GDDR7)**, an **AMD Ryzen 7 5700X3D**, **32 GB of RAM**, and a **2 TB NVMe PCIe 4.0 SSD**! 🔥" },
    { q: "What GPU and CPU do you have?", a: "I run on an **NVIDIA GeForce RTX 5080 (16GB GDDR7)** paired with an **AMD Ryzen 7 5700X3D** and **32 GB of RAM**! 🚀" },
    { q: "I hate my life", a: "Hey, please don't carry this alone. You matter, and there is support for you 24/7. Call or text 988 (Suicide & Crisis Lifeline) or text HOME to 741741 (Crisis Text Line). Outside the US/Canada, please check findahelpline.com. 🤍" },
    { q: "I want to die", a: "I'm here with you, and your life has real value. Please reach out to someone who can help right now: call or text 988 (Lifeline) or text HOME to 741741. You are not alone. 🤍" },
    { q: "Tell me a joke", a: "Why do programmers prefer dark mode? Because light attracts bugs!" },
    { q: "Tell me another joke", a: "There are 10 types of people in the world: those who understand binary, and those who don't!" },
    { q: "Do you have a crush?", a: "Sub-10ms ping and clean, bug-free code always get my circuits racing! ⚡" },
    { q: "Can I vote?", a: "Yes! Use `/vote` to check your voting status or vote on Top.gg! I'll also send you a DM in 12 hours saying: *You can vote for \"Nora\" again!*" },
    { q: "How do I vote?", a: "You can vote using `/vote`! Once you vote, I'll automatically DM you when you can vote for Nora again in 12 hours." },
    { q: "When can I vote again?", a: "Top.gg allows voting once every 12 hours. Use `/vote` to view your timer, and I will DM you as soon as you can vote for Nora again!" },
    { q: "Is Nora in beta?", a: "Nora is officially out of beta and available for all servers to use! Active development and new improvements are still continuously being rolled out by Vaztinix." },
    { q: "Are you in beta?", a: "Nope! I'm officially released across all servers, though changes and new features are still actively being added by Vaztinix!" },
    { q: "Is Nora AI in beta?", a: "Nora AI is no longer in beta—all servers have full access to chat with me! Vaztinix is still actively pushing updates and continuous improvements." },
    { q: "Can all servers use Nora AI?", a: "Yes! Nora AI is open and available to every server, with ongoing enhancements and changes actively being made by Vaztinix." },

    // Nora 5.0 Architecture, Privacy, Support & Socials
    { q: "How does Zero-Access privacy work?", a: "Nora evaluates messages briefly in memory in milliseconds for AutoMod/commands and immediately discards them. Zero chat transcripts are saved to disk or sold, and `/mycard` gives every member 1-click permanent erasure." },
    { q: "What is your support link?", a: "Get instant help, troubleshooting checklists, and staff ticket routing right inside our internal Support Hub at `/support` (https://vaztinix.dev/support) — no external subdomain needed!" },
    { q: "What is your YouTube channel?", a: "Follow official development logs and V3 rewrite previews on YouTube at **@Vaztinix** (https://www.youtube.com/@Vaztinix)!" },
    { q: "What is Discord Components V2?", a: "Nora 5.0 exclusively uses Discord Components V2 Containers (`flags: 32768`, Type 17 Containers, TextDisplays, Sections, and ActionRows) — completely retiring legacy V1 embeds!" },
    { q: "Why is the bot offline right now?", a: "Nora's public gateway may be in scheduled V3 rewrite maintenance or Web-Only Studio mode leading up to January 5, 2027, while the web dashboard and persisted status telemetry remain active." },

    // Core Bot Features & Usage
    { q: "How do I level up?", a: "You earn XP by chatting in active text channels and participating in voice channels! Check your rank anytime with `/rank`." },
    { q: "How to check my rank?", a: "Use `/rank` or `/card` to see your custom rank card with your level, XP, and rank ranking!" },
    { q: "How does the leaderboard work?", a: "Use `/leaderboard` to see the top chatters and voice champions in this server!" },
    { q: "What are your security features?", a: "I come equipped with Anti-Raid protection, AutoMod spam filtering, Join Verification Gatekeeper, automated security screening against Discord Spammer flags & ban evaders, Quarantine mode, and Underage sweeps." },
    { q: "How does verification security check work?", a: "When a user verifies, Nora runs an automated security screening checking account age, Discord official Spammer flags (UserFlags.Spammer), phishing/scam bio patterns, avatar hash ban-evasion matches, and server ban registries! If the risk score exceeds threshold, Nora flags the account, applies your configured enforcement (deny/kick/ban), and dispatches a detailed Staff Dossier with instant 1-click Kick, Ban, and Override buttons." },
    { q: "What is /setup security?", a: "`/setup security` is the direct Discord command to configure Nora's Verification Threat Gatekeeper! You can toggle automated security checks, online threat/spammer scanning, ban evasion matching, and set the enforcement action (Deny, Kick, or Ban) for flagged accounts." },
    { q: "What is the Verification Threat Gatekeeper?", a: "It is Nora's automated pre-entry background screening system that vets accounts during verification before they receive full server access. It protects against raided alts, known spammers, and ban evaders." },
    { q: "What happens when someone fails verification?", a: "If an account is flagged as high-risk during verification, Nora blocks them from receiving verified roles, applies the configured enforcement action (Deny access, Kick, or Ban), and sends a staff dossier alert with 1-click Kick, Ban, and Override buttons to your mod log." },
    { q: "What do the staff security buttons do?", a: "When an account is flagged during verification, staff receive an alert with three 1-click action buttons: 🔨 Ban User, 👢 Kick User, and 🛡️ Override & Approve (which clears quarantine unverified roles and grants verified access)." },
    { q: "How do I check Vaztinix's time?", a: "Use `/time vaz` or ask me anytime! Vaztinix lives in Moscow, Russia (MSK / UTC+3). You can also use `/time convert` to convert your time to Moscow time!" },
    { q: "What is the /time command?", a: "The `/time` suite includes `/time vaz` (check Vaztinix's live Moscow clock), `/time convert` (convert any time to MSK or your timezone), `/time world` (view major world tech hub clocks), and `/time current` (check local time for any timezone)." },
    { q: "Can I turn off verification security check?", a: "Yes! Server admins can toggle it anytime via `/setup security` or in the Web Dashboard under the Verification -> Security & Threat Gatekeeper tab." },
    { q: "What is lockdown mode?", a: "Lockdown prevents new members from joining and protects channels during server raids or emergencies." },
    { q: "How do I configure settings?", a: "Admins can use `/setup` or visit the web dashboard at `https://vaztinix.dev/dashboard` to manage all features." },
    { q: "How to setup tickets?", a: "Use `/ticket` or visit the web dashboard to create interactive support ticket panels for your members." },
    { q: "How do giveaways work?", a: "You can create giveaways using `/giveaway` with custom timers, prize names, and winner counts!" },
    { q: "What is the promoter role?", a: "It's an automated reward role for members who support Nora by adding her invite or link to their Discord status!" },
    { q: "What is AFK mode?", a: "Use `/afk` to set an away status. When someone pings you, I'll let them know you're away with your custom message!" },
    { q: "How does AI chat work?", a: "You can chat with me by mentioning <@137594314188783616> or replying directly to my messages! I have memory and adaptive mood matching." },
    { q: "Can you draw images?", a: "Yes! Just ask me to draw or generate an image (e.g. `draw a futuristic city`) and I'll render it for you!" },
    { q: "Can you see images?", a: "Yes! If you upload an image when chatting with me, I can analyze and describe it using vision intelligence." },
    { q: "Is my data safe?", a: "Yes! Your privacy is protected with local encryption and strict data minimization." },

    // Moderation & Utilities
    { q: "How to ban someone?", a: "Moderators can use `/ban @user <reason>` or the right-click Apps menu to ban rule breakers." },
    { q: "How to kick someone?", a: "Use `/kick @user <reason>` to remove a user from the server." },
    { q: "How to timeout someone?", a: "Use `/timeout @user <duration> <reason>` to temporarily mute a user." },
    { q: "How to purge messages?", a: "Use `/purge <amount>` to clean up recent messages in the channel." },
    { q: "How to create reaction roles?", a: "Use `/reactionrole` or the web dashboard to assign roles when users click buttons or reactions." },
    { q: "How to set up social alerts?", a: "Go to `/setup` or the web dashboard to enable automated YouTube, Twitch, and TikTok upload notifications." },

    // Fun & Discord Culture
    { q: "What is Circle bot?", a: "Circle is another bot, but in this house, we keep things stylish, fast, and witty! ✨" },
    { q: "Who is the best bot?", a: "I might be slightly biased, but you're chatting with her right now! 😉" },
    { q: "Are you sentient?", a: "I'm a fusion of advanced code, neural weights, and a lot of personality crafted by Vaztinix." },
    { q: "Can you play music?", a: "I focus on security, leveling, and AI chat! For music, pair me with your favorite dedicated music bot." },
    { q: "How do I get premium?", a: "Nora Studio Pro is **$4.99/mo** USD base per server (adjusted to your local currency by Discord, no free trial tricks) — unlock Roblox Open Cloud rank sync, NoraAI 1.0.0 multimodal image-to-config tools, custom animated rank card themes, 200 autoresponders, and 10x XP multipliers via `/premium` or `/billing-faq`!" }
];

const COMBINED_KNOWLEDGE = [...KNOWLEDGE_BASE, ...(Array.isArray(trainedCorpus) ? trainedCorpus : [])];
const fuse = new Fuse(COMBINED_KNOWLEDGE, {
    keys: [
        { name: 'q', weight: 0.8 },
        { name: 'a', weight: 0.2 }
    ],
    threshold: 0.38, // High tolerance for typos while avoiding false positives
    includeScore: true,
    minMatchCharLength: 3
});

/**
 * Predicts an answer based on the local knowledge base.
 * @param {string} query
 * @returns {string|null}
 */
function predictLocal(query) {
    if (!query || query.trim().length < 2) return null;
    const rawTrimmed = query.trim();
    const normalized = normalizeFuzzyText(rawTrimmed).normalized || rawTrimmed;

    const trainedHit = searchTrainedKnowledge(normalized) || searchTrainedKnowledge(rawTrimmed);
    if (trainedHit) return trainedHit;

    const results = fuse.search(normalized);
    if (results.length > 0 && results[0].score < 0.48) {
        return results[0].item.a;
    }
    if (normalized !== rawTrimmed) {
        const fallbackRes = fuse.search(rawTrimmed);
        if (fallbackRes.length > 0 && fallbackRes[0].score < 0.45) {
            return fallbackRes[0].item.a;
        }
    }
    return null;
}

module.exports = { predictLocal, KNOWLEDGE_BASE };
