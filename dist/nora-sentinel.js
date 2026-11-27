/**
 * Nora Studio 5.0 - Real-Time Backend Connectivity & Recovery Monitor
 * Crisp Linear Obsidian offline notice + non-blocking online reconnection HUD.
 */
(function() {
    let isCurrentlyOffline = false;
    let offlineSince = 0;
    let retryTimerInterval = null;
    let retrySecondsRemaining = 4;
    let dismissalTimeout = null;
    let onlineToastTimeout = null;
    let overlay = null;
    let onlineToast = null;

    function ensureSentinelDOM() {
        if (overlay && document.body && document.body.contains(overlay)) {
            return true;
        }
        if (!document.body) return false;

        const oldStyle = document.getElementById('nora-sentinel-styles');
        if (oldStyle) oldStyle.remove();
        const oldOverlay = document.getElementById('nora-sentinel-overlay');
        if (oldOverlay) oldOverlay.remove();
        const oldLegacyApiOverlay = document.getElementById('api-offline-overlay');
        if (oldLegacyApiOverlay) oldLegacyApiOverlay.remove();
        const oldToast = document.getElementById('nora-sentinel-online-toast');
        if (oldToast) oldToast.remove();

        const style = document.createElement('style');
        style.id = 'nora-sentinel-styles';
        style.textContent = `
            #nora-sentinel-overlay {
                position: fixed;
                inset: 0;
                z-index: 99999999;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                box-sizing: border-box;
                background: rgba(6, 7, 10, 0.94);
                backdrop-filter: blur(14px);
                -webkit-backdrop-filter: blur(14px);
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
                transition: opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.22s ease;
                font-family: 'Inter', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
            }
            #nora-sentinel-overlay.active {
                opacity: 1;
                visibility: visible;
                pointer-events: auto;
            }
            .sentinel-linear-card {
                width: 100%;
                max-width: 420px;
                background: #0f1014;
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 12px;
                box-shadow: 0 24px 64px rgba(0, 0, 0, 0.78);
                overflow: hidden;
                transform: translateY(8px) scale(0.985);
                transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.2s ease;
            }
            #nora-sentinel-overlay.active .sentinel-linear-card {
                transform: translateY(0) scale(1);
            }
            .sentinel-card-body {
                padding: 22px 24px;
            }
            .sentinel-heading-row {
                display: flex;
                align-items: flex-start;
                gap: 14px;
                margin-bottom: 16px;
            }
            .sentinel-icon-box {
                width: 36px;
                height: 36px;
                border-radius: 8px;
                background: rgba(255, 255, 255, 0.04);
                border: 1px solid rgba(255, 255, 255, 0.1);
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                color: #f7f8f8;
            }
            .sentinel-title {
                margin: 0 0 6px 0;
                font-size: 1.02rem;
                font-weight: 600;
                letter-spacing: -0.02em;
                color: #f7f8f8;
            }
            .sentinel-description {
                margin: 0;
                font-size: 0.84rem;
                line-height: 1.55;
                color: #8a8f98;
            }
            .sentinel-reconnect-line {
                margin-top: 8px;
                font-size: 0.78rem;
                color: #62666d;
                font-family: 'JetBrains Mono', monospace;
            }
            .sentinel-card-actions {
                display: flex;
                align-items: center;
                gap: 8px;
                padding-top: 14px;
                border-top: 1px solid rgba(255, 255, 255, 0.07);
            }
            .sentinel-btn-primary {
                flex: 1;
                height: 36px;
                padding: 0 14px;
                border-radius: 8px;
                border: none;
                background: #f7f8f8;
                color: #08090a;
                font-size: 0.82rem;
                font-weight: 600;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 7px;
            }
            .sentinel-btn-primary:hover { background: #e5e7eb; }
            .sentinel-btn-secondary {
                height: 36px;
                padding: 0 14px;
                border-radius: 8px;
                border: 1px solid rgba(255, 255, 255, 0.12);
                background: transparent;
                color: #cbd5e1;
                font-size: 0.82rem;
                font-weight: 500;
                text-decoration: none;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                cursor: pointer;
            }
            .sentinel-btn-secondary:hover { border-color: rgba(255, 255, 255, 0.25); color: #ffffff; }
            .spinning { animation: sentinelSpin 0.75s linear infinite; }
            @keyframes sentinelSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

            /* Non-blocking Online Recovery Notice Banner */
            #nora-sentinel-online-toast {
                position: fixed;
                top: 18px;
                left: 50%;
                transform: translate(-50%, -18px);
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
                z-index: 99999999;
                background: #0f1014;
                border: 1px solid rgba(76, 183, 130, 0.45);
                border-radius: 10px;
                padding: 10px 16px;
                box-shadow: 0 18px 48px rgba(0, 0, 0, 0.72), 0 0 24px rgba(76, 183, 130, 0.14);
                display: flex;
                align-items: center;
                gap: 10px;
                color: #f7f8f8;
                font-family: 'Inter', 'Plus Jakarta Sans', sans-serif;
                font-size: 0.82rem;
                transition: transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.24s ease, visibility 0.24s ease;
            }
            #nora-sentinel-online-toast.visible {
                transform: translate(-50%, 0);
                opacity: 1;
                visibility: visible;
                pointer-events: auto;
            }
        `;
        document.head.appendChild(style);

        overlay = document.createElement('div');
        overlay.id = 'nora-sentinel-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'sentinel-title');
        overlay.innerHTML = `
            <div class="sentinel-linear-card" id="sentinel-card">
                <div class="sentinel-card-body">
                    <div class="sentinel-heading-row">
                        <div class="sentinel-icon-box" id="sentinel-badge">
                            <svg id="sentinel-icon-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
                        </div>
                        <div>
                            <h2 class="sentinel-title" id="sentinel-title">Backend Temporarily Unavailable</h2>
                            <p class="sentinel-description" id="sentinel-description">
                                Waiting for Nora API to respond. Any unsaved edits on this page stay intact.
                            </p>
                            <div class="sentinel-reconnect-line">Retrying in <span id="sentinel-countdown-timer" style="color:#f7f8f8;">4s</span></div>
                        </div>
                    </div>

                    <div class="sentinel-card-actions" id="sentinel-actions">
                        <button type="button" class="sentinel-btn-primary" id="sentinel-retry-btn" onclick="window.noraSentinelRetryManual()">
                            <svg id="sentinel-retry-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                            <span>Retry</span>
                        </button>
                        <a href="/status" class="sentinel-btn-secondary">Status</a>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        onlineToast = document.createElement('div');
        onlineToast.id = 'nora-sentinel-online-toast';
        onlineToast.setAttribute('role', 'status');
        onlineToast.innerHTML = `
            <span style="width:8px;height:8px;border-radius:50%;background:#4cb782;box-shadow:0 0 8px #4cb782;flex-shrink:0;"></span>
            <div>
                <div style="font-weight:600;color:#ffffff;" id="sentinel-online-title">Backend Online &amp; Synchronized</div>
                <div style="font-size:0.74rem;color:#8a8f98;" id="sentinel-online-meta">Connection restored cleanly</div>
            </div>
        `;
        document.body.appendChild(onlineToast);
        return true;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ensureSentinelDOM);
    } else {
        ensureSentinelDOM();
    }

    function showOfflineOverlay() {
        ensureSentinelDOM();
        if (isCurrentlyOffline) return;
        isCurrentlyOffline = true;
        offlineSince = Date.now();

        if (dismissalTimeout) { clearTimeout(dismissalTimeout); dismissalTimeout = null; }
        if (onlineToastTimeout) { clearTimeout(onlineToastTimeout); onlineToastTimeout = null; }
        if (onlineToast) onlineToast.classList.remove('visible');
        if (overlay) overlay.classList.add('active');

        startRetryCountdown();
    }

    function showOnlineRecovery(latencyMs) {
        ensureSentinelDOM();
        const wasOffline = isCurrentlyOffline;
        isCurrentlyOffline = false;
        clearInterval(retryTimerInterval);

        if (overlay) overlay.classList.remove('active');

        if (!onlineToast) return;
        const metaEl = document.getElementById('sentinel-online-meta');
        if (metaEl) {
            const elapsedSec = wasOffline && offlineSince ? Math.max(1, Math.round((Date.now() - offlineSince) / 1000)) : 0;
            const pingPart = typeof latencyMs === 'number' ? `${latencyMs}ms latency` : 'API responsive';
            metaEl.textContent = elapsedSec > 0
                ? `Recovered after ${elapsedSec}s offline • ${pingPart}`
                : `Connection live • ${pingPart}`;
        }
        onlineToast.classList.add('visible');
        clearTimeout(onlineToastTimeout);
        onlineToastTimeout = setTimeout(() => {
            if (onlineToast) onlineToast.classList.remove('visible');
        }, 2800);
    }

    let consecutiveFailures = 0;
    const MAX_FAILURES_BEFORE_OFFLINE = 2;

    function getResolvedApiBase() {
        if (window.__NORA_API_BASE_URL__) return window.__NORA_API_BASE_URL__;
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.port === '3000') {
            return '';
        }
        return 'https://api.vaztinix.dev';
    }

    async function checkNoraHealth(isImmediate = false) {
        try {
            const apiBase = getResolvedApiBase();
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 8000);
            const t0 = performance.now();
            const res = await originalFetch(`${apiBase}/api/status/public`, { cache: 'no-store', signal: controller.signal });
            clearTimeout(timeoutId);
            const rtt = Math.max(1, Math.round(performance.now() - t0));

            if (res.ok) {
                const data = await res.json().catch(() => ({}));
                if (data.systemStatus === 'outage' || (data.systemStatus === 'offline' && !data.isBotDisabled)) {
                    consecutiveFailures++;
                    if (consecutiveFailures >= (isImmediate ? 1 : MAX_FAILURES_BEFORE_OFFLINE)) {
                        showOfflineOverlay();
                    }
                } else {
                    consecutiveFailures = 0;
                    if (isCurrentlyOffline) {
                        showOnlineRecovery(rtt);
                    }
                }
            } else if (res.status === 502 || res.status === 503 || res.status === 504) {
                consecutiveFailures++;
                if (consecutiveFailures >= (isImmediate ? 1 : MAX_FAILURES_BEFORE_OFFLINE)) {
                    showOfflineOverlay();
                }
            }
        } catch (e) {
            if (e && (e.name === 'AbortError' || e.message?.includes('aborted'))) return;
            consecutiveFailures++;
            if (consecutiveFailures >= (isImmediate ? 1 : MAX_FAILURES_BEFORE_OFFLINE)) {
                showOfflineOverlay();
            }
        }
    }

    function startRetryCountdown() {
        clearInterval(retryTimerInterval);
        retrySecondsRemaining = 4;
        const timerEl = document.getElementById('sentinel-countdown-timer');
        if (timerEl) timerEl.textContent = `${retrySecondsRemaining}s`;

        retryTimerInterval = setInterval(async () => {
            retrySecondsRemaining--;
            if (timerEl) timerEl.textContent = `${retrySecondsRemaining}s`;

            if (retrySecondsRemaining <= 0) {
                clearInterval(retryTimerInterval);
                await checkNoraHealth(true);
                if (isCurrentlyOffline) {
                    startRetryCountdown();
                }
            }
        }, 1000);
    }

    window.noraSentinelRetryManual = async function() {
        const retryIcon = document.getElementById('sentinel-retry-icon');
        if (retryIcon) retryIcon.classList.add('spinning');
        await checkNoraHealth(true);
        setTimeout(() => {
            if (retryIcon) retryIcon.classList.remove('spinning');
        }, 500);
    };

    window.triggerNoraOffline = showOfflineOverlay;
    window.triggerNoraOnline = showOnlineRecovery;

    window.testSentinel = function(durationSeconds = 4) {
        showOfflineOverlay();
        setTimeout(() => {
            showOnlineRecovery(18);
        }, (durationSeconds || 4) * 1000);
    };

    window.addEventListener('keydown', (e) => {
        if (!e) return;
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'O' || e.key === 'o')) {
            e.preventDefault();
            window.testSentinel(4);
        }
    });

    const originalFetch = window.fetch;
    window.fetch = async function(...args) {
        try {
            const response = await originalFetch.apply(this, args);
            const urlStr = (typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url)) || '';
            if ((urlStr.includes('/api/status') || urlStr.includes('/api/guilds')) && (response.status === 502 || response.status === 503 || response.status === 504)) {
                checkNoraHealth(true);
            }
            return response;
        } catch (err) {
            if (err && (err.name === 'AbortError' || err.message?.includes('aborted'))) {
                throw err;
            }
            const urlStr = (typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url)) || '';
            if (urlStr.includes('/api/status') || urlStr.includes('/api/guilds')) {
                checkNoraHealth(true);
            }
            throw err;
        }
    };

    window.addEventListener('offline', () => checkNoraHealth(true));
    window.addEventListener('online', () => checkNoraHealth(true));

    setInterval(() => {
        if (!isCurrentlyOffline && !document.hidden) {
            checkNoraHealth(false);
        }
    }, 45000);

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !isCurrentlyOffline) {
            checkNoraHealth(false);
        }
    });
})();
