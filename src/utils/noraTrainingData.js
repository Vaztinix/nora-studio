const fs = require('fs');
const path = require('path');
const { normalizeFuzzyText, damerauLevenshtein, fuzzyIncludes } = require('./noraFuzzyNlp');

/**
 * Nora 5.0 Curated Domain Training Corpus
 * Combines command documentation, dashboard setting mappings, Zero-Access architecture specs,
 * and self-hosting knowledge so both online Gemini models and local fallback inference operate cleanly.
 */

let COMMANDS_CATALOG = [];
try {
    const cmdPath = path.join(process.cwd(), 'commands_summary.json');
    if (fs.existsSync(cmdPath)) {
        COMMANDS_CATALOG = JSON.parse(fs.readFileSync(cmdPath, 'utf8'));
    }
    // Also index all command modules inside src/commands/**/*.js so full 69-command suite is trained
    const cmdsDir = path.join(process.cwd(), 'src', 'commands');
    if (fs.existsSync(cmdsDir)) {
        const seenNames = new Set(COMMANDS_CATALOG.map(c => String(c.name || '').toLowerCase()));
        const walkCmds = (dir, cat) => {
            for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
                const full = path.join(dir, ent.name);
                if (ent.isDirectory()) {
                    walkCmds(full, ent.name);
                } else if (ent.name.endsWith('.js')) {
                    try {
                        const raw = fs.readFileSync(full, 'utf8');
                        const nameM = raw.match(/\.setName\(\s*['"]([a-z0-9_-]+)['"]\s*\)/i);
                        const descM = raw.match(/\.setDescription\(\s*['"]([^'"]+)['"]\s*\)/i);
                        const cmdName = nameM ? nameM[1].toLowerCase() : ent.name.replace(/\.js$/, '').toLowerCase();
                        if (!seenNames.has(cmdName)) {
                            seenNames.add(cmdName);
                            COMMANDS_CATALOG.push({
                                name: cmdName,
                                description: descM ? descM[1] : `${cat || 'Nora'} command module (/${cmdName} & n!${cmdName}).`,
                                category: cat || 'utility'
                            });
                        }
                    } catch (_) {}
                }
            }
        };
        walkCmds(cmdsDir, 'core');
    }
} catch (_) {}

const CORE_SYSTEM_TRAINING = [
    {
        q: 'What is Zero-Access privacy architecture?',
        a: 'Nora evaluates AutoMod filters and prefix commands cleanly in transient memory in milliseconds without writing chat transcripts to disk. Webhook/API credentials use AES-256-GCM encryption, and `/mycard` lets any member inspect or permanently erase their personal data.',
        tags: ['privacy', 'zero-access', 'mycard', 'gdpr']
    },
    {
        q: 'What is NoraAI 1.0.0 and how is it trained?',
        a: 'NoraAI 1.0.0 replaces legacy AuraV10 as Nora Studio\'s hybrid command and server customization engine powered by Google Gemini reasoning and local vector retrieval (`npm run train` -> `aura_vector_graph.json`). It customizes features, individual commands, and visual themes with live step tracking and per-server Audit Logs.',
        tags: ['train', 'ai', 'noraai', 'gemini', 'copilot', 'weights']
    },
    {
        q: 'How does NoraAI 1.0.0 image upload and permission review work?',
        a: 'Attach or paste reference images into the NoraAI 1.0.0 composer to preview them before sending. NoraAI asks explicit confirmation before reviewing images, extracts palette accents and layout cues with Gemini Vision, and displays an active process tracker while applying your theme and module suggestions.',
        tags: ['image', 'upload', 'vision', 'preview', 'permission', 'theme']
    },
    {
        q: 'Can NoraAI 1.0.0 customize individual commands?',
        a: 'Yes! Ask NoraAI 1.0.0 to enable, disable, inspect, or tune any of Nora\'s 71 commands (e.g., "disable /guess and enable /christmas" or "enable all moderation commands") and it syncs `disabledCommands` and command module cards automatically.',
        tags: ['command', 'commands', 'customize', 'disable', 'enable']
    },
    {
        q: 'How does Threat Shield and Staff Quarantine work?',
        a: 'Threat Shield combines sub-4ms AutoMod filtering (invites, phishing links, slurs, caps, Zalgo, duplicates) with Staff Quarantine monitoring. If an admin executes destructive deletions or bans beyond your configured threshold, Nora strips elevated roles, quarantines the account, logs a case, and alerts the guild owner.',
        tags: ['automod', 'security', 'antinuke', 'quarantine', 'raid']
    },
    {
        q: 'How does Adaptive Slowmode configure channel rate limits?',
        a: 'Velocity Slowmode tracks message frequency across monitored channels, automatically raising slowmode between 3s and 10s during chat surges and decaying cleanly back to 0s once traffic normalizes.',
        tags: ['slowmode', 'velocity', 'flood', 'ratelimit']
    },
    {
        q: 'How does Verification and Roblox Open Cloud sync work?',
        a: 'Configure 1-Click button, Visual CAPTCHA canvas, or Roblox Open Cloud identity verification via `/setup verify` or Dashboard Verification. Group rank bindings map Roblox ranks directly to Discord roles with pre-entry threat screening against known spammer flags and ban evasion.',
        tags: ['verify', 'roblox', 'captcha', 'groups', 'roles']
    },
    {
        q: 'How do Discord Components V2 messages work in Nora 5.0?',
        a: 'Nora builds interactive command responses using native Discord Components V2 Type 17 Containers (`MessageFlags.IsComponentsV2 = 32768`), TextDisplays, Separators, Sections, and ActionRows instead of legacy V1 embeds.',
        tags: ['components', 'v2', 'containers', 'webhooks', 'embeds']
    },
    {
        q: 'What does Nora Studio Pro cost and what do Pro tags unlock?',
        a: 'Nora Studio Pro is $4.99/mo USD base per server (localized regionally via Discord App Directory) with zero free-trial traps. Modules marked with a PRO tag unlock NoraAI 1.0.0 multimodal image-to-config vision, 200 autoresponders, animated GIF rank cards, 25 role rewards, 10x XP multipliers, instant Roblox sync, and 20 split audit log channels.',
        tags: ['pro', 'premium', 'billing', 'price', 'trial', 'tags']
    },
    {
        q: 'How do I equip Special Titles and customize my Profile, Notifications, and Settings?',
        a: 'Participate in seasonal events like `/christmas` or secret hunts (`/secret`) to unlock Special Titles equippable in `/mycard` or the Dashboard Profile tab. Notifications & Settings customize push alerts, motion animations, language, and server entitlement slots.',
        tags: ['profile', 'settings', 'notifications', 'titles', 'mycard', 'christmas']
    },
    {
        q: 'How do I self-host Nora Bot, the Web Dashboard, or both?',
        a: 'Follow Steps 1–7 in `SELF_HOSTING.md` or `/docs#self-hosting`, run `npm run setup` for the under-1-minute setup assistant, or launch individual packages: `npm run web`, `npm run bot`, or `npm run full`.',
        tags: ['install', 'selfhost', 'setup', 'package', 'docker', 'localhost']
    },
    {
        q: 'Where do I get support or follow official updates?',
        a: 'Open the built-in Support Hub at `/support` for diagnostics and permission checklists, inspect live telemetry at `/status` (plus `/api/status/report`), or watch engineering updates on YouTube at `@Vaztinix`.',
        tags: ['support', 'youtube', 'vaztinix', 'status', 'help']
    },
    {
        q: 'What community insights and analytics does Nora track?',
        a: 'The Pulse Overview & Community Insights deck tracks active members, weekly chat velocity, voice concurrency, AutoMod interception rates, verification funnel completion, starboard reaction trends, and exportable audit logs — without recording raw message contents.',
        tags: ['insights', 'analytics', 'telemetry', 'stats', 'overview']
    },
    {
        q: 'How do TempVC, Sticky Messages, Suggestions, and Components V2 work in Interaction Studio?',
        a: 'Open Interaction Studio inside Server Configuration (`tab-interaction-studio`) to enable TempVC Join-to-Create rooms (`{user}\'s Lounge`), channel Sticky Messages, Community Suggestions & Polls with auto-threads, and Components V2 Type 17 Container Cards.',
        tags: ['tempvc', 'sticky', 'suggestions', 'polls', 'components', 'interaction']
    },
    {
        q: 'What Economy, Arcade, Trivia, Giveaways V2, and Utility automation features does Nora include?',
        a: 'Server Configuration includes an Economy & Role Shop (`Nora Coins`), Trivia & Tournament Brackets, Giveaways V2 with booster/Pro 2x weights, Christmas Event & `Winter Envoy` title unlocks, Custom `/tag` macros, Scheduled Bump alerts, Voice Stat Counters, and Anti-Nuke Vault auto-restore.',
        tags: ['economy', 'shop', 'trivia', 'tournaments', 'giveaways', 'winter', 'christmas', 'tags', 'antinuke']
    },
    {
        q: '¿Qué es Nora y cómo configuro privacidad, comandos o idioma en español?',
        a: 'Nora es un bot de Discord con arquitectura Zero-Access (procesamiento en memoria RAM, cifrado AES-256-GCM y borrado en 1 clic con `/mycard`). Usa `/setup`, el panel web o NoraAI 1.0.0 en cualquier idioma.',
        tags: ['es', 'español', 'privacidad', 'comandos', 'configurar', 'seguridad', 'idioma']
    },
    {
        q: 'Qu\'est-ce que Nora et comment configurer la sécurité et les commandes en français ?',
        a: 'Nora traite les filtres en mémoire vive sans enregistrer les messages privés (AES-256-GCM pour les jetons). Gérez les modules avec `/setup`, `/mycard`, `/verify` et NoraAI 1.0.0.',
        tags: ['fr', 'français', 'sécurité', 'commandes', 'confidentialité', 'langue']
    },
    {
        q: 'Wie richte ich Nora, Zero-Access-Datenschutz und Befehle auf Deutsch ein?',
        a: 'Nora arbeitet datenschutzfreundlich (RAM-Verarbeitung, AES-256-GCM, `/mycard`). Konfiguriere AutoMod, Anti-Raid, Verifizierung (`/verify`) und Befehle im Dashboard oder über NoraAI 1.0.0.',
        tags: ['de', 'deutsch', 'datenschutz', 'sicherheit', 'befehle', 'einrichten']
    },
    {
        q: 'Como configurar o Nora Bot, segurança, /verify e comandos em português?',
        a: 'O Nora utiliza arquitetura Zero-Access em memória RAM e criptografia AES-256-GCM. Use `/setup`, `/mycard` e o NoraAI 1.0.0 para personalizar recursos e comandos em português.',
        tags: ['pt', 'português', 'segurança', 'comandos', 'configurar', 'privacidade']
    },
    {
        q: 'Come funziona Nora e come configurare sicurezza e comandi in italiano?',
        a: 'Nora protegge la privacy con elaborazione in memoria RAM, cifratura AES-256-GCM e comando `/mycard`. Gestisci ogni funzione o comando con `/setup` e NoraAI 1.0.0.',
        tags: ['it', 'italiano', 'sicurezza', 'comandi', 'privacy', 'configurazione']
    },
    {
        q: 'Как настроить Nora, приватность Zero-Access и команды на русском языке?',
        a: 'Nora обрабатывает сообщения только в оперативной памяти (Zero-Access, шифрование AES-256-GCM, удаление данных через `/mycard`). Управляйте модулями и командами через `/setup`, панель и NoraAI 1.0.0.',
        tags: ['ru', 'русский', 'приватность', 'безопасность', 'команды', 'настройка']
    },
    {
        q: 'Nora में गोपनीयता, सुरक्षा और कमांड को हिंदी में कैसे सेट करें?',
        a: 'Nora Zero-Access आर्किटेक्चर (RAM प्रोसेसिंग, AES-256-GCM एन्क्रिप्शन और `/mycard` डेटा नियंत्रण) पर चलता है। `/setup` और NoraAI 1.0.0 से सभी सेटिंग्स बदलें।',
        tags: ['hi', 'हिंदी', 'हिन्दी', 'सुरक्षा', 'कमांड', 'गोपनीयता', 'सेटिंग्स']
    },
    {
        q: 'Noraのプライバシー設計、セキュリティ設定、コマンドを日本語でどう設定しますか？',
        a: 'NoraはRAMのみでのZero-Access処理とAES-256-GCM暗号化を採用し、`/mycard`でデータ削除が可能です。`/setup`やNoraAI 1.0.0から全機能とコマンドを設定できます。',
        tags: ['ja', '日本語', 'プライバシー', 'セキュリティ', 'コマンド', '設定']
    },
    {
        q: '한국어로 Nora 보안, 개인정보 보호 및 명령어를 어떻게 설정하나요?',
        a: 'Nora는 Zero-Access RAM 처리 및 AES-256-GCM 암호화를 사용하며 `/mycard`로 내 데이터를 관리할 수 있습니다. `/setup` 및 NoraAI 1.0.0으로 모든 모듈과 명령어를 설정하세요.',
        tags: ['ko', '한국어', '보안', '개인정보', '명령어', '설정']
    },
    {
        q: '如何用中文配置 Nora 的隐私保护、安全盾牌和机器人命令？',
        a: 'Nora 采用纯内存 Zero-Access 隐私架构与 AES-256-GCM 加密，可通过 `/mycard` 一键清除个人数据。使用 `/setup` 或 NoraAI 1.0.0 即可管理所有模块与命令。',
        tags: ['zh', '中文', '隐私', '安全', '命令', '设置', '配置']
    },
    {
        q: 'Can NoraAI open another server manager, change colors, switch filters, or log me out?',
        a: 'Yes! NoraAI 1.0.0 supports cross-server navigation (`"open <server name>"`, strictly checking Manage Server / Administrator permissions), live filter & layout toggles (`"filter servers to active"`, `"switch to list view"`, `"filter notifications to warnings"`), color updates (`"change rank card color to crimson"`, `"set accent color to #5e6ad2"`), Delayed Tasks, Tutorial replay, My Data inspection, and safe sign-out confirmation — even with typos.',
        tags: ['copilot', 'navigation', 'server', 'permission', 'color', 'filter', 'logout', 'typo', 'spell']
    },
    {
        q: 'How do Delayed Tasks work inside Notifications and Reminders?',
        a: 'Open Dashboard -> Notifications and switch the composer from Personal Reminder to **Delayed Task**. Pick a managed server and schedule a future action (`update_setting`, `channel_slowmode`, `channel_lockdown`, or `channel_announcement`) after verification of your guild management permissions.',
        tags: ['delayed', 'task', 'schedule', 'slowmode', 'lockdown', 'reminder', 'automation']
    },
    {
        q: 'How do I inspect or delete specific categories in My Data?',
        a: 'Open **Profile** or **Settings -> My Data (Data Sovereignty)** to see an auto-grouped inventory organized by storage location (Identity & Sessions, Community Guild Records, Reminders/Inbox/Notifications, External Connections & Hosting, and AI Memory). You can wipe an entire category or delete individual records/fields without erasing everything.',
        tags: ['mydata', 'privacy', 'delete', 'erase', 'sovereignty', 'groups', 'location']
    },
    {
        q: 'Where do I start or replay the dashboard tutorial and configure push notifications?',
        a: 'Click **Begin Tutorial** (updates permanently to **Replay Tutorial** across sessions and sign-outs once completed) right next to **Invite Nora** on the Servers screen. Push notification permission prompts once upon opening Dashboard; if dismissed, enable or disable web push anytime inside Settings.',
        tags: ['tutorial', 'replay', 'push', 'notifications', 'settings']
    }
];

function detectLanguageFromText(text) {
    const s = String(text || '').trim();
    if (!s) return 'en';
    if (/[\u0400-\u04FF]/.test(s)) return 'ru';
    if (/[\u0900-\u097F]/.test(s)) return 'hi';
    if (/[\uAC00-\uD7AF]/.test(s)) return 'ko';
    if (/[\u3040-\u309F\u30A0-\u30FF]/.test(s)) return 'ja';
    if (/[\u4E00-\u9FFF]/.test(s)) return 'zh';
    if (/[¿¡ñ]|\b(hola|configurar|seguridad|servidor|comandos|ayuda|privacidad|idioma)\b/i.test(s)) return 'es';
    if (/\b(bonjour|salut|sécurité|serveur|commandes|confidentialité|français|activer)\b/i.test(s)) return 'fr';
    if (/[äöüß]|\b(hallo|sicherheit|datenschutz|befehle|deutsch|einrichten)\b/i.test(s)) return 'de';
    if (/[ãõ]|\b(olá|segurança|servidor|comandos|português|privacidade)\b/i.test(s)) return 'pt';
    if (/\b(ciao|sicurezza|comandi|italiano|server|configura)\b/i.test(s)) return 'it';
    return 'en';
}

function buildCommandTrainingPairs() {
    if (!Array.isArray(COMMANDS_CATALOG)) return [];
    return COMMANDS_CATALOG.map(cmd => ({
        q: `How do I use /${cmd.name}?`,
        a: `\`/${cmd.name}\` (prefix: \`n!${cmd.name}\`) — ${cmd.description}${cmd.category ? ` [Category: ${cmd.category}]` : ''}.`,
        tags: ['command', cmd.name, (cmd.category || '').toLowerCase()]
    }));
}

const NORA_TRAINING_PAIRS = [
    ...CORE_SYSTEM_TRAINING,
    ...buildCommandTrainingPairs()
];

function searchTrainedKnowledge(query) {
    const raw = String(query || '').toLowerCase().trim();
    if (!raw) return null;

    const { normalized: clean, tokens: fuzzyTokens } = normalizeFuzzyText(raw);

    // Exact or fuzzy command reference match (e.g. "/ban", "n!setup", "/stting", "/mycrd")
    const cmdTokenMatch = (clean || raw).match(/(?:\/|n!|n\?)([a-z0-9_-]+)/);
    if (cmdTokenMatch && Array.isArray(COMMANDS_CATALOG)) {
        const targetCmd = cmdTokenMatch[1];
        const hit = COMMANDS_CATALOG.find(c => c.name.toLowerCase() === targetCmd)
            || COMMANDS_CATALOG.find(c => damerauLevenshtein(c.name.toLowerCase(), targetCmd) <= 1);
        if (hit) {
            return `**/${hit.name}** (\`n!${hit.name}\`): ${hit.description} You can run this directly in Discord or configure its module inside the Server Dashboard.`;
        }
    }

    // Score-based Unicode & fuzzy-tolerant match across curated multilingual training corpus
    const detectedLang = detectLanguageFromText(clean || raw);
    const rawTokens = raw.replace(/[^\p{L}\p{N}\s_-]+/gu, ' ').split(/\s+/).filter(w => w.length >= 2);
    const tokens = Array.from(new Set([...(fuzzyTokens || []), ...rawTokens]));
    if (tokens.length === 0) return null;

    let best = null;
    let bestScore = 0;
    for (const item of NORA_TRAINING_PAIRS) {
        const hay = `${item.q} ${item.a} ${(item.tags || []).join(' ')}`.toLowerCase();
        const tagSet = new Set((item.tags || []).map(t => String(t).toLowerCase()));
        let score = (detectedLang !== 'en' && tagSet.has(detectedLang)) ? 2 : 0;
        for (const t of tokens) {
            if (tagSet.has(t)) score += 3;
            else if (hay.includes(t)) score += 1.5;
            else if (t.length >= 4 && fuzzyIncludes(hay, t, 1)) score += 1;
        }
        if (score > bestScore) {
            bestScore = score;
            best = item;
        }
    }

    return bestScore >= 3 && best ? best.a : null;
}

module.exports = {
    NORA_TRAINING_PAIRS,
    COMMANDS_CATALOG,
    CORE_SYSTEM_TRAINING,
    searchTrainedKnowledge,
    detectLanguageFromText
};
