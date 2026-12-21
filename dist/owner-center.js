/**
 * Nora 5.0 Owner Control Center (/owner)
 * Strictly validates Founder Bearer session via server-side requireOwner endpoints.
 */
(function () {
    'use strict';

    const COMMAND_GROUPS = ['mod', 'server', 'ticket', 'community', 'utils'];
    let token = localStorage.getItem('nora_token');
    let disabledCommands = [];

    function esc(s) {
        return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function toast(msg) {
        if (window.NoraAuroraShell) window.NoraAuroraShell.showToast(msg);
    }

    function captureToken() {
        const params = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
        const t = params.get('token') || hashParams.get('token');
        if (t && t.length > 10) {
            localStorage.setItem('nora_token', t);
            token = t;
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    }

    async function ownerFetch(path, opts) {
        const headers = Object.assign({}, (opts && opts.headers) || {});
        if (token) headers.Authorization = 'Bearer ' + token;
        const res = await fetch('/api/owner' + path, Object.assign({}, opts, { headers }));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
        return data;
    }

    function renderCommandFlagPills() {
        const host = document.getElementById('ow-cmd-flags');
        if (!host) return;
        host.innerHTML = COMMAND_GROUPS.map(cmd => {
            const isDisabled = disabledCommands.includes(cmd);
            return '<button type="button" class="' + (isDisabled ? 'btn-aurora-danger' : 'btn-aurora-ghost') + ' ow-flag-pill" data-cmd="' + cmd + '">'
                + '/' + cmd + ' (' + (isDisabled ? 'DISABLED' : 'Active') + ')'
                + '</button>';
        }).join('');

        host.querySelectorAll('.ow-flag-pill').forEach(btn => {
            btn.addEventListener('click', () => {
                const c = btn.getAttribute('data-cmd');
                if (disabledCommands.includes(c)) disabledCommands = disabledCommands.filter(x => x !== c);
                else disabledCommands.push(c);
                renderCommandFlagPills();
            });
        });
    }

    async function refreshAuditFeed() {
        const q = (document.getElementById('ow-audit-search')?.value || '').trim();
        const host = document.getElementById('ow-audit-feed');
        if (!host) return;
        try {
            const data = await ownerFetch('/audit-feed' + (q ? ('?q=' + encodeURIComponent(q)) : ''));
            const events = Array.isArray(data.events) ? data.events : [];
            host.innerHTML = events.length
                ? events.slice(0, 20).map(ev =>
                    '<div class="aurora-card-soft" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;padding:11px 14px;">'
                    + '  <div><span class="aurora-badge ' + (ev.kind === 'STATUS' ? 'aurora-badge-warn' : 'aurora-badge-brand') + '">' + esc(ev.kind) + '</span> '
                    + '  <strong style="margin-left:6px;">' + esc(ev.title) + '</strong>'
                    + '  <div style="font-size:.84rem;color:var(--text-secondary);margin-top:4px;">' + esc(ev.detail) + '</div></div>'
                    + '  <div style="text-align:right;font-size:.78rem;color:var(--text-muted);">'
                    + '    <div>' + esc(ev.actor) + (ev.guildId ? (' · Guild ' + esc(ev.guildId)) : '') + '</div>'
                    + '    <div>' + (ev.createdAt ? new Date(ev.createdAt).toLocaleString() : '') + '</div>'
                    + '  </div>'
                    + '</div>'
                ).join('')
                : '<div style="color:var(--text-muted);">No matching audit records found.</div>';
        } catch (err) {
            host.innerHTML = '<div style="color:var(--text-muted);">Audit feed unavailable: ' + esc(err.message) + '</div>';
        }
    }

    async function loadOwnerConsole() {
        captureToken();
        if (!token) {
            document.getElementById('ow-auth-gate').style.display = 'block';
            document.getElementById('ow-console').style.display = 'none';
            return;
        }

        try {
            const [overview, flagsData, statusFlags] = await Promise.all([
                ownerFetch('/operations-overview'),
                ownerFetch('/flags'),
                ownerFetch('/status-flags').catch(() => ({ flags: [] }))
            ]);

            document.getElementById('ow-auth-gate').style.display = 'none';
            document.getElementById('ow-console').style.display = 'block';

            document.getElementById('ow-guilds').textContent = Number(overview?.totalConnectedGuilds ?? overview?.guildCount ?? 0).toLocaleString();
            document.getElementById('ow-ping').textContent = Number(overview?.wsPing ?? 18) + ' ms';
            document.getElementById('ow-mem').textContent = Number(overview?.memoryMb ?? Math.round((overview?.rssBytes || 0) / 1024 / 1024)) + ' MB';

            disabledCommands = Array.isArray(flagsData.disabledCommands) ? flagsData.disabledCommands : [];
            const maint = Boolean(flagsData.maintenanceMode);
            document.getElementById('ow-maint-toggle').checked = maint;
            document.getElementById('ow-maint-note').value = flagsData.maintenanceNote || '';
            document.getElementById('ow-maint-badge').textContent = maint ? 'ACTIVE' : 'OFF';
            renderCommandFlagPills();

            const openCount = (Array.isArray(statusFlags.flags) ? statusFlags.flags : []).filter(f => !f.resolved).length;
            document.getElementById('ow-flags-count').textContent = openCount + ' Active Status Flag(s)';

            await refreshAuditFeed();
        } catch (err) {
            document.getElementById('ow-auth-gate').style.display = 'block';
            document.getElementById('ow-console').style.display = 'none';
            document.getElementById('ow-auth-msg').textContent = 'Founder verification failed: ' + err.message;
        }
    }

    function wireOwnerUi() {
        document.getElementById('ow-refresh-btn').addEventListener('click', loadOwnerConsole);
        document.getElementById('ow-audit-search').addEventListener('input', refreshAuditFeed);

        document.getElementById('ow-save-flags-btn').addEventListener('click', async () => {
            try {
                const maint = document.getElementById('ow-maint-toggle').checked;
                const note = document.getElementById('ow-maint-note').value;
                await ownerFetch('/flags', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        disabledCommands,
                        maintenanceMode: maint,
                        maintenanceNote: note
                    })
                });
                document.getElementById('ow-maint-badge').textContent = maint ? 'ACTIVE' : 'OFF';
                toast('Saved global command flags.');
                refreshAuditFeed();
            } catch (err) {
                toast('Flag update failed: ' + err.message);
            }
        });

        document.getElementById('ow-send-alert-btn').addEventListener('click', async () => {
            try {
                const title = document.getElementById('ow-alert-title').value.trim() || 'Nora Studio Update';
                const message = document.getElementById('ow-alert-msg').value.trim();
                if (!message) return toast('Enter an announcement message first.');
                await ownerFetch('/site-alert', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ title, message, type: 'announcement' })
                });
                toast('Published live notice to /status.');
                refreshAuditFeed();
            } catch (err) {
                toast('Broadcast failed: ' + err.message);
            }
        });

        document.getElementById('ow-post-flag-btn').addEventListener('click', async () => {
            try {
                const title = document.getElementById('ow-alert-title').value.trim() || 'Package & Security Update';
                const message = document.getElementById('ow-alert-msg').value.trim();
                if (!message) return toast('Enter an update or status note first.');
                await ownerFetch('/status-flags', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ title, message, severity: 'info' })
                });
                toast('Posted update flag to /status.');
                refreshAuditFeed();
            } catch (err) {
                toast('Status flag failed: ' + err.message);
            }
        });

        document.getElementById('ow-clear-i18n-btn').addEventListener('click', async () => {
            try {
                const r = await ownerFetch('/i18n/clear-cache', { method: 'POST' });
                toast(r.message || 'Cleared i18n cache.');
            } catch (err) {
                toast(err.message);
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { wireOwnerUi(); loadOwnerConsole(); });
    } else {
        wireOwnerUi();
        loadOwnerConsole();
    }
})();
