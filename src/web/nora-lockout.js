/**
 * Nora Studio - Temporary Site Lockout & Official Hiatus Notice
 * Founder: Damien Adams (Demi)
 * Relaunch: January 5, 2027
 */
(function initNoraLockout() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const ALLOWED_TESTER_IDS = new Set([
        '1214048435632603137',
        '930089787052916797',
        '1367049859114205234'
    ]);

    function mergeDynamicTesterIds(ids) {
        if (!Array.isArray(ids)) return;
        for (const id of ids) {
            const clean = String(id || '').trim();
            if (/^\d{15,22}$/.test(clean)) ALLOWED_TESTER_IDS.add(clean);
        }
    }

    async function syncDynamicTesterAllowlist() {
        try {
            const res = await fetch(getApiBase() + '/api/tester-portal/allowlist');
            const data = await res.json().catch(() => ({}));
            if (res.ok && Array.isArray(data.allowedTesterIds)) {
                ALLOWED_TESTER_IDS.clear();
                mergeDynamicTesterIds(data.allowedTesterIds);
            }
        } catch (_) {}
    }

    function getApiBase() {
        if (typeof window.getApiBaseUrl === 'function') return window.getApiBaseUrl();
        const host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1') {
            return window.location.origin;
        }
        return window.__NORA_API_BASE_URL__ || 'https://api.vaztinix.dev';
    }

    function isTesterPortalRoute() {
        const p = (window.location.pathname || '/').toLowerCase();
        const hash = window.location.hash || '';
        return p === '/tester' || p === '/tester.html' || p === '/tester-portal' || p === '/tester-portal.html' || hash.includes('state=nora_tester_portal');
    }

    function getValidLocalTesterBypass() {
        try {
            const tok = localStorage.getItem('nora_tester_bypass_token');
            const rawUser = localStorage.getItem('nora_tester_user');
            if (!tok || !rawUser) return null;
            const parsed = JSON.parse(rawUser);
            if (!parsed || !parsed.id) return null;
            return { token: tok, user: parsed };
        } catch (_) {
            return null;
        }
    }

    window.noraRemoveLockoutOverlay = function () {
        const el = document.getElementById('nora-lockout-overlay');
        if (el) el.remove();
        const st = document.getElementById('nora-lockout-styles');
        if (st) st.remove();
        if (document.body) document.body.style.overflow = '';
    };

    const forceLockoutTest = (window.location.search || '').includes('testLockout=1');

    // Check if browsing on localhost / 127.0.0.1 for local development
    const isLocalhost = window.location.hostname === 'localhost' || 
                         window.location.hostname === '127.0.0.1' || 
                         window.location.hostname === '[::1]' ||
                         window.location.hostname === '::1';

    let verifiedTesterSession = false;

    async function verifyTesterBypassAsync(token) {
        try {
            const res = await fetch(getApiBase() + '/api/tester-portal/verify', {
                headers: { 'Authorization': 'Bearer ' + token }
            });
            const data = await res.json().catch(() => ({}));
            if (Array.isArray(data.allowedTesterIds)) {
                ALLOWED_TESTER_IDS.clear();
                mergeDynamicTesterIds(data.allowedTesterIds);
            }
            if (res.ok && data.allowed && data.user) {
                ALLOWED_TESTER_IDS.add(String(data.user.id));
                verifiedTesterSession = true;
                try { localStorage.setItem('nora_tester_user', JSON.stringify(data.user)); } catch (_) {}
                window.noraRemoveLockoutOverlay();
                if (typeof window.initNoraTesterStage === 'function') window.initNoraTesterStage();
                return true;
            }
            if (res.status === 401 || res.status === 403 || data.allowed === false) {
                verifiedTesterSession = false;
                try {
                    localStorage.removeItem('nora_tester_bypass_token');
                    localStorage.removeItem('nora_tester_user');
                } catch (_) {}
                applyLockout();
                return false;
            }
        } catch (_) {
            // Preserve local allowlist cache only while backend is temporarily unreachable
        }
        return false;
    }

    window.noraReEvaluateLockout = async function () {
        if (isTesterPortalRoute()) {
            window.noraRemoveLockoutOverlay();
            return false;
        }
        if (isLocalhost && !forceLockoutTest) {
            window.noraRemoveLockoutOverlay();
            return false;
        }
        const localBypass = getValidLocalTesterBypass();
        if (!localBypass) {
            verifiedTesterSession = false;
            applyLockout();
            return true;
        }
        const ok = await verifyTesterBypassAsync(localBypass.token);
        if (ok) {
            window.noraRemoveLockoutOverlay();
            return false;
        }
        return false;
    };

    if (isTesterPortalRoute()) {
        window.noraRemoveLockoutOverlay();
        return;
    }

    if (isLocalhost && !forceLockoutTest) {
        console.log('🔓 [Nora Studio] Localhost detected — hiatus lockout bypassed for local development.');
        return;
    }

    const initialBypass = getValidLocalTesterBypass();
    if (initialBypass) {
        verifyTesterBypassAsync(initialBypass.token);
        return;
    }

    function applyLockout() {
        try {
            localStorage.removeItem('nora_lockout_target_time');
        } catch(e) {}

        const existing = document.getElementById('nora-lockout-overlay');
        if (existing) existing.remove();
        const existingStyles = document.getElementById('nora-lockout-styles');
        if (existingStyles) existingStyles.remove();

        // Lock body and html scrolling
        try {
            document.documentElement.style.overflow = 'hidden';
            if (document.body) {
                document.body.style.overflow = 'hidden';
            }
        } catch (e) {}

        const style = document.createElement('style');
        style.id = 'nora-lockout-styles';
        style.textContent = `
            #nora-lockout-overlay {
                position: fixed !important;
                inset: 0 !important;
                width: 100vw !important;
                height: 100vh !important;
                z-index: 2147483640 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                padding: 24px !important;
                box-sizing: border-box !important;
                background: rgba(3, 4, 8, 0.94) !important;
                backdrop-filter: blur(24px) saturate(180%) !important;
                -webkit-backdrop-filter: blur(24px) saturate(180%) !important;
                font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
                color: #f3f4f6 !important;
                user-select: none !important;
                -webkit-user-select: none !important;
                pointer-events: all !important;
                animation: noraLockFadeIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards !important;
                overflow-y: auto !important;
            }

            @keyframes noraLockFadeIn {
                from { opacity: 0; transform: scale(0.98); }
                to { opacity: 1; transform: scale(1); }
            }

            .nora-lockout-card {
                position: relative !important;
                width: 100% !important;
                max-width: 640px !important;
                background: #0f1014 !important;
                border: 1px solid rgba(255, 255, 255, 0.1) !important;
                border-top: 1px solid rgba(255, 255, 255, 0.22) !important;
                border-radius: 20px !important;
                box-shadow: 0 30px 90px rgba(0, 0, 0, 0.9) !important;
                padding: 36px 32px !important;
                text-align: center !important;
                box-sizing: border-box !important;
                margin: auto !important;
            }

            .nora-lockout-pill {
                display: inline-flex !important;
                align-items: center !important;
                gap: 8px !important;
                padding: 6px 16px !important;
                border-radius: 9999px !important;
                background: rgba(239, 68, 68, 0.12) !important;
                border: 1px solid rgba(239, 68, 68, 0.35) !important;
                color: #ffffff !important;
                font-size: 0.76rem !important;
                font-weight: 700 !important;
                letter-spacing: 0.05em !important;
                text-transform: uppercase !important;
                margin-bottom: 18px !important;
            }

            .nora-lockout-dot {
                width: 8px !important;
                height: 8px !important;
                border-radius: 50% !important;
                background: #ef4444 !important;
                box-shadow: 0 0 10px #ef4444 !important;
                animation: noraLockPulse 1.6s infinite !important;
            }

            @keyframes noraLockPulse {
                0%, 100% { opacity: 1; transform: scale(1); }
                50% { opacity: 0.35; transform: scale(0.85); }
            }

            .nora-lockout-icon {
                width: 64px !important;
                height: 64px !important;
                margin: 0 auto 16px auto !important;
                border-radius: 18px !important;
                background: rgba(239, 68, 68, 0.12) !important;
                border: 1px solid rgba(239, 68, 68, 0.32) !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                color: #ef4444 !important;
                box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 8px 24px rgba(239, 68, 68, 0.22) !important;
            }

            .nora-lockout-icon svg {
                width: 32px !important;
                height: 32px !important;
                fill: currentColor !important;
            }

            .nora-lockout-title {
                font-size: 1.75rem !important;
                font-weight: 800 !important;
                letter-spacing: -0.03em !important;
                color: #ffffff !important;
                margin: 0 0 8px 0 !important;
                line-height: 1.2 !important;
            }

            .nora-lockout-desc {
                font-size: 1.02rem !important;
                color: #e5e7eb !important;
                line-height: 1.5 !important;
                margin: 0 0 20px 0 !important;
            }

            .nora-lockout-desc strong {
                color: #ffffff !important;
            }

            .nora-lockout-callout {
                background: rgba(255, 255, 255, 0.03) !important;
                border: 1px solid rgba(255, 255, 255, 0.1) !important;
                border-radius: 14px !important;
                padding: 16px 20px !important;
                margin-bottom: 20px !important;
                text-align: left !important;
            }

            .nora-lockout-callout-header {
                display: flex !important;
                align-items: center !important;
                gap: 8px !important;
                font-size: 0.94rem !important;
                font-weight: 700 !important;
                color: #fca5a5 !important;
                margin-bottom: 8px !important;
                text-transform: uppercase !important;
                letter-spacing: 0.04em !important;
            }

            .nora-lockout-callout-header svg {
                width: 18px !important;
                height: 18px !important;
                fill: #ffffff !important;
                flex-shrink: 0 !important;
            }

            .nora-lockout-callout-text {
                font-size: 0.9rem !important;
                color: #d1d5db !important;
                line-height: 1.65 !important;
                margin: 0 0 12px 0 !important;
            }

            .nora-lockout-founder-sign {
                font-size: 0.88rem !important;
                font-weight: 700 !important;
                color: #ffffff !important;
                border-top: 1px solid rgba(255, 255, 255, 0.1) !important;
                padding-top: 10px !important;
                margin-top: 10px !important;
                font-style: italic !important;
            }

            .nora-lockout-return-box {
                background: #08090a !important;
                border: 1px solid rgba(255, 255, 255, 0.12) !important;
                border-radius: 14px !important;
                padding: 16px 20px !important;
                margin-bottom: 20px !important;
                text-align: left !important;
            }

            .nora-lockout-return-title {
                display: flex !important;
                align-items: center !important;
                gap: 8px !important;
                font-size: 0.94rem !important;
                font-weight: 700 !important;
                color: #ffffff !important;
                margin-bottom: 6px !important;
                text-transform: uppercase !important;
                letter-spacing: 0.04em !important;
            }

            .nora-lockout-return-title svg {
                width: 18px !important;
                height: 18px !important;
                fill: #818cf8 !important;
                flex-shrink: 0 !important;
            }

            .nora-lockout-return-text {
                font-size: 0.88rem !important;
                color: #e0e7ff !important;
                line-height: 1.55 !important;
                margin: 0 !important;
            }

            .nora-lockout-return-text strong {
                color: #ffffff !important;
            }

            .nora-lockout-grid {
                display: grid !important;
                grid-template-columns: repeat(3, 1fr) !important;
                gap: 8px !important;
                margin-bottom: 20px !important;
            }

            .nora-lockout-grid-item {
                background: rgba(255, 255, 255, 0.03) !important;
                border: 1px solid rgba(255, 255, 255, 0.06) !important;
                border-radius: 10px !important;
                padding: 10px 8px !important;
                text-align: center !important;
            }

            .nora-lockout-grid-label {
                font-size: 0.72rem !important;
                color: #6b7280 !important;
                text-transform: uppercase !important;
                letter-spacing: 0.03em !important;
                margin-bottom: 4px !important;
                display: block !important;
            }

            .nora-lockout-grid-val {
                font-size: 0.82rem !important;
                font-weight: 700 !important;
                color: #f87171 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 5px !important;
            }

            .nora-lockout-footer {
                font-size: 0.76rem !important;
                color: #4b5563 !important;
                margin: 0 !important;
                letter-spacing: 0.02em !important;
            }
        `;
        document.head.appendChild(style);

        const overlay = document.createElement('div');
        overlay.id = 'nora-lockout-overlay';
        overlay.setAttribute('role', 'alertdialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'nora-lockout-title');

        overlay.innerHTML = `
            <div class="nora-lockout-card">
                <div class="nora-lockout-pill">
                    <span class="nora-lockout-dot"></span>
                    <span>Official Hiatus &bull; Relaunching January 5, 2027</span>
                </div>

                <div class="nora-lockout-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                        <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>
                    </svg>
                </div>

                <h1 class="nora-lockout-title" id="nora-lockout-title">Nora is Currently Unavailable</h1>
                <p class="nora-lockout-desc">The application and API is currently <strong>offline</strong>.</p>

                <div class="nora-lockout-callout">
                    <div class="nora-lockout-callout-header">
                        <svg viewBox="0 0 24 24">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
                        </svg>
                        <span>This is not a mistake.</span>
                    </div>
                    <p class="nora-lockout-callout-text">
                        Nora is currently undergoing an architectural hiatus ahead of our V3 rewrite and Nora Studio 5.0.0 relaunch. Public gateways are paused while sharding capacity, Zero-Access RAM filters, and Flux UI telemetry are upgraded across dedicated hardware. All saved guild configurations remain preserved.
                    </p>
                    <div class="nora-lockout-founder-sign">
                        "Never give up on your dreams" &mdash; Damien Adams (Demi) | Founder of Nora and Nora Studio's. Lets all build a better future together.
                    </div>
                </div>

                <div class="nora-lockout-return-box">
                    <div class="nora-lockout-return-title">
                        <svg viewBox="0 0 24 24">
                            <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z"/>
                        </svg>
                        <span>Official Return &bull; January 5, 2027</span>
                    </div>
                    <p class="nora-lockout-return-text">
                        Planned return: <strong>January 5, 2027</strong>. Follow build notes via <a href="https://www.youtube.com/@Vaztinix" target="_blank" style="color:#ffffff;text-decoration:underline;">YouTube (@Vaztinix)</a> or open our internal <a href="/support" style="color:#ffffff;text-decoration:underline;">Support Hub (/support)</a>.
                    </p>
                    <div style="margin-top:16px;display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
                        <a href="/tester" id="nora-lockout-tester-portal-btn" style="display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:10px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.34);color:#e0f2fe;font-weight:600;font-size:0.84rem;text-decoration:none;transition:background 0.16s ease;">Authorized Tester Portal (/tester)</a>
                    </div>
                </div>

                <div class="nora-lockout-grid">
                    <div class="nora-lockout-grid-item">
                        <span class="nora-lockout-grid-label">Application</span>
                        <span class="nora-lockout-grid-val"><span class="nora-lockout-dot" style="width:6px;height:6px;"></span> Offline</span>
                    </div>
                    <div class="nora-lockout-grid-item">
                        <span class="nora-lockout-grid-label">API Gateway</span>
                        <span class="nora-lockout-grid-val"><span class="nora-lockout-dot" style="width:6px;height:6px;"></span> Offline</span>
                    </div>
                    <div class="nora-lockout-grid-item">
                        <span class="nora-lockout-grid-label">Discord Bot</span>
                        <span class="nora-lockout-grid-val"><span class="nora-lockout-dot" style="width:6px;height:6px;"></span> Offline</span>
                    </div>
                </div>

                <p class="nora-lockout-footer">Nora Studio Security Shield &bull; Zero-Access Architecture</p>
            </div>
        `;

        if (document.body) {
            document.body.appendChild(overlay);
            if (typeof window.initNoraTesterLoginPopup === 'function') window.initNoraTesterLoginPopup();
        } else {
            document.addEventListener('DOMContentLoaded', () => {
                document.body.appendChild(overlay);
                if (typeof window.initNoraTesterLoginPopup === 'function') window.initNoraTesterLoginPopup();
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', applyLockout);
    } else {
        applyLockout();
    }
})();
