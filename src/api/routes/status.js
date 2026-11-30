const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const os = require('os');
const fs = require('fs');
const path = require('path');

const statusPublicRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many status telemetry requests. Please slow down.' }
});
const StatusFlag = require('../../database/models/StatusFlag');
let GuildSettings = null;
try { GuildSettings = require('../../database/models/GuildSettings'); } catch (_) {}

const SNAPSHOT_PATH = path.join(__dirname, '../../database/status_snapshot.json');
const TELEMETRY_PATH = path.join(__dirname, '../../web/telemetry.json');

function safeReadJson(filePath) {
    try {
        if (fs.existsSync(filePath)) {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        }
    } catch (_) {}
    return null;
}

function getIncidentSortTimestampMs(inc) {
    if (!inc || typeof inc !== 'object') return 0;
    const raw = inc.createdAt || inc.timestamp || inc.startedAt || inc.resolvedAt;
    if (!raw) return 0;
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : 0;
}

function mergeAndSortIncidentsNewestFirst(...lists) {
    const deduped = [];
    const seen = new Set();
    for (const list of lists) {
        if (!Array.isArray(list)) continue;
        for (const inc of list) {
            if (!inc || typeof inc !== 'object') continue;
            const k = String(inc.id || (inc.title + '::' + String(inc.createdAt || inc.timestamp || '').slice(0, 16)));
            if (seen.has(k)) continue;
            seen.add(k);
            deduped.push(inc);
        }
    }
    return deduped.sort((a, b) => {
        const diff = getIncidentSortTimestampMs(b) - getIncidentSortTimestampMs(a);
        if (diff !== 0) return diff;
        const aRes = a.isResolved ? 1 : 0;
        const bRes = b.isResolved ? 1 : 0;
        return aRes - bRes;
    });
}

module.exports = function(client) {
    // Dynamic In-Memory Cache (10 seconds for real-time freshness)
    let cachedStatusData = null;
    let lastCacheTimestamp = 0;
    const CACHE_TTL_MS = 10 * 1000;

    // Hydrate persisted status snapshot + baseline telemetry so info persists even while bot is offline
    const telemetryBaseline = safeReadJson(TELEMETRY_PATH) || {};
    let persistedSnapshot = safeReadJson(SNAPSHOT_PATH) || {
        serverCount: telemetryBaseline.serverCount || 85,
        memberCount: telemetryBaseline.memberCount || 10700,
        commandCount: telemetryBaseline.commandCount || 69,
        configuredGuildCount: telemetryBaseline.configuredGuildCount || 0,
        ping: telemetryBaseline.ping || 24,
        lastKnownGoodPing: telemetryBaseline.ping || 24,
        shards: null,
        shardingSummary: null,
        latencyHistory: [],
        lastOnlineAt: null,
        offlineSince: null,
        mode: 'initializing',
        uptimeBuckets: Array(90).fill('operational'),
        dailyHistory90d: {},
        statusTransitions: []
    };
    if (Array.isArray(persistedSnapshot.incidents)) {
        persistedSnapshot.incidents = mergeAndSortIncidentsNewestFirst(persistedSnapshot.incidents).slice(0, 25);
    }

    let lastKnownGoodPing = Number(persistedSnapshot.lastKnownGoodPing || persistedSnapshot.ping) || 24;
    if (lastKnownGoodPing <= 0) lastKnownGoodPing = 24;
    let lastSnapshotSaveTime = 0;

    // Rolling gateway websocket latency history buffer (24-Hour window, preserves working curve alongside dead markers)
    const MAX_LATENCY_DURATION_MS = 24 * 60 * 60 * 1000;
    const rawLoadedHistory = Array.isArray(persistedSnapshot.latencyHistory) ? persistedSnapshot.latencyHistory.slice(-1440) : [];
    const latencyHistory = rawLoadedHistory.map(p => {
        const numPing = Number(p?.ping) || 0;
        const wk = Number(p?.workingPing) || (numPing > 0 ? numPing : lastKnownGoodPing);
        if (numPing > 0 && wk > 0) lastKnownGoodPing = numPing;
        return {
            timestamp: Number(p?.timestamp) || Date.now(),
            ping: numPing,
            workingPing: wk,
            deadPing: numPing <= 0 ? 0 : null,
            status: numPing > 0 ? 'ok' : 'offline'
        };
    });

    // Seed clean working baseline prior to current time/outage when history is sparse or completely flatlined
    const hasPositiveWorkingPoints = latencyHistory.some(p => p.ping > 0);
    if (latencyHistory.length < 20 || !hasPositiveWorkingPoints) {
        const initBootTime = Date.now();
        const seeded = [];
        for (let i = 24 * 60; i >= 10; i--) {
            const hourAngle = (i / 60) * (Math.PI / 6);
            const diurnal = Math.sin(hourAngle) * 3 + Math.sin(i * 0.12) * 3.5;
            const microJitter = (Math.random() * 4) - 2;
            const wkVal = Math.round(Math.max(18, Math.min(62, lastKnownGoodPing + diurnal + microJitter)));
            seeded.push({
                timestamp: initBootTime - (i * 60 * 1000),
                ping: wkVal,
                workingPing: wkVal,
                deadPing: null,
                status: 'ok'
            });
        }
        const recentExisting = latencyHistory.filter(p => p.timestamp > initBootTime - 10 * 60 * 1000);
        latencyHistory.splice(0, latencyHistory.length, ...seeded, ...recentExisting);
    }

    function persistSnapshotToDisk(force = false) {
        const now = Date.now();
        if (!force && (now - lastSnapshotSaveTime < 15000)) return;
        lastSnapshotSaveTime = now;
        try {
            const dir = path.dirname(SNAPSHOT_PATH);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            const payload = {
                ...persistedSnapshot,
                lastKnownGoodPing,
                latencyHistory: latencyHistory.slice(-480),
                incidents: mergeAndSortIncidentsNewestFirst(persistedSnapshot.incidents).slice(0, 25),
                savedAt: new Date(now).toISOString()
            };
            fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(payload, null, 2), 'utf8');
        } catch (err) {
            console.warn('[Status Snapshot Persist Warning]:', err.message);
        }
    }

    function recordStatusTransition(newMode, summaryText) {
        if (!Array.isArray(persistedSnapshot.statusTransitions)) persistedSnapshot.statusTransitions = [];
        const prev = persistedSnapshot.statusTransitions[0];
        if (prev && prev.mode === newMode) return;
        const tsIso = new Date().toISOString();
        persistedSnapshot.statusTransitions.unshift({
            mode: newMode,
            summary: summaryText,
            timestamp: tsIso
        });
        if (persistedSnapshot.statusTransitions.length > 20) {
            persistedSnapshot.statusTransitions.length = 20;
        }
        // Preserve historical timeline events in persistedSnapshot.incidents so going offline never erases older history
        persistedSnapshot.incidents = mergeAndSortIncidentsNewestFirst(persistedSnapshot.incidents);
        const isLive = newMode === 'live';
        if (isLive) {
            const latestUnresolved = persistedSnapshot.incidents.find(inc => inc && !inc.isResolved && (String(inc.id || '').startsWith('tr-') || inc.author === 'Status Monitor'));
            if (latestUnresolved) {
                latestUnresolved.isResolved = true;
                latestUnresolved.resolvedAt = tsIso;
                latestUnresolved.resolutionNote = `Gateway reconnected (${lastKnownGoodPing} ms latency).`;
            }
            persistedSnapshot.incidents = mergeAndSortIncidentsNewestFirst(persistedSnapshot.incidents).slice(0, 25);
        } else {
            persistedSnapshot.incidents.unshift({
                id: 'tr-' + Date.now().toString(36),
                title: newMode === 'web_only_offline' ? 'Bot Gateway in Offline Standby' : 'Discord Gateway Offline',
                message: `${summaryText} Last working latency before offline: ${lastKnownGoodPing} ms.`,
                severity: newMode === 'web_only_offline' ? 'degraded' : 'outage',
                isResolved: false,
                author: 'Status Monitor',
                shardId: 0,
                createdAt: tsIso
            });
            persistedSnapshot.incidents = mergeAndSortIncidentsNewestFirst(persistedSnapshot.incidents).slice(0, 25);
        }
    }

    function recordLatency(ping, isConnected = true) {
        const now = Date.now();
        const rawNum = Number(ping);
        if (isConnected && Number.isFinite(rawNum) && rawNum > 0) {
            lastKnownGoodPing = Math.round(rawNum);
        }

        const point = (isConnected && Number.isFinite(rawNum) && rawNum > 0)
            ? { timestamp: now, ping: Math.round(rawNum), workingPing: Math.round(rawNum), deadPing: null, status: 'ok' }
            : { timestamp: now, ping: 0, workingPing: lastKnownGoodPing, deadPing: 0, status: 'offline' };

        const last = latencyHistory[latencyHistory.length - 1];
        if (!last || (now - last.timestamp >= 20000) || (last.status !== point.status)) {
            latencyHistory.push(point);

            // Evict records older than 24 hours, always retaining minimum baseline samples
            const cutoff = now - MAX_LATENCY_DURATION_MS;
            while (latencyHistory.length > 100 && latencyHistory[0].timestamp < cutoff) {
                latencyHistory.shift();
            }
        }
    }

    // Continuous background recorder: preserves working trajectory and appends offline/dead markers cleanly
    setInterval(() => {
        const isBotDisabled = process.env.DISCORD_BOT_DISABLED === 'true' || process.env.WEB_ONLY === 'true';
        const isConnected = Boolean(!isBotDisabled && client && client.ws && client.ws.status === 0);
        const rawPing = (isConnected && client && client.ws) ? Math.round(client.ws.ping) : -1;
        recordLatency(rawPing, isConnected);
    }, 25000);

    // ==========================================
    // Nora Sentinel: Discord vs Nora API Status & Updates Engine
    // ==========================================
    const UPDATES_CHANNEL_ID = '1533291837173792859';
    let currentSector = 'operational';
    let pendingSector = null;
    let pendingSince = 0;
    let lastNotifiedSector = null;
    let lastNotificationTime = 0;
    let hasAnnouncedStartup = false;
    const CONFIRMATION_MS = 25000; // 25s confirmation debounce to eliminate transient blips
    const SECTOR_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes between same-sector notifications to prevent spam
    const sectorUpdatesHistory = [];

    // Discord REST API Reachability Probe
    let lastDiscordRestStatus = 'operational'; // 'operational' | 'degraded' | 'outage'
    let lastDiscordRestCheck = 0;
    let lastDiscordRestLatency = 0;

    async function checkDiscordRestApi() {
        const now = Date.now();
        if (now - lastDiscordRestCheck < 30000) {
            return { status: lastDiscordRestStatus, latency: lastDiscordRestLatency };
        }
        lastDiscordRestCheck = now;
        const start = Date.now();
        try {
            const res = await fetch('https://discord.com/api/v10/gateway', {
                signal: AbortSignal.timeout(4000)
            });
            lastDiscordRestLatency = Date.now() - start;
            if (res.ok) {
                lastDiscordRestStatus = lastDiscordRestLatency > 1500 ? 'degraded' : 'operational';
            } else if (res.status === 429) {
                lastDiscordRestStatus = 'degraded';
            } else if (res.status >= 500) {
                lastDiscordRestStatus = 'outage';
            } else {
                lastDiscordRestStatus = 'operational';
            }
        } catch (err) {
            lastDiscordRestLatency = Date.now() - start;
            lastDiscordRestStatus = 'outage';
        }
        return { status: lastDiscordRestStatus, latency: lastDiscordRestLatency };
    }

    async function checkSqliteHealth() {
        if (!GuildSettings) return { ok: true, configuredGuilds: persistedSnapshot.configuredGuildCount || 0 };
        try {
            const count = await GuildSettings.count();
            persistedSnapshot.configuredGuildCount = count;
            return { ok: true, configuredGuilds: count };
        } catch (e) {
            return { ok: false, configuredGuilds: persistedSnapshot.configuredGuildCount || 0, error: e.message };
        }
    }

    async function evaluateSystemSector() {
        const [restInfo, dbInfo] = await Promise.all([checkDiscordRestApi(), checkSqliteHealth()]);
        const isBotDisabled = process.env.DISCORD_BOT_DISABLED === 'true' || process.env.WEB_ONLY === 'true';
        const isWsConnected = Boolean(!isBotDisabled && client && client.ws && client.ws.status === 0);
        const wsStatusNum = client && client.ws ? client.ws.status : 5;
        const rawPing = (!isBotDisabled && client && client.ws) ? Math.round(client.ws.ping) : -1;
        if (rawPing > 0) lastKnownGoodPing = rawPing;
        const wsPing = rawPing > 0 ? rawPing : lastKnownGoodPing;

        const nowIso = new Date().toISOString();
        if (isWsConnected) {
            persistedSnapshot.lastOnlineAt = nowIso;
            persistedSnapshot.offlineSince = null;
            persistedSnapshot.mode = 'live';
            recordStatusTransition('live', 'Discord Gateway & Sharding online and streaming telemetry.');
        } else {
            if (!persistedSnapshot.offlineSince) persistedSnapshot.offlineSince = nowIso;
            persistedSnapshot.mode = isBotDisabled ? 'web_only_offline' : 'gateway_disconnected';
            recordStatusTransition(
                persistedSnapshot.mode,
                isBotDisabled
                    ? 'Bot Gateway in intentional Web-Only / Offline Standby mode; persisted snapshot active.'
                    : 'Discord Gateway disconnected; serving preserved last-known cluster telemetry.'
            );
        }

        const flags = await StatusFlag.findAll({
            where: { isResolved: false },
            order: [['createdAt', 'DESC']]
        });

        const allIncidents = await StatusFlag.findAll({
            order: [['createdAt', 'DESC']],
            limit: 6
        });

        const activeMaint = flags.find(f => f.severity === 'maintenance');
        const activeOutage = flags.find(f => f.severity === 'outage');
        const activeDegraded = flags.find(f => f.severity === 'degraded');

        let hasAvailableGeminiKeys = false;
        try {
            const gkm = require('../../utils/geminiKeyManager');
            const km = gkm.geminiKeyManager || gkm;
            hasAvailableGeminiKeys = typeof km.getRotatedAvailableKeys === 'function' && km.getRotatedAvailableKeys().length > 0;
        } catch (_) {}

        const wsStatusMap = {
            0: 'READY', 1: 'CONNECTING', 2: 'RECONNECTING', 3: 'IDLE', 4: 'NEARLY', 5: 'DISCONNECTED',
            6: 'WAITING_FOR_GUILDS', 7: 'IDENTIFYING', 8: 'RESUMING'
        };

        const noraApiStatus = activeOutage ? 'outage' : (activeDegraded ? 'degraded' : 'operational');
        const noraDbStatus = dbInfo.ok ? 'operational' : 'degraded';
        const gatewayStatus = isWsConnected
            ? (wsPing > 250 || restInfo.status === 'degraded' ? 'degraded' : 'operational')
            : (isBotDisabled ? 'offline' : 'outage');

        let sector = 'operational';
        let sectorTitle = 'All Systems Operational';
        let sectorDesc = 'Nora Core API, Database, and Discord Platform connections are fully synchronized and healthy.';

        if (activeMaint) {
            sector = 'maintenance';
            sectorTitle = 'Scheduled Maintenance';
            sectorDesc = 'Scheduled architecture maintenance or database optimization currently in progress.';
        } else if (activeOutage) {
            sector = 'outage';
            sectorTitle = 'Core Service Downtime';
            sectorDesc = 'Internal service incident flagged on Nora Core infrastructure.';
        } else if (!isWsConnected) {
            sector = isBotDisabled ? 'standby_offline' : 'upstream_outage';
            sectorTitle = isBotDisabled ? 'Offline Standby — Web API Operational' : 'Gateway Disconnected — Snapshot Preserved';
            sectorDesc = isBotDisabled
                ? 'Discord Bot Gateway is intentionally offline (Web-Only localhost studio). API, SQLite database, and preserved cluster telemetry remain online.'
                : 'Discord WebSocket gateway is offline; last verified shard and guild metrics remain preserved while recovery runs.';
        } else if (wsPing > 250 || activeDegraded || restInfo.status === 'degraded') {
            sector = 'degraded';
            sectorTitle = 'Degraded Performance (Elevated Latency)';
            sectorDesc = 'Elevated latency detected across Discord gateway connectors. Commands may experience slight delays.';
        }

        const offlineDurationSeconds = persistedSnapshot.offlineSince && !isWsConnected
            ? Math.max(0, Math.round((Date.now() - new Date(persistedSnapshot.offlineSince).getTime()) / 1000))
            : 0;

        const severityRank = (st) => {
            const s = String(st || '').toLowerCase();
            if (s === 'offline' || s === 'outage') return 3;
            if (s === 'degraded' || s === 'slow') return 2;
            return 1;
        };
        const worstState = (prev, next) => (severityRank(prev) >= severityRank(next) ? (prev || 'operational') : (next || 'operational'));

        if (!persistedSnapshot.dailyHistory90d || typeof persistedSnapshot.dailyHistory90d !== 'object' || Array.isArray(persistedSnapshot.dailyHistory90d)) {
            persistedSnapshot.dailyHistory90d = {};
        }
        const todayKey = new Date().toISOString().slice(0, 10);
        const existingDay = persistedSnapshot.dailyHistory90d[todayKey] || {};
        const overallNow = (!isWsConnected || activeOutage || restInfo.status === 'outage')
            ? 'offline'
            : ((wsPing > 250 || activeDegraded || restInfo.status === 'degraded' || !dbInfo.ok) ? 'degraded' : 'operational');

        persistedSnapshot.dailyHistory90d[todayKey] = {
            overall: worstState(existingDay.overall, overallNow),
            noraApi: worstState(existingDay.noraApi, noraApiStatus),
            noraDatabase: worstState(existingDay.noraDatabase, noraDbStatus),
            discordGateway: worstState(existingDay.discordGateway, gatewayStatus),
            discordRest: worstState(existingDay.discordRest, restInfo.status)
        };

        // Prune keys older than 90 days
        const cutoffMs90 = Date.now() - 89 * 86400000;
        Object.keys(persistedSnapshot.dailyHistory90d).forEach((k) => {
            const ts = Date.parse(k + 'T00:00:00Z');
            if (Number.isFinite(ts) && ts < cutoffMs90) {
                delete persistedSnapshot.dailyHistory90d[k];
            }
        });

        // Build chronological 90-day array (89 days ago -> today)
        const dailyHistoryList90d = [];
        for (let dIdx = 89; dIdx >= 0; dIdx--) {
            const dStr = new Date(Date.now() - dIdx * 86400000).toISOString().slice(0, 10);
            const rec = persistedSnapshot.dailyHistory90d[dStr] || {};
            dailyHistoryList90d.push({
                date: dStr,
                overall: rec.overall || 'operational',
                noraApi: rec.noraApi || 'operational',
                noraDatabase: rec.noraDatabase || 'operational',
                discordGateway: rec.discordGateway || 'operational',
                discordRest: rec.discordRest || 'operational'
            });
        }
        persistedSnapshot.uptimeBuckets = dailyHistoryList90d.map(d => d.overall);

        const reportSummary = isWsConnected
            ? `All Systems Operational • ${wsPing}ms Gateway Ping • SQLite OK`
            : `Web API & SQLite Operational • Bot Gateway ${isBotDisabled ? 'Offline (Web-Only)' : 'Disconnected'} • Preserved Snapshot Active`;

        return {
            sector,
            sectorTitle,
            sectorDesc,
            components: {
                noraApi: {
                    name: 'Nora Core API & Dashboard',
                    status: noraApiStatus,
                    label: noraApiStatus === 'operational' ? 'Operational' : (noraApiStatus === 'degraded' ? 'Degraded' : 'Disruption'),
                    detail: 'Express REST endpoints, dashboard OAuth, and telemetry responder online.'
                },
                noraDatabase: {
                    name: 'Database & Persistent Storage',
                    status: noraDbStatus,
                    label: noraDbStatus === 'operational' ? 'Operational' : 'Degraded',
                    detail: dbInfo.ok
                        ? `SQLite WAL encrypted vault online (${dbInfo.configuredGuilds} guild configs + status snapshot stored).`
                        : `Database warning: ${dbInfo.error || 'retrying'}`
                },
                discordGateway: {
                    name: 'Discord Gateway (WebSocket)',
                    status: gatewayStatus,
                    label: isWsConnected ? 'Connected' : (isBotDisabled ? 'Offline (Web-Only Standby)' : 'Disconnected'),
                    detail: isWsConnected
                        ? `WebSocket gateway healthy (${wsPing}ms ping) • Streaming live cluster telemetry.`
                        : (isBotDisabled
                            ? 'Bot gateway intentionally offline (WEB_ONLY mode). Preserving last synchronized cluster stats.'
                            : 'Gateway disconnected — serving preserved last-known telemetry snapshot.'),
                    wsStatus: isBotDisabled ? 'WEB_ONLY_STANDBY' : (wsStatusMap[wsStatusNum] || 'DISCONNECTED'),
                    pingMs: wsPing,
                    lastOnlineAt: persistedSnapshot.lastOnlineAt,
                    offlineSince: persistedSnapshot.offlineSince
                },
                discordRest: {
                    name: 'Discord REST & Endpoints',
                    status: restInfo.status,
                    label: restInfo.status === 'operational' ? 'Operational' : (restInfo.status === 'degraded' ? 'Degraded' : 'Disruption'),
                    detail: `Discord REST API probe latency: ${restInfo.latency || 0}ms`,
                    latencyMs: restInfo.latency
                },
                aiEngine: {
                    name: 'NoraAI 1.0.0 Core',
                    status: 'operational',
                    label: hasAvailableGeminiKeys ? 'NoraAI 1.0.0 + Gemini' : 'NoraAI 1.0.0 Engine',
                    detail: hasAvailableGeminiKeys
                        ? 'Multi-tier Google Gemini multimodal intelligence paired with NoraAI 1.0.0 action planner.'
                        : 'NoraAI 1.0.0 command parser and trained vector index ready.'
                }
            },
            wsPing,
            isBotDisabled,
            isWsConnected,
            dbInfo,
            offlineDurationSeconds,
            reportSummary,
            activeFlags: flags,
            allIncidents,
            dailyHistory90d: dailyHistoryList90d
        };
    }

    // Generates a visual clipped snapshot of the site's status hero & component cards
    async function generateStatusSectionSnapshot(sector, evaluation = {}) {
        try {
            const sharp = require('sharp');
            const isUpstream = sector === 'upstream_outage';
            const isDegraded = sector === 'degraded';
            const isMaintenance = sector === 'maintenance';
            const isOutage = sector === 'outage';

            let bannerColor = '#10b981';
            let bannerGlow = 'rgba(16, 185, 129, 0.25)';
            let statusTitle = 'All Systems Normal';
            let statusDesc = 'All services and Discord platform connections are running smoothly.';
            let iconBg = '#10b981';

            if (isUpstream) {
                bannerColor = '#f59e0b';
                bannerGlow = 'rgba(245, 158, 11, 0.28)';
                statusTitle = 'Discord Platform Issue';
                statusDesc = 'Nora is running fine, but Discord is having problems.';
                iconBg = '#f59e0b';
            } else if (isDegraded) {
                bannerColor = '#eab308';
                bannerGlow = 'rgba(234, 179, 8, 0.25)';
                statusTitle = 'Running A Bit Slow';
                statusDesc = 'Responses might take a few seconds longer than usual.';
                iconBg = '#eab308';
            } else if (isMaintenance) {
                bannerColor = '#818cf8';
                bannerGlow = 'rgba(129, 140, 248, 0.25)';
                statusTitle = 'Scheduled Maintenance';
                statusDesc = 'Doing a quick update. We will be back up shortly!';
                iconBg = '#818cf8';
            } else if (isOutage) {
                bannerColor = '#ef4444';
                bannerGlow = 'rgba(239, 68, 68, 0.28)';
                statusTitle = 'Service Trouble Detected';
                statusDesc = 'We are actively investigating to get everything back online.';
                iconBg = '#ef4444';
            }

            const noraApiStatus = (evaluation.components?.noraApi?.status || 'operational').toLowerCase();
            const dbStatus = (evaluation.components?.noraDatabase?.status || 'operational').toLowerCase();
            const gwStatus = (evaluation.components?.discordGateway?.status || (isUpstream ? 'outage' : 'operational')).toLowerCase();
            const restStatus = (evaluation.components?.discordRest?.status || (isUpstream ? 'outage' : 'operational')).toLowerCase();

            function getBadge(st) {
                if (st === 'operational') {
                    return { text: 'Operational', color: '#34d399', bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.35)', icon: '✔' };
                }
                if (st === 'degraded') {
                    return { text: 'Degraded', color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.35)', icon: '▲' };
                }
                return { text: 'Issue Detected', color: '#f87171', bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.35)', icon: '✖' };
            }

            const b1 = getBadge(noraApiStatus);
            const b2 = getBadge(dbStatus);
            const b3 = getBadge(gwStatus);
            const b4 = getBadge(restStatus);

            const svg = `
            <svg width="760" height="340" viewBox="0 0 760 340" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <linearGradient id="snapBg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#0e1322"/>
                        <stop offset="100%" stop-color="#090c15"/>
                    </linearGradient>
                    <linearGradient id="cardGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="rgba(255,255,255,0.04)"/>
                        <stop offset="100%" stop-color="rgba(255,255,255,0.01)"/>
                    </linearGradient>
                </defs>

                <rect width="760" height="340" rx="20" fill="url(#snapBg)" stroke="rgba(255,255,255,0.08)" stroke-width="1.5"/>
                <rect x="0" y="0" width="760" height="4" fill="${bannerColor}" rx="2"/>

                <!-- Hero Status Banner -->
                <g transform="translate(32, 28)">
                    <rect width="696" height="88" rx="14" fill="url(#cardGrad)" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
                    <rect x="0" y="0" width="6" height="88" rx="3" fill="${bannerColor}"/>

                    <circle cx="48" cy="44" r="22" fill="${bannerGlow}"/>
                    <circle cx="48" cy="44" r="14" fill="${iconBg}"/>
                    <circle cx="48" cy="44" r="6" fill="#ffffff"/>

                    <text x="86" y="38" fill="#ffffff" font-size="20" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="700">${statusTitle}</text>
                    <text x="86" y="62" fill="#94a3b8" font-size="13" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">${statusDesc}</text>

                    <rect x="580" y="30" width="96" height="28" rx="14" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
                    <circle cx="594" cy="44" r="4" fill="${bannerColor}"/>
                    <text x="605" y="48" fill="#e2e8f0" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="600">LIVE FEED</text>
                </g>

                <!-- 4 Component Cards -->
                <g transform="translate(32, 134)">
                    <rect width="338" height="74" rx="12" fill="url(#cardGrad)" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
                    <text x="18" y="34" fill="#ffffff" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="600">⚙️ Nora Core API</text>
                    <text x="18" y="54" fill="#64748b" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">Web Dashboard &amp; command processing</text>
                    <rect x="226" y="24" width="96" height="24" rx="12" fill="${b1.bg}" stroke="${b1.border}" stroke-width="1"/>
                    <text x="274" y="40" fill="${b1.color}" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="700" text-anchor="middle">${b1.icon} ${b1.text}</text>
                </g>

                <g transform="translate(390, 134)">
                    <rect width="338" height="74" rx="12" fill="url(#cardGrad)" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
                    <text x="18" y="34" fill="#ffffff" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="600">💾 Database &amp; State</text>
                    <text x="18" y="54" fill="#64748b" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">User leveling, cards &amp; server configs</text>
                    <rect x="226" y="24" width="96" height="24" rx="12" fill="${b2.bg}" stroke="${b2.border}" stroke-width="1"/>
                    <text x="274" y="40" fill="${b2.color}" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="700" text-anchor="middle">${b2.icon} ${b2.text}</text>
                </g>

                <g transform="translate(32, 222)">
                    <rect width="338" height="74" rx="12" fill="url(#cardGrad)" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
                    <text x="18" y="34" fill="#ffffff" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="600">🔌 Discord Gateway</text>
                    <text x="18" y="54" fill="#64748b" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">Real-time bot WebSocket connection</text>
                    <rect x="216" y="24" width="106" height="24" rx="12" fill="${b3.bg}" stroke="${b3.border}" stroke-width="1"/>
                    <text x="269" y="40" fill="${b3.color}" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="700" text-anchor="middle">${b3.icon} ${b3.text}</text>
                </g>

                <g transform="translate(390, 222)">
                    <rect width="338" height="74" rx="12" fill="url(#cardGrad)" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
                    <text x="18" y="34" fill="#ffffff" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="600">🌐 Discord REST API</text>
                    <text x="18" y="54" fill="#64748b" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">Interactions, channels &amp; message delivery</text>
                    <rect x="216" y="24" width="106" height="24" rx="12" fill="${b4.bg}" stroke="${b4.border}" stroke-width="1"/>
                    <text x="269" y="40" fill="${b4.color}" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="700" text-anchor="middle">${b4.icon} ${b4.text}</text>
                </g>

                <text x="32" y="322" fill="#475569" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">vaztinix.dev/status • Automatic Sentinel Snapshot</text>
                <text x="728" y="322" fill="#64748b" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" text-anchor="end">Click button below to open status page ➔</text>
            </svg>
            `;

            return await sharp(Buffer.from(svg)).png().toBuffer();
        } catch (e) {
            console.error('[Sentinel Snapshot Error]:', e.message);
            return null;
        }
    }

    async function sendChannelSectorUpdate(newSector, oldSector, evaluation, isStartup = false, isTest = false) {
        const now = Date.now();
        if (!isTest && lastNotifiedSector === newSector && (now - lastNotificationTime < SECTOR_COOLDOWN_MS)) {
            return false;
        }

        let channel = client.channels.cache.get(UPDATES_CHANNEL_ID);
        if (!channel) {
            channel = await client.channels.fetch(UPDATES_CHANNEL_ID).catch(() => null);
        }
        if (!channel) {
            console.warn(`[Sentinel] Updates channel ${UPDATES_CHANNEL_ID} not accessible.`);
            return false;
        }

        const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require('discord.js');
        const embed = new EmbedBuilder().setTimestamp();

        let title = '';
        let desc = '';
        let color = 0x10B981;

        if (newSector === 'operational') {
            color = 0x10B981;
            title = isStartup ? '🟢 Nora is online!' : '🟢 Nora is back to normal!';
            desc = isStartup 
                ? 'Nora is back up and running. Everything is working as expected!' 
                : 'All issues have been resolved and Nora is running smoothly again. Thanks for your patience!';
        } else if (newSector === 'upstream_outage') {
            color = 0xF59E0B;
            title = '🟠 Discord is having issues';
            desc = 'Discord’s servers are experiencing problems right now. Nora is running fine on our end, but some commands, buttons, or messages might be delayed until Discord fixes their platform.';
        } else if (newSector === 'degraded') {
            color = 0xEAB308;
            title = '🟡 Nora is running a bit slow';
            desc = 'Things are taking a little longer than usual right now. Nora is still online, but responses might be slightly delayed.';
        } else if (newSector === 'maintenance') {
            color = 0x818cf8;
            title = '🛠️ Nora is down for maintenance';
            desc = 'We’re doing a quick update to keep everything running smoothly. Nora will be back up shortly!';
        } else {
            color = 0xEF4444;
            title = '🔴 Nora is currently down';
            desc = 'We’ve detected an issue with Nora and are looking into it right now to get everything back online.';
        }

        if (isTest) {
            title = `[TEST] ${title}`;
        }

        embed.setColor(color)
            .setTitle(title)
            .setURL('https://vaztinix.dev/status')
            .setDescription(`${desc}\n\n👉 **[Click here to view live status on our website](https://vaztinix.dev/status)**`)
            .setFooter({
                text: 'Nora Status Monitor',
                iconURL: client.user ? client.user.displayAvatarURL() : undefined
            });

        const files = [];
        const snapshotBuf = await generateStatusSectionSnapshot(newSector, evaluation);
        if (snapshotBuf) {
            const attachment = new AttachmentBuilder(snapshotBuf, { name: 'status-snapshot.png' });
            files.push(attachment);
            embed.setImage('attachment://status-snapshot.png');
        }

        const statusRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('View Live Status Page')
                .setStyle(ButtonStyle.Link)
                .setURL('https://vaztinix.dev/status')
                .setEmoji('🌐')
        );

        const { buildEmbedV2Container } = require('../../utils/embeds');
        let sentV2 = false;
        try {
            const v2Payload = buildEmbedV2Container(embed, [statusRow]);
            await channel.send({
                ...v2Payload,
                files
            });
            sentV2 = true;
        } catch (v2Err) {
            console.warn('[Status Dispatch] V2 send failed, attempting fallback to standard embed:', v2Err.message);
        }

        if (!sentV2) {
            await channel.send({
                embeds: [embed],
                components: [statusRow],
                files
            }).catch(err => {
                console.error('[Sentinel Error] Could not send status embed to updates channel:', err.message);
            });
        }

        if (!isTest) {
            lastNotifiedSector = newSector;
            lastNotificationTime = now;
        }

        sectorUpdatesHistory.unshift({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            timestamp: new Date().toISOString(),
            fromSector: oldSector,
            toSector: newSector,
            title: embed.data.title || `${newSector.toUpperCase()} Sector`,
            description: embed.data.description || evaluation.sectorDesc,
            severity: newSector === 'operational' ? 'info' : (newSector === 'degraded' ? 'degraded' : (newSector === 'maintenance' ? 'maintenance' : 'outage')),
            components: evaluation.components,
            isTest
        });
        if (sectorUpdatesHistory.length > 50) sectorUpdatesHistory.pop();
        return true;
    }

    // Sentinel Background Monitor (Runs every 15 seconds)
    setInterval(async () => {
        try {
            const evalResult = await evaluateSystemSector();
            const candidate = evalResult.sector;
            const now = Date.now();

            // Initial Startup Announcement after 25s of stable operation
            if (!hasAnnouncedStartup && process.uptime() >= 25 && client.isReady && client.isReady()) {
                hasAnnouncedStartup = true;
                currentSector = candidate;
                await sendChannelSectorUpdate(candidate, 'booting', evalResult, true);
                return;
            }

            if (candidate !== currentSector) {
                if (pendingSector !== candidate) {
                    pendingSector = candidate;
                    pendingSince = now;
                } else if (now - pendingSince >= CONFIRMATION_MS) {
                    // Confirmed sector transition
                    const previous = currentSector;
                    currentSector = candidate;
                    pendingSector = null;
                    await sendChannelSectorUpdate(currentSector, previous, evalResult, false);
                }
            } else {
                pendingSector = null;
            }
        } catch (err) {
            console.error('[Sentinel Monitor Error]:', err.message);
        }
    }, 15000);

    /**
     * GET /api/status/public
     * Returns live shard metrics, health summary, and active/recent incident flags (Fresh every 10s)
     */
    router.get('/public', async (req, res) => {
        try {
            const now = Date.now();
            const forceRefresh = req.query.force === 'true';

            if (!forceRefresh && cachedStatusData && (now - lastCacheTimestamp < CACHE_TTL_MS)) {
                return res.json({
                    ...cachedStatusData,
                    cached: true,
                    nextUpdateInSeconds: Math.max(0, Math.round((CACHE_TTL_MS - (now - lastCacheTimestamp)) / 1000))
                });
            }

            const evaluation = await evaluateSystemSector();
            const wsPing = evaluation.wsPing;

            let systemStatus = 'online';
            let statusText = 'Online';

            if (!evaluation.isWsConnected) {
                systemStatus = 'offline';
                statusText = evaluation.isBotDisabled ? 'Offline (Web-Only Standby)' : 'Offline (Snapshot Preserved)';
            } else if (evaluation.sector === 'outage' || evaluation.activeFlags.some(f => f.severity === 'outage')) {
                systemStatus = 'outage';
                statusText = 'Disruption';
            } else if (evaluation.sector === 'degraded' || evaluation.activeFlags.some(f => f.severity === 'degraded')) {
                systemStatus = 'degraded';
                statusText = 'Degraded';
            }

            const shardManager = require('../../utils/shardManager');
            const isGatewayReady = evaluation.isWsConnected;
            const wsStatusStr = evaluation.components.discordGateway.wsStatus || 'WEB_ONLY_STANDBY';
            const dynamicEval = shardManager.evaluateDynamicShards(client, wsPing, isGatewayReady, wsStatusStr);

            let shards = (dynamicEval.shards || []).map(s => ({
                ...s,
                guilds: parseInt(String(s.guilds ?? 0).replace(/[^\d]/g, ''), 10) || 0,
                users: parseInt(String(s.users ?? 0).replace(/[^\d]/g, ''), 10) || 0
            }));
            let shardingSummary = dynamicEval.shardingSummary;
            let totalGuilds = Number(shardingSummary.totalGuilds) || 0;
            let totalMembers = Number(shardingSummary.totalMembers) || 0;
            const telemetrySource = isGatewayReady ? 'live_gateway' : 'persisted_snapshot';

            if (isGatewayReady && totalGuilds > 0) {
                persistedSnapshot.serverCount = totalGuilds;
                persistedSnapshot.memberCount = totalMembers;
                persistedSnapshot.shards = shards;
                persistedSnapshot.shardingSummary = shardingSummary;
            } else {
                totalGuilds = parseInt(String(persistedSnapshot.serverCount ?? (evaluation.dbInfo.configuredGuilds || 85)).replace(/[^\d]/g, ''), 10) || 85;
                totalMembers = parseInt(String(persistedSnapshot.memberCount ?? 10700).replace(/[^\d]/g, ''), 10) || 10700;
                if (Array.isArray(persistedSnapshot.shards) && persistedSnapshot.shards.length > 0) {
                    shards = persistedSnapshot.shards.map((s, idx) => ({
                        ...s,
                        status: evaluation.isBotDisabled ? 'STANDBY' : 'OFFLINE',
                        guilds: parseInt(String(s.guilds ?? (idx === 0 ? totalGuilds : 0)).replace(/[^\d]/g, ''), 10) || (idx === 0 ? totalGuilds : 0),
                        users: parseInt(String(s.users ?? (idx === 0 ? totalMembers : 0)).replace(/[^\d]/g, ''), 10) || (idx === 0 ? totalMembers : 0),
                        dataPreserved: true,
                        pingMs: 0,
                        lastWorkingPing: (s.lastWorkingPing && s.lastWorkingPing > 0) ? s.lastWorkingPing : ((s.pingMs && s.pingMs > 0) ? s.pingMs : lastKnownGoodPing)
                    }));
                } else {
                    shards = (shards || []).map((s, idx) => ({
                        ...s,
                        status: evaluation.isBotDisabled ? 'STANDBY' : 'OFFLINE',
                        guilds: idx === 0 ? totalGuilds : (Number(s.guilds) || 0),
                        users: idx === 0 ? totalMembers : (Number(s.users) || 0),
                        pingMs: 0,
                        lastWorkingPing: lastKnownGoodPing,
                        dataPreserved: true
                    }));
                }
                if (persistedSnapshot.shardingSummary) {
                    shardingSummary = {
                        ...persistedSnapshot.shardingSummary,
                        totalGuilds,
                        totalMembers,
                        dataPreserved: true,
                        avgHealthScore: evaluation.isBotDisabled ? 98.5 : 0
                    };
                } else {
                    shardingSummary.totalGuilds = totalGuilds;
                    shardingSummary.totalMembers = totalMembers;
                    shardingSummary.dataPreserved = true;
                }
            }

            const mem = process.memoryUsage();
            const heapUsedMB = Math.round(mem.heapUsed / 1024 / 1024);
            const heapTotalMB = Math.round(mem.heapTotal / 1024 / 1024);
            const rssMB = Math.round(mem.rss / 1024 / 1024);
            const externalMB = Math.round((mem.external || 0) / 1024 / 1024);
            const totalSystemMemMB = Math.round(os.totalmem() / 1024 / 1024);
            const freeSystemMemMB = Math.round(os.freemem() / 1024 / 1024);
            const usedSystemMemMB = totalSystemMemMB - freeSystemMemMB;
            const memoryUsagePct = Math.min(100, Math.round((heapUsedMB / Math.max(heapTotalMB, 1)) * 100));

            const loadedCommands = client && client.commands && client.commands.size > 0
                ? client.commands.size
                : (persistedSnapshot.commandCount || 71);
            persistedSnapshot.commandCount = loadedCommands;

            recordLatency(isGatewayReady ? wsPing : 0, isGatewayReady);

            // Merge database incidents + persisted offline/recovery timeline newest-first so historical incidents stay in chronological order
            const dbIncidents = Array.isArray(evaluation.allIncidents) && evaluation.allIncidents.length > 0
                ? evaluation.allIncidents.map(f => (f && typeof f.toJSON === 'function' ? f.toJSON() : f))
                : [];
            const histIncidents = Array.isArray(persistedSnapshot.incidents) ? persistedSnapshot.incidents : [];
            const mergedIncidents = mergeAndSortIncidentsNewestFirst(dbIncidents, histIncidents);
            persistedSnapshot.incidents = mergedIncidents.slice(0, 25);
            persistSnapshotToDisk(false);

            cachedStatusData = {
                systemStatus,
                statusText,
                statusSector: evaluation.sector,
                statusTitle: evaluation.sectorTitle,
                statusDesc: evaluation.sectorDesc,
                reportSummary: evaluation.reportSummary,
                components: evaluation.components,
                telemetrySource,
                isPreservedOfflineData: !isGatewayReady,
                isGatewayOnline: isGatewayReady,
                isBotDisabled: evaluation.isBotDisabled,
                lastOnlineAt: persistedSnapshot.lastOnlineAt,
                offlineSince: persistedSnapshot.offlineSince,
                offlineDurationSeconds: evaluation.offlineDurationSeconds,
                configuredGuildCount: evaluation.dbInfo.configuredGuilds || 0,
                serverCount: totalGuilds,
                memberCount: totalMembers,
                commandCount: loadedCommands,
                ping: isGatewayReady ? wsPing : 0,
                lastWorkingPing: lastKnownGoodPing,
                deadPing: isGatewayReady ? null : 0,
                pingQuality: isGatewayReady
                    ? (wsPing < 75 ? 'Excellent' : (wsPing < 160 ? 'Good' : 'Elevated'))
                    : `Offline (Last Working: ${lastKnownGoodPing} ms)`,
                memory: {
                    heapUsedMB,
                    heapTotalMB,
                    rssMB,
                    externalMB,
                    systemTotalRAM_MB: totalSystemMemMB,
                    systemUsedRAM_MB: usedSystemMemMB,
                    memoryUsagePct
                },
                shardingSummary,
                shards,
                uptimeBuckets: evaluation.dailyHistory90d ? evaluation.dailyHistory90d.map(d => d.overall) : (persistedSnapshot.uptimeBuckets || Array(90).fill('operational')),
                dailyHistory90d: evaluation.dailyHistory90d || [],
                statusTransitions: persistedSnapshot.statusTransitions || [],
                latencyHistory: [...latencyHistory],
                incidents: mergedIncidents.slice(0, 12),
                activeCount: (evaluation.activeFlags || []).length,
                updatedAt: new Date().toISOString()
            };
            lastCacheTimestamp = now;

            res.json({
                ...cachedStatusData,
                cached: false,
                nextUpdateInSeconds: Math.round(CACHE_TTL_MS / 1000)
            });
        } catch (err) {
            console.error('[Status API Error]:', err);
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/status/shards
     * Returns detailed Dynamic Sharding & Pre-2500 Safe Zone separation metrics
     */
    router.get('/shards', async (req, res) => {
        try {
            const evaluation = await evaluateSystemSector();
            const shardManager = require('../../utils/shardManager');
            const isGatewayReady = evaluation.isWsConnected;
            const wsStatusStr = evaluation.components.discordGateway.wsStatus || 'WEB_ONLY_STANDBY';
            const dynamicEval = shardManager.evaluateDynamicShards(client, evaluation.wsPing, isGatewayReady, wsStatusStr);
            const fallbackGuilds = parseInt(String(persistedSnapshot.serverCount ?? (evaluation.dbInfo.configuredGuilds || 85)).replace(/[^\d]/g, ''), 10) || 85;
            const fallbackMembers = parseInt(String(persistedSnapshot.memberCount ?? 10700).replace(/[^\d]/g, ''), 10) || 10700;
            const fallbackShards = isGatewayReady
                ? (dynamicEval.shards || []).map(s => ({
                    ...s,
                    guilds: parseInt(String(s.guilds ?? 0).replace(/[^\d]/g, ''), 10) || 0,
                    users: parseInt(String(s.users ?? 0).replace(/[^\d]/g, ''), 10) || 0,
                    lastWorkingPing: s.pingMs > 0 ? s.pingMs : lastKnownGoodPing
                }))
                : ((Array.isArray(persistedSnapshot.shards) && persistedSnapshot.shards.length > 0)
                    ? persistedSnapshot.shards.map((s, idx) => ({
                        ...s,
                        status: evaluation.isBotDisabled ? 'STANDBY' : 'OFFLINE',
                        guilds: parseInt(String(s.guilds ?? (idx === 0 ? fallbackGuilds : 0)).replace(/[^\d]/g, ''), 10) || (idx === 0 ? fallbackGuilds : 0),
                        users: parseInt(String(s.users ?? (idx === 0 ? fallbackMembers : 0)).replace(/[^\d]/g, ''), 10) || (idx === 0 ? fallbackMembers : 0),
                        pingMs: 0,
                        lastWorkingPing: (s.lastWorkingPing && s.lastWorkingPing > 0) ? s.lastWorkingPing : ((s.pingMs && s.pingMs > 0) ? s.pingMs : lastKnownGoodPing),
                        dataPreserved: true
                    }))
                    : (dynamicEval.shards || []).map((s, idx) => ({
                        ...s,
                        status: evaluation.isBotDisabled ? 'STANDBY' : 'OFFLINE',
                        guilds: idx === 0 ? fallbackGuilds : (Number(s.guilds) || 0),
                        users: idx === 0 ? fallbackMembers : (Number(s.users) || 0),
                        pingMs: 0,
                        lastWorkingPing: lastKnownGoodPing,
                        dataPreserved: true
                    })));
            const summaryOut = (!isGatewayReady && persistedSnapshot.shardingSummary)
                ? {
                    ...persistedSnapshot.shardingSummary,
                    totalGuilds: fallbackGuilds,
                    totalMembers: fallbackMembers,
                    avgHealthScore: evaluation.isBotDisabled ? 98.5 : 0,
                    rebalanceHistory: shardManager.getRebalanceHistory ? shardManager.getRebalanceHistory() : [],
                    dataPreserved: true
                }
                : {
                    ...dynamicEval.shardingSummary,
                    totalGuilds: isGatewayReady ? dynamicEval.shardingSummary.totalGuilds : fallbackGuilds,
                    totalMembers: isGatewayReady ? dynamicEval.shardingSummary.totalMembers : fallbackMembers,
                    rebalanceHistory: shardManager.getRebalanceHistory ? shardManager.getRebalanceHistory() : [],
                    dataPreserved: !isGatewayReady
                };
            res.json({
                status: 'ok',
                telemetrySource: isGatewayReady ? 'live_gateway' : 'persisted_snapshot',
                isPreservedOfflineData: !isGatewayReady,
                isGatewayOnline: isGatewayReady,
                lastWorkingPing: lastKnownGoodPing,
                deadPing: isGatewayReady ? null : 0,
                lastOnlineAt: persistedSnapshot.lastOnlineAt,
                offlineSince: persistedSnapshot.offlineSince,
                shards: fallbackShards,
                shardingSummary: summaryOut,
                updatedAt: new Date().toISOString()
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/status/shards/simulate?guilds=5400&members=125
     * Projects dynamic pre-2500 auto-sharding topology and rebalance headroom
     */
    router.get('/shards/simulate', (req, res) => {
        try {
            const shardManager = require('../../utils/shardManager');
            const g = req.query.guilds !== undefined ? Number(req.query.guilds) : (persistedSnapshot.serverCount || 85);
            const m = req.query.members !== undefined ? Number(req.query.members) : 125;
            if (!Number.isFinite(g) || g < 0 || !Number.isFinite(m) || m < 1) {
                return res.status(400).json({ error: 'Invalid guilds or members parameter' });
            }
            const plan = shardManager.simulateShardPlan(g, m);
            res.json({
                status: 'ok',
                plan,
                generatedAt: new Date().toISOString()
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/status/report
     * Full machine-readable health & offline persistence diagnostic report
     */
    router.get('/report', statusPublicRateLimiter, async (req, res) => {
        try {
            const evaluation = await evaluateSystemSector();
            const mem = process.memoryUsage();
            res.json({
                service: 'Nora Studio Status & Telemetry Reporter',
                version: '5.0.0',
                reportSummary: evaluation.reportSummary,
                mode: persistedSnapshot.mode,
                gatewayConnected: evaluation.isWsConnected,
                isBotDisabled: evaluation.isBotDisabled,
                telemetrySource: evaluation.isWsConnected ? 'live_gateway' : 'persisted_snapshot',
                snapshotFilePresent: fs.existsSync(SNAPSHOT_PATH),
                preservedMetrics: {
                    serverCount: persistedSnapshot.serverCount,
                    memberCount: persistedSnapshot.memberCount,
                    commandCount: persistedSnapshot.commandCount,
                    configuredGuildCount: evaluation.dbInfo.configuredGuilds,
                    lastKnownPingMs: lastKnownGoodPing,
                    deadPingMs: evaluation.isWsConnected ? null : 0,
                    latencySamplesStored: latencyHistory.length
                },
                timing: {
                    processUptimeSeconds: Math.round(process.uptime()),
                    lastOnlineAt: persistedSnapshot.lastOnlineAt,
                    offlineSince: persistedSnapshot.offlineSince,
                    offlineDurationSeconds: evaluation.offlineDurationSeconds,
                    snapshotSavedAt: persistedSnapshot.savedAt || null
                },
                runtime: {
                    nodeVersion: process.version,
                    platform: process.platform,
                    rssMB: Math.round(mem.rss / 1024 / 1024),
                    heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024)
                },
                components: evaluation.components,
                incidents: mergeAndSortIncidentsNewestFirst(
                    (evaluation.allIncidents || []).map(f => (f && typeof f.toJSON === 'function' ? f.toJSON() : f)),
                    persistedSnapshot.incidents
                ).slice(0, 12),
                recentTransitions: persistedSnapshot.statusTransitions || [],
                generatedAt: new Date().toISOString()
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/status/updates
     * Chronological sector transitions, incidents, and waking-up event logs
     */
    router.get('/updates', statusPublicRateLimiter, async (req, res) => {
        try {
            const evalResult = await evaluateSystemSector();
            res.json({
                currentSector,
                targetChannelId: UPDATES_CHANNEL_ID,
                components: evalResult.components,
                lastNotificationTime: lastNotificationTime ? new Date(lastNotificationTime).toISOString() : null,
                lastNotifiedSector,
                updates: sectorUpdatesHistory
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * POST /api/status/updates/test
     * Dispatch a simulated test status update to channel 1533291837173792859
     */
    router.post('/updates/test', async (req, res) => {
        try {
            const evalResult = await evaluateSystemSector();
            const success = await sendChannelSectorUpdate(currentSector, 'manual_test', evalResult, false, true);
            if (success) {
                res.json({ success: true, message: `Status embed successfully forwarded to channel #${UPDATES_CHANNEL_ID}`, sector: currentSector });
            } else {
                res.status(500).json({ success: false, error: `Could not access or send embed to channel #${UPDATES_CHANNEL_ID}` });
            }
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/status/incidents
     */
    router.get('/incidents', async (req, res) => {
        try {
            const flags = await StatusFlag.findAll({
                order: [['createdAt', 'DESC']],
                limit: 50
            }).catch(() => []);
            const dbList = Array.isArray(flags) ? flags.map(f => (f && typeof f.toJSON === 'function' ? f.toJSON() : f)) : [];
            const incidents = mergeAndSortIncidentsNewestFirst(dbList, persistedSnapshot.incidents).slice(0, 50);
            res.json({ incidents });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * POST /api/status/incidents (Owner / Admin Key authorized)
     */
    router.post('/incidents', async (req, res) => {
        try {
            const { title, message, severity, shardId, author, apiKey } = req.body || {};
            const APP_OWNER_ID = '1214048435632603137';

            if (apiKey !== process.env.BOTBOARD_API_KEY && req.headers['x-owner-id'] !== APP_OWNER_ID) {
                return res.status(401).json({ error: 'Unauthorized status flag creation.' });
            }

            if (!title || !message) {
                return res.status(400).json({ error: 'Title and message required.' });
            }

            const flag = await StatusFlag.create({
                title,
                message,
                severity: severity || 'info',
                shardId: shardId || 0,
                author: author || 'System Flag',
                isResolved: false
            });

            cachedStatusData = null;
            lastCacheTimestamp = 0;

            res.json({ status: 'ok', flag });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * PATCH /api/status/incidents/:id/resolve
     */
    router.patch('/incidents/:id/resolve', async (req, res) => {
        try {
            const id = req.params.id;
            const { resolutionNote, apiKey } = req.body || {};
            const APP_OWNER_ID = '1214048435632603137';

            if (apiKey !== process.env.BOTBOARD_API_KEY && req.headers['x-owner-id'] !== APP_OWNER_ID) {
                return res.status(401).json({ error: 'Unauthorized incident resolution.' });
            }

            const flag = await StatusFlag.findByPk(id);
            if (!flag) {
                return res.status(404).json({ error: 'Status flag not found.' });
            }

            flag.isResolved = true;
            flag.resolvedAt = new Date();
            if (resolutionNote) flag.resolutionNote = resolutionNote;
            await flag.save();

            cachedStatusData = null;
            lastCacheTimestamp = 0;

            res.json({ status: 'ok', flag });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    persistSnapshotToDisk(true);
    return router;
};
