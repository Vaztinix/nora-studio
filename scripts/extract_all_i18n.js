#!/usr/bin/env node
/**
 * Extracts every translatable UI string across:
 * 1. All HTML pages in src/web/*.html (Text nodes matching browser TreeWalker, placeholders, titles, aria-labels, <title>, UI <option>s)
 * 2. Client JS UI strings (flux-ui.js, nora-sentinel.js, inline scripts across pages)
 * 3. Discord Bot commands (all 71 commands' SlashCommand descriptions/options + common command/event UI reply strings)
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WEB_DIR = path.join(ROOT, 'src', 'web');
const CMD_DIR = path.join(ROOT, 'src', 'commands');
const EVT_DIR = path.join(ROOT, 'src', 'events');
const OUT_DIR = path.join(ROOT, 'src', 'web', 'i18n');
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

const HTML_ENTITIES_MAP = {
    amp: '&',
    bull: '•',
    ndash: '–',
    mdash: '—',
    rsquo: '’',
    lsquo: '’',
    ldquo: '"',
    rdquo: '"',
    nbsp: ' ',
    rarr: '→',
    larr: '←',
    times: '×',
    nearr: '↗',
    gt: '>',
    lt: '<',
    '#39': "'",
    quot: '"'
};

function decodeEntities(str) {
    return String(str || '').replace(/&(amp|bull|ndash|mdash|rsquo|lsquo|ldquo|rdquo|nbsp|rarr|larr|times|nearr|gt|lt|#39|quot);/g, (_, name) => HTML_ENTITIES_MAP[name]);
}

function cleanNorm(s) {
    return decodeEntities(s).replace(/\s+/g, ' ').trim();
}

function isHumanTranslatable(s) {
    if (!s || s.length < 2 || s.length > 550) return false;
    if (!/[a-zA-Z]{2,}/.test(s)) return false;
    if (/^(https?:\/\/|\/api\/|\/[a-z0-9_.-]+\.(html|js|css|png|jpg|svg|json))/i.test(s)) return false;
    if (/^#[0-9a-f]{3,8}$/i.test(s)) return false;
    if (/^[@.]?[a-z0-9_-]+(\.[a-z0-9_-]+)+$/i.test(s) && !s.includes(' ') && !s.endsWith('.')) return false;
    if (/^[A-Z0-9_]{3,}$/.test(s) && s.includes('_')) return false; // constants like WEB_ONLY_STANDBY
    if (/^[a-z]+[A-Z][a-zA-Z0-9]*$/.test(s)) return false; // camelCase JS var
    if (/^(fa-|fas |far |fab |btn-|tab-|setting-|pref-|user-pref-|rgba\(|linear-gradient|translate)/.test(s)) return false;
    if (/function\s*\(|=>|\{\s*return\s+|document\.|window\.|const\s+|let\s+|var\s+|localStorage\.|sessionStorage\.|querySelector/.test(s)) return false;
    if (/^\d+(\.\d+)?\s*(px|rem|em|vh|vw|ms|mb|gb|%)$/i.test(s)) return false;
    return true;
}

const siteStrings = new Set();

// 1. Extract visible HTML strings matching exact TreeWalker text nodes + attrs
const htmlFiles = fs.readdirSync(WEB_DIR).filter(f => f.endsWith('.html') && f !== 'roblox_mock_auth.html');
for (const file of htmlFiles) {
    let raw = fs.readFileSync(path.join(WEB_DIR, file), 'utf8');

    // <title>
    const titleM = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleM) {
        const t = cleanNorm(titleM[1]);
        if (isHumanTranslatable(t)) siteStrings.add(t);
    }

    // Attributes: placeholder, title, aria-label, alt, data-status-label, data-i18n
    for (const attr of ['placeholder', 'title', 'aria-label', 'alt', 'data-status-label', 'data-i18n', 'data-i18n-placeholder']) {
        const re = new RegExp(attr + '\\s*=\\s*"([^"]+)"', 'gi');
        let m;
        while ((m = re.exec(raw)) !== null) {
            const v = cleanNorm(m[1]);
            if (isHumanTranslatable(v)) siteStrings.add(v);
        }
    }

    // Strip scripts/styles/svg/code/pre blocks repeatedly so nested/malformed closing tags cannot bypass
    let bodyOnly = raw.replace(/<!--[\s\S]*?-->/g, ' ');
    const stripBlockTags = [
        /<script\b[^>]*>[\s\S]*?<\/script[^>]*>/gi,
        /<style\b[^>]*>[\s\S]*?<\/style[^>]*>/gi,
        /<svg\b[^>]*>[\s\S]*?<\/svg[^>]*>/gi,
        /<code\b[^>]*>[\s\S]*?<\/code[^>]*>/gi,
        /<pre\b[^>]*>[\s\S]*?<\/pre[^>]*>/gi
    ];
    for (const tagRe of stripBlockTags) {
        let prev;
        do {
            prev = bodyOnly;
            bodyOnly = bodyOnly.replace(tagRe, ' ');
        } while (bodyOnly !== prev);
    }

    // Also pull static <option> texts (except currency/code symbols)
    const optRe = /<option[^>]*>([\s\S]*?)<\/option>/gi;
    let om;
    while ((om = optRe.exec(bodyOnly)) !== null) {
        const ov = cleanNorm(om[1]);
        if (isHumanTranslatable(ov) && !ov.startsWith('English') && !ov.startsWith('Español') && !ov.startsWith('Français')) {
            siteStrings.add(ov);
        }
    }

    // Text between HTML tags (exact text nodes a TreeWalker sees!)
    const chunks = bodyOnly.split(/<[^>]+>/);
    for (const c of chunks) {
        const norm = cleanNorm(c);
        if (isHumanTranslatable(norm)) siteStrings.add(norm);
    }
}

// 2. Extract dynamic JS UI strings from flux-ui.js, nora-sentinel.js, and inline script templates
const jsTargets = [
    path.join(WEB_DIR, 'flux-ui.js'),
    path.join(WEB_DIR, 'nora-sentinel.js'),
    path.join(WEB_DIR, 'dashboard.html'),
    path.join(WEB_DIR, 'status.html'),
    path.join(WEB_DIR, 'team.html'),
    path.join(WEB_DIR, 'docs.html'),
    path.join(WEB_DIR, 'install.html'),
    path.join(WEB_DIR, 'owner.html'),
    path.join(WEB_DIR, 'index.html'),
    path.join(WEB_DIR, 'ai.html'),
    path.join(WEB_DIR, 'games.html'),
    path.join(WEB_DIR, 'slash-commands.html'),
    path.join(WEB_DIR, 'billing.html'),
    path.join(WEB_DIR, 'billing-faq.html'),
    path.join(WEB_DIR, 'legal.html'),
    path.join(WEB_DIR, 'support.html'),
    path.join(WEB_DIR, 'verify.html')
];

const CURATED_DYNAMIC_UI = [
    'All Systems Operational', 'Online', 'Offline', 'Offline Standby', 'Degraded Performance',
    'Scheduled Maintenance', 'Web-Only Standby — API & Vaults Operational',
    'Gateway Offline — Serving Preserved Cluster Snapshot',
    'Web-Only Standby — Preserved Snapshot Active',
    'Operational', 'Degraded', 'Disruption', 'Connected', 'Offline / Dead', 'Optimal', 'Good', 'Elevated',
    'Configured', 'Needs Invite', 'Needs Setup', 'Configure Server', 'Invite Nora', 'Invite Bot to Server',
    'Add New Discord Server', 'Active', 'All', 'Grid', 'List', 'Showing', 'Servers', 'Members',
    'Websocket Latency', 'Memory Usage', 'State / Uptime', 'Server Capacity', 'Latest / Dead', 'Last Working',
    'Average', 'Low / Peak', 'Stability', 'Offline • Snapshot Held', 'Web-Only Standby',
    'Home Overview', 'Server Manager & Dashboard', 'Documentation & 72 Commands',
    'System Status & Latency', 'Support Hub & Ticket Guide', 'Team & Engineering Roster',
    'Zero-Access Legal & Privacy', 'Install Bot & Setup Assistant', 'Neural AI Studio Showcase',
    'Roblox Identity Portal', 'Nora Games & Leaderboards', 'Studio Pro FAQ', 'YouTube (@Vaztinix)',
    'Join Nora Discord Community', 'Copy Localhost Address', 'Search Navigation & Quick Actions...',
    'Go:', 'Close', 'Navigate', 'Jump', 'No matching destinations.',
    'Backend Connection Lost', 'Backend Temporarily Unavailable', 'Reconnect restored',
    'Your unsaved configuration changes remain preserved locally. Connection will resume automatically.',
    'Retry Connection', 'System Status', 'Dismiss Notice',
    'Unsaved Changes', 'Discard', 'Save Changes', 'Back / Close',
    'Confirm Sign Out?', 'Confirm Sign Out', 'Cancel', 'Sign out cancelled. Session preserved.',
    'No notifications yet', 'No new notifications', 'No active reminders.',
    'Permission to Review Uploaded Image(s)', 'Allow Image Review',
    'Reverted unsaved changes to server state.', 'All changes saved successfully.',
    'Changes discarded.', 'Custom dashboard background saved!', 'Dashboard background reset to default.',
    'No incident flags or disruptions reported in the last 90 days.',
    'Security Center & Transparency', 'Least-Privilege Posture', 'Discord Intents & Permissions',
    'Connected Accounts & Sessions', 'Data Retention & Dependencies', 'Audit History',
    'Read-Only Guild Audit', 'Zero Mutations', 'Test-Guild Simulation Mode', 'Dry-Run Only',
    'Run Audit', 'Simulate', 'PREFLIGHT PASSED', 'BLOCKED BY SAFETY CHECK',
    'Refresh Security Posture', 'Audit & Simulation', 'Run Guild Audit', 'Run Simulation',
    'Zero-Access Core', 'Security Center', 'PC & Mobile Leaderboards', 'PC & Mobile Synced'
];
CURATED_DYNAMIC_UI.forEach(s => siteStrings.add(s));

// Extract HTML fragments inside template literals (`>Text<`) in dashboard/status/team scripts
for (const jf of jsTargets) {
    if (!fs.existsSync(jf)) continue;
    const src = fs.readFileSync(jf, 'utf8');
    // Match >...< inside template strings or string literals without JS interpolation tokens ${
    const tagTextRe = />([^<>${}\n\\]{2,140})</g;
    let m;
    while ((m = tagTextRe.exec(src)) !== null) {
        const s = cleanNorm(m[1]);
        if (isHumanTranslatable(s) && !s.includes('==') && !s.includes('&&') && !s.includes('||') && !s.includes('=>') && !s.includes('function')) {
            siteStrings.add(s);
        }
    }
    // Extract title/label properties in JS objects (label: '...', title: '...', desc: '...', placeholder: '...')
    const propRe = /(?:label|title|desc|placeholder|subtitle|hint|headline)\s*:\s*['"]([^'"{}\n\\]{2,180})['"]/gi;
    while ((m = propRe.exec(src)) !== null) {
        const s = cleanNorm(m[1]);
        if (isHumanTranslatable(s)) siteStrings.add(s);
    }
}

// 3. Extract Bot Commands Descriptions, Options & Reply Labels (71 Commands + Events)
const botCmdDescs = new Map(); // cmdName -> description
const botOptionDescs = new Set();
const botUiStrings = new Set();

function walkDir(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walkDir(full, out);
        else if (ent.name.endsWith('.js')) out.push(full);
    }
    return out;
}

const cmdFiles = walkDir(CMD_DIR);
for (const file of cmdFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const nameM = src.match(/\.setName\(\s*['"]([a-z0-9_-]+)['"]\s*\)/i);
    const descRe = /\.setDescription\(\s*(['"`])((?:\\.|(?!\1)[\s\S])*?)\1\s*\)/g;
    let idx = 0;
    let m;
    while ((m = descRe.exec(src)) !== null) {
        const desc = cleanNorm(m[2].replace(/\\'/g, "'"));
        if (idx === 0 && nameM) {
            botCmdDescs.set(nameM[1].toLowerCase(), desc);
        } else if (isHumanTranslatable(desc)) {
            botOptionDescs.add(desc);
        }
        idx++;
    }
    // Common embed titles, field names, button labels, placeholders inside commands
    const uiRe = /\.(?:setTitle|setLabel|setPlaceholder|setDescription)\(\s*['"]([^'"$\n\\]{2,220})['"]\s*\)/g;
    while ((m = uiRe.exec(src)) !== null) {
        const s = cleanNorm(m[1]);
        if (isHumanTranslatable(s)) botUiStrings.add(s);
    }
    const errRe = /(?:handleError|handleSuccess)\(\s*interaction\s*,\s*['"]([^'"$\n\\]{2,120})['"]\s*,\s*['"]([^'"$\n\\]{2,260})['"]/g;
    while ((m = errRe.exec(src)) !== null) {
        if (isHumanTranslatable(m[1])) botUiStrings.add(cleanNorm(m[1]));
        if (isHumanTranslatable(m[2])) botUiStrings.add(cleanNorm(m[2]));
    }
}

for (const file of walkDir(EVT_DIR)) {
    const src = fs.readFileSync(file, 'utf8');
    let m;
    const errRe = /(?:handleError|handleSuccess)\(\s*interaction\s*,\s*['"]([^'"$\n\\]{2,120})['"]\s*,\s*['"]([^'"$\n\\]{2,260})['"]/g;
    while ((m = errRe.exec(src)) !== null) {
        if (isHumanTranslatable(m[1])) botUiStrings.add(cleanNorm(m[1]));
        if (isHumanTranslatable(m[2])) botUiStrings.add(cleanNorm(m[2]));
    }
}

// Also merge botUiStrings & existing site translations so all dictionaries share common UI phrases cleanly
const siteArr = Array.from(siteStrings).sort();
const botAllArr = Array.from(new Set([...botCmdDescs.values(), ...botOptionDescs, ...botUiStrings])).sort();

const outSitePath = path.join(OUT_DIR, '_source_en.json');
fs.writeFileSync(outSitePath, JSON.stringify(siteArr, null, 2), 'utf8');

const outBotPath = path.join(ROOT, 'src', 'utils', '_bot_source_en.json');
fs.writeFileSync(outBotPath, JSON.stringify({
    commands: Object.fromEntries(botCmdDescs),
    strings: botAllArr
}, null, 2), 'utf8');

console.log(`[i18n Extract] Site unique UI strings: ${siteArr.length}`);
console.log(`[i18n Extract] Bot commands: ${botCmdDescs.size}, Bot UI/option strings: ${botAllArr.length}`);
