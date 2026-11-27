#!/usr/bin/env node
/**
 * Builds complete static JSON translation packs for ALL 10 non-English languages
 * across every HTML page, dynamic UI string, bot command description/options, and bot UI reply:
 *   - src/web/i18n/{es,fr,de,pt,it,ru,hi,ja,ko,zh}.json
 *   - src/utils/i18n_bot_bundle.json
 * Uses rotated Gemini API keys cleanly with per-batch disk checkpoints & retry backoff.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const ROOT = path.resolve(__dirname, '..');
const WEB_I18N_DIR = path.join(ROOT, 'src', 'web', 'i18n');
const SITE_SRC = JSON.parse(fs.readFileSync(path.join(WEB_I18N_DIR, '_source_en.json'), 'utf8'));
const BOT_SRC = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'utils', '_bot_source_en.json'), 'utf8'));

// Collect API keys from env directly so we can rotate cleanly across all 7 slots (supports I18N_KEY_SLICE=0,1 partitioning)
const ALL_KEYS_RAW = [];
for (const [k, v] of Object.entries(process.env)) {
    if (k.startsWith('GEMINI_API_KEY') && v && v.trim() && !ALL_KEYS_RAW.includes(v.trim())) {
        ALL_KEYS_RAW.push(v.trim());
    }
}
const sliceEnv = process.env.I18N_KEY_SLICE
    ? process.env.I18N_KEY_SLICE.split(',').map(n => parseInt(n.trim(), 10)).filter(n => !isNaN(n) && ALL_KEYS_RAW[n])
    : null;
const ALL_KEYS = (sliceEnv && sliceEnv.length > 0) ? sliceEnv.map(i => ALL_KEYS_RAW[i]) : ALL_KEYS_RAW;
if (ALL_KEYS.length === 0) {
    console.error('No GEMINI_API_KEY entries found in .env');
    process.exit(1);
}

const TARGET_LANGS = [
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' },
    { code: 'pt', name: 'Portuguese' },
    { code: 'it', name: 'Italian' },
    { code: 'ru', name: 'Russian' },
    { code: 'hi', name: 'Hindi' },
    { code: 'ja', name: 'Japanese' },
    { code: 'ko', name: 'Korean' },
    { code: 'zh', name: 'Simplified Chinese' }
];

// Pull existing seeds from translate.js so we preserve/reuse curated terms cleanly
const SEED_MAP = {};
TARGET_LANGS.forEach(l => { SEED_MAP[l.code] = {}; });
try {
    const trSrc = fs.readFileSync(path.join(ROOT, 'src', 'web', 'translate.js'), 'utf8');
    const m = trSrc.match(/const DASHBOARD_I18N = (\{[\s\S]*?\n\s*\});/);
    if (m) {
        const obj = eval('(' + m[1] + ')');
        Object.keys(obj).forEach(lang => {
            if (SEED_MAP[lang]) Object.assign(SEED_MAP[lang], obj[lang]);
        });
    }
    const m2 = trSrc.match(/const NORA_ECOSYSTEM_I18N = (\{[\s\S]*?\n\s*\});/);
    if (m2) {
        const obj2 = eval('(' + m2[1] + ')');
        Object.keys(obj2).forEach(lang => {
            if (SEED_MAP[lang]) Object.assign(SEED_MAP[lang], obj2[lang]);
        });
    }
} catch (_) {}

// Combined unique corpus (Site + Bot)
const ALL_UNIQUE_STRINGS = Array.from(new Set([
    ...SITE_SRC,
    ...Object.values(BOT_SRC.commands || {}),
    ...(BOT_SRC.strings || [])
])).filter(Boolean);

console.log(`[i18n Build] Total unique source strings: ${ALL_UNIQUE_STRINGS.length} across ${ALL_KEYS.length} API keys.`);

let keyCursor = 0;
function nextKey() {
    const k = ALL_KEYS[keyCursor % ALL_KEYS.length];
    keyCursor++;
    return k;
}

const MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.6-flash',
    'gemini-3-flash-preview'
];

// Build Cartesian pool of (keyIdx, modelIdx) slots so quota limits on one model skip straight to healthy slots
const SLOTS = [];
for (let m = 0; m < MODELS.length; m++) {
    for (let k = 0; k < ALL_KEYS.length; k++) {
        SLOTS.push({ k, m, apiKey: ALL_KEYS[k], modelName: MODELS[m], tag: `k${k}:${MODELS[m]}` });
    }
}
const exhaustedSlots = new Set();
let slotCursor = 0;
function nextHealthySlot() {
    for (let i = 0; i < SLOTS.length; i++) {
        const s = SLOTS[(slotCursor + i) % SLOTS.length];
        if (!exhaustedSlots.has(s.tag)) {
            slotCursor = (slotCursor + i + 1) % SLOTS.length;
            return s;
        }
    }
    return SLOTS[(slotCursor++) % SLOTS.length];
}

async function translateBatch(items, langObj, attempt = 0) {
    const payload = {};
    items.forEach((txt, i) => { payload[String(i)] = txt; });

    const prompt = [
        `Translate every English Discord bot/web dashboard UI value in the JSON object below into ${langObj.name} (${langObj.code}).`,
        `Rules:`,
        `1. Return ONLY a valid JSON object with the exact same numeric keys ("0", "1", ...). No markdown code fences or prose.`,
        `2. Preserve brand/product names (Nora, Nora Studio, Nora Studios, NoraAI, Vaztinix, Damien Adams, Discord, Roblox, Top.gg, SQLite, AES-256-GCM, Ctrl K, ⌘K, PRO), slash commands (/setup, /mycard, /verify, /ban, /christmas, etc.), prefix syntax (n!...), and placeholders ({user}, {guild}, {xp}, {tag}, {id}, {rank}, {level}, etc.) intact.`,
        `3. Keep translations natural, concise, and idiomatic for the UI context.`,
        JSON.stringify(payload)
    ].join('\n');

    const slot = nextHealthySlot();
    try {
        const genAI = new GoogleGenerativeAI(slot.apiKey);
        const model = genAI.getGenerativeModel({
            model: slot.modelName,
            generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
        });
        const res = await Promise.race([
            model.generateContent(prompt),
            new Promise((_, rej) => setTimeout(() => rej(new Error('Gemini request timeout (40s)')), 40000))
        ]);
        let txt = (res.response.text() || '').trim();
        txt = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        const parsed = JSON.parse(txt);
        const out = {};
        items.forEach((orig, i) => {
            const val = parsed[String(i)];
            out[orig] = (typeof val === 'string' && val.trim()) ? val.trim() : orig;
        });
        return out;
    } catch (err) {
        const msg = String(err.message || '');
        if (/429|quota|404|not found/i.test(msg)) {
            exhaustedSlots.add(slot.tag);
        }
        if (attempt < Math.max(12, SLOTS.length)) {
            const delayMs = /429|quota|404/i.test(msg) ? 150 : (600 + Math.min(2500, attempt * 300));
            await new Promise(r => setTimeout(r, delayMs));
            return translateBatch(items, langObj, attempt + 1);
        }
        console.warn(`[Warn ${langObj.code}] Batch fallback after retries (${msg.slice(0, 90)})`);
        const fallback = {};
        items.forEach(s => { fallback[s] = s; });
        return fallback;
    }
}

async function processLanguage(langObj) {
    const outPath = path.join(WEB_I18N_DIR, `${langObj.code}.json`);
    let dict = {};
    if (fs.existsSync(outPath)) {
        try { dict = JSON.parse(fs.readFileSync(outPath, 'utf8')); } catch (_) { dict = {}; }
    }
    // Apply seed translations where missing
    Object.assign(dict, SEED_MAP[langObj.code], dict);

    const missing = ALL_UNIQUE_STRINGS.filter(s => !dict[s] || dict[s] === s);
    console.log(`[${langObj.code}] Already cached: ${Object.keys(dict).length}, Remaining to translate: ${missing.length} (healthy slots: ${SLOTS.length - exhaustedSlots.size}/${SLOTS.length})`);

    const BATCH_SIZE = 120;
    const CONCURRENCY = Math.max(2, Math.min(6, Number(process.env.I18N_CONCURRENCY || 5)));
    let idx = 0;

    async function worker() {
        while (idx < missing.length) {
            const myIdx = idx;
            idx += BATCH_SIZE;
            const slice = missing.slice(myIdx, myIdx + BATCH_SIZE);
            if (!slice.length) break;
            const res = await translateBatch(slice, langObj);
            Object.assign(dict, res);
            // Save checkpoint every ~2 batches cleanly
            if ((myIdx / BATCH_SIZE) % 2 === 0 || idx >= missing.length) {
                fs.writeFileSync(outPath, JSON.stringify(dict), 'utf8');
            }
        }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    fs.writeFileSync(outPath, JSON.stringify(dict), 'utf8');
    console.log(`[${langObj.code}] Complete -> ${Object.keys(dict).length} keys (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
    return dict;
}

(async () => {
    const start = Date.now();
    const arg = process.argv[2] ? process.argv[2].trim() : '';
    if (arg !== 'consolidate') {
        const argList = arg ? arg.split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : [];
        const onlyLang = argList.length
            ? TARGET_LANGS.filter(l => argList.includes(l.code))
            : TARGET_LANGS;

        for (const langObj of onlyLang) {
            await processLanguage(langObj);
        }
    }

    // Build consolidated Discord Bot bundle only on full run or explicit 'consolidate' (avoids parallel worker race)
    if (!arg || arg === 'consolidate') {
        const botBundle = { commands: {}, strings: {} };
        for (const langObj of TARGET_LANGS) {
            const p = path.join(WEB_I18N_DIR, `${langObj.code}.json`);
            if (!fs.existsSync(p)) continue;
            const dict = JSON.parse(fs.readFileSync(p, 'utf8'));
            botBundle.commands[langObj.code] = {};
            for (const [cmdName, enDesc] of Object.entries(BOT_SRC.commands || {})) {
                botBundle.commands[langObj.code][cmdName] = String(dict[enDesc] || enDesc).slice(0, 100);
            }
            botBundle.strings[langObj.code] = {};
            for (const s of (BOT_SRC.strings || [])) {
                if (dict[s] && dict[s] !== s) botBundle.strings[langObj.code][s] = dict[s];
            }
        }
        const botOut = path.join(ROOT, 'src', 'utils', 'i18n_bot_bundle.json');
        fs.writeFileSync(botOut, JSON.stringify(botBundle), 'utf8');
        console.log(`[i18n Build] Consolidated bot bundle -> ${botOut}`);
    }
    console.log(`[i18n Build] Finished in ${((Date.now() - start) / 1000).toFixed(1)}s.`);
})();
