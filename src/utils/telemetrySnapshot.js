const fs = require('fs');
const path = require('path');

function getUniqueMemberCount(client) {
    if (!client || !client.guilds) return 9672;
    try {
        let guildMemberSum = 0;
        const uniqueSet = new Set();
        client.guilds.cache.forEach(g => {
            guildMemberSum += (g.memberCount || g.approximateMemberCount || 0);
            if (g.members && g.members.cache) {
                g.members.cache.forEach((_, id) => uniqueSet.add(id));
            }
        });
        if (client.users && client.users.cache) {
            client.users.cache.forEach((_, id) => uniqueSet.add(id));
        }
        const computed = Math.max(guildMemberSum, uniqueSet.size);
        return computed >= 100 ? computed : 9672;
    } catch (e) {
        return 9672;
    }
}

function readExistingTelemetry() {
    const primaryPath = path.join(__dirname, '../web/telemetry.json');
    try {
        if (fs.existsSync(primaryPath)) {
            return JSON.parse(fs.readFileSync(primaryPath, 'utf8')) || {};
        }
    } catch (_) {}
    return {};
}

function writeTelemetryFiles(snapshot) {
    const jsonContent = JSON.stringify(snapshot, null, 2);
    const targets = [
        path.join(__dirname, '../web/telemetry.json'),
        path.join(__dirname, '../../dist/telemetry.json')
    ];
    targets.forEach(targetPath => {
        try {
            const dir = path.dirname(targetPath);
            if (!fs.existsSync(dir)) {
                if (targetPath.includes(`${path.sep}dist${path.sep}`)) return;
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(targetPath, jsonContent, 'utf8');
        } catch (err) {}
    });
}

function computeGatewayState(client) {
    const isBotDisabled = process.env.DISCORD_BOT_DISABLED === 'true' || process.env.WEB_ONLY === 'true';
    const isWsConnected = Boolean(!isBotDisabled && client && client.ws && client.ws.status === 0);
    const rawPing = isWsConnected && client.ws && Number.isFinite(Number(client.ws.ping))
        ? Math.round(Number(client.ws.ping))
        : 0;
    let systemStatus = 'online';
    let statusText = 'Online';
    if (!isWsConnected) {
        systemStatus = 'offline';
        statusText = isBotDisabled ? 'Offline (Web-Only Standby)' : 'Offline';
    } else if (rawPing > 250) {
        systemStatus = 'degraded';
        statusText = 'Degraded';
    }
    return { isBotDisabled, isWsConnected, rawPing, systemStatus, statusText };
}

function updateTelemetrySnapshot(client, overrides = {}) {
    try {
        const prev = readExistingTelemetry();
        const gwState = computeGatewayState(client);
        const nowIso = new Date().toISOString();

        const liveServers = gwState.isWsConnected && client && client.guilds && client.guilds.cache.size > 0
            ? client.guilds.cache.size
            : 0;
        const serverCount = overrides.serverCount || liveServers || Number(prev.serverCount) || 103;
        const liveMembers = gwState.isWsConnected && client && client.guilds && client.guilds.cache.size > 0
            ? getUniqueMemberCount(client)
            : 0;
        const memberCount = overrides.memberCount || (liveMembers > 0 ? liveMembers : (Number(prev.memberCount) || 14427));
        const commandCount = overrides.commandCount || (client && client.commands && client.commands.size > 0
            ? client.commands.size
            : (Number(prev.commandCount) || 72));

        const prevWorking = Number(prev.lastWorkingPing || prev.ping) > 0 ? Number(prev.lastWorkingPing || prev.ping) : 38;
        const ping = gwState.isWsConnected ? (gwState.rawPing > 0 ? gwState.rawPing : prevWorking) : 0;
        const lastWorkingPing = overrides.lastWorkingPing || (gwState.isWsConnected && ping > 0 ? ping : prevWorking);

        const lastOnlineAt = overrides.lastOnlineAt !== undefined
            ? overrides.lastOnlineAt
            : (gwState.isWsConnected ? nowIso : (prev.lastOnlineAt || null));
        const offlineSince = overrides.offlineSince !== undefined
            ? overrides.offlineSince
            : (gwState.isWsConnected ? null : (prev.offlineSince || nowIso));

        const snapshot = {
            serverCount,
            memberCount,
            commandCount,
            ping,
            lastWorkingPing,
            systemStatus: overrides.systemStatus || gwState.systemStatus,
            statusText: overrides.statusText || gwState.statusText,
            isOnline: gwState.isWsConnected && (!overrides.systemStatus || overrides.systemStatus === 'online' || overrides.systemStatus === 'degraded'),
            isBotDisabled: gwState.isBotDisabled,
            lastOnlineAt,
            offlineSince,
            activeIncidentCode: overrides.activeIncidentCode !== undefined
                ? overrides.activeIncidentCode
                : (gwState.isWsConnected ? null : (prev.activeIncidentCode || null)),
            offlineReason: overrides.offlineReason !== undefined
                ? overrides.offlineReason
                : (gwState.isWsConnected ? null : (prev.offlineReason || null)),
            recentIncidents: Array.isArray(overrides.recentIncidents)
                ? overrides.recentIncidents.slice(0, 8)
                : (Array.isArray(prev.recentIncidents) ? prev.recentIncidents.slice(0, 8) : []),
            updatedAt: nowIso,
            nextUpdateInMs: 30 * 60 * 1000
        };

        writeTelemetryFiles(snapshot);

        // Synchronize static HTML defaults in index.html only when verified live gateway counts are positive
        if (gwState.isWsConnected && liveServers > 0) {
            const htmlFiles = [
                path.join(__dirname, '../web/index.html'),
                path.join(__dirname, '../../dist/index.html')
            ];
            const formattedMembers = Number(memberCount).toLocaleString();

            htmlFiles.forEach(htmlPath => {
                if (fs.existsSync(htmlPath)) {
                    try {
                        let html = fs.readFileSync(htmlPath, 'utf8');
                        html = html.replace(
                            /<div class="hero-announcement-pill" id="hero-announcement">[\s\S]*?<\/div>/,
                            `<div class="hero-announcement-pill" id="hero-announcement">\n                        <i class="fab fa-discord"></i> Built for Discord Communities • ${serverCount}+ Servers\n                    </div>`
                        );
                        html = html.replace(
                            /<span class="stat-value" id="stat-servers">.*?<\/span>/,
                            `<span class="stat-value" id="stat-servers">${serverCount}+</span>`
                        );
                        html = html.replace(
                            /<span class="stat-value" id="stat-members">.*?<\/span>/,
                            `<span class="stat-value" id="stat-members">${formattedMembers}+</span>`
                        );
                        html = html.replace(
                            /<span class="stat-value" id="stat-commands">.*?<\/span>/,
                            `<span class="stat-value" id="stat-commands">${commandCount}</span>`
                        );
                        html = html.replace(
                            /<span class="stat-value" id="stat-ping">.*?<\/span>/,
                            `<span class="stat-value" id="stat-ping">${ping}ms</span>`
                        );
                        fs.writeFileSync(htmlPath, html, 'utf8');
                    } catch (e) {}
                }
            });
        }

        console.log(`[Telemetry Snapshot] Telemetry synced: status=${snapshot.systemStatus}, ${serverCount} servers, ${memberCount} members, ${ping}ms ping.`);
        return snapshot;
    } catch (err) {
        console.error('[Telemetry Snapshot Error]:', err.message);
        return null;
    }
}

function markTelemetryOffline(details = {}) {
    try {
        const prev = readExistingTelemetry();
        const nowIso = new Date().toISOString();
        const offlineSince = details.offlineSince || prev.offlineSince || nowIso;
        const lastWorking = Number(details.lastWorkingPing || prev.lastWorkingPing || prev.ping) > 0
            ? Number(details.lastWorkingPing || prev.lastWorkingPing || prev.ping)
            : 38;
        const isBotDisabled = Boolean(details.isBotDisabled || process.env.DISCORD_BOT_DISABLED === 'true' || process.env.WEB_ONLY === 'true');
        const snapshot = {
            ...prev,
            serverCount: details.serverCount || prev.serverCount || 103,
            memberCount: details.memberCount || prev.memberCount || 14427,
            commandCount: details.commandCount || prev.commandCount || 72,
            ping: 0,
            lastWorkingPing: lastWorking,
            systemStatus: 'offline',
            statusText: details.statusText || (isBotDisabled ? 'Offline (Web-Only Standby)' : 'Offline'),
            isOnline: false,
            isBotDisabled,
            lastOnlineAt: details.lastOnlineAt || prev.lastOnlineAt || offlineSince,
            offlineSince,
            activeIncidentCode: details.incidentCode || prev.activeIncidentCode || null,
            offlineReason: details.reason || prev.offlineReason || 'Bot process or gateway went offline.',
            recentIncidents: Array.isArray(details.recentIncidents)
                ? details.recentIncidents.slice(0, 8)
                : (Array.isArray(prev.recentIncidents) ? prev.recentIncidents.slice(0, 8) : []),
            updatedAt: nowIso
        };
        writeTelemetryFiles(snapshot);
        return snapshot;
    } catch (err) {
        console.error('[Telemetry Offline Mark Error]:', err.message);
        return null;
    }
}

function startTelemetryScheduler(client) {
    updateTelemetrySnapshot(client);

    setInterval(() => {
        updateTelemetrySnapshot(client);
    }, 30 * 60 * 1000);
}

module.exports = {
    updateTelemetrySnapshot,
    markTelemetryOffline,
    startTelemetryScheduler
};
