const fs = require('fs');
const path = require('path');

const TITLES_DB_PATH = path.join(__dirname, '../database/user_titles.json');

const TITLES_CATALOG = {
    winter_vanguard: {
        id: 'winter_vanguard',
        label: 'Winter Vanguard',
        category: 'Seasonal Event',
        description: 'Participated in the Nora Studio Christmas 2026 Winter Event.'
    },
    frost_champion: {
        id: 'frost_champion',
        label: 'Frost Architect',
        category: 'Event Winner',
        description: 'Top event winner during the Christmas 2026 Community Event.'
    },
    easter_2026_master: {
        id: 'easter_2026_master',
        label: 'Golden Egg Champion',
        category: 'Event Winner',
        description: 'Completed the Easter 2026 Hunt including the Golden Egg.'
    },
    obsidian_seeker: {
        id: 'obsidian_seeker',
        label: 'Obsidian Seeker',
        category: 'Secret Discovery',
        description: 'Uncovered one of Nora Studio hidden secrets or holiday riddles.'
    },
    flux_pioneer: {
        id: 'flux_pioneer',
        label: 'Flux Pioneer',
        category: 'Pre-Release',
        description: 'Supported Nora 5.0-rc.1 ahead of the January 5, 2027 V3 Relaunch.'
    }
};

function readTitlesDb() {
    try {
        if (fs.existsSync(TITLES_DB_PATH)) {
            return JSON.parse(fs.readFileSync(TITLES_DB_PATH, 'utf8'));
        }
    } catch (_) {}
    return {};
}

function writeTitlesDb(data) {
    try {
        const dir = path.dirname(TITLES_DB_PATH);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(TITLES_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (_) {
        return false;
    }
}

function getUserTitleState(userId) {
    const db = readTitlesDb();
    const record = db[String(userId)] || { unlocked: [], equipped: null };
    const unlocked = Array.isArray(record.unlocked)
        ? record.unlocked.filter(id => Boolean(TITLES_CATALOG[id]))
        : [];
    const equippedId = record.equipped && unlocked.includes(record.equipped) ? record.equipped : null;
    return {
        unlocked,
        equippedId,
        equipped: equippedId ? TITLES_CATALOG[equippedId] : null,
        unlockedObjects: unlocked.map(id => TITLES_CATALOG[id])
    };
}

function unlockTitle(userId, titleId, autoEquip = false) {
    if (!TITLES_CATALOG[titleId]) {
        return { ok: false, error: `Unknown title: ${titleId}` };
    }
    const db = readTitlesDb();
    const uid = String(userId);
    const current = db[uid] || { unlocked: [], equipped: null };
    const alreadyHad = current.unlocked.includes(titleId);
    if (!alreadyHad) {
        current.unlocked.push(titleId);
    }
    if (autoEquip || !current.equipped) {
        current.equipped = titleId;
    }
    current.updatedAt = new Date().toISOString();
    db[uid] = current;
    writeTitlesDb(db);
    return {
        ok: true,
        newlyUnlocked: !alreadyHad,
        title: TITLES_CATALOG[titleId],
        equippedId: current.equipped
    };
}

function equipTitle(userId, titleId) {
    const uid = String(userId);
    const db = readTitlesDb();
    const current = db[uid] || { unlocked: [], equipped: null };

    if (!titleId || titleId === 'none' || titleId === 'unequip') {
        current.equipped = null;
        current.updatedAt = new Date().toISOString();
        db[uid] = current;
        writeTitlesDb(db);
        return { ok: true, equipped: null };
    }

    if (!current.unlocked.includes(titleId) || !TITLES_CATALOG[titleId]) {
        return { ok: false, error: 'You have not unlocked this special title yet.' };
    }

    current.equipped = titleId;
    current.updatedAt = new Date().toISOString();
    db[uid] = current;
    writeTitlesDb(db);
    return { ok: true, equipped: TITLES_CATALOG[titleId] };
}

module.exports = {
    TITLES_CATALOG,
    getUserTitleState,
    unlockTitle,
    equipTitle
};
