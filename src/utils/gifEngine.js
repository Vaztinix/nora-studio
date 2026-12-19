/**
 * Nora Smart GIF Engine (Volatile Vision Ingestion + Probabilistic Contextual GIF Picker)
 * - Extracts frame-0 visuals from incoming user GIFs/embeds in RAM so Gemini understands them.
 * - Optionally selects a reaction GIF at random on SOME replies (never every reply, with per-channel cooldown).
 */

const CHANNEL_COOLDOWN_MS = 45 * 1000;
const channelGifState = new Map(); // channelId -> { lastSentAt, lastUrl, lastWasGif }

const VERIFIED_REACTION_POOL = {
    hype: [
        'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif',
        'https://media.giphy.com/media/3oz8xAFtqoOUUrsh7W/giphy.gif',
        'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif'
    ],
    happy: [
        'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif',
        'https://media.giphy.com/media/3o7abB06u9bNzA8lu8/giphy.gif',
        'https://media.giphy.com/media/xT9IgzoKnwFNmISR8I/giphy.gif'
    ],
    laugh: [
        'https://media.giphy.com/media/3o6Zt6ML6BklcajjsA/giphy.gif',
        'https://media.giphy.com/media/d31vTpVi1LAcDvdm/giphy.gif'
    ],
    think: [
        'https://media.giphy.com/media/3oEjI6SIIHBdRxXI40/giphy.gif',
        'https://media.giphy.com/media/l46Cy1rHbQ92uuLXa/giphy.gif'
    ],
    chill: [
        'https://media.giphy.com/media/13HgwGsXF0aiGY/giphy.gif',
        'https://media.giphy.com/media/VIPdgcooFJHtC/giphy.gif'
    ],
    cool: [
        'https://media.giphy.com/media/3o7aCTPPm4OHfRLSH6/giphy.gif',
        'https://media.giphy.com/media/3o7abB06u9bNzA8lu8/giphy.gif'
    ]
};

function parseAiControlsFromSettings(settings) {
    let ext = {};
    try {
        ext = typeof settings?.extendedModulesConfig === 'string'
            ? JSON.parse(settings.extendedModulesConfig || '{}')
            : (settings?.extendedModulesConfig || {});
    } catch (_) {
        ext = {};
    }
    const aiControls = (ext && typeof ext.aiControls === 'object' && ext.aiControls) ? ext.aiControls : {};
    const gifEnabled = aiControls.gifEnabled !== false;
    const rawProb = Number(aiControls.gifProbability);
    // Strict ceiling at 45% so Nora chooses GIFs occasionally at random, never on every response
    const gifProbability = Number.isFinite(rawProb) ? Math.max(0, Math.min(45, rawProb)) : 28;
    const gifRating = ['g', 'pg'].includes(String(aiControls.gifRating || '').toLowerCase())
        ? String(aiControls.gifRating).toLowerCase()
        : 'pg';
    return { gifEnabled, gifProbability, gifRating };
}

function classifyMood(promptText = '', responseText = '') {
    const combo = `${promptText} ${responseText}`.toLowerCase();
    if (/\b(haha|lol|lmao|rofl|funny|hilarious|😂|🤣)\b/.test(combo)) return 'laugh';
    if (/\b(let'?s go|lets go|awesome|congrats|win|gg|w!|celebrate|party|hype|epic|fire|🔥)\b/.test(combo)) return 'hype';
    if (/\b(hmm|wait|thinking|curious|wonder|analyze|interesting|debug)\b/.test(combo)) return 'think';
    if (/\b(cute|wholesome|thanks|thank you|love|sweet|yay|glad|happy|welcome)\b/.test(combo)) return 'happy';
    if (/\b(chill|relax|cozy|vibe|night|music|lofi)\b/.test(combo)) return 'chill';
    if (/\b(nice|clean|smooth|smart|genius|impressive|slick)\b/.test(combo)) return 'cool';
    const categories = Object.keys(VERIFIED_REACTION_POOL);
    return categories[Math.floor(Math.random() * categories.length)];
}

/**
 * Extract GIF / animated preview URLs from attachments, auto-embeds (Tenor/Giphy/Klipy), and plain links
 */
function extractIncomingGifVisionItems(message, replyTargetMsg) {
    const found = [];
    const seen = new Set();
    const pushUrl = (url, label) => {
        if (!url || typeof url !== 'string' || seen.has(url)) return;
        if (!/^https?:\/\//i.test(url)) return;
        seen.add(url);
        found.push({ url, name: `${label || 'gif'}.gif`, contentType: 'image/gif' });
    };

    const scanMsg = (msg, prefix) => {
        if (!msg) return;
        if (msg.attachments && msg.attachments.size > 0) {
            for (const att of msg.attachments.values()) {
                if (/gif|webp|png|jpeg|jpg/i.test(att.contentType || att.name || '')) {
                    pushUrl(att.proxyURL || att.url, `${prefix}_att`);
                }
            }
        }
        if (Array.isArray(msg.embeds) && msg.embeds.length > 0) {
            for (const emb of msg.embeds) {
                if (emb?.thumbnail?.proxyURL || emb?.thumbnail?.url) {
                    pushUrl(emb.thumbnail.proxyURL || emb.thumbnail.url, `${prefix}_emb_thumb`);
                }
                if (emb?.image?.proxyURL || emb?.image?.url) {
                    pushUrl(emb.image.proxyURL || emb.image.url, `${prefix}_emb_img`);
                }
            }
        }
    };

    scanMsg(message, 'msg');
    scanMsg(replyTargetMsg, 'reply');
    return found.slice(0, 2);
}

/**
 * Decide probabilistically whether Nora should include a GIF with this response (never every response!)
 */
function shouldAttachGif({ channelId, promptText, responseText, hasIncomingGif, settings }) {
    const cfg = parseAiControlsFromSettings(settings);
    if (!cfg.gifEnabled || cfg.gifProbability <= 0) return false;

    const r = String(responseText || '');
    const p = String(promptText || '');
    // Never send GIFs in crisis notices, policy blocks, long prose, or code answers
    if (r.length > 480 || r.includes('```') || /988|Crisis Text Line|findahelpline|Internal Verification Network|Rate Limit|Credits Depleted/i.test(r)) {
        return false;
    }

    const state = channelGifState.get(channelId) || { lastSentAt: 0, lastUrl: '', lastWasGif: false };
    // Never send GIFs two replies in a row in the same channel
    if (state.lastWasGif) {
        channelGifState.set(channelId, { ...state, lastWasGif: false });
        return false;
    }
    if (Date.now() - state.lastSentAt < CHANNEL_COOLDOWN_MS) {
        return false;
    }

    const askedForGif = /\b(send a gif|react with a gif|gif please|meme gif)\b/i.test(p);
    const effectivePct = askedForGif
        ? Math.min(75, Math.max(cfg.gifProbability, 60))
        : (hasIncomingGif ? Math.min(50, cfg.gifProbability + 12) : cfg.gifProbability);

    return (Math.random() * 100) < effectivePct;
}

/**
 * Fetch or pick a random context-matched reaction GIF URL
 */
async function pickContextualGif(channelId, promptText, responseText, rating = 'pg') {
    const mood = classifyMood(promptText, responseText);
    const state = channelGifState.get(channelId) || { lastSentAt: 0, lastUrl: '', lastWasGif: false };

    // Optional live Tenor or Giphy search if operator supplied API keys
    if (process.env.TENOR_API_KEY) {
        try {
            const q = encodeURIComponent(`anime reaction ${mood}`);
            const filter = rating === 'g' ? 'high' : 'medium';
            const res = await fetch(`https://tenor.googleapis.com/v2/search?q=${q}&key=${encodeURIComponent(process.env.TENOR_API_KEY)}&limit=8&contentfilter=${filter}`, {
                signal: AbortSignal.timeout(3000)
            });
            if (res.ok) {
                const json = await res.json();
                const urls = (json.results || [])
                    .map(item => item?.media_formats?.gif?.url || item?.media_formats?.tinygif?.url)
                    .filter(u => u && u !== state.lastUrl);
                if (urls.length > 0) {
                    const chosen = urls[Math.floor(Math.random() * urls.length)];
                    channelGifState.set(channelId, { lastSentAt: Date.now(), lastUrl: chosen, lastWasGif: true });
                    return chosen;
                }
            }
        } catch (_) {}
    }

    if (process.env.GIPHY_API_KEY) {
        try {
            const q = encodeURIComponent(`reaction ${mood}`);
            const res = await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(process.env.GIPHY_API_KEY)}&q=${q}&limit=8&rating=${rating}`, {
                signal: AbortSignal.timeout(3000)
            });
            if (res.ok) {
                const json = await res.json();
                const urls = (json.data || [])
                    .map(item => item?.images?.downsized_medium?.url || item?.images?.original?.url)
                    .filter(u => u && u !== state.lastUrl);
                if (urls.length > 0) {
                    const chosen = urls[Math.floor(Math.random() * urls.length)];
                    channelGifState.set(channelId, { lastSentAt: Date.now(), lastUrl: chosen, lastWasGif: true });
                    return chosen;
                }
            }
        } catch (_) {}
    }

    const pool = (VERIFIED_REACTION_POOL[mood] || VERIFIED_REACTION_POOL.happy).filter(u => u !== state.lastUrl);
    const candidates = pool.length ? pool : VERIFIED_REACTION_POOL.happy;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    channelGifState.set(channelId, { lastSentAt: Date.now(), lastUrl: chosen, lastWasGif: true });
    return chosen;
}

function markTextOnlyTurn(channelId) {
    const state = channelGifState.get(channelId);
    if (state && state.lastWasGif) {
        channelGifState.set(channelId, { ...state, lastWasGif: false });
    }
}

module.exports = {
    VERIFIED_REACTION_POOL,
    parseAiControlsFromSettings,
    extractIncomingGifVisionItems,
    shouldAttachGif,
    pickContextualGif,
    markTextOnlyTurn
};
