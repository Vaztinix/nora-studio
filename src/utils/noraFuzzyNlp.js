/**
 * Nora 5.0 Fuzzy NLP & Spell-Tolerance Engine
 * Repairs common spelling errors, keyboard transpositions, phonetics, color aliases,
 * and language aliases across bot chat, Gemini fallback, and Copilot command routing.
 */

function damerauLevenshtein(a, b) {
    const s1 = String(a || '');
    const s2 = String(b || '');
    const len1 = s1.length;
    const len2 = s2.length;
    if (!len1) return len2;
    if (!len2) return len1;
    if (s1 === s2) return 0;
    if (Math.abs(len1 - len2) > 3) return 99;

    const dp = Array.from({ length: len1 + 1 }, () => new Array(len2 + 1).fill(0));
    for (let i = 0; i <= len1; i++) dp[i][0] = i;
    for (let j = 0; j <= len2; j++) dp[0][j] = j;

    for (let i = 1; i <= len1; i++) {
        for (let j = 1; j <= len2; j++) {
            const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
            let best = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost
            );
            if (i > 1 && j > 1 && s1[i - 1] === s2[j - 2] && s1[i - 2] === s2[j - 1]) {
                best = Math.min(best, dp[i - 2][j - 2] + cost);
            }
            dp[i][j] = best;
        }
    }
    return dp[len1][len2];
}

const DIRECT_TYPO_MAP = Object.freeze({
    opne: 'open', opnn: 'open', opn: 'open',
    swich: 'switch', swtch: 'switch', chnage: 'change', chng: 'change', chage: 'change', chnge: 'change',
    mange: 'manage', maneg: 'manage', manag: 'manage',
    servr: 'server', srvr: 'server', sever: 'server', servar: 'server', servrs: 'servers', srvrs: 'servers',
    guld: 'guild', glid: 'guild',
    configr: 'configure', configur: 'configure', confg: 'config', cnfg: 'config', configue: 'configure',
    seting: 'setting', setings: 'settings', settngs: 'settings', sttings: 'settings', prefrences: 'preferences',
    dashbord: 'dashboard', dashbaord: 'dashboard', dashbrd: 'dashboard',
    logut: 'logout', logot: 'logout', lgout: 'logout', signout: 'signout', singout: 'signout',
    clor: 'color', colr: 'color', clour: 'color', colur: 'color', colour: 'color', colrs: 'colors',
    acnt: 'accent', accnt: 'accent', theem: 'theme', thme: 'theme',
    filtre: 'filter', flter: 'filter', filtr: 'filter', fltr: 'filter',
    serch: 'search', saerch: 'search', srch: 'search',
    proflie: 'profile', profle: 'profile', prfile: 'profile',
    notifcaton: 'notification', notifcations: 'notifications', notifs: 'notifications', notif: 'notifications',
    warings: 'warnings', warnigs: 'warnings', wrnings: 'warnings', erors: 'errors', errs: 'errors',
    modreation: 'moderation', moderaton: 'moderation', modration: 'moderation',
    slowmod: 'slowmode', slwmode: 'slowmode', slowmde: 'slowmode',
    verfiy: 'verify', verfy: 'verify', verifcation: 'verification', verificaton: 'verification',
    robox: 'roblox', rblx: 'roblox', robx: 'roblox',
    tutrial: 'tutorial', tutoral: 'tutorial', tutorail: 'tutorial', tutoiral: 'tutorial', rplay: 'replay',
    remider: 'reminder', remindr: 'reminder', remndr: 'reminder',
    delaed: 'delayed', delayd: 'delayed', dlayed: 'delayed', schdule: 'schedule', shedule: 'schedule',
    langauge: 'language', langage: 'language', languge: 'language', langugae: 'language', translte: 'translate',
    starbord: 'starboard', strboard: 'starboard',
    tikets: 'tickets', tikcet: 'ticket', tcket: 'ticket', tickts: 'tickets',
    antilnk: 'antilink', antinuk: 'antinuke', antiraid: 'antiraid', autmod: 'automod', automatn: 'automation',
    prvaciy: 'privacy', privcy: 'privacy', privsy: 'privacy', soverignty: 'sovereignty',
    dta: 'data', daat: 'data', mydta: 'mydata', mycard: 'mycard', erse: 'erase', delet: 'delete', delte: 'delete',
    welcom: 'welcome', wlcm: 'welcome', welcme: 'welcome', goodby: 'goodbye', gdbye: 'goodbye',
    rnak: 'rank', levling: 'leveling', levl: 'level', lvl: 'level',
    webhok: 'webhook', webhoks: 'webhooks',
    enabl: 'enable', enble: 'enable', enabel: 'enable', disabl: 'disable', disble: 'disable', dsable: 'disable',
    ownr: 'owner', ownerr: 'owner',
    activ: 'active', unconfgured: 'unconfigured', unconfigred: 'unconfigured',
    grdi: 'grid', lst: 'list', layot: 'layout',
    lokdown: 'lockdown', lockdwn: 'lockdown', anouncement: 'announcement', announcment: 'announcement',
    christms: 'christmas', xmas: 'christmas', holidya: 'holiday',
    emji: 'emoji', emoi: 'emoji', imge: 'image', img: 'image', bckground: 'background', backgroud: 'background', baner: 'banner',
    minimze: 'minimize', colapse: 'collapse', expnd: 'expand', sidbar: 'sidebar',
    spnish: 'spanish', spanih: 'spanish', espanol: 'spanish',
    frensh: 'french', francais: 'french', germn: 'german', deutch: 'german',
    portugese: 'portuguese', italin: 'italian', rusian: 'russian', hndi: 'hindi',
    japanes: 'japanese', korean: 'korean', chineese: 'chinese', engish: 'english',
    crismon: 'crimson', emrald: 'emerald', blu: 'blue', purpl: 'purple', gren: 'green', orang: 'orange', yelow: 'yellow', blak: 'black', whte: 'white'
});

const CANONICAL_VOCAB = [
    'open', 'switch', 'manage', 'server', 'servers', 'guild', 'guilds', 'config', 'configure',
    'settings', 'preferences', 'dashboard', 'logout', 'signout', 'color', 'colors', 'accent',
    'theme', 'primary', 'border', 'filter', 'search', 'profile', 'notifications', 'warnings', 'errors',
    'info', 'success', 'grouped', 'moderation', 'slowmode', 'adaptive', 'verify', 'verification',
    'roblox', 'tutorial', 'replay', 'begin', 'start', 'reminder', 'delayed', 'schedule', 'task',
    'language', 'translate', 'starboard', 'ticket', 'tickets', 'antilink', 'antinuke',
    'antiraid', 'automod', 'security', 'privacy', 'sovereignty', 'data', 'mycard', 'erase',
    'delete', 'welcome', 'goodbye', 'rank', 'leveling', 'webhook', 'webhooks', 'enable',
    'disable', 'active', 'unconfigured', 'grid', 'list', 'layout', 'lockdown', 'announcement',
    'christmas', 'emoji', 'image', 'background', 'banner', 'minimize', 'collapse', 'expand',
    'sidebar', 'analytics', 'overview', 'setup', 'preset', 'topgg', 'members', 'applications',
    'feeds', 'activities', 'autoresponder', 'reaction', 'quarantine', 'selfhost', 'hosting',
    'change', 'set', 'edit', 'update', 'put', 'write', 'rename', 'description', 'title',
    'message', 'text', 'box', 'cancel', 'stop', 'abort', 'turn', 'show', 'hide', 'apply',
    'load', 'revert', 'undo', 'rollback', 'explain', 'describe', 'channel', 'channels',
    'role', 'roles', 'user', 'member', 'command', 'commands', 'button', 'label', 'panel',
    'embed', 'card', 'badge', 'status', 'history', 'invite', 'invites', 'links', 'scam',
    'spam', 'caps', 'zalgo', 'flood', 'threshold', 'multiplier', 'interval', 'delay', 'custom',
    'default', 'module', 'modules', 'feature', 'features', 'create', 'remove', 'reset', 'check',
    'find', 'help', 'please', 'read', 'great', 'good', 'need', 'feed', 'cold', 'old', 'bold',
    'spanish', 'french', 'german', 'portuguese', 'italian', 'russian', 'hindi', 'japanese',
    'korean', 'chinese', 'english', 'crimson', 'emerald', 'purple', 'orange', 'yellow',
    'blue', 'green', 'black', 'white', 'silver', 'violet', 'indigo', 'blurple', 'magenta',
    'turquoise', 'obsidian', 'cobalt', 'amber', 'coral', 'teal', 'cyan', 'gold'
];

const COLOR_MAP = Object.freeze({
    red: '#ef4444', crimson: '#dc2626', ruby: '#e11d48', rose: '#f43f5e', coral: '#fb7185',
    orange: '#f97316', amber: '#f59e0b', gold: '#fbbf24', yellow: '#eab308',
    lime: '#84cc16', green: '#22c55e', emerald: '#10b981', mint: '#34d399',
    teal: '#14b8a6', cyan: '#06b6d4', aqua: '#22d3ee', turquoise: '#2dd4bf',
    sky: '#38bdf8', 'sky blue': '#38bdf8', cobalt: '#2563eb', blue: '#3b82f6',
    indigo: '#6366f1', blurple: '#5e6ad2', discord: '#5865f2', nora: '#5e6ad2',
    purple: '#a855f7', violet: '#8b5cf6', lavender: '#a78bfa', magenta: '#d946ef', pink: '#ec4899',
    white: '#ffffff', silver: '#cbd5e1', gray: '#64748b', grey: '#64748b',
    slate: '#475569', dark: '#0f1014', obsidian: '#08090a', black: '#000000'
});

const LANGUAGE_ALIASES = Object.freeze({
    en: ['english', 'en', 'inglés', 'anglais', 'englisch', 'inglês', 'английский', '英語', '영어', '英语'],
    es: ['spanish', 'español', 'espanol', 'es', 'castellano', 'espagnol', 'spanisch'],
    fr: ['french', 'français', 'francais', 'fr', 'francés', 'französisch'],
    de: ['german', 'deutsch', 'de', 'alemán', 'allemand'],
    pt: ['portuguese', 'português', 'portugues', 'pt', 'portugués'],
    it: ['italian', 'italiano', 'it', 'italien'],
    ru: ['russian', 'русский', 'ru', 'ruso', 'russe'],
    hi: ['hindi', 'हिन्दी', 'हिंदी', 'hi'],
    ja: ['japanese', '日本語', 'ja', 'japonés', 'japonais'],
    ko: ['korean', '한국어', 'ko', 'coreano', 'coréen'],
    zh: ['chinese', '中文', 'zh', 'mandarin', 'chino', 'chinois']
});

function correctFuzzyToken(token) {
    const t = String(token || '').toLowerCase();
    if (!t || t.length < 3) return t;
    if (/^\d+$/.test(t) || t.startsWith('#') || t.startsWith('http')) return t;
    if (DIRECT_TYPO_MAP[t]) return DIRECT_TYPO_MAP[t];
    if (CANONICAL_VOCAB.includes(t)) return t;

    const maxDist = t.length <= 6 ? 1 : 2;
    let bestWord = t;
    let bestDist = maxDist + 1;
    for (const candidate of CANONICAL_VOCAB) {
        if (Math.abs(candidate.length - t.length) > maxDist) continue;
        const d = damerauLevenshtein(t, candidate);
        if (d < bestDist) {
            bestDist = d;
            bestWord = candidate;
            if (d === 1 && t.length <= 6) break;
        }
    }
    return bestDist <= maxDist ? bestWord : t;
}

function normalizeFuzzyText(input) {
    const raw = String(input || '').trim();
    if (!raw) return { raw: '', normalized: '', tokens: [] };

    const normalized = raw
        .toLowerCase()
        .replace(/\bsing\s+out\b/g, 'sign out')
        .replace(/\blog\s+out\b/g, 'logout')
        .replace(/\bmy\s+data\b/g, 'mydata')
        .split(/(\s+)/)
        .map(part => {
            if (/^\s+$/.test(part)) return part;
            if (/^https?:\/\//i.test(part) || /^#[0-9a-f]{3,8}$/i.test(part) || /^<[@#:!]/i.test(part)) return part;
            const m = part.match(/^([^\p{L}\p{N}]*)([\p{L}\p{N}_-]+)([^\p{L}\p{N}]*)$/u);
            if (!m) return part;
            return m[1] + correctFuzzyToken(m[2]) + m[3];
        })
        .join('')
        .replace(/\s+/g, ' ')
        .trim();

    const tokens = normalized
        .replace(/[^\p{L}\p{N}/_-]+/gu, ' ')
        .trim()
        .split(/\s+/)
        .filter(w => w.length >= 2);

    return { raw, normalized, tokens };
}

function resolveColorValue(input) {
    const s = String(input || '').trim().toLowerCase();
    if (!s) return null;

    const hexMatch = s.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);
    if (hexMatch) {
        const h = hexMatch[1];
        return '#' + (h.length === 3 ? h.split('').map(c => c + c).join('') : h).toUpperCase();
    }

    if (COLOR_MAP[s]) return COLOR_MAP[s].toUpperCase();

    for (const [name, hex] of Object.entries(COLOR_MAP)) {
        if (new RegExp(`\\b${name.replace(/\s+/g, '\\s+')}\\b`, 'i').test(s)) {
            return hex.toUpperCase();
        }
    }

    const words = s.split(/\s+/);
    for (const w of words) {
        const fixed = correctFuzzyToken(w);
        if (COLOR_MAP[fixed]) return COLOR_MAP[fixed].toUpperCase();
        for (const [name, hex] of Object.entries(COLOR_MAP)) {
            if (!name.includes(' ') && damerauLevenshtein(w, name) <= (w.length <= 5 ? 1 : 2)) {
                return hex.toUpperCase();
            }
        }
    }
    return null;
}

function resolveLanguageCode(input) {
    const s = String(input || '').trim().toLowerCase();
    if (!s) return null;
    const { normalized } = normalizeFuzzyText(s);
    const hay = `${s} ${normalized}`;

    for (const [code, names] of Object.entries(LANGUAGE_ALIASES)) {
        for (const alias of names) {
            if (alias.length === 2) {
                if (new RegExp(`(?:language|lang|to|in)\\s+${alias}\\b`, 'i').test(hay) || hay.trim() === alias) {
                    return code;
                }
            } else if (hay.includes(alias)) {
                return code;
            }
        }
    }
    return null;
}

function fuzzyIncludes(haystack, needle, maxDist = 2) {
    const h = String(haystack || '').toLowerCase();
    const n = String(needle || '').toLowerCase().trim();
    if (!h || !n) return false;
    if (h.includes(n)) return true;
    const words = h.split(/[\s,._-]+/).filter(w => w.length >= 3);
    return words.some(w => damerauLevenshtein(w, n) <= (n.length <= 5 ? 1 : maxDist));
}

module.exports = {
    damerauLevenshtein,
    correctFuzzyToken,
    normalizeFuzzyText,
    resolveColorValue,
    resolveLanguageCode,
    fuzzyIncludes,
    COLOR_MAP,
    LANGUAGE_ALIASES
};
