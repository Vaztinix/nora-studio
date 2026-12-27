const express = require('express');
const router = express.Router();
const fs = require('fs').promises;
const path = require('path');
const rateLimit = require('express-rate-limit');

const gamesLeaderboardPath = path.join(__dirname, '..', '..', '..', 'gamesLeaderboard.json');
const legacyLeaderboardPath = path.join(__dirname, '..', '..', '..', 'arcadeLeaderboard.json');

const GAME_CATALOG = {
    'overdrive': { id: 'overdrive', name: 'Nora Overdrive', unit: 'pts', maxScore: 500000, controls: 'WASD / Mouse / Touch Drag + EMP' },
    'blocks': { id: 'blocks', name: 'Neon Stacker', unit: 'pts', maxScore: 500000, controls: 'Arrows / WASD / Space / Touch Pad' },
    'breaker': { id: 'breaker', name: 'Meteor Breaker', unit: 'pts', maxScore: 250000, controls: 'Mouse / Arrows / Touch Drag' },
    '2048': { id: '2048', name: '2048 Merge', unit: 'pts', maxScore: 500000, controls: 'Arrow Keys / WASD / Swipe' },
    'snake': { id: 'snake', name: 'Cyber Serpent', unit: 'pts', maxScore: 100000, controls: 'Arrow Keys / WASD / D-Pad & Swipe' },
    'pulse': { id: 'pulse', name: 'Pulse Rhythm', unit: 'pts', maxScore: 100000, controls: '1-4 / Click / Tap Pads' },
    'reflex': { id: 'reflex', name: 'Reflex Blitz', unit: 'pts', maxScore: 100000, controls: 'Click / Tap Targets' },
    'memory': { id: 'memory', name: 'Frost Memory', unit: 'pts', maxScore: 50000, controls: 'Click / Tap Cards' }
};

let leaderboardCache = [];
let isLoaded = false;

function buildDefaultSeedEntries() {
    const nowIso = new Date().toISOString();
    return [
        { game: 'overdrive', id: '1214048435632603137', username: 'Demi', avatar: null, score: 28540, device: 'pc', wave: 14, maxCombo: 42, crystals: 185, meta: { wave: 14, maxCombo: 42 }, date: nowIso },
        { game: 'overdrive', id: 'guest_1', username: 'CyberPilot_X', avatar: null, score: 16400, device: 'mobile', wave: 8, maxCombo: 24, crystals: 98, meta: { wave: 8, maxCombo: 24 }, date: nowIso },
        { game: 'blocks', id: '1214048435632603137', username: 'Demi', avatar: null, score: 18400, device: 'pc', meta: { lines: 42, level: 5 }, date: nowIso },
        { game: 'breaker', id: '1366229304257544213', username: 'strwberry', avatar: null, score: 14200, device: 'mobile', meta: { stage: 3, bricks: 94 }, date: nowIso },
        { game: '2048', id: '1214048435632603137', username: 'Demi', avatar: null, score: 12480, device: 'pc', meta: { maxTile: 1024, moves: 412 }, date: nowIso },
        { game: '2048', id: '1366229304257544213', username: 'strwberry', avatar: null, score: 9640, device: 'mobile', meta: { maxTile: 512, moves: 348 }, date: nowIso },
        { game: 'snake', id: '1214048435632603137', username: 'Demi', avatar: null, score: 3420, device: 'pc', meta: { apples: 31, maxLen: 34 }, date: nowIso },
        { game: 'snake', id: 'guest_serpent', username: 'TheCasualEnderman', avatar: null, score: 2680, device: 'pc', meta: { apples: 24, maxLen: 27 }, date: nowIso },
        { game: 'pulse', id: 'guest_pulse', username: 'solorads', avatar: null, score: 4800, device: 'mobile', meta: { round: 12 }, date: nowIso },
        { game: 'reflex', id: '1214048435632603137', username: 'Demi', avatar: null, score: 6450, device: 'pc', meta: { hits: 46, avgMs: 268 }, date: nowIso },
        { game: 'memory', id: '1366229304257544213', username: 'strwberry', avatar: null, score: 2450, device: 'mobile', meta: { moves: 13, timeSec: 28 }, date: nowIso }
    ];
}

async function loadLeaderboard() {
    if (isLoaded) return leaderboardCache;
    try {
        const raw = await fs.readFile(gamesLeaderboardPath, 'utf8');
        const parsed = JSON.parse(raw);
        leaderboardCache = Array.isArray(parsed) ? parsed.map(r => ({
            ...r,
            game: GAME_CATALOG[r.game] ? r.game : 'overdrive',
            device: r.device === 'mobile' ? 'mobile' : 'pc',
            score: Math.max(0, parseInt(r.score, 10) || 0)
        })) : [];
    } catch (_) {
        let migratedOverdrive = [];
        try {
            const legacyRaw = await fs.readFile(legacyLeaderboardPath, 'utf8');
            const legacyArr = JSON.parse(legacyRaw);
            if (Array.isArray(legacyArr)) {
                migratedOverdrive = legacyArr.map(r => ({
                    ...r,
                    game: 'overdrive',
                    device: r.device === 'mobile' ? 'mobile' : 'pc',
                    meta: r.meta || { wave: r.wave || 1, maxCombo: r.maxCombo || 1 }
                }));
            }
        } catch (_) {}

        const defaults = buildDefaultSeedEntries();
        if (migratedOverdrive.length > 0) {
            leaderboardCache = [
                ...defaults.filter(d => d.game !== 'overdrive'),
                ...migratedOverdrive
            ];
        } else {
            leaderboardCache = defaults;
        }
        await saveLeaderboard();
    }
    isLoaded = true;
    return leaderboardCache;
}

async function saveLeaderboard() {
    try {
        await fs.writeFile(gamesLeaderboardPath, JSON.stringify(leaderboardCache, null, 2), 'utf8');
    } catch (e) {
        console.error('[Games] Failed to save gamesLeaderboard.json:', e.message);
    }
}

function buildOverallLeaderboard(list, deviceFilter = 'all') {
    const byPlayer = new Map();
    for (const row of list) {
        if (!row) continue;
        if (deviceFilter !== 'all' && row.device !== deviceFilter) continue;
        const pid = String(row.id || row.username || '').toLowerCase();
        if (!pid) continue;
        let rec = byPlayer.get(pid);
        if (!rec) {
            rec = {
                id: row.id,
                username: row.username,
                avatar: row.avatar || null,
                device: row.device || 'pc',
                totalPoints: 0,
                bestPerGame: {},
                gamesPlayedCount: 0,
                topGame: row.game,
                topGameScore: 0,
                date: row.date
            };
            byPlayer.set(pid, rec);
        }
        const prevGameBest = rec.bestPerGame[row.game] || 0;
        if ((row.score || 0) > prevGameBest) {
            rec.bestPerGame[row.game] = row.score || 0;
        }
        if ((row.score || 0) > rec.topGameScore) {
            rec.topGameScore = row.score || 0;
            rec.topGame = row.game;
            rec.device = row.device || rec.device;
        }
        if (row.avatar && !rec.avatar) rec.avatar = row.avatar;
        if (row.date && (!rec.date || new Date(row.date).getTime() > new Date(rec.date).getTime())) {
            rec.date = row.date;
        }
    }
    return Array.from(byPlayer.values()).map(rec => {
        const vals = Object.values(rec.bestPerGame);
        rec.totalPoints = vals.reduce((a, b) => a + b, 0);
        rec.score = rec.totalPoints;
        rec.gamesPlayedCount = vals.length;
        return rec;
    }).sort((a, b) => (b.score || 0) - (a.score || 0));
}

const scoreSubmitLimiter = rateLimit({
    windowMs: 15 * 1000,
    max: 15,
    message: { error: 'Too many score submissions. Please wait a few seconds.' }
});

/**
 * GET /api/games/leaderboard or /api/arcade/leaderboard
 * Optional query params: ?game=all|2048|snake|memory|reflex|overdrive&device=all|pc|mobile&limit=25
 */
router.get('/leaderboard', async (req, res) => {
    try {
        const list = await loadLeaderboard();
        const gameParam = String(req.query.game || 'overdrive').toLowerCase().trim();
        const deviceParam = ['pc', 'mobile'].includes(String(req.query.device || '').toLowerCase())
            ? String(req.query.device).toLowerCase()
            : 'all';
        const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 25));

        if (gameParam === 'all' || gameParam === 'overall') {
            const overall = buildOverallLeaderboard(list, deviceParam);
            return res.json({
                success: true,
                game: 'all',
                device: deviceParam,
                games: GAME_CATALOG,
                totalEntries: overall.length,
                leaderboard: overall.slice(0, limit)
            });
        }

        const safeGame = GAME_CATALOG[gameParam] ? gameParam : 'overdrive';
        const filtered = list.filter(e => e.game === safeGame && (deviceParam === 'all' || e.device === deviceParam));
        const sorted = [...filtered].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, limit);
        return res.json({
            success: true,
            game: safeGame,
            gameMeta: GAME_CATALOG[safeGame],
            device: deviceParam,
            games: GAME_CATALOG,
            totalEntries: filtered.length,
            leaderboard: sorted
        });
    } catch (err) {
        console.error('[Games Leaderboard Error]:', err);
        res.status(500).json({ error: 'Failed to retrieve games leaderboard.' });
    }
});

/**
 * Summary helper (used by GET /api/games/summary and GET /api/public/fun)
 */
router.getSummary = async function() {
    const list = await loadLeaderboard();
    const byGameCounts = {};
    Object.keys(GAME_CATALOG).forEach(k => { byGameCounts[k] = 0; });
    const distinctPlayers = new Set();
    for (const row of list) {
        if (byGameCounts[row.game] !== undefined) byGameCounts[row.game]++;
        if (row.username) distinctPlayers.add(row.username.toLowerCase());
    }
    const overall = buildOverallLeaderboard(list, 'all');
    return {
        totalScores: list.length,
        activePlayers: distinctPlayers.size,
        games: GAME_CATALOG,
        byGameCounts,
        topLeaders: overall.slice(0, 5).map((p, idx) => ({
            rank: idx + 1,
            username: p.username,
            totalPoints: p.totalPoints,
            gamesPlayed: p.gamesPlayedCount,
            topGame: p.topGame,
            device: p.device
        }))
    };
};

router.get('/summary', async (req, res) => {
    try {
        const summary = await router.getSummary();
        res.json({ success: true, ...summary });
    } catch (err) {
        res.status(500).json({ error: 'Failed to load games summary.' });
    }
});

/**
 * POST /api/games/discord-auth or /api/arcade/discord-auth
 * Discord Activity & OAuth auto-handshake
 */
router.post('/discord-auth', async (req, res) => {
    try {
        const { code, token, redirect_uri } = req.body;
        let accessToken = token;

        if (code) {
            const clientId = process.env.DISCORD_CLIENT_ID || process.env.CLIENT_ID || '1375943730951098549';
            const clientSecret = process.env.DISCORD_CLIENT_SECRET || process.env.CLIENT_SECRET;
            if (clientSecret) {
                const params = new URLSearchParams();
                params.append('client_id', clientId);
                params.append('client_secret', clientSecret);
                params.append('grant_type', 'authorization_code');
                params.append('code', code);
                params.append('redirect_uri', redirect_uri || '');

                const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
                    method: 'POST',
                    body: params,
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
                });
                if (tokenRes.ok) {
                    const tokenData = await tokenRes.json();
                    accessToken = tokenData.access_token;
                }
            }
        }

        if (accessToken) {
            const { getDiscordUser } = require('../middleware/auth');
            const user = await getDiscordUser(accessToken).catch(() => null);
            if (user) {
                return res.json({ success: true, user, token: accessToken });
            }
        }
        res.status(400).json({ error: 'Failed to authenticate player with Discord.' });
    } catch (err) {
        console.error('[Games Discord Auth Error]:', err);
        res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/games/score or /api/arcade/score
 * Submit per-game score & award optional Discord XP
 */
router.post('/score', scoreSubmitLimiter, async (req, res) => {
    try {
        const { game: rawGame, score, wave, maxCombo, crystals, guestName, device: rawDevice, meta } = req.body || {};
        const game = GAME_CATALOG[String(rawGame || '').toLowerCase()] ? String(rawGame).toLowerCase() : 'overdrive';
        const gameCfg = GAME_CATALOG[game];
        const device = String(rawDevice || '').toLowerCase() === 'mobile' ? 'mobile' : 'pc';

        const finalScore = Math.max(0, Math.min(gameCfg.maxScore, parseInt(score, 10) || 0));
        const finalWave = Math.max(1, parseInt(wave || meta?.wave, 10) || 1);
        const finalCombo = Math.max(1, parseInt(maxCombo || meta?.maxCombo, 10) || 1);
        const finalCrystals = Math.max(0, parseInt(crystals || meta?.crystals, 10) || 0);

        if (finalScore <= 0) {
            return res.status(400).json({ error: 'Score must be greater than zero.' });
        }

        let authUser = null;
        const authHeader = req.headers.authorization;
        const token = (authHeader && authHeader.startsWith('Bearer '))
            ? authHeader.split(' ')[1]
            : (req.body.token || null);

        if (token) {
            try {
                const { getDiscordUser } = require('../middleware/auth');
                authUser = await getDiscordUser(token).catch(() => null);
            } catch (err) {
                console.warn('[Games Auth Warning]:', err.message);
            }
        }

        const list = await loadLeaderboard();
        let xpAwarded = 0;

        const submittedUser = req.body.discordUser || null;
        const fallbackName = String(req.body.discordUsername || guestName || 'Player').trim().slice(0, 24) || 'Guest Player';

        const userId = authUser ? authUser.id : (submittedUser?.id || (fallbackName !== 'Player' && fallbackName !== 'Guest Player' ? ('user_' + fallbackName.toLowerCase().replace(/[^a-z0-9_]/g, '')) : ('guest_' + Date.now())));
        const username = authUser ? (authUser.global_name || authUser.username) : (submittedUser?.username || fallbackName);
        const avatar = authUser && authUser.avatar
            ? (authUser.avatar.startsWith('http') ? authUser.avatar : `https://cdn.discordapp.com/avatars/${authUser.id}/${authUser.avatar}.png`)
            : (submittedUser?.avatar || null);

        if (authUser) {
            xpAwarded = Math.min(350, Math.max(10, Math.floor(finalScore / 80) + 12));
            try {
                const NoraLeveling = require('../../utils/noraLeveling');
                const UserLevel = require('../../database/models/UserLevel');
                const userLevels = await UserLevel.findAll({ where: { userId: authUser.id }, limit: 5 });
                if (userLevels && userLevels.length > 0) {
                    for (const ul of userLevels) {
                        await NoraLeveling.addExperience(ul, xpAwarded);
                        await ul.save();
                    }
                }
            } catch (xpErr) {
                console.warn('[Games XP Award Error]:', xpErr.message);
            }
        }

        const safeMeta = {};
        if (meta && typeof meta === 'object') {
            for (const [k, v] of Object.entries(meta).slice(0, 8)) {
                if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') {
                    safeMeta[String(k).slice(0, 24)] = v;
                }
            }
        }

        // Update personal best per (game, userId/username)
        const existingIdx = list.findIndex(e =>
            e.game === game && ((userId && e.id === userId) || (username && e.username.toLowerCase() === username.toLowerCase()))
        );
        let isNewHigh = false;
        let personalBest = finalScore;

        if (existingIdx !== -1) {
            const prevScore = list[existingIdx].score || 0;
            personalBest = Math.max(prevScore, finalScore);
            if (finalScore >= prevScore) {
                list[existingIdx] = {
                    game,
                    id: userId,
                    username,
                    avatar: avatar || list[existingIdx].avatar || null,
                    score: finalScore,
                    device,
                    wave: Math.max(list[existingIdx].wave || 1, finalWave),
                    maxCombo: Math.max(list[existingIdx].maxCombo || 1, finalCombo),
                    crystals: (list[existingIdx].crystals || 0) + finalCrystals,
                    meta: Object.keys(safeMeta).length ? safeMeta : (list[existingIdx].meta || {}),
                    date: new Date().toISOString()
                };
                isNewHigh = finalScore > prevScore;
            }
        } else {
            list.push({
                game,
                id: userId,
                username,
                avatar,
                score: finalScore,
                device,
                wave: finalWave,
                maxCombo: finalCombo,
                crystals: finalCrystals,
                meta: safeMeta,
                date: new Date().toISOString()
            });
            isNewHigh = true;
        }

        // Prune per game to top 100
        const byGame = {};
        for (const row of list) {
            byGame[row.game] = byGame[row.game] || [];
            byGame[row.game].push(row);
        }
        const pruned = [];
        for (const rows of Object.values(byGame)) {
            rows.sort((a, b) => (b.score || 0) - (a.score || 0));
            pruned.push(...rows.slice(0, 100));
        }
        leaderboardCache = pruned;
        await saveLeaderboard();

        const gameBoard = (byGame[game] || []).sort((a, b) => (b.score || 0) - (a.score || 0));
        const userRank = gameBoard.findIndex(e => e.id === userId || (username && e.username.toLowerCase() === username.toLowerCase())) + 1;

        res.json({
            success: true,
            game,
            score: finalScore,
            personalBest,
            device,
            rank: userRank > 0 ? userRank : gameBoard.length,
            isNewHigh,
            xpAwarded,
            authenticated: Boolean(authUser),
            username
        });
    } catch (err) {
        console.error('[Games Score Submission Error]:', err);
        res.status(500).json({ error: 'Failed to process score submission.' });
    }
});

router.GAME_CATALOG = GAME_CATALOG;
module.exports = router;
