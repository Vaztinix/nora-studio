const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const AUDIT_LOG_PATH = path.join(__dirname, '..', 'database', 'team_audit_log.json');
const MAX_AUDIT_ENTRIES = 250;

function safeReadAuditLog() {
    try {
        if (fs.existsSync(AUDIT_LOG_PATH)) {
            const parsed = JSON.parse(fs.readFileSync(AUDIT_LOG_PATH, 'utf8'));
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (_) {}
    return [];
}

function hashAuditIp(rawIp) {
    if (!rawIp) return null;
    try {
        return crypto.createHash('sha256').update(String(rawIp)).digest('hex').slice(0, 12);
    } catch (_) {
        return null;
    }
}

function recordTeamAuditEvent({ actorId, actorTag, targetCardId, action, changedFields = [], visibilitySummary = null, ip = null }) {
    try {
        const list = safeReadAuditLog();
        const entry = {
            id: `TA-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
            timestamp: new Date().toISOString(),
            actorId: String(actorId || ''),
            actorTag: String(actorTag || 'staff'),
            targetCardId: String(targetCardId || actorId || ''),
            action: String(action || 'update_card'),
            changedFields: Array.isArray(changedFields) ? changedFields.slice(0, 24) : [],
            visibilitySummary: visibilitySummary || undefined,
            ipHash: hashAuditIp(ip)
        };
        list.unshift(entry);
        fs.mkdirSync(path.dirname(AUDIT_LOG_PATH), { recursive: true });
        fs.writeFileSync(AUDIT_LOG_PATH, JSON.stringify(list.slice(0, MAX_AUDIT_ENTRIES), null, 2), 'utf8');
        return entry;
    } catch (err) {
        console.warn('[TeamAudit] Failed to record team audit entry:', err.message);
        return null;
    }
}

function getTeamAuditEvents({ actorId = null, targetCardId = null, limit = 50, isOwner = false } = {}) {
    const all = safeReadAuditLog();
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
    if (isOwner) {
        const filtered = targetCardId
            ? all.filter(e => String(e.targetCardId) === String(targetCardId))
            : all;
        return filtered.slice(0, safeLimit);
    }
    const aId = String(actorId || '');
    return all.filter(e => String(e.actorId) === aId || String(e.targetCardId) === aId).slice(0, safeLimit);
}

module.exports = {
    recordTeamAuditEvent,
    getTeamAuditEvents
};
