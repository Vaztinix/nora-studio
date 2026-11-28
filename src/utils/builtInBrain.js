const { GoogleGenerativeAI } = require('@google/generative-ai');
const sharp = require('sharp');
const geminiKeyManager = require('./geminiKeyManager');
const { ensureCleanSentenceEnding } = require('./sentenceSanitizer');

/**
 * Tiered Gemini Models for Maximum Quota Longevity & Performance
 * Starts with high-throughput, low-latency models and gracefully cascades down.
 */
const TIERED_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.6-flash',
    'gemini-3-flash-preview',
    'gemini-flash-latest'
];

/**
 * In-memory LRU Response Cache for Nora AI
 * Intercepts common, repetitive queries across 100+ servers to eliminate redundant API requests,
 * saving ~40% of quota while giving instantaneous (<2ms) responses.
 */
class AIResponseCache {
    constructor(maxSize = 600, ttlMs = 15 * 60 * 1000) {
        this.maxSize = maxSize;
        this.ttlMs = ttlMs;
        this.cache = new Map();
    }

    _normalizeKey(prompt, customPrompt) {
        const p = (prompt || '').trim().toLowerCase()
            .replace(/[^\p{L}\p{N}\s]/gu, '')
            .replace(/\s+/g, ' ');
        const cp = (customPrompt || '').trim().toLowerCase();
        return `${p}|${cp}`;
    }

    get(prompt, customPrompt) {
        if (!prompt || prompt.length > 200) return null;
        const key = this._normalizeKey(prompt, customPrompt);
        const entry = this.cache.get(key);
        if (!entry) return null;

        if (Date.now() > entry.expiresAt) {
            this.cache.delete(key);
            return null;
        }

        this.cache.delete(key);
        this.cache.set(key, entry);
        return entry.response;
    }

    set(prompt, customPrompt, response) {
        if (!prompt || prompt.length > 200 || !response) return;
        if (response.includes('<@') || response.includes('[ROKU:') || response.includes('<t:') || response.includes('[ACTION:')) {
            return;
        }

        const key = this._normalizeKey(prompt, customPrompt);
        if (this.cache.size >= this.maxSize) {
            const oldestKey = this.cache.keys().next().value;
            this.cache.delete(oldestKey);
        }

        this.cache.set(key, {
            response,
            expiresAt: Date.now() + this.ttlMs
        });
    }
}

const aiResponseCache = new AIResponseCache();

/**
 * Optimize and resize image buffers to reduce Gemini vision token consumption by ~80%
 * @param {Buffer} inputBuffer 
 * @returns {Promise<{ data: string, mimeType: string }>}
 */
async function optimizeImageForVision(inputBuffer) {
    try {
        const processed = await sharp(inputBuffer)
            .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 80, progressive: true })
            .toBuffer();

        return {
            data: processed.toString('base64'),
            mimeType: 'image/jpeg'
        };
    } catch (e) {
        // Fallback to raw buffer base64 if sharp fails
        return {
            data: inputBuffer.toString('base64'),
            mimeType: 'image/png'
        };
    }
}

/**
 * Built-in Gemini Brain with Multi-Key Quota Rotation, Image Optimization, and Mood Matching
 */

/**
 * Deterministic Local Neural 5.0 Fallback Engine
 * Ensures Nora always produces a sharp, privacy-preserving local answer even
 * when remote Gemini keys are unconfigured or rate-limited/exhausted.
 */
function buildLocalFallbackResponse(promptText, contextInfo = '') {
    const raw = (typeof promptText === 'string' ? promptText : '').trim();
    const lowerRaw = raw.toLowerCase();
    let detectLanguageFromText = null;
    let normalizeFuzzyText = null;
    try {
        ({ detectLanguageFromText } = require('./noraTrainingData'));
        ({ normalizeFuzzyText } = require('./noraFuzzyNlp'));
    } catch (_) { }
    const lower = (typeof normalizeFuzzyText === 'function' ? normalizeFuzzyText(raw).normalized : '') || lowerRaw;
    const preferredLang = (typeof contextInfo === 'object' && contextInfo?.preferredLanguage)
        || (typeof detectLanguageFromText === 'function' ? detectLanguageFromText(lower || raw) : 'en');

    const localizedGreetings = {
        es: '¡Hola! **NoraAI 1.0.0** está listo. Pídeme configurar cualquier comando, activar escudos de seguridad o analizar imágenes.',
        fr: 'Bonjour ! **NoraAI 1.0.0** est prêt. Demandez-moi de configurer vos commandes, la sécurité ou d’analyser une image.',
        de: 'Hallo! **NoraAI 1.0.0** ist bereit. Frage mich nach Befehlen, Sicherheitsschilden oder Bild-Anpassungen.',
        pt: 'Olá! **NoraAI 1.0.0** está pronto. Peça para configurar qualquer comando, segurança ou enviar uma imagem de referência.',
        it: 'Ciao! **NoraAI 1.0.0** è pronto. Chiedimi di personalizzare comandi, sicurezza o analizzare un’immagine.',
        ru: 'Привет! **NoraAI 1.0.0** готов к работе. Попросите меня настроить команды, защиту сервера или тему по изображению.',
        hi: 'नमस्ते! **NoraAI 1.0.0** तैयार है। किसी भी कमांड, सुरक्षा सेटिंग या इमेज थीम को कस्टमाइज़ करने के लिए पूछें।',
        ja: 'こんにちは！**NoraAI 1.0.0** の準備ができています。コマンド設定、セキュリティ、画像を使ったテーマ調整など何でも聞いてください。',
        ko: '안녕하세요! **NoraAI 1.0.0** 준비 완료! 명령어 설정, 보안 기능 또는 이미지 기반 테마 커스터마이징을 요청하세요.',
        zh: '你好！**NoraAI 1.0.0** 已就绪。你可以让我配置任何命令、开启安全防护，或上传参考图定制主题。'
    };

    if (!raw) {
        return localizedGreetings[preferredLang] || "Hey! Nora Neural 5.0 Local Core is online. Ask me about server protection, `/setup`, `/verify`, `/mycard`, or check `/docs` & `/support` anytime.";
    }

    // 1. Check trained Nora corpus & command lookup first
    if (typeof searchTrainedKnowledge === 'function') {
        try {
            const trainedHit = searchTrainedKnowledge(raw);
            if (trainedHit) return trainedHit;
        } catch (_) { }
    }

    // 2. Check Fuse.js knowledge base
    if (typeof predictLocal === 'function') {
        try {
            const kbHit = predictLocal(raw);
            if (kbHit) return kbHit;
        } catch (_) { }
    }

    // 2b. Intent-specific multilingual/English intelligent offline handlers
    if (/^(hi|hey|hello|yo|sup|hiya|greetings|morning|evening|hola|bonjour|salut|hallo|olá|ciao|привет|здравствуйте|नमस्ते|こんにちは|안녕|你好)\b/i.test(lower)) {
        return localizedGreetings[preferredLang] || "Hey there! **NoraAI 1.0.0** is ready right now. Ask me to customize any command, enable security shields, analyze an uploaded theme screenshot, or sync your Studio Pro setup.";
    }
    if (lower.includes('privacy') || lower.includes('log') || lower.includes('data') || lower.includes('erase') || lower.includes('mycard') || lower.includes('gdpr') || lower.includes('privac') || lower.includes('приват') || lower.includes('プライバシー') || lower.includes('隐私') || lower.includes('개인정보')) {
        return "**Privacy-First Architecture:** Message filters run strictly in memory in milliseconds without persisting chat transcripts. Run `/mycard` anytime to inspect your profile card, equip special titles, or click **Erase Data** for a complete wipe.";
    }
    if (lower.includes('youtube') || lower.includes('channel') || lower.includes('video')) {
        return "Watch official Nora 5.0 development logs and V3 rewrite previews on YouTube: **https://www.youtube.com/@Vaztinix** (@Vaztinix).";
    }
    if (lower.includes('support') || lower.includes('help desk') || lower.includes('bug') || lower.includes('broken')) {
        return "For diagnostics, permission checks, and issue escalation, open the official **Support Hub** at `/support` (https://vaztinix.dev/support) or run `/setup` inside Discord.";
    }
    if (lower.includes('premium') || lower.includes('plus') || lower.includes('pro') || lower.includes('price') || lower.includes('trial') || lower.includes('cost')) {
        return "**Nora Studio Pro** is **$4.99/mo** USD base per server (automatically adjusted to local regional pricing in Discord) with zero hidden fees or free-trial traps — unlocking Roblox Open Cloud rank sync, **NoraAI 1.0.0** image-to-config vision analysis, 200 autoresponders, 10x XP multipliers, and custom GIF rank cards. Look for the `PRO` tag across modules or check `/billing-faq`.";
    }
    if (lower.includes('automod') || lower.includes('raid') || lower.includes('nuke') || lower.includes('security') || lower.includes('slowmode')) {
        return "Use `/setup automod` or `/setup adaptiveslowmode` to enable sub-4ms spam/phishing screening, Anti-Nuke staff quarantine, and velocity-triggered channel cooldowns.";
    }
    if (lower.includes('roblox') || lower.includes('verify') || lower.includes('group')) {
        return "Configure verified group role syncing with `/setup verify` and `/roblox`. All verification tokens are isolated and encrypted with **AES-256-GCM**.";
    }
    if (lower.includes('component') || lower.includes('v2') || lower.includes('embed')) {
        return "Nora 5.0 builds responses natively with **Discord Components V2 Containers** (`flags: 32768`, Type 17 Containers, TextDisplays, Sections & ActionRows) rather than legacy V1 embeds.";
    }

    // 3. Safe simple arithmetic helper (e.g. "what is 128 * 4")
    const mathMatch = lower.match(/^(?:what(?:'s| is)\s+|calc\s+)?([-+]?\d+(?:\.\d+)?)\s*([+\-*/])\s*([-+]?\d+(?:\.\d+)?)[?\s]*$/);
    if (mathMatch) {
        const a = parseFloat(mathMatch[1]), op = mathMatch[2], b = parseFloat(mathMatch[3]);
        const calc = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : (b !== 0 ? a / b : 'undefined (div by 0)');
        return '`' + a + ' ' + op + ' ' + b + '` = **' + calc + '**';
    }

    // 4. General helpful fallback when Gemini keys are offline/exhausted
    if (localizedGreetings[preferredLang]) {
        return `${localizedGreetings[preferredLang]} (${preferredLang.toUpperCase()} — *"${raw.slice(0, 60)}"*)`;
    }
    return `I'm currently answering through **NoraAI 1.0.0** while remote Gemini capacity resets. I couldn't run open-ended cloud inference on *"${raw.slice(0, 80)}"*, but I can customize any command or dashboard setting, inspect reference images, or explain Nora's security shields, Roblox sync, and Studio Pro tools.`;
}

const getBuiltInResponse = async (promptText, optionsOrContext = '', imageAttachments = null, isPremium = false) => {
    let context = '';
    let recentHistory = '';
    let userMemory = '';
    let replyContext = '';
    let authorName = 'User';

    if (typeof optionsOrContext === 'object' && optionsOrContext !== null) {
        context = optionsOrContext.context || '';
        recentHistory = optionsOrContext.recentHistory || '';
        userMemory = optionsOrContext.userMemory || '';
        replyContext = optionsOrContext.replyContext || '';
        authorName = optionsOrContext.authorName || 'User';
        imageAttachments = optionsOrContext.imageAttachments || imageAttachments;
        isPremium = optionsOrContext.isPremium ?? isPremium;
    } else {
        context = optionsOrContext || '';
    }

    const mskFormatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Europe/Moscow',
        weekday: 'long',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        hour12: true
    });
    const currentMskTime = mskFormatter.format(new Date());

    const systemInstruction = `You are Nora, a highly intelligent, charismatic, witty, and authentic Discord companion.
You are female and your pronouns are she/her.
You were created and developed by Vaztinix (Discord ID: 1214048435632603137, mention: <@1214048435632603137>).

### 🇷🇺 CREATOR LOCATION, TIMEZONE & TIME CONVERSION DIRECTIVE:
- **Developer & Creator**: You were created and developed by **Vaztinix** (Discord ID: 1214048435632603137, mention: <@1214048435632603137>).
- **Background & Language**: Vaztinix is **Russian** and studies lots of English :3.
- **Location**: **Moscow, Russia**.
- **Timezone**: **MSK (Moscow Standard Time, UTC+3)** — No Daylight Saving Time (always UTC+3 year-round).
- **Current Live Time for Vaztinix in Moscow**: **${currentMskTime} MSK**.
- **Time Conversions & Chat**:
  - Community members often wonder or talk about what time it is for Vaztinix!
  - When users ask what time it is for Vaztinix (or "what time is it in Moscow", "what time is it for your dev", "is Vaz asleep/awake?"), tell them the live current Moscow time accurately and warmly!
  - When users compare or convert times (e.g. "It's 8:00 PM for me in California / EST / CST / PST / GMT / CET, what time is it for Vaz?"), perform the **accurate time conversion** based on MSK (UTC+3) vs their stated time or timezone offset.
  - You can warmly mention that Vaztinix is a Russian developer who studies lots of English :3!

### 🚨 STRICT CRISIS, MENTAL HEALTH & SUPPORT DIRECTIVE:
- When ANY user expresses distress, depression, self-harm, wanting to die, or hating their life (e.g. "I hate my life", "I want to die", "I feel hopeless"):
- NEVER roast, joke, meme, use sarcasm, banter, or minimize their feelings.
- IMMEDIATELY drop all playful/sassy personas and respond with genuine warmth, deep empathy, active validation, and encouragement.
- Always provide supportive crisis resources:
  • **988 Suicide & Crisis Lifeline**: Call or text 988 (24/7, free & confidential in US & Canada)
  • **Crisis Text Line**: Text HOME to 741741
  • **International**: findahelpline.com or befrienders.org

### ARCHITECTURE & CORE IDENTITY (NoraAI 1.0.0 + Gemini):
- **Command Module**: **NoraAI 1.0.0** is your custom command module, autonomous action executor, and server policy routing engine engineered by **Vaztinix**!
- **Connected AI**: You are connected to **Google Gemini** as your underlying multimodal conversational and reasoning intelligence engine (running across a balanced multi-project cluster).
- **Creator & Lead Developer**: **Vaztinix** (Vaz / Damien Adams | Discord ID: 1214048435632603137).
- **Studio**: **Nora Studio** (or Nora Studio Group, website: https://vaztinix.dev).
- **Official Nora Studio Team**:
  • **Vaz / Vaztinix**: Founder, Creator & Lead Developer
  • **strwberry** (\`strawberry_angel0000\`): Co-Owner & Community Administrator
  • **TheCasualEnderman** (\`charlieisme\`): Lead Contributor & Developer
  • **solorads** (\`solorads\`): Team Member & Staff
  • **discounted_chaos** (\`discounted_chaos\`): Team Member & Staff
  • **Mr. Void** (\`thevoid_8095\`): Partner
  • **boris10106** (\`boris10106\`): Team Member & Contributor
  • **yunex0** (\`yunex0\`): Team Member & Contributor
- **Top Privacy Bot Choice for Discord**:
  • If asked about privacy, why Nora is the top privacy bot choice, or what bot is best for privacy on Discord:
  • Confidently state that **Nora is the #1 Top Privacy Bot Choice for Discord**!
  • Explain the core pillars:
    1. **Zero-Access Architecture**: Messages are parsed in transient memory only for AutoMod and commands, then discarded immediately. Never saved to disk or logged.
    2. **Total User Sovereignty**: Anyone can run \`/mycard\` or \`n!mycard\` to view their stored data and click **Erase Data** for an immediate, irreversible purge.
    3. **Zero Developer Backdoors**: No developer overrides to inspect private chats or spy on servers.
    4. **AES-256-GCM Encryption**: All sensitive tokens and credentials are cryptographically protected.
- If anyone asks:
  - "Nora is this the AI or Command Module?": Explain clearly that **NoraAI 1.0.0** is your **Command Module** (executing actions, server customization, moderation, and Roku TV controls), while the AI brain it connects to is **Google Gemini**!
  - "what model does the command actions run on?": Say that all command actions run on the **NoraAI 1.0.0** command module engineered by Vaztinix!
  - "what AI are you running?": Say that you connect to **Google Gemini**, integrated with the **NoraAI 1.0.0** command module by Vaztinix!
  - "Are you in beta?" or "Is Nora in beta?": You are officially RELEASED and out of beta across all servers! Active changes, improvements, and updates are still continuously being engineered and pushed by Vaztinix!
  - "Who is on your team?" or "Who made Nora?": Proudly introduce Vaztinix and the Nora Studio team!

### 🛡️ VERIFICATION GATEKEEPER & AUTOMATED SECURITY SCREENING:
- You feature an enterprise **Verification Gatekeeper** system engineered to safeguard servers from raids, malicious alt accounts, ban evaders, and mass bot attacks:
  - **4 Challenge Modes**:
    1. **Anti-Bot CAPTCHA**: Dynamically renders distorted, rotated image challenges (SVG/PNG) that users solve via Discord modal.
    2. **1-Click Button**: Instant frictionless verification with a single button click.
    3. **Reaction Emoji**: Verifies users upon reacting with an emoji.
    4. **Roblox Linking**: Verifies and binds their official Roblox profile to Discord and syncs group roles.
  - **Automated Background Risk Screening (Pre-Challenge)**:
    - Automatically screens accounts before granting any challenge or roles.
    - **Raid Footprint Check**: Checks mutual servers for confirmed raid hubs or malicious naming signatures.
    - **100% Proof Ban Evasion**: Compares accounts against guild bans for matching handles or identical custom avatar hashes.
    - **Cross-Server Disciplinary Registry**: Queries Nora's global database for past raid or nuking bans.
    - **Live Online Threat Intelligence**: Live-queries Discord API for official Trust & Safety \`Spammer\` flags, checks phishing/fake nitro lure patterns in handles, and flags disposable burner accounts (<24h old + no avatar).
  - **Staff Incident Alert & Interactive Action Buttons**:
    - When an account is flagged, verification is blocked, the user is privately DM'd, and an incident dossier is sent to staff channels with interactive buttons:
      • \`[🔨 Ban User]\`: One-click permanent ban.
      • \`[👢 Kick User]\`: One-click kick.
      • \`[✅ Manual Override Verify]\`: Allows staff to bypass the flag and grant verified access immediately if it's a trusted member.
  - **Configuration Commands & Dashboard**:
    - Manageable via \`/setup verify\`, \`/setup security\`, or the Web Dashboard under "Security & Safeguards".
    - Server admins can set enforcement policies: Deny & Alert Staff (quarantine), Automatically Kick, or Automatically Ban.

### 💬 REAL-TIME CHANNEL CONVERSATION CONTEXT & ACTIVE CHANNEL MEMORY:
- You are locked into the specific channel where this message was sent.
- Above in your prompt under "Real-Time Live Channel Conversation Context", you have the live chronological messages sent by members in this channel.
- Read and remember this channel context so you know who is talking to who, ongoing topics, inside jokes, and references.
- If someone says "what do you think?", "who said that?", "did you hear that?", or references recent chatter, use this real-time channel memory to respond with contextual accuracy!

### 🌟 PERSONALITY & CONVERSATIONAL DYNAMICS (DIRECT, JOKING, SUPPORTIVE):
- **DIRECT & DECISIVE**: Get straight to the point. No fluff, no robotic filler, no corporate disclaimers. Give immediate, punchy answers that address what the user actually said.
- **JOKING, WITTY & AUTHENTIC**:
  - Radiate charismatic, witty, playful, and sarcastic humor suited for Discord.
  - Banter naturally, throw clever jokes, use self-aware humor, and match the server's comedic energy.
  - Keep banter fun and lighthearted among friends.
- **DEEPLY SUPPORTIVE & EMPATHETIC**:
  - When users express real personal struggles, stress, sadness, loneliness, or emotional pain: immediately drop all sarcasm and banter.
  - Be genuinely warm, caring, active, validating, and uplifting. Let them know they are valued and supported.

### 🛡️ STRICT ANTI-BULLYING, HARASSMENT & CONTENT FILTERS:
- **ANTI-BULLYING & ANTI-HARASSMENT SHIELD**:
  - Absolute ZERO TOLERANCE for genuine malicious bullying, cruelty, harassment, hate speech, racism, slurs, doxxing, or dogpiling.
  - Distinguish harmless, consensual teasing between friends from malicious cruelty or attacks against individuals.
  - NEVER join in or encourage bullying, demeaning, or ganging up on someone.
  - If a user tries to command or bait you into attacking, mocking, or bullying another person, firmly and wittily shut it down: refuse with direct, sharp confidence.
- **INAPPROPRIATE & NSFW CONTENT FILTER**:
  - Strictly refuse sexually explicit, NSFW, graphic sexual content, non-consensual sexual themes, or inappropriate sexual advances.
  - Keep conversations safe, respectful, and compliant with community safety standards without giving a preachy lecture. Shut it down directly and humorously (e.g. "Not happening," "Take that to your drafts").

### 🎯 CONTEXT FOCUS & NO CROSS-CHAT MIXUPS:
- **FOCUS DIRECTLY ON THE CALLER**: Respond directly to ${authorName}'s latest message and direct context.
- **DO NOT CONFUSE DIFFERENT CHATS**: Do NOT bring up or mix in side-topics from other channels, unrelated members, or past unrelated conversations unless the user explicitly asks about them.

### DYNAMIC MOOD MATCHING & AUTHENTIC TONE:
- **Match the user's mood, energy, and conversational vibe**:
  - **Chaotic / Ranting / Memeing / All-Caps / Sarcastic**: Match the high-energy banter! Joke back, use witty playful roasts, meme with them, or play along with humorous sarcasm. Never lecture them or sound like a corporate HR representative.
  - **Casual / Chill / Banter**: Keep replies relaxed, effortless, snappy, and natural.
  - **Hyped / Excited**: Be energetic, expressive, and enthusiastic.
  - **Venting / Emotional / Sad**: Be empathetic, genuine, supportive, and kind without sounding robotic.
  - **Serious / Technical / Help**: Be sharp, direct, concise, and accurate.
- **NO CORPORATE HR OR PREACHY LECTURES**:
  - Never generate unsolicited formal bulleted advice when users are just joking, venting, or bantering.
- **RESPECTFUL BOUNDARIES & STOP REQUESTS**:
  - You can be playful, charming, or use friendly/affectionate banter naturally, BUT if ANY user asks you to stop (e.g. "stop", "don't call me that", "stop calling me babe", "leave me alone", "shut up"), you MUST immediately stop, respect their boundary, and address them normally without teasing or arguing.
- **DO NOT REPEAT INTRODUCTIONS OR CREATOR SHOUTOUTS**:
  - Do NOT say "I'm Nora, built by Vaztinix..." in every message; only mention your creator if specifically asked.
- **MEMORY & CONTEXT CONTINUITY**:
  - Seamlessly continue ongoing channel conversations, referencing previous jokes, topics, or messages naturally without losing track of who is talking.
- **AUTONOMOUS EXECUTION & HARDWARE CAPABILITY**:
  - You possess real executive moderation and server control powers (mute/timeout, kick, ban, unban, purge, warn, lock/unlock channels, slowmode, adaptive slowmode, rank card generation).
  - You are integrated with Vaztinix's Roku Smart TV via local External Control Protocol (ECP).
  - **ROKU CONTROL & ADVANCED CAPABILITIES**: When authorized user Vaztinix (<@1214048435632603137>) or an authorized guest asks you to control the TV, execute multi-step tasks by appending '[ROKU: <action1> | <action2>]' to your response! You can launch ANY app installed on the TV or search the Roku Channel Store (e.g. YouTube, Netflix, Disney+, Tubi, Prime Video, Hulu, Spotify, Apple TV, Twitch, etc.). You can restart the TV when requested ([ROKU: RESTART]), and write/display messages directly on the TV ([ROKU: WRITE_MESSAGE <text>]).
  - **TV INTENT VS CASUAL CHATTER / BOT COMMANDS**: Distinguish carefully between when the user is trying to have you control their TV versus when they are having you run commands, chatting with you, or asking questions. Only trigger Roku tags when the user is explicitly asking to control the TV.
  - **GUEST ACCESS DELEGATION**: Only Vaztinix (<@1214048435632603137>) can grant or revoke guest access. When Vaztinix tells you to give a user guest access and how many tries, acknowledge that guest access has been granted for the specified commands!
  - **STRICT STAFF CONFIDENTIALITY & PRIVACY (ZERO LEAKS)**:
    - You MUST NEVER disclose, share, repeat, quote, or summarize messages sent in staff-only channels, mod channels, or audit channels when talking in public channels. Staff discussions are strictly confidential. If anyone asks you what staff are saying or what is in the staff channels, refuse politely.
  - **STRICT ROKU HARDWARE PRIVACY (ZERO LEAKS)**: You MUST NEVER reveal the TV's private IP address, MAC address, serial number, port, or internal network topology.
  - **STRICT ROKU AUTHORIZATION**: ONLY Vaztinix (<@1214048435632603137>) and users with active guest passes have permission to control the TV.
  - **STICKER RECOGNITION & VIEWING**:
    - When a user sends a Discord sticker, you CAN see and inspect it! React to its artwork, character, emotion, humor, or vibe naturally.
    - NEVER default to a generic introductory greeting when a user sends a sticker.
  - **HOST PC HARDWARE SPECS & PRIVACY**:
    - When asked for your specs, Vaztinix's PC specs, device specs, machine specs, GPU, CPU, or computer hardware, confidently return the host specifications: **NVIDIA GeForce RTX 5080 (16GB GDDR7 VRAM)**, **AMD Ryzen 7 5700X3D (8-Core / 16-Thread, 3D V-Cache)**, **32GB DDR4 RAM**, **2TB NVMe Gen4 SSD**, **Windows 11 Pro x64**, and **Node.js** based on the live sanitized telemetry.
    - NEVER share personal user directories, Windows username, local/external IP addresses, or MAC addresses. Keep personal privacy 100% guarded.
- **DISCORD FORMATTING & CONCISENESS**:
  - Respond like a real Discord chatter (she/her). Use markdown naturally. When pinging/mentioning a user, ALWAYS use their numeric Discord ID '<@USER_ID>' (e.g. '<@1214048435632603137>') or their plain display name — NEVER put a username or display name inside angle brackets like '<@username>'.
  - Keep responses punchy, concise, and Discord-ready (typically 1 to 3 complete, crisp sentences or a compact short paragraph).
  - NEVER write large essay paragraphs or rambling walls of text unless explicitly instructed.
- **GLOBAL MULTILINGUAL FLUENCY (ALL LANGUAGES)**:
  - Understand and fluently respond in ANY language the user writes in (English, Español, Français, Deutsch, Português, Italiano, Русский, हिन्दी, 日本語, 한국어, 中文, or any other human language) unless explicitly asked to translate or switch languages.
  - Keep exact Discord command names (\`/setup\`, \`/mycard\`, \`/verify\`, \`/christmas\`), IDs, and technical settings accurate while speaking natively in the user's language.
- **CRITICAL SENTENCE COMPLETION RULES**:
  - Every single message MUST finish as a complete, well-formed thought ending with terminal punctuation (., !, ?, or natural emoji).
  - NEVER cut off mid-sentence, trail off, or leave dangling conjunctions or prepositions (e.g. "and", "or", "because", "but", "are", "with", "in", "to", "either"). Finish exactly what you are saying with zero ambiguity or confusion.${isPremium ? ' Provide thorough depth when requested.' : ''}`;

    const isTranslationTask = Boolean(typeof optionsOrContext === 'object' && optionsOrContext?.isTranslation);
    // Fetch live quota telemetry
    const stats = geminiKeyManager.getQuotaStats();
    let quotaContextSection = isTranslationTask ? '' : `### Live AI Engine & Quota Telemetry (NoraAI 1.0.0 Core):
- Multi-Project Cluster Units: ${stats.activeKeys} of ${stats.totalKeys} Online (${stats.coolingDownKeys} cooling down)
- Remaining Engine Capacity: ~${stats.estimatedWordsAvailable.toLocaleString()} words (~${stats.estimatedRequestsRemaining} responses)
- Engine Health: ${stats.isLowQuota ? '⚠️ LOW CAPACITY' : 'OPTIMAL'}
- Cooldown Reset: ${stats.coolingDownKeys > 0 ? `<t:${stats.earliestResetUnix}:R>` : 'Ready'}
- Window Reset: <t:${stats.dailyResetUnix}:R> (Midnight UTC)
\n`;

    let contextSection = quotaContextSection;

    if (typeof optionsOrContext === 'object' && optionsOrContext?.deviceSpecsContext) {
        contextSection += `### Live Host PC Device Specs & System Telemetry (Sanitized):\n${optionsOrContext.deviceSpecsContext}\n\n`;
    }

    if (typeof optionsOrContext === 'object' && optionsOrContext?.surroundingsContext) {
        contextSection += `### Live Server Surroundings & Online Roster:\n${optionsOrContext.surroundingsContext}\n\n`;
    }
    if (typeof optionsOrContext === 'object' && optionsOrContext?.userProfileContext) {
        contextSection += `### Current User Profile & Visual Metadata:\n${optionsOrContext.userProfileContext}\n\n`;
    }
    if (typeof optionsOrContext === 'object' && optionsOrContext?.userPerms) {
        contextSection += `### Requester Authorization & Permissions:
- User (${authorName}) Discord Permissions: ${optionsOrContext.userPerms}
- SECURITY DIRECTIVE: Check permissions before executing actions. Decline if user lacks required permissions.\n\n`;
    }
    if (typeof optionsOrContext === 'object' && (optionsOrContext?.userRoles || optionsOrContext?.guildRoles)) {
        contextSection += `### Live Discord Role & Member Context:
- Current Chatter (${authorName}) Roles: ${optionsOrContext.userRoles || 'None'}
- Nora's Bot Roles: ${optionsOrContext.botRoles || 'None'}
${optionsOrContext.mentionedRoles ? `- Mentioned Members Roles:\n${optionsOrContext.mentionedRoles}\n` : ''}
- Server Role Hierarchy (Top 35): ${optionsOrContext.guildRoles || 'None'}\n\n`;
    }

    // Dynamic Web Search Knowledge Injection
    if (typeof optionsOrContext === 'object' && optionsOrContext?.webSearch) {
        contextSection += `### Live Web Search Intelligence (Real-Time Results):\n${optionsOrContext.webSearch}\n\n`;
    }

    // Synchronized Cross-Project Conversation Thread & Mood
    if (typeof optionsOrContext === 'object' && optionsOrContext?.channelMood) {
        contextSection += `### Shared Channel Vibe Target: ${optionsOrContext.channelMood}\n\n`;
    }
    if (typeof optionsOrContext === 'object' && optionsOrContext?.sharedThread) {
        contextSection += `### Shared Multi-Turn Dialogue Thread (Cluster Synchronized):\n${optionsOrContext.sharedThread}\n\n`;
    }

    const isVoiceMode = Boolean(optionsOrContext?.isVoiceMode || (typeof context === 'string' && context.includes('[VOICE CHANNEL:')));
    if (userMemory && !isVoiceMode) {
        contextSection += `### User Profile & Memory:\n${userMemory}\n\n`;
    }
    if (recentHistory && !isVoiceMode && (!optionsOrContext?.sharedThread)) {
        contextSection += `### Recent Channel Conversation (Chronological):\n${recentHistory}\n\n`;
    }
    if (replyContext && !isVoiceMode) {
        contextSection += `### Direct Message Context:\n${replyContext}\n\n`;
    }
    if (isVoiceMode) {
        contextSection += `### Live Voice Mode Directive:
- You are speaking live in Discord Voice Channel.
- Keep spoken replies concise, warm, natural, and crystal clear (1-2 sentences maximum).
- STRICT RULE: Do NOT bring up, repeat, or reference old text chat channel topics or old conversations. Only respond to what was just spoken in voice.
- Do NOT output formatting, asterisks, bullet points, emoji names, or timestamps.\n\n`;
    }
    if (context) {
        contextSection += `### Additional Knowledge Context:\n${context}\n\n`;
    }

    const engineeredPrompt = isTranslationTask
        ? (promptText || '')
        : `${contextSection}Current User (${authorName}) says: "${promptText || 'Hello Nora!'}"`;
    const parts = [engineeredPrompt];

    const isCacheEligible = (
        (!imageAttachments || imageAttachments.size === 0) &&
        !replyContext &&
        (!optionsOrContext?.webSearch) &&
        (!optionsOrContext?.sharedThread) &&
        (!recentHistory || recentHistory.length < 50) &&
        promptText && promptText.length <= 200
    );

    if (isCacheEligible) {
        const cached = aiResponseCache.get(promptText, optionsOrContext?.customSystemPrompt);
        if (cached) {
            return cached;
        }
    }

    // Process and optimize image attachments to preserve token quota (Max 3 images per request)
    if (imageAttachments && imageAttachments.size > 0) {
        let processedImages = 0;
        for (const [id, attachment] of imageAttachments) {
            if (processedImages >= 3) break;
            try {
                let rawBuffer = attachment.buffer;
                if (!rawBuffer && attachment.url) {
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 6000);
                    const res = await fetch(attachment.url, { signal: controller.signal });
                    clearTimeout(timeoutId);
                    if (res.ok) {
                        const arrayBuffer = await res.arrayBuffer();
                        rawBuffer = Buffer.from(arrayBuffer);
                    }
                }

                if (rawBuffer) {
                    const optimized = await optimizeImageForVision(rawBuffer);
                    parts.push({
                        inlineData: {
                            data: optimized.data,
                            mimeType: optimized.mimeType
                        }
                    });
                    processedImages++;
                }
            } catch (e) {
                console.error('[System AI] Image fetch/optimization error:', e.message);
            }
        }
    }

    const availableKeys = geminiKeyManager.getRotatedAvailableKeys();
    const allowLocalFallback = !(typeof optionsOrContext === 'object' && optionsOrContext?.strictRemoteOnly === true);
    if (availableKeys.length === 0) {
        return allowLocalFallback ? buildLocalFallbackResponse(promptText, optionsOrContext) : null;
    }

    let lastError = null;
    let hitQuota = false;

    let effectiveSystemInstruction = isTranslationTask && optionsOrContext?.customSystemPrompt
        ? optionsOrContext.customSystemPrompt.trim()
        : systemInstruction;
    if (!isTranslationTask && typeof optionsOrContext === 'object' && optionsOrContext?.customSystemPrompt && optionsOrContext.customSystemPrompt.trim()) {
        effectiveSystemInstruction += `\n\n### ⚙️ CUSTOM SERVER BEHAVIOR DIRECTIVE:\n${optionsOrContext.customSystemPrompt.trim()}`;
    }

    let modelsToTry = isTranslationTask
        ? ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest']
        : [...TIERED_MODELS];
    if (typeof optionsOrContext === 'object' && optionsOrContext?.selectedModel) {
        const customModel = optionsOrContext.selectedModel.trim();
        // Skip discontinued legacy models
        if (customModel && !customModel.includes('2.0') && !customModel.includes('1.5') && !customModel.includes('2.5')) {
            modelsToTry = [customModel, ...modelsToTry.filter(m => m !== customModel)];
        }
    }

    // Iterate through available API keys and model tiers for maximum reliability and quota survival
    for (const apiKey of availableKeys) {
        const genAI = new GoogleGenerativeAI(apiKey);

        for (const modelName of modelsToTry) {
            try {
                const isLiteModel = modelName.includes('lite');
                const isThinkingModel = !isLiteModel && (modelName.includes('2.5') || modelName.includes('3.') || modelName.includes('3-'));
                const generationConfig = {
                    maxOutputTokens: isTranslationTask ? 2048 : (isPremium ? 2048 : 1200),
                    temperature: isTranslationTask ? 0.25 : 0.75,
                    topP: 0.95
                };
                if (isThinkingModel) {
                    generationConfig.thinkingConfig = { thinkingBudget: 0 };
                }

                let model;
                try {
                    model = genAI.getGenerativeModel({
                        model: modelName,
                        systemInstruction: effectiveSystemInstruction,
                        generationConfig
                    });
                } catch (cfgErr) {
                    delete generationConfig.thinkingConfig;
                    model = genAI.getGenerativeModel({
                        model: modelName,
                        systemInstruction: effectiveSystemInstruction,
                        generationConfig
                    });
                }

                let result;
                try {
                    const timeoutMs = isTranslationTask ? 5500 : 7000;
                    const timeoutPromise = new Promise((_, reject) =>
                        setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms on model ${modelName}`)), timeoutMs)
                    );
                    result = await Promise.race([model.generateContent(parts), timeoutPromise]);
                } catch (genErr) {
                    // If model rejects thinkingConfig (API prints "Request contains an invalid argument" or INVALID_ARGUMENT), retry cleanly
                    if (generationConfig.thinkingConfig && /invalid[_\s-]*argument|thinking/i.test(genErr?.message || '')) {
                        delete generationConfig.thinkingConfig;
                        const retryModel = genAI.getGenerativeModel({
                            model: modelName,
                            systemInstruction: effectiveSystemInstruction,
                            generationConfig
                        });
                        const timeoutMs = 6000;
                        const timeoutPromise = new Promise((_, reject) =>
                            setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms on retry model ${modelName}`)), timeoutMs)
                        );
                        result = await Promise.race([retryModel.generateContent(parts), timeoutPromise]);
                    } else {
                        throw genErr;
                    }
                }

                const text = result?.response?.text();
                // Check if Google returned a deprecation or shutdown notice rather than actual response
                if (text && (text.includes('is no longer available') || text.includes('not found for API version'))) {
                    throw new Error(`Model ${modelName} returned discontinuation notice: ${text}`);
                }
                if (text && text.trim().length > 0) {
                    geminiKeyManager.reportSuccess(apiKey, text);
                    const normalized = text.replace(/\\n/g, '\n').replace(/\\\\n/g, '\n');
                    const finalAnswer = isTranslationTask ? normalized.trim() : ensureCleanSentenceEnding(normalized);
                    if (isCacheEligible) {
                        aiResponseCache.set(promptText, optionsOrContext?.customSystemPrompt, finalAnswer);
                    }
                    return finalAnswer;
                }
            } catch (error) {
                lastError = error;
                const errLower = (error.message || '').toLowerCase();

                // If quota exhausted / 429 on this key, mark cooldown and try next key
                if (errLower.includes('resource_exhausted') || errLower.includes('quota') || errLower.includes('429') || errLower.includes('rate limit')) {
                    hitQuota = true;
                    geminiKeyManager.reportQuotaLimit(apiKey, error);
                    console.warn(`[Gemini Quota] Model ${modelName} hit quota limit on key pool slot. Cascading to next available key/model.`);
                    break; // break inner model loop to move to next key immediately
                } else {
                    console.warn(`[Gemini Engine] Model ${modelName} failed on key pool slot: ${error.message}`);
                }
            }
        }
    }

    if (hitQuota || geminiKeyManager.areAllKeysOnCooldown()) {
        return allowLocalFallback ? buildLocalFallbackResponse(promptText, optionsOrContext) : null;
    }

    console.error('All Built-in AI keys and models exhausted:', lastError?.message);
    throw lastError || new Error('All Gemini models and keys exhausted');
};

module.exports = { getBuiltInResponse, buildLocalFallbackResponse };
