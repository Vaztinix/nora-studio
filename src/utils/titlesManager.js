/**
 * Nora Profile Titles Manager (Temporarily Disabled)
 * All profile titles are cleared and paused until re-enabled.
 */
const TITLES_CATALOG = {};

function snapshotTitlesDb() { return '{}'; }
function restoreTitlesDb() { return true; }
function transferTitles() { return { ok: false, moved: [], error: 'Titles are currently disabled.' }; }
function getUserTitles() { return { unlocked: [], equipped: null, catalog: [] }; }
function getEquippedTitle() { return null; }
function unlockTitle() { return { ok: false, newlyUnlocked: false, error: 'Titles are currently disabled.' }; }
function equipTitle() { return { ok: false, equipped: null, error: 'Titles are currently disabled.' }; }

module.exports = {
    TITLES_CATALOG,
    snapshotTitlesDb,
    restoreTitlesDb,
    transferTitles,
    getUserTitles,
    getEquippedTitle,
    unlockTitle,
    equipTitle
};
