const { Op } = require('sequelize');
const sequelize = require('../database/db');
const PlayerTrade = require('../database/models/PlayerTrade');
const UserInventoryItem = require('../database/models/UserInventoryItem');
const Notification = require('../database/models/Notification');
const {
    TITLES_CATALOG,
    getUserTitleState,
    snapshotTitlesDb,
    restoreTitlesDb,
    transferTitles
} = require('./titlesManager');

function safeParseJson(str, fallback = []) {
    try {
        if (!str) return fallback;
        return typeof str === 'string' ? JSON.parse(str) : str;
    } catch (_) {
        return fallback;
    }
}

function defaultAvatarForId(userId) {
    try {
        return `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(String(userId)) % 5n)}.png`;
    } catch (_) {
        return '/nora.png';
    }
}

async function resolveDiscordProfile(client, userId, fallbackUser = null) {
    const uid = String(userId || '').trim();
    if (fallbackUser && String(fallbackUser.id) === uid) {
        const avatar = fallbackUser.avatar
            ? (String(fallbackUser.avatar).startsWith('http')
                ? fallbackUser.avatar
                : `https://cdn.discordapp.com/avatars/${uid}/${fallbackUser.avatar}.png?size=128`)
            : defaultAvatarForId(uid);
        return {
            id: uid,
            username: fallbackUser.global_name || fallbackUser.username || `User (${uid})`,
            avatar
        };
    }

    if (client && client.users) {
        try {
            const u = client.users.cache.get(uid) || await client.users.fetch(uid).catch(() => null);
            if (u) {
                return {
                    id: uid,
                    username: u.globalName || u.username || u.tag || `User (${uid})`,
                    avatar: typeof u.displayAvatarURL === 'function'
                        ? u.displayAvatarURL({ extension: 'png', size: 128 })
                        : defaultAvatarForId(uid)
                };
            }
        } catch (_) {}
    }

    return {
        id: uid,
        username: `User (${uid})`,
        avatar: defaultAvatarForId(uid)
    };
}

function emitUserTradeRealtime(userId, eventName, tradeDto, extra = {}) {
    if (typeof global.broadcastRealtimeUserEvent === 'function' && userId) {
        global.broadcastRealtimeUserEvent(String(userId), {
            type: eventName,
            trade: tradeDto,
            ...extra,
            timestamp: new Date().toISOString()
        });
    }
}

function serializeTrade(trade) {
    const plain = typeof trade.toJSON === 'function' ? trade.toJSON() : { ...trade };
    return {
        ...plain,
        initiatorItems: safeParseJson(plain.initiatorItems, []),
        recipientItems: safeParseJson(plain.recipientItems, []),
        initiatorTitles: safeParseJson(plain.initiatorTitles, []),
        recipientTitles: safeParseJson(plain.recipientTitles, [])
    };
}

function formatAssetSummaryList(items = [], titles = []) {
    const parts = [];
    for (const i of items) {
        const q = Number(i.quantity || 1);
        parts.push(q > 1 ? `${q}x ${i.name}` : i.name);
    }
    for (const t of titles) {
        parts.push(`Title: ${t.label || t.id}`);
    }
    return parts.length ? parts.join(', ') : 'Nothing (Gift)';
}

function normalizeRequestedItemSpecs(specs = []) {
    const merged = new Map();
    for (const raw of (Array.isArray(specs) ? specs : [])) {
        if (!raw) continue;
        const itemId = typeof raw === 'string' ? raw.trim() : String(raw.id || raw.itemId || '').trim();
        const qty = Math.max(1, parseInt(typeof raw === 'object' ? (raw.quantity ?? 1) : 1, 10) || 1);
        if (!itemId) continue;
        merged.set(itemId, (merged.get(itemId) || 0) + qty);
    }
    return Array.from(merged.entries()).map(([id, quantity]) => ({ id, quantity }));
}

function normalizeTitleIds(ids = []) {
    return [...new Set((Array.isArray(ids) ? ids : []).map(x => String(x || '').trim()).filter(Boolean))];
}

async function getPlayerTradableAssets(userId, client = null) {
    const uid = String(userId || '').trim();
    const [items, titleState, profile] = await Promise.all([
        UserInventoryItem.findAll({
            where: { userId: uid, isRedeemed: false },
            order: [['createdAt', 'DESC']]
        }),
        Promise.resolve(getUserTitleState(uid)),
        resolveDiscordProfile(client, uid)
    ]);

    return {
        user: profile,
        items: items.map(i => ({
            id: i.id,
            itemType: i.itemType,
            name: i.name,
            description: i.description,
            quantity: Number(i.quantity || 1),
            metadata: safeParseJson(i.metadata, {})
        })),
        titles: (titleState.unlockedObjects || []).map(t => ({
            id: t.id,
            label: t.label,
            category: t.category,
            description: t.description
        })),
        equippedTitleId: titleState.equippedId || null
    };
}

async function validateOwnedAssets({ ownerId, itemSpecs, titleIds, partnerId, transaction = null }) {
    const ownerStr = String(ownerId);
    const partnerStr = String(partnerId);
    const cleanItems = normalizeRequestedItemSpecs(itemSpecs);
    const cleanTitles = normalizeTitleIds(titleIds);

    const validatedItems = [];
    for (const spec of cleanItems) {
        const row = await UserInventoryItem.findOne({
            where: { id: spec.id, userId: ownerStr, isRedeemed: false },
            transaction
        });
        if (!row) {
            throw new Error(`Inventory item "${spec.id}" is unavailable or already redeemed.`);
        }
        const ownedQty = Number(row.quantity || 1);
        if (ownedQty < spec.quantity) {
            throw new Error(`Insufficient quantity for "${row.name}" (owned ${ownedQty}, requested ${spec.quantity}).`);
        }
        validatedItems.push({
            id: row.id,
            itemType: row.itemType,
            name: row.name,
            description: row.description,
            quantity: spec.quantity,
            metadata: safeParseJson(row.metadata, {})
        });
    }

    const ownerTitles = getUserTitleState(ownerStr);
    const partnerTitles = getUserTitleState(partnerStr);
    const ownerUnlocked = new Set(ownerTitles.unlocked || []);
    const partnerUnlocked = new Set(partnerTitles.unlocked || []);

    const validatedTitles = [];
    for (const tid of cleanTitles) {
        const def = TITLES_CATALOG[tid];
        if (!def) throw new Error(`Unknown profile title "${tid}".`);
        if (!ownerUnlocked.has(tid)) {
            throw new Error(`Player does not own title "${def.label}".`);
        }
        if (partnerUnlocked.has(tid)) {
            throw new Error(`Recipient already owns title "${def.label}".`);
        }
        validatedTitles.push({
            id: def.id,
            label: def.label,
            category: def.category
        });
    }

    return { items: validatedItems, titles: validatedTitles };
}

async function transferInventoryRows({ fromUserId, toUserId, itemSpecs, transaction }) {
    const fromUid = String(fromUserId);
    const toUid = String(toUserId);

    for (const spec of itemSpecs) {
        const row = await UserInventoryItem.findOne({
            where: { id: spec.id, userId: fromUid, isRedeemed: false },
            transaction
        });
        if (!row || Number(row.quantity || 1) < spec.quantity) {
            throw new Error(`Item "${spec.name || spec.id}" is no longer available in sender inventory.`);
        }
        const ownedQty = Number(row.quantity || 1);
        if (ownedQty === spec.quantity) {
            await row.update({ userId: toUid }, { transaction });
        } else {
            await row.update({ quantity: ownedQty - spec.quantity }, { transaction });
            await UserInventoryItem.create({
                userId: toUid,
                itemType: row.itemType,
                name: row.name,
                description: row.description,
                quantity: spec.quantity,
                metadata: row.metadata,
                isRedeemed: false
            }, { transaction });
        }
    }
}

async function dispatchTradeDm({ client, targetUserId, tradeDto, kind = 'request' }) {
    if (!client || !client.users) return null;
    try {
        const user = await client.users.fetch(String(targetUserId)).catch(() => null);
        if (!user) return null;

        const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
        const offeredSummary = formatAssetSummaryList(tradeDto.initiatorItems, tradeDto.initiatorTitles);
        const requestedSummary = formatAssetSummaryList(tradeDto.recipientItems, tradeDto.recipientTitles);

        if (kind === 'request') {
            const embed = new EmbedBuilder()
                .setTitle('🔄 New Nora Trade Request')
                .setColor(0x38BDF8)
                .setDescription(
                    `**${tradeDto.initiatorUsername}** (\`${tradeDto.initiatorId}\`) sent you a real-time trade request!\n` +
                    (tradeDto.note ? `\n> "${String(tradeDto.note).slice(0, 250)}"` : '')
                )
                .addFields(
                    { name: '📦 They Offer', value: offeredSummary, inline: false },
                    { name: '🎯 They Request From You', value: requestedSummary, inline: false }
                )
                .setFooter({ text: `Trade ID: ${tradeDto.id} • Real-Time Sync Active` })
                .setTimestamp();

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`trade_accept_${tradeDto.id}`)
                    .setLabel('Accept Trade')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`trade_decline_${tradeDto.id}`)
                    .setLabel('Decline Trade')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setLabel('View in Dashboard')
                    .setStyle(ButtonStyle.Link)
                    .setURL('https://vaztinix.dev/dashboard#my-trades')
            );

            const msg = await user.send({ embeds: [embed], components: [row] }).catch(() => null);
            return msg ? { channelId: msg.channelId, messageId: msg.id } : null;
        }

        const isAccepted = kind === 'accepted';
        const statusTitle = isAccepted ? '✅ Trade Accepted & Completed' : (kind === 'cancelled' ? '🚫 Trade Cancelled' : '❌ Trade Declined');
        const embed = new EmbedBuilder()
            .setTitle(statusTitle)
            .setColor(isAccepted ? 0x10B981 : 0xEF4444)
            .setDescription(
                isAccepted
                    ? `Your trade with **${tradeDto.recipientUsername}** is complete! Items and titles have been moved between inventories.`
                    : `Your trade request with **${tradeDto.recipientUsername}** was **${tradeDto.status.toLowerCase()}**.`
            )
            .addFields(
                { name: 'Offered', value: offeredSummary, inline: true },
                { name: 'Requested', value: requestedSummary, inline: true }
            )
            .setFooter({ text: `Trade ID: ${tradeDto.id}` })
            .setTimestamp();

        await user.send({ embeds: [embed] }).catch(() => null);
        return null;
    } catch (_) {
        return null;
    }
}

async function updateOriginalDmMessage({ client, trade }) {
    if (!client || !trade.dmChannelId || !trade.dmMessageId) return;
    try {
        const ch = client.channels?.cache?.get(trade.dmChannelId)
            || await client.channels?.fetch?.(trade.dmChannelId).catch(() => null);
        if (!ch || !ch.messages) return;
        const msg = await ch.messages.fetch(trade.dmMessageId).catch(() => null);
        if (!msg) return;

        const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
        const dto = serializeTrade(trade);
        const accepted = dto.status === 'ACCEPTED';
        const embed = new EmbedBuilder()
            .setTitle(accepted ? '✅ Trade Completed' : `❌ Trade ${dto.status}`)
            .setColor(accepted ? 0x10B981 : 0x64748B)
            .setDescription(
                accepted
                    ? `Trade between **${dto.initiatorUsername}** and **${dto.recipientUsername}** has been completed.`
                    : `This trade request was **${dto.status.toLowerCase()}**.`
            )
            .addFields(
                { name: '📦 Initiator Offer', value: formatAssetSummaryList(dto.initiatorItems, dto.initiatorTitles), inline: false },
                { name: '🎯 Recipient Side', value: formatAssetSummaryList(dto.recipientItems, dto.recipientTitles), inline: false }
            )
            .setFooter({ text: `Trade ID: ${dto.id}` })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`trade_done_${dto.id}`)
                .setLabel(`Trade ${dto.status}`)
                .setStyle(accepted ? ButtonStyle.Success : ButtonStyle.Secondary)
                .setDisabled(true),
            new ButtonBuilder()
                .setLabel('Open Dashboard')
                .setStyle(ButtonStyle.Link)
                .setURL('https://vaztinix.dev/dashboard#my-trades')
        );

        await msg.edit({ embeds: [embed], components: [row] }).catch(() => null);
    } catch (_) {}
}

async function createTradeRequest({
    client = null,
    initiatorUser,
    recipientId,
    offerItems = [],
    requestItems = [],
    offerTitles = [],
    requestTitles = [],
    note = ''
}) {
    const initiatorId = String(initiatorUser?.id || '').trim();
    const targetId = String(recipientId || '').trim();

    if (!/^\d{15,22}$/.test(initiatorId) || !/^\d{15,22}$/.test(targetId)) {
        throw new Error('Valid Discord User IDs (15-22 digits) are required for trading.');
    }
    if (initiatorId === targetId) {
        throw new Error('You cannot create a trade request with yourself.');
    }

    const offered = await validateOwnedAssets({
        ownerId: initiatorId,
        itemSpecs: offerItems,
        titleIds: offerTitles,
        partnerId: targetId
    });
    const requested = await validateOwnedAssets({
        ownerId: targetId,
        itemSpecs: requestItems,
        titleIds: requestTitles,
        partnerId: initiatorId
    });

    if (offered.items.length === 0 && offered.titles.length === 0 && requested.items.length === 0 && requested.titles.length === 0) {
        throw new Error('Select at least one inventory item or profile title to trade.');
    }

    const [initiatorProfile, recipientProfile] = await Promise.all([
        resolveDiscordProfile(client, initiatorId, initiatorUser),
        resolveDiscordProfile(client, targetId)
    ]);

    const cleanNote = String(note || '').trim().slice(0, 300);

    const trade = await PlayerTrade.create({
        initiatorId,
        initiatorUsername: initiatorProfile.username,
        initiatorAvatar: initiatorProfile.avatar,
        recipientId: targetId,
        recipientUsername: recipientProfile.username,
        recipientAvatar: recipientProfile.avatar,
        initiatorItems: JSON.stringify(offered.items),
        recipientItems: JSON.stringify(requested.items),
        initiatorTitles: JSON.stringify(offered.titles),
        recipientTitles: JSON.stringify(requested.titles),
        note: cleanNote || null,
        status: 'PENDING'
    });

    const dto = serializeTrade(trade);
    const offerText = formatAssetSummaryList(dto.initiatorItems, dto.initiatorTitles);
    const reqText = formatAssetSummaryList(dto.recipientItems, dto.recipientTitles);

    const notif = await Notification.create({
        userId: targetId,
        title: `Trade Request from ${dto.initiatorUsername}`,
        content: `${dto.initiatorUsername} offered [${offerText}] for [${reqText}].` + (cleanNote ? ` Note: "${cleanNote}"` : ''),
        type: 'trade',
        read: false,
        isSpecial: true,
        serverName: 'Player Trading',
        metadata: JSON.stringify({
            tradeId: dto.id,
            kind: 'trade_request',
            initiatorId,
            recipientId: targetId,
            status: 'PENDING'
        })
    });

    const dmInfo = await dispatchTradeDm({ client, targetUserId: targetId, tradeDto: dto, kind: 'request' });
    await trade.update({
        notificationId: notif?.id || null,
        dmChannelId: dmInfo?.channelId || null,
        dmMessageId: dmInfo?.messageId || null
    });

    const finalDto = serializeTrade(trade);
    emitUserTradeRealtime(targetId, 'TRADE_REQUEST_CREATED', finalDto, { notification: notif });
    emitUserTradeRealtime(initiatorId, 'TRADE_REQUEST_CREATED', finalDto);

    return { trade: finalDto, notification: notif, dmDelivered: Boolean(dmInfo) };
}

async function acceptTrade({ client = null, tradeId, actorUserId }) {
    const actorId = String(actorUserId || '').trim();
    const trade = await PlayerTrade.findByPk(tradeId);
    if (!trade) throw new Error('Trade request not found.');
    if (trade.status !== 'PENDING') {
        throw new Error(`This trade is already ${trade.status.toLowerCase()}.`);
    }
    if (String(trade.recipientId) !== actorId) {
        throw new Error('Only the recipient of this trade request can accept it.');
    }

    const offeredItems = safeParseJson(trade.initiatorItems, []);
    const requestedItems = safeParseJson(trade.recipientItems, []);
    const offeredTitles = safeParseJson(trade.initiatorTitles, []).map(t => t.id);
    const requestedTitles = safeParseJson(trade.recipientTitles, []).map(t => t.id);

    const titlesSnapshot = snapshotTitlesDb();
    let swappedTitles = false;

    try {
        await sequelize.transaction(async (transaction) => {
            // Re-lock and verify asset ownership atomically before moving anything
            await validateOwnedAssets({
                ownerId: trade.initiatorId,
                itemSpecs: offeredItems,
                titleIds: offeredTitles,
                partnerId: trade.recipientId,
                transaction
            });
            await validateOwnedAssets({
                ownerId: trade.recipientId,
                itemSpecs: requestedItems,
                titleIds: requestedTitles,
                partnerId: trade.initiatorId,
                transaction
            });

            // Move Inventory Items both directions
            await transferInventoryRows({
                fromUserId: trade.initiatorId,
                toUserId: trade.recipientId,
                itemSpecs: offeredItems,
                transaction
            });
            await transferInventoryRows({
                fromUserId: trade.recipientId,
                toUserId: trade.initiatorId,
                itemSpecs: requestedItems,
                transaction
            });

            // Move Special Titles both directions
            if (offeredTitles.length) {
                const resA = transferTitles({ fromUserId: trade.initiatorId, toUserId: trade.recipientId, titleIds: offeredTitles });
                if (!resA.ok) throw new Error(resA.error);
                swappedTitles = true;
            }
            if (requestedTitles.length) {
                const resB = transferTitles({ fromUserId: trade.recipientId, toUserId: trade.initiatorId, titleIds: requestedTitles });
                if (!resB.ok) throw new Error(resB.error);
                swappedTitles = true;
            }

            await trade.update({
                status: 'ACCEPTED',
                resolvedByUserId: actorId,
                resolvedAt: new Date()
            }, { transaction });
        });
    } catch (err) {
        if (swappedTitles) restoreTitlesDb(titlesSnapshot);
        throw err;
    }

    const dto = serializeTrade(trade);

    // Update recipient notification cleanly
    if (trade.notificationId) {
        await Notification.update({
            read: true,
            title: `Trade Accepted with ${dto.initiatorUsername}`,
            metadata: JSON.stringify({
                tradeId: dto.id,
                kind: 'trade_resolved',
                status: 'ACCEPTED'
            })
        }, { where: { id: trade.notificationId } }).catch(() => {});
    }

    // Create completion notification for initiator
    const initNotif = await Notification.create({
        userId: String(trade.initiatorId),
        title: `${dto.recipientUsername} Accepted Your Trade`,
        content: `Completed trade: sent [${formatAssetSummaryList(dto.initiatorItems, dto.initiatorTitles)}] and received [${formatAssetSummaryList(dto.recipientItems, dto.recipientTitles)}].`,
        type: 'success',
        read: false,
        serverName: 'Player Trading',
        metadata: JSON.stringify({
            tradeId: dto.id,
            kind: 'trade_resolved',
            status: 'ACCEPTED'
        })
    }).catch(() => null);

    await Promise.all([
        updateOriginalDmMessage({ client, trade }),
        dispatchTradeDm({ client, targetUserId: trade.initiatorId, tradeDto: dto, kind: 'accepted' })
    ]);

    emitUserTradeRealtime(trade.initiatorId, 'TRADE_UPDATED', dto, { notification: initNotif });
    emitUserTradeRealtime(trade.recipientId, 'TRADE_UPDATED', dto);

    return { trade: dto };
}

async function declineTrade({ client = null, tradeId, actorUserId }) {
    const actorId = String(actorUserId || '').trim();
    const trade = await PlayerTrade.findByPk(tradeId);
    if (!trade) throw new Error('Trade request not found.');
    if (trade.status !== 'PENDING') {
        throw new Error(`This trade is already ${trade.status.toLowerCase()}.`);
    }
    if (String(trade.recipientId) !== actorId && String(trade.initiatorId) !== actorId) {
        throw new Error('You do not have permission to decline this trade.');
    }

    const nextStatus = String(trade.initiatorId) === actorId ? 'CANCELLED' : 'DECLINED';
    await trade.update({
        status: nextStatus,
        resolvedByUserId: actorId,
        resolvedAt: new Date()
    });

    const dto = serializeTrade(trade);

    if (trade.notificationId) {
        await Notification.update({
            read: true,
            title: `Trade ${nextStatus === 'CANCELLED' ? 'Cancelled' : 'Declined'}`,
            metadata: JSON.stringify({
                tradeId: dto.id,
                kind: 'trade_resolved',
                status: nextStatus
            })
        }, { where: { id: trade.notificationId } }).catch(() => {});
    }

    const otherUserId = String(trade.initiatorId) === actorId ? trade.recipientId : trade.initiatorId;
    const otherNotif = await Notification.create({
        userId: String(otherUserId),
        title: nextStatus === 'CANCELLED'
            ? `${dto.initiatorUsername} Cancelled Trade`
            : `${dto.recipientUsername} Declined Your Trade`,
        content: `Trade request for [${formatAssetSummaryList(dto.initiatorItems, dto.initiatorTitles)}] was ${nextStatus.toLowerCase()}.`,
        type: 'warning',
        read: false,
        serverName: 'Player Trading',
        metadata: JSON.stringify({
            tradeId: dto.id,
            kind: 'trade_resolved',
            status: nextStatus
        })
    }).catch(() => null);

    await Promise.all([
        updateOriginalDmMessage({ client, trade }),
        dispatchTradeDm({
            client,
            targetUserId: otherUserId,
            tradeDto: dto,
            kind: nextStatus === 'CANCELLED' ? 'cancelled' : 'declined'
        })
    ]);

    emitUserTradeRealtime(trade.initiatorId, 'TRADE_UPDATED', dto, { notification: otherUserId === trade.initiatorId ? otherNotif : null });
    emitUserTradeRealtime(trade.recipientId, 'TRADE_UPDATED', dto, { notification: otherUserId === trade.recipientId ? otherNotif : null });

    return { trade: dto };
}

async function getTradesForUser(userId) {
    const uid = String(userId || '').trim();
    const rows = await PlayerTrade.findAll({
        where: {
            [Op.or]: [
                { initiatorId: uid },
                { recipientId: uid }
            ]
        },
        order: [['createdAt', 'DESC']],
        limit: 100
    });

    const all = rows.map(serializeTrade);
    return {
        incoming: all.filter(t => String(t.recipientId) === uid && t.status === 'PENDING'),
        outgoing: all.filter(t => String(t.initiatorId) === uid && t.status === 'PENDING'),
        history: all.filter(t => t.status !== 'PENDING'),
        all
    };
}

module.exports = {
    getPlayerTradableAssets,
    createTradeRequest,
    acceptTrade,
    declineTrade,
    getTradesForUser,
    serializeTrade
};
