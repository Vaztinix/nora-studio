const crypto = require('crypto');

const ALLOWED_SEVERITIES = new Set(['info', 'degraded', 'outage', 'maintenance']);

function formatUtcDateStamp(ts) {
    const ms = ts ? new Date(ts).getTime() : NaN;
    if (!Number.isFinite(ms)) return '00000000';
    return new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
}

function generateIncidentCode(ts = Date.now(), salt = '') {
    const stamp = formatUtcDateStamp(ts);
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
    const suffix = salt ? String(salt).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) : rand;
    return `INC-${stamp}-${suffix || rand}`;
}

function normalizeSeverity(rawSeverity) {
    const s = String(rawSeverity || 'info').toLowerCase().trim();
    if (s === 'partial_outage' || s === 'major_outage' || s === 'offline' || s === 'critical') return 'outage';
    if (s === 'slow' || s === 'warning' || s === 'elevated') return 'degraded';
    if (ALLOWED_SEVERITIES.has(s)) return s;
    return 'info';
}

function deriveIncidentCode(inc) {
    if (!inc || typeof inc !== 'object') return generateIncidentCode();
    const existing = String(inc.incidentCode || '').trim().toUpperCase();
    if (/^INC-\d{8}-[A-Z0-9]{2,12}$/.test(existing)) return existing;

    const rawId = String(inc.id ?? '').trim();
    if (/^INC-\d{8}-[A-Z0-9]{2,12}$/i.test(rawId)) return rawId.toUpperCase();

    const dateStamp = formatUtcDateStamp(inc.createdAt || inc.startedAt || inc.timestamp || inc.resolvedAt);
    if (/^\d+$/.test(rawId)) {
        return `INC-${dateStamp}-DB${rawId.padStart(4, '0')}`;
    }
    if (/^tr-/i.test(rawId)) {
        const tail = rawId.slice(3).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
        if (tail) return `INC-${dateStamp}-${tail}`;
    }
    const seed = `${rawId}|${inc.title || ''}|${inc.createdAt || inc.timestamp || ''}`;
    const digest = crypto.createHash('sha1').update(seed).digest('hex').slice(0, 4).toUpperCase();
    return `INC-${dateStamp}-${digest}`;
}

function inferComponentFromIncident(inc) {
    if (inc && inc.component) return String(inc.component);
    const text = `${inc?.title || ''} ${inc?.trigger || ''} ${inc?.message || ''}`.toLowerCase();
    if (text.includes('rest')) return 'Discord REST API';
    if (text.includes('sqlite') || text.includes('database') || text.includes('vault')) return 'Database Vault';
    if (text.includes('process') || text.includes('shutdown') || text.includes('reboot') || text.includes('restart')) return 'Bot Process';
    if (text.includes('gateway') || text.includes('shard') || text.includes('latency') || text.includes('websocket')) return 'Discord Gateway';
    if (text.includes('api')) return 'Nora Core API';
    return 'Nora Infrastructure';
}

function computeDurationSeconds(inc) {
    if (!inc || typeof inc !== 'object') return null;
    if (Number.isFinite(inc.durationSeconds) && inc.durationSeconds >= 0) {
        return Math.round(inc.durationSeconds);
    }
    const startMs = new Date(inc.startedAt || inc.createdAt || inc.timestamp || 0).getTime();
    const endMs = inc.resolvedAt ? new Date(inc.resolvedAt).getTime() : NaN;
    if (Number.isFinite(startMs) && startMs > 0 && Number.isFinite(endMs) && endMs >= startMs) {
        return Math.max(0, Math.round((endMs - startMs) / 1000));
    }
    return null;
}

function formatDurationCompact(totalSeconds) {
    const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
    if (s < 60) return `${s}s`;
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const remS = s % 60;
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m ${remS}s`;
    return `${m}m ${remS}s`;
}

function normalizeIncidentRecord(inc) {
    if (!inc || typeof inc !== 'object') return null;
    const raw = typeof inc.toJSON === 'function' ? inc.toJSON() : { ...inc };
    const code = deriveIncidentCode(raw);
    const startedAt = raw.startedAt || raw.createdAt || raw.timestamp || new Date().toISOString();
    const durationSeconds = computeDurationSeconds({ ...raw, startedAt });
    return {
        ...raw,
        id: raw.id !== undefined && raw.id !== null && raw.id !== '' ? raw.id : code,
        incidentCode: code,
        severity: normalizeSeverity(raw.severity),
        component: inferComponentFromIncident(raw),
        trigger: raw.trigger || (/^tr-/i.test(String(raw.id || '')) ? 'gateway_transition' : (/^\d+$/.test(String(raw.id || '')) ? 'manual_or_sync_flag' : 'automated_check')),
        source: raw.source || (raw.author && !/status monitor|sentinel|auto-monitor|watchdog/i.test(raw.author) ? 'Owner Desk' : 'Status Monitor'),
        shardId: Number.isFinite(Number(raw.shardId)) ? Number(raw.shardId) : 0,
        startedAt,
        createdAt: raw.createdAt || startedAt,
        resolvedAt: raw.resolvedAt || null,
        durationSeconds,
        isResolved: Boolean(raw.isResolved)
    };
}

module.exports = {
    ALLOWED_SEVERITIES,
    formatUtcDateStamp,
    generateIncidentCode,
    normalizeSeverity,
    deriveIncidentCode,
    inferComponentFromIncident,
    computeDurationSeconds,
    formatDurationCompact,
    normalizeIncidentRecord
};
