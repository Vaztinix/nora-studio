const express = require('express');
const router = express.Router();
const { getDiscordUser } = require('../middleware/auth');
const tradeManager = require('../../utils/tradeManager');
const UserInventoryItem = require('../../database/models/UserInventoryItem');
const { TITLES_CATALOG } = require('../../utils/titlesManager');
const { Op } = require('sequelize');

async function authenticateTradeUser(req, res) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Unauthorized: Missing Discord bearer token.' });
        return null;
    }
    const token = authHeader.slice(7).trim();
    if (!token || token === 'nora_mock_token') {
        res.status(401).json({ error: 'Unauthorized: Invalid token.' });
        return null;
    }
    try {
        const user = await getDiscordUser(token);
        if (!user || !user.id) {
            res.status(401).json({ error: 'Unauthorized: Session expired.' });
            return null;
        }
        return user;
    } catch (err) {
        res.status(401).json({ error: err?.message || 'Unauthorized' });
        return null;
    }
}

function getClientFromReq(req) {
    return req.client || req.app?.get?.('discordClient') || global.discordClient || null;
}

// GET /api/trades - Caller's active & historical trades + own tradable items & titles
router.get('/', async (req, res) => {
    const user = await authenticateTradeUser(req, res);
    if (!user) return;
    try {
        const client = getClientFromReq(req);
        const [trades, assets] = await Promise.all([
            tradeManager.getTradesForUser(user.id),
            tradeManager.getPlayerTradableAssets(user.id, client)
        ]);
        res.json({
            success: true,
            userId: user.id,
            ...trades,
            assets,
            titlesCatalog: TITLES_CATALOG
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/trades/assets - Caller's tradable inventory items and unlocked titles
router.get('/assets', async (req, res) => {
    const user = await authenticateTradeUser(req, res);
    if (!user) return;
    try {
        const assets = await tradeManager.getPlayerTradableAssets(user.id, getClientFromReq(req));
        res.json({ success: true, ...assets });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/trades/peers - Discover active players with inventory items or titles (for quick partner dropdown)
router.get('/peers', async (req, res) => {
    const user = await authenticateTradeUser(req, res);
    if (!user) return;
    try {
        const client = getClientFromReq(req);
        const fs = require('fs');
        const path = require('path');

        const peerCounts = new Map();
        const addPeer = (uid, itemDelta = 0, titleDelta = 0) => {
            const id = String(uid || '').trim();
            if (!/^\d{15,22}$/.test(id) || id === String(user.id)) return;
            const prev = peerCounts.get(id) || { id, itemsCount: 0, titlesCount: 0 };
            prev.itemsCount += itemDelta;
            prev.titlesCount += titleDelta;
            peerCounts.set(id, prev);
        };

        const itemRows = await UserInventoryItem.findAll({
            where: { isRedeemed: false, userId: { [Op.ne]: String(user.id) } },
            attributes: ['userId']
        }).catch(() => []);
        for (const r of itemRows) addPeer(r.userId, 1, 0);

        try {
            const titlesFile = path.join(__dirname, '..', '..', 'database', 'user_titles.json');
            if (fs.existsSync(titlesFile)) {
                const rawTitles = JSON.parse(fs.readFileSync(titlesFile, 'utf8'));
                for (const [uid, rec] of Object.entries(rawTitles || {})) {
                    const count = Array.isArray(rec?.unlocked) ? rec.unlocked.length : 0;
                    if (count > 0) addPeer(uid, 0, count);
                }
            }
        } catch (_) {}

        const peers = [];
        for (const entry of Array.from(peerCounts.values()).slice(0, 30)) {
            let username = `User (${entry.id})`;
            let avatar = null;
            if (client?.users) {
                const cached = client.users.cache.get(entry.id) || await client.users.fetch(entry.id).catch(() => null);
                if (cached) {
                    username = cached.globalName || cached.username || username;
                    avatar = cached.displayAvatarURL({ extension: 'png', size: 64 });
                }
            }
            peers.push({
                ...entry,
                username,
                avatar
            });
        }

        res.json({ success: true, peers });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/trades/partner/:userId - Inspect another player's tradable inventory items and unlocked titles
router.get('/partner/:userId', async (req, res) => {
    const user = await authenticateTradeUser(req, res);
    if (!user) return;
    try {
        const targetId = String(req.params.userId || '').trim();
        if (!/^\d{15,22}$/.test(targetId)) {
            return res.status(400).json({ error: 'Please provide a valid Discord User ID (15-22 digits).' });
        }
        if (targetId === String(user.id)) {
            return res.status(400).json({ error: 'You cannot trade with yourself.' });
        }
        const assets = await tradeManager.getPlayerTradableAssets(targetId, getClientFromReq(req));
        res.json({ success: true, ...assets });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/trades - Send a real-time trade request (creates Notification + sends Discord DM + pushes SSE)
router.post('/', async (req, res) => {
    const user = await authenticateTradeUser(req, res);
    if (!user) return;
    try {
        const { recipientId, offerItems, requestItems, offerTitles, requestTitles, note } = req.body || {};
        const result = await tradeManager.createTradeRequest({
            client: getClientFromReq(req),
            initiatorUser: user,
            recipientId,
            offerItems,
            requestItems,
            offerTitles,
            requestTitles,
            note
        });
        res.json({ success: true, ...result });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// POST /api/trades/:id/accept - Accept pending trade & atomically transfer items & titles
router.post('/:id/accept', async (req, res) => {
    const user = await authenticateTradeUser(req, res);
    if (!user) return;
    try {
        const result = await tradeManager.acceptTrade({
            client: getClientFromReq(req),
            tradeId: req.params.id,
            actorUserId: user.id
        });
        res.json({ success: true, message: 'Trade accepted! Items and titles have been transferred.', ...result });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// POST /api/trades/:id/decline - Decline incoming trade or cancel outgoing trade
router.post(['/:id/decline', '/:id/cancel'], async (req, res) => {
    const user = await authenticateTradeUser(req, res);
    if (!user) return;
    try {
        const result = await tradeManager.declineTrade({
            client: getClientFromReq(req),
            tradeId: req.params.id,
            actorUserId: user.id
        });
        res.json({
            success: true,
            message: result.trade?.status === 'CANCELLED' ? 'Trade request cancelled.' : 'Trade request declined.',
            ...result
        });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

module.exports = router;
