/**
 * Nora 5.0 Restrained Navigation Shell (Zero Gradient Spam, Zero Hiatus Overlays)
 */
(function () {
    'use strict';

    const NAV_ITEMS = [
        { href: '/commands', label: 'Commands', key: 'commands' },
        { href: '/docs', label: 'Docs', key: 'docs' },
        { href: '/status', label: 'Status', key: 'status' },
        { href: '/support', label: 'Support', key: 'support' },
        { href: '/legal', label: 'Privacy', key: 'legal' }
    ];

    const SPOTLIGHT_ITEMS = [
        { title: 'Home — Nora 5.0', subtitle: 'All-in-one, privacy-by-default Discord platform', href: '/' },
        { title: 'Commands Explorer (/commands)', subtitle: 'Search /mod, /server, /ticket, /community, /utils, /owner', href: '/commands' },
        { title: 'Server Manager (/dashboard)', subtitle: 'Calm workspace for modules, permissions matrix, and insights', href: '/dashboard' },
        { title: 'Documentation (/docs)', subtitle: 'Setup guides, permission checklists, and multilingual notes', href: '/docs' },
        { title: 'Support Center (/support)', subtitle: 'Self-service troubleshooting finder & hierarchy checks', href: '/support' },
        { title: 'Live System Status (/status)', subtitle: 'Gateway latency, health summary, and package security updates', href: '/status' },
        { title: 'Privacy & Legal (/legal)', subtitle: 'Plain-language data retention, zero-access RAM processing & erasure', href: '/legal' },
        { title: 'Owner Control Center (/owner)', subtitle: 'Protected founder diagnostics, feature flags & audit feed', href: '/owner' }
    ];

    const LANG_OPTIONS = [
        { code: 'en', label: 'English' },
        { code: 'es', label: 'Espanol' },
        { code: 'fr', label: 'Francais' },
        { code: 'de', label: 'Deutsch' },
        { code: 'pt', label: 'Portugues' },
        { code: 'ja', label: 'Japanese' },
        { code: 'ko', label: 'Korean' },
        { code: 'zh', label: 'Chinese' },
        { code: 'ru', label: 'Russian' },
        { code: 'it', label: 'Italiano' },
        { code: 'nl', label: 'Nederlands' }
    ];

    function brandStarSvg(size) {
        const s = size || 16;
        return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 32 32" fill="none" aria-hidden="true">'
            + '<path d="M16 2C17.6 10.6 21.4 14.4 30 16C21.4 17.6 17.6 21.4 16 30C14.4 21.4 10.6 17.6 2 16C10.6 14.4 14.4 10.6 16 2Z" fill="#5865F2"/>'
            + '</svg>';
    }

    function activeRouteKey() {
        const p = (window.location.pathname || '/').toLowerCase();
        if (p === '/' || p === '/index.html') return 'home';
        if (p.startsWith('/commands') || p.startsWith('/slash-commands')) return 'commands';
        if (p.startsWith('/docs')) return 'docs';
        if (p.startsWith('/support')) return 'support';
        if (p.startsWith('/status')) return 'status';
        if (p.startsWith('/legal')) return 'legal';
        if (p.startsWith('/dashboard')) return 'dashboard';
        if (p.startsWith('/owner')) return 'owner';
        return '';
    }

    function mountShell() {
        const headerHost = document.getElementById('nora-aurora-header');
        const activeKey = activeRouteKey();
        const savedLang = localStorage.getItem('nora_lang') || localStorage.getItem('noraLang') || 'en';

        if (headerHost) {
            const linksHtml = NAV_ITEMS.map(item =>
                '<a href="' + item.href + '" class="aurora-nav-link' + (activeKey === item.key ? ' is-active' : '') + '">' + item.label + '</a>'
            ).join('');

            const langOptionsHtml = LANG_OPTIONS.map(l =>
                '<option value="' + l.code + '"' + (savedLang === l.code ? ' selected' : '') + '>' + l.label + '</option>'
            ).join('');

            headerHost.className = 'aurora-nav-wrap';
            headerHost.innerHTML = ''
                + '<nav class="aurora-nav" aria-label="Primary">'
                + '  <a href="/" class="aurora-brand">'
                + '    <span class="aurora-brand-mark"><img src="/nora.png" alt="Nora"></span>'
                + '    <span>Nora Studio</span>'
                + '    <span class="aurora-version-pill">5.0</span>'
                + '  </a>'
                + '  <div class="aurora-nav-links">' + linksHtml + '</div>'
                + '  <div class="aurora-nav-actions">'
                + '    <button type="button" class="aurora-chip-btn aurora-hide-mobile" id="aurora-spotlight-trigger" aria-label="Quick search">'
                + brandStarSvg(14) + '<span>Search</span><kbd style="opacity:.65;font-size:.75rem;">Ctrl K</kbd>'
                + '    </button>'
                + '    <select id="aurora-lang-picker" class="aurora-lang-select aurora-hide-mobile" aria-label="Language">' + langOptionsHtml + '</select>'
                + '    <a href="/dashboard" class="btn-aurora-ghost aurora-hide-mobile" style="padding:8px 13px;font-size:.85rem;">Open Dashboard</a>'
                + '    <a href="https://discord.com/oauth2/authorize?client_id=1470065008059748486&amp;permissions=8&amp;scope=bot%20applications.commands" class="btn-aurora" style="padding:8px 14px;font-size:.85rem;">Add to Discord</a>'
                + '    <button type="button" class="aurora-mobile-toggle" id="aurora-mobile-menu-btn" aria-label="Menu">'
                + '      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>'
                + '    </button>'
                + '  </div>'
                + '</nav>'
                + '<div class="aurora-mobile-drawer" id="aurora-mobile-drawer">'
                + NAV_ITEMS.map(item => '<a href="' + item.href + '" class="aurora-nav-link' + (activeKey === item.key ? ' is-active' : '') + '">' + item.label + '</a>').join('')
                + '  <a href="/dashboard" class="btn-aurora" style="margin-top:8px;">Open Server Manager</a>'
                + '  <select id="aurora-lang-picker-mobile" class="aurora-lang-select" aria-label="Mobile language" style="margin-top:6px;">' + langOptionsHtml + '</select>'
                + '</div>';
        }

        const footerHost = document.getElementById('nora-aurora-footer');
        if (footerHost) {
            footerHost.className = 'aurora-footer';
            footerHost.innerHTML = ''
                + '<div class="aurora-container aurora-footer-inner">'
                + '  <div style="display:flex;align-items:center;gap:12px;">'
                + brandStarSvg(20)
                + '    <div>'
                + '      <div style="font-weight:700;font-size:.94rem;">Nora 5.0 · Built to feel like home, wherever your community gathers</div>'
                + '      <div style="color:var(--text-muted);font-size:.82rem;">Privacy by default · Least-privilege intents · 11 languages · Nora Studios</div>'
                + '    </div>'
                + '  </div>'
                + '  <div style="display:flex;flex-wrap:wrap;gap:16px;font-size:.88rem;color:var(--text-secondary);">'
                + '    <a href="/commands">Commands</a>'
                + '    <a href="/docs">Docs</a>'
                + '    <a href="/support">Support</a>'
                + '    <a href="/status">Status</a>'
                + '    <a href="/legal">Privacy &amp; Legal</a>'
                + '    <a href="/team">Team</a>'
                + '    <a href="/games">Games</a>'
                + '  </div>'
                + '</div>';
        }

        mountSpotlightModal();
        wireEvents();
    }

    function mountSpotlightModal() {
        if (document.getElementById('aurora-spotlight-modal')) return;
        const modal = document.createElement('div');
        modal.id = 'aurora-spotlight-modal';
        modal.className = 'aurora-spotlight-backdrop';
        modal.innerHTML = ''
            + '<div class="aurora-spotlight-panel" role="dialog" aria-modal="true" aria-label="Quick navigation">'
            + '  <div style="padding:14px 16px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;gap:10px;">'
            + brandStarSvg(16)
            + '    <input id="aurora-spotlight-input" class="aurora-input" style="border:none;background:transparent;padding:4px 0;box-shadow:none;" placeholder="Jump to page, command guide, or control center...">'
            + '    <button type="button" id="aurora-spotlight-close" class="aurora-chip-btn" style="padding:4px 10px;">Esc</button>'
            + '  </div>'
            + '  <div class="aurora-spotlight-list" id="aurora-spotlight-results"></div>'
            + '</div>';
        document.body.appendChild(modal);
        renderSpotlightResults('');
    }

    function renderSpotlightResults(query) {
        const list = document.getElementById('aurora-spotlight-results');
        if (!list) return;
        const q = String(query || '').trim().toLowerCase();
        const matches = SPOTLIGHT_ITEMS.filter(item =>
            !q || item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
        );
        if (!matches.length) {
            list.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-muted);">No matching destination found.</div>';
            return;
        }
        list.innerHTML = matches.map(item =>
            '<a href="' + item.href + '" class="aurora-spotlight-item">'
            + '  <div><div style="font-weight:600;color:var(--text-primary);font-size:.93rem;">' + item.title + '</div>'
            + '  <div style="font-size:.82rem;color:var(--text-muted);">' + item.subtitle + '</div></div>'
            + '  <span style="font-size:.78rem;color:#aeb6fb;">Open</span>'
            + '</a>'
        ).join('');
    }

    function setLanguage(code) {
        const clean = String(code || 'en').trim().toLowerCase();
        localStorage.setItem('nora_lang', clean);
        localStorage.setItem('noraLang', clean);
        if (typeof window.changeLanguage === 'function') {
            try { window.changeLanguage(clean); } catch (_) {}
        }
        if (typeof window.applyTranslations === 'function') {
            try { window.applyTranslations(clean); } catch (_) {}
        }
        document.dispatchEvent(new CustomEvent('nora:languageChanged', { detail: { lang: clean } }));
        showToast('Language set to ' + clean.toUpperCase());
    }

    function showToast(message, durationMs) {
        let stack = document.getElementById('aurora-toast-stack');
        if (!stack) {
            stack = document.createElement('div');
            stack.id = 'aurora-toast-stack';
            stack.className = 'aurora-toast-stack';
            document.body.appendChild(stack);
        }
        const el = document.createElement('div');
        el.className = 'aurora-toast';
        el.textContent = String(message || '');
        stack.appendChild(el);
        setTimeout(() => {
            if (el.parentNode) el.parentNode.removeChild(el);
        }, durationMs || 3000);
    }

    function wireEvents() {
        const mobileBtn = document.getElementById('aurora-mobile-menu-btn');
        const drawer = document.getElementById('aurora-mobile-drawer');
        if (mobileBtn && drawer) {
            mobileBtn.addEventListener('click', () => drawer.classList.toggle('is-open'));
        }

        const langDesktop = document.getElementById('aurora-lang-picker');
        const langMobile = document.getElementById('aurora-lang-picker-mobile');
        [langDesktop, langMobile].forEach(sel => {
            if (sel) sel.addEventListener('change', (e) => setLanguage(e.target.value));
        });

        const modal = document.getElementById('aurora-spotlight-modal');
        const input = document.getElementById('aurora-spotlight-input');
        const openBtn = document.getElementById('aurora-spotlight-trigger');
        const closeBtn = document.getElementById('aurora-spotlight-close');

        function openModal() {
            if (!modal) return;
            modal.classList.add('is-open');
            if (input) {
                input.value = '';
                renderSpotlightResults('');
                setTimeout(() => input.focus(), 30);
            }
        }
        function closeModal() {
            if (modal) modal.classList.remove('is-open');
        }

        if (openBtn) openBtn.addEventListener('click', openModal);
        if (closeBtn) closeBtn.addEventListener('click', closeModal);
        if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
        if (input) input.addEventListener('input', (e) => renderSpotlightResults(e.target.value));

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                if (modal && modal.classList.contains('is-open')) closeModal();
                else openModal();
            } else if (e.key === 'Escape' && modal && modal.classList.contains('is-open')) {
                closeModal();
            }
        });
    }

    window.NoraAuroraShell = {
        mountShell,
        showToast,
        setLanguage,
        brandStarSvg
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountShell);
    } else {
        mountShell();
    }
})();
