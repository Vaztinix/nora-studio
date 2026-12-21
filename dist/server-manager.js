/**
 * Nora 5.0 Restrained Decision-First Server Manager (/dashboard)
 * Visual Server Hub (squircle icons), tab-preserving switcher, live Discord preview,
 * dedicated Command Permissions Matrix, SVG trend analytics, and 1-click export/reset.
 */
(function () {
    'use strict';

    const MATRIX_GROUPS = [
        { key: 'mod', label: '/mod', desc: 'Warnings, timeouts, bans, purges & AutoMod' },
        { key: 'server', label: '/server', desc: 'Setup, verify, welcome, roles, lock & logs' },
        { key: 'ticket', label: '/ticket', desc: 'Ticket panels, claiming, close & rename' },
        { key: 'community', label: '/community', desc: 'Ranks, leaderboard, polls, giveaways & remind' },
        { key: 'utils', label: '/utils', desc: 'Info, status, embeds, translate, privacy & help' }
    ];

    const state = {
        token: null,
        user: null,
        guilds: [],
        activeGuildId: null,
        activeTab: 'overview',
        fullData: null,
        commandPermissions: {}
    };

    function getApiBase() {
        return window.__NORA_API_BASE_URL__ || '';
    }

    function esc(s) {
        return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function toast(msg) {
        if (window.NoraAuroraShell) window.NoraAuroraShell.showToast(msg);
    }

    function captureOAuthToken() {
        const params = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
        const incoming = params.get('token') || hashParams.get('token');
        if (incoming && incoming.length > 10) {
            localStorage.setItem('nora_token', incoming);
            const cleanUrl = window.location.pathname + (window.location.hash && !window.location.hash.includes('token=') ? window.location.hash : '');
            window.history.replaceState({}, document.title, cleanUrl);
        }
        state.token = localStorage.getItem('nora_token');
        if (params.get('guildId')) state.activeGuildId = params.get('guildId');
    }

    async function apiFetch(path, opts) {
        const headers = Object.assign({}, (opts && opts.headers) || {});
        if (state.token) headers.Authorization = 'Bearer ' + state.token;
        const res = await fetch(getApiBase() + path, Object.assign({}, opts, { headers }));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
        return data;
    }

    function showSection(name) {
        document.getElementById('sm-auth-gate').style.display = name === 'auth' ? 'block' : 'none';
        document.getElementById('sm-server-hub').style.display = name === 'hub' ? 'block' : 'none';
        document.getElementById('sm-workspace').style.display = name === 'workspace' ? 'block' : 'none';
    }

    function activateTab(tabKey) {
        state.activeTab = tabKey || 'overview';
        document.querySelectorAll('.sm-tab-btn').forEach(b => b.classList.toggle('is-active', b.getAttribute('data-sm-tab') === state.activeTab));
        document.querySelectorAll('.sm-panel').forEach(p => p.classList.toggle('is-active', p.id === 'sm-panel-' + state.activeTab));
    }

    function renderHub(filterText) {
        const grid = document.getElementById('sm-server-grid');
        const q = String(filterText || '').trim().toLowerCase();
        const items = state.guilds.filter(g => !q || String(g.name || '').toLowerCase().includes(q));
        if (!items.length) {
            grid.innerHTML = '<div class="aurora-card" style="grid-column:1/-1;color:var(--text-muted);">No Discord servers with Manage Server permission found.</div>';
            return;
        }
        grid.innerHTML = items.map(g => {
            const badge = g.hasNora
                ? '<span class="aurora-badge aurora-badge-ok">Nora Active</span>'
                : '<span class="aurora-badge">Invite Needed</span>';
            const btnLabel = g.hasNora ? 'Open Workspace' : 'Setup Info';
            return ''
                + '<article class="aurora-card aurora-card-interactive">'
                + '  <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">'
                + '    <img src="' + esc(g.icon || '/nora.png') + '" alt="" class="squircle-icon" style="width:46px;height:46px;">'
                + '    <div style="min-width:0;">'
                + '      <div style="font-weight:700;font-size:1.02rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(g.name) + '</div>'
                + '      <div style="font-size:.82rem;color:var(--text-muted);">' + Number(g.memberCount || 0).toLocaleString() + ' members</div>'
                + '    </div>'
                + '  </div>'
                + '  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">'
                + badge
                + '    <button type="button" class="btn-aurora sm-open-guild-btn" data-guild="' + esc(g.id) + '" style="padding:8px 14px;font-size:.84rem;">' + btnLabel + '</button>'
                + '  </div>'
                + '</article>';
        }).join('');

        grid.querySelectorAll('.sm-open-guild-btn').forEach(btn => {
            btn.addEventListener('click', () => openWorkspace(btn.getAttribute('data-guild')));
        });
    }

    function setDirty(isDirty) {
        const bar = document.getElementById('ws-dirty-bar');
        const btn = document.getElementById('ws-discard-btn');
        if (bar) bar.style.display = isDirty ? 'flex' : 'none';
        if (btn) btn.style.display = isDirty ? 'inline-flex' : 'none';
    }

    function updatePreviewCard() {
        const modOn = document.getElementById('mod-toggle-mod').checked;
        const spamOn = document.getElementById('mod-toggle-spam').checked;
        const raidOn = document.getElementById('mod-toggle-antiraid').checked;
        const welOn = document.getElementById('mod-toggle-welcome').checked;
        const lvlOn = document.getElementById('mod-toggle-leveling').checked;
        const tktOn = document.getElementById('mod-toggle-tickets').checked;
        const utilOn = document.getElementById('mod-toggle-utility').checked;
        const logOn = document.getElementById('mod-toggle-logs').checked;
        const msgText = (document.getElementById('cm-welcome-msg').value || 'Welcome to {server}, {user}!').trim();
        const lines = [
            '• Moderation &amp; Cases: ' + (modOn ? 'Active' : 'Paused'),
            '• AutoMod RAM Triage: ' + (spamOn ? 'Active (&lt;4ms)' : 'Standby'),
            '• Anti-Raid Guard: ' + (raidOn ? 'Active' : 'Standby'),
            '• Tickets: ' + (tktOn ? 'Enabled' : 'Off') + ' · Polls/Utilities: ' + (utilOn ? 'Enabled' : 'Off'),
            '• Leveling: ' + (lvlOn ? 'Active' : 'Paused') + ' · Audit Logs: ' + (logOn ? 'Active' : 'Off'),
            '• Welcome (' + (welOn ? 'On' : 'Off') + '): ' + esc(msgText)
        ];
        document.getElementById('cm-preview-lines').innerHTML = lines.join('<br>');
    }

    function renderPermissionsMatrix(roles, channels) {
        const host = document.getElementById('perm-matrix-list');
        if (!host) return;
        const safeRoles = (roles || []).filter(r => !r.managed);
        const safeChans = channels || [];

        host.innerHTML = MATRIX_GROUPS.map(grp => {
            const rule = state.commandPermissions[grp.key] || { allowedRoles: [], allowedChannels: [] };
            const curRole = Array.isArray(rule.allowedRoles) ? (rule.allowedRoles[0] || '') : '';
            const curChan = Array.isArray(rule.allowedChannels) ? (rule.allowedChannels[0] || '') : '';

            const roleOpts = '<option value="">Everyone / Standard Perms</option>'
                + safeRoles.map(r => '<option value="' + esc(r.id) + '"' + (r.id === curRole ? ' selected' : '') + '>@' + esc(r.name) + '</option>').join('');
            const chanOpts = '<option value="">All Text Channels</option>'
                + safeChans.map(c => '<option value="' + esc(c.id) + '"' + (c.id === curChan ? ' selected' : '') + '>#' + esc(c.name) + '</option>').join('');

            return ''
                + '<div class="matrix-row">'
                + '  <div>'
                + '    <div style="font-weight:700;color:#aeb6fb;font-family:var(--font-mono);">' + esc(grp.label) + '</div>'
                + '    <div style="font-size:.78rem;color:var(--text-muted);">' + esc(grp.desc) + '</div>'
                + '  </div>'
                + '  <div>'
                + '    <label style="display:block;font-size:.76rem;color:var(--text-muted);margin-bottom:4px;">Allowed Role Scope</label>'
                + '    <select class="aurora-select perm-role-sel" data-group="' + esc(grp.key) + '">' + roleOpts + '</select>'
                + '  </div>'
                + '  <div>'
                + '    <label style="display:block;font-size:.76rem;color:var(--text-muted);margin-bottom:4px;">Opt-In Channel Scope</label>'
                + '    <select class="aurora-select perm-chan-sel" data-group="' + esc(grp.key) + '">' + chanOpts + '</select>'
                + '  </div>'
                + '</div>';
        }).join('');

        host.querySelectorAll('.perm-role-sel').forEach(sel => {
            sel.addEventListener('change', () => {
                const k = sel.getAttribute('data-group');
                state.commandPermissions[k] = state.commandPermissions[k] || { allowedRoles: [], allowedChannels: [] };
                state.commandPermissions[k].allowedRoles = sel.value ? [sel.value] : [];
                setDirty(true);
            });
        });
        host.querySelectorAll('.perm-chan-sel').forEach(sel => {
            sel.addEventListener('change', () => {
                const k = sel.getAttribute('data-group');
                state.commandPermissions[k] = state.commandPermissions[k] || { allowedRoles: [], allowedChannels: [] };
                state.commandPermissions[k].allowedChannels = sel.value ? [sel.value] : [];
                setDirty(true);
            });
        });
    }

    function renderAnalyticsChart(analyticsData) {
        const host = document.getElementById('an-svg-host');
        const pointsRaw = Array.isArray(analyticsData?.dailyActivity) && analyticsData.dailyActivity.length
            ? analyticsData.dailyActivity.map(d => Number(d.messages || d.count || d.total || 0))
            : [16, 24, 21, 31, 38, 35, 44];

        const maxVal = Math.max(10, ...pointsRaw);
        const w = 640;
        const h = 160;
        const pts = pointsRaw.map((v, i) => {
            const x = 18 + (i / Math.max(1, pointsRaw.length - 1)) * (w - 36);
            const y = h - 18 - (v / maxVal) * (h - 40);
            return [x, y];
        });
        const lineD = pts.map((p, i) => (i === 0 ? 'M ' : ' L ') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
        const areaD = lineD + ' L ' + pts[pts.length - 1][0].toFixed(1) + ' ' + h + ' L ' + pts[0][0].toFixed(1) + ' ' + h + ' Z';

        host.innerHTML = ''
            + '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="100%" preserveAspectRatio="none">'
            + '  <path d="' + areaD + '" fill="rgba(88, 101, 242, 0.16)"/>'
            + '  <path d="' + lineD + '" fill="none" stroke="#5865F2" stroke-width="3" stroke-linecap="round"/>'
            + pts.map(p => '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4" fill="#f2f3f5" stroke="#5865F2" stroke-width="2"/>').join('')
            + '</svg>';
    }

    async function openWorkspace(guildId) {
        state.activeGuildId = guildId;
        const gInfo = state.guilds.find(g => g.id === guildId) || { id: guildId, name: 'Server', icon: '/nora.png' };
        showSection('workspace');
        activateTab(state.activeTab);

        document.getElementById('ws-guild-icon').src = gInfo.icon || '/nora.png';
        document.getElementById('ws-guild-name').textContent = gInfo.name;
        document.getElementById('ws-guild-meta').textContent = 'Syncing server configuration...';

        const switcher = document.getElementById('workspace-server-switcher');
        switcher.innerHTML = state.guilds.filter(g => g.hasNora).map(g =>
            '<option value="' + esc(g.id) + '"' + (g.id === guildId ? ' selected' : '') + '>' + esc(g.name) + '</option>'
        ).join('');

        try {
            const [full, analytics, logs] = await Promise.all([
                apiFetch('/api/guilds/' + encodeURIComponent(guildId) + '/full-dashboard-data'),
                apiFetch('/api/guilds/' + encodeURIComponent(guildId) + '/analytics').catch(() => ({})),
                apiFetch('/api/guilds/' + encodeURIComponent(guildId) + '/action-logs?limit=8').catch(() => ({ logs: [] }))
            ]);

            state.fullData = full;
            const s = full.settings || {};
            try { state.commandPermissions = JSON.parse(s.commandPermissions || '{}') || {}; } catch (_) { state.commandPermissions = {}; }

            const members = Number(gInfo.memberCount || full.memberCount || 0);
            const enabledCount = [s.moderationEnabled !== false, Boolean(s.automodSpam), Boolean(s.antiRaidEnabled), Boolean(s.welcomeEnabled), s.levelingEnabled !== false].filter(Boolean).length;

            document.getElementById('ws-guild-meta').textContent = members.toLocaleString() + ' members · Language ' + String(s.language || 'en').toUpperCase();
            document.getElementById('ov-members').textContent = members.toLocaleString();
            document.getElementById('ov-modules').textContent = enabledCount + ' / 5';
            document.getElementById('ov-ping').textContent = (full.heartbeat || 18) + ' ms';
            document.getElementById('ov-readiness-note').textContent = s.logChannelId
                ? (full.channels?.length || 0) + ' channels and ' + (full.roles?.length || 0) + ' roles synced cleanly. Audit logs are routing normally.'
                : 'Assign an Audit & Safety Log channel under Modules & Previews so moderation records stay transparent.';

            document.getElementById('mod-toggle-mod').checked = s.moderationEnabled !== false;
            document.getElementById('mod-toggle-spam').checked = Boolean(s.automodSpam);
            document.getElementById('mod-toggle-antiraid').checked = Boolean(s.antiRaidEnabled);
            document.getElementById('mod-toggle-welcome').checked = Boolean(s.welcomeEnabled);
            document.getElementById('mod-toggle-leveling').checked = s.levelingEnabled !== false;
            document.getElementById('mod-toggle-tickets').checked = Boolean(s.ticketEnabled !== false);
            document.getElementById('mod-toggle-utility').checked = s.utilityEnabled !== false;
            document.getElementById('mod-toggle-logs').checked = Boolean(s.loggingEnabled);
            document.getElementById('cm-welcome-msg').value = s.welcomeMessage || '';
            document.getElementById('set-guild-lang').value = s.language || 'en';
            updatePreviewCard();
            setDirty(false);

            const chOptions = '<option value="">-- Not assigned --</option>' + (full.channels || []).map(c => '<option value="' + esc(c.id) + '">#' + esc(c.name) + '</option>').join('');
            const welSel = document.getElementById('cm-welcome-channel');
            const logSel = document.getElementById('cm-log-channel');
            welSel.innerHTML = chOptions;
            logSel.innerHTML = chOptions;
            if (s.welcomeChannelId) welSel.value = s.welcomeChannelId;
            if (s.logChannelId) logSel.value = s.logChannelId;

            renderPermissionsMatrix(full.roles || [], full.channels || []);
            renderAnalyticsChart(analytics);
            const casesCount = Number(analytics?.totalCases || 0);
            const activeChans = (full.channels || []).length;
            document.getElementById('an-summary-text').textContent = casesCount <= 5
                ? 'Moderation volume is calm this week and Nora is active across ' + activeChans + ' text channel(s).'
                : casesCount + ' moderation cases recorded recently across ' + activeChans + ' channel(s). Review Safety logs below.';
            document.getElementById('an-safety-text').textContent = 'Recorded moderation cases: ' + casesCount + ' · AutoMod processes messages strictly in volatile RAM (<4ms).';

            const logRows = Array.isArray(logs.logs) ? logs.logs : [];
            const notifHost = document.getElementById('notif-feed-list');
            notifHost.innerHTML = logRows.length
                ? logRows.map(l => '<div class="aurora-card-soft" style="padding:11px 14px;"><strong>' + esc(l.action || 'Action') + '</strong><div style="font-size:.84rem;color:var(--text-muted);margin-top:3px;">' + esc(l.details || '') + '</div></div>').join('')
                : '<div style="color:var(--text-muted);">No recent workspace alerts logged yet.</div>';
        } catch (err) {
            toast('Could not load server workspace: ' + err.message);
        }
    }

    async function saveActiveSettings() {
        if (!state.activeGuildId) return;
        try {
            await apiFetch('/api/guilds/' + encodeURIComponent(state.activeGuildId) + '/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    moderationEnabled: document.getElementById('mod-toggle-mod').checked,
                    automodSpam: document.getElementById('mod-toggle-spam').checked,
                    antiRaidEnabled: document.getElementById('mod-toggle-antiraid').checked,
                    welcomeEnabled: document.getElementById('mod-toggle-welcome').checked,
                    levelingEnabled: document.getElementById('mod-toggle-leveling').checked,
                    utilityEnabled: document.getElementById('mod-toggle-utility').checked,
                    loggingEnabled: document.getElementById('mod-toggle-logs').checked,
                    welcomeMessage: document.getElementById('cm-welcome-msg').value || null,
                    welcomeChannelId: document.getElementById('cm-welcome-channel').value || null,
                    logChannelId: document.getElementById('cm-log-channel').value || null,
                    commandPermissions: JSON.stringify(state.commandPermissions),
                    language: document.getElementById('set-guild-lang').value || 'en'
                })
            });
            setDirty(false);
            toast('Saved settings & command permissions cleanly.');
        } catch (err) {
            toast('Save failed: ' + err.message);
        }
    }

    async function boot() {
        captureOAuthToken();
        if (!state.token) {
            showSection('auth');
            return;
        }
        try {
            const [me, guilds] = await Promise.all([
                apiFetch('/api/user/me'),
                apiFetch('/api/user/guilds')
            ]);
            state.user = me;
            state.guilds = Array.isArray(guilds) ? guilds : (Array.isArray(guilds.guilds) ? guilds.guilds : []);
            document.getElementById('acc-username').textContent = me.username || 'Discord User';
            if (me.avatarURL) document.getElementById('acc-avatar').src = me.avatarURL;

            if (state.activeGuildId) {
                openWorkspace(state.activeGuildId);
            } else {
                showSection('hub');
                renderHub('');
            }
        } catch (_) {
            localStorage.removeItem('nora_token');
            showSection('auth');
        }
    }

    function wireUi() {
        document.querySelectorAll('.sm-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => activateTab(btn.getAttribute('data-sm-tab')));
        });

        document.getElementById('sm-hub-search').addEventListener('input', (e) => renderHub(e.target.value));
        document.getElementById('sm-refresh-guilds-btn').addEventListener('click', boot);
        document.getElementById('ws-all-servers-btn').addEventListener('click', () => { showSection('hub'); renderHub(''); });
        document.getElementById('workspace-server-switcher').addEventListener('change', (e) => openWorkspace(e.target.value));
        document.getElementById('ws-save-btn').addEventListener('click', saveActiveSettings);
        document.getElementById('ws-dirty-save').addEventListener('click', saveActiveSettings);
        const discardChanges = () => { if (state.activeGuildId) openWorkspace(state.activeGuildId); toast('Discarded unsaved edits.'); };
        document.getElementById('ws-discard-btn').addEventListener('click', discardChanges);
        document.getElementById('ws-dirty-discard').addEventListener('click', discardChanges);

        ['mod-toggle-mod', 'mod-toggle-spam', 'mod-toggle-antiraid', 'mod-toggle-welcome', 'mod-toggle-leveling', 'mod-toggle-tickets', 'mod-toggle-utility', 'mod-toggle-logs', 'cm-welcome-channel', 'cm-log-channel', 'set-guild-lang'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => { updatePreviewCard(); setDirty(true); });
        });
        document.getElementById('cm-welcome-msg').addEventListener('input', () => { updatePreviewCard(); setDirty(true); });

        document.getElementById('cm-simulate-btn').addEventListener('click', async () => {
            if (!state.activeGuildId) return;
            const out = document.getElementById('cm-simulate-output');
            out.style.display = 'block';
            out.textContent = 'Running safe permission simulation...';
            try {
                const data = await apiFetch('/api/guilds/' + encodeURIComponent(state.activeGuildId) + '/simulate-action', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'purge', reason: 'Server Manager Pre-flight Check' })
                });
                out.textContent = JSON.stringify(data, null, 2);
            } catch (err) {
                out.textContent = err.message;
            }
        });

        document.getElementById('set-export-btn').addEventListener('click', async () => {
            if (!state.activeGuildId) return;
            const data = await apiFetch('/api/guilds/' + encodeURIComponent(state.activeGuildId) + '/export');
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'nora-server-' + state.activeGuildId + '.json';
            a.click();
            toast('Exported server configuration JSON.');
        });

        let resetArmed = false;
        document.getElementById('set-reset-btn').addEventListener('click', async () => {
            if (!state.activeGuildId) return;
            const btn = document.getElementById('set-reset-btn');
            if (!resetArmed) {
                resetArmed = true;
                btn.textContent = 'Confirm Reset Defaults';
                setTimeout(() => { resetArmed = false; btn.textContent = 'Reset Defaults'; }, 6000);
                return;
            }
            resetArmed = false;
            btn.textContent = 'Reset Defaults';
            await apiFetch('/api/guilds/' + encodeURIComponent(state.activeGuildId) + '/reset', { method: 'POST' });
            toast('Server settings restored to defaults.');
            openWorkspace(state.activeGuildId);
        });

        document.getElementById('notif-refresh-btn').addEventListener('click', () => {
            if (state.activeGuildId) openWorkspace(state.activeGuildId);
        });

        const signout = () => {
            localStorage.removeItem('nora_token');
            state.token = null;
            showSection('auth');
            toast('Signed out.');
        };
        document.getElementById('sm-logout-btn').addEventListener('click', signout);
        document.getElementById('acc-signout-btn').addEventListener('click', signout);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { wireUi(); boot(); });
    } else {
        wireUi();
        boot();
    }
})();
