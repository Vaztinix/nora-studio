window.NORA_BRAND_ICONS = {"discord":"<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z\"/></svg>","youtube":"<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z\"/></svg>","github":"<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12\"/></svg>","twitch":"<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z\"/></svg>","roblox":"<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M5.164 0L0 18.836 18.836 24 24 5.164 5.164 0zm8.613 14.377l-4.154-1.154 1.154-4.154 4.154 1.154-1.154 4.154z\"/></svg>","topgg":"<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M4 4h16v6H10v10H4V4zm8 8h8v8h-8v-8z\"/></svg>"};

/**
 * Nora 5.0 — Linear Flux Interactive Runtime
 * Global ⌘K Command Palette, Pointer Spotlights, Reveal Observer & Studio Diagnostics
 * Engineered by Nora Studios
 */
(function () {
  if (typeof window === 'undefined') return;

  // 1. Scroll Reveal Observer
  function initReveals() {
    const els = document.querySelectorAll('[data-reveal]');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('revealed'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const delay = entry.target.getAttribute('data-reveal-delay') || '0';
          entry.target.style.transitionDelay = delay + 'ms';
          entry.target.classList.add('revealed');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    els.forEach(el => io.observe(el));
  }

  // 2. Pointer Hairline Spotlight on Linear Cards
  function initSpotlights() {
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.linear-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', (e.clientX - rect.left) + 'px');
      card.style.setProperty('--mouse-y', (e.clientY - rect.top) + 'px');
    }, { passive: true });
  }

  // 3. Linear Toast Helper
  window.noraToast = function (msg, tone = 'info') {
    let wrap = document.getElementById('nora-flux-toasts');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'nora-flux-toasts';
      document.body.appendChild(wrap);
    }
    const colors = { info: '#38bdf8', success: '#4cb782', warn: '#f2c94c', error: '#eb5757' };
    const dotColor = colors[tone] || colors.info;
    const item = document.createElement('div');
    item.className = 'nora-flux-toast';
    item.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:${dotColor};flex-shrink:0;"></span><span>${String(msg).replace(/</g, '&lt;')}</span>`;
    wrap.appendChild(item);
    setTimeout(() => {
      item.style.opacity = '0';
      item.style.transform = 'translateY(6px)';
      item.style.transition = 'all 0.2s ease';
      setTimeout(() => item.remove(), 220);
    }, 3200);
  };

  // 4. Global Command Palette (⌘K / Ctrl+K) + Search Center Chords
  const G_CHORD_ROUTES = {
    h: '/',
    d: '/dashboard',
    o: '/docs',
    c: '/docs#slash-commands',
    s: '/status',
    u: '/support',
    t: '/team',
    l: '/legal',
    i: '/install',
    a: '/ai',
    b: '/billing',
    v: '/verify',
    g: '/games',
    p: '/tester'
  };

  const CMD_SVG_ICONS = {
    nora: '<img src="/nora.png" alt="" width="20" height="20" style="border-radius:5px;object-fit:cover;display:block;">',
    dashboard: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#818cf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>',
    docs: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    slash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="rgba(94,106,210,0.22)" stroke="#818cf8" stroke-width="1.8"/><path d="M14.4 7L9.6 17" stroke="#f8fafc" stroke-width="2.2" stroke-linecap="round"/></svg>',
    status: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#4cb782" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 20 9 4 6 12 2 12"/></svg>',
    support: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="4.93" y1="4.93" x2="9.17" y2="9.17"/><line x1="14.83" y1="14.83" x2="19.07" y2="19.07"/><line x1="14.83" y1="9.17" x2="19.07" y2="4.93"/><line x1="4.93" y1="19.07" x2="9.17" y2="14.83"/></svg>',
    team: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    legal: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#4cb782" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    install: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    tester: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6l-4.5 8A2 2 0 0 0 7.2 20h9.6a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7.5 15h9"/></svg>',
    ai: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3z"/></svg>',
    roblox: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><g transform="rotate(-14 12 12)"><rect x="4" y="4" width="16" height="16" rx="2.4" fill="#e2e8f0"/><rect x="9.6" y="9.6" width="4.8" height="4.8" rx="0.8" fill="#12141a"/></g></svg>',
    games: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="4"/><path d="M7 10v4"/><path d="M5 12h4"/><circle cx="15.5" cy="11" r="1" fill="#34d399"/><circle cx="18" cy="13" r="1" fill="#34d399"/></svg>',
    api: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="14" y1="4" x2="10" y2="20"/></svg>',
    billing: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#f472b6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l4 6-10 13L2 9z"/><path d="M2 9h20"/></svg>',
    offline: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><circle cx="12" cy="16" r="0.8" fill="#f87171"/></svg>',
    winter: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="3.34" y1="7" x2="20.66" y2="17"/><line x1="20.66" y1="7" x2="3.34" y2="17"/><path d="m9.5 4.5 2.5 2.5 2.5-2.5"/><path d="m9.5 19.5 2.5-2.5 2.5 2.5"/><path d="m4.5 9.5 3.3 1-1 3.3"/><path d="m19.5 14.5-3.3-1 1-3.3"/></svg>',
    youtube: '<svg width="18" height="18" viewBox="0 0 24 24" fill="#ff3b3b"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4L15.8 12l-6.2 3.6z"/></svg>',
    discord: '<svg width="18" height="18" viewBox="0 0 24 24" fill="#5865F2"><path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>',
    github: '<svg width="17" height="17" viewBox="0 0 24 24" fill="#f1f5f9"><path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3z"/></svg>',
    copy: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'
  };

  function getCmdItems() {
    return [
      {
        group: 'Core Navigation',
        label: 'Home Overview',
        desc: 'Zero-Access Flux showcase, live metrics & 72-command matrix',
        hint: 'G then H',
        chord: 'gh',
        iconKey: 'nora',
        keywords: 'home landing privacy zero access overview',
        action: () => location.href = '/'
      },
      {
        group: 'Core Navigation',
        label: 'Server Manager & Dashboard',
        desc: 'Manage servers, notifications, and workspace settings',
        hint: 'G then D',
        chord: 'gd',
        iconKey: 'dashboard',
        keywords: 'dashboard settings config server panel',
        action: () => location.href = '/dashboard'
      },
      {
        group: 'Core Navigation',
        label: 'Documentation & 72 Commands',
        desc: 'Full architecture spec, command catalog & public API',
        hint: 'G then O',
        chord: 'go',
        iconKey: 'docs',
        keywords: 'docs documentation commands guide components v2 setup',
        action: () => location.href = '/docs'
      },
      {
        group: 'Core Navigation',
        label: 'Discord Slash Commands & @Nora Guide',
        desc: 'Slash (/) autocomplete, @Nora parity & Feb 25, 2027 prefix transition',
        badge: 'Feb 25, 2027',
        hint: 'G then C',
        chord: 'gc',
        iconKey: 'slash',
        keywords: 'slash commands prefix sunset feb 25 2027 mention nora guide',
        action: () => location.href = '/docs#slash-commands'
      },
      {
        group: 'Core Navigation',
        label: 'System Status & Incident History',
        desc: 'Live gateway ping, 90d uptime ledger & Dev Incident IDs (INC-...)',
        hint: 'G then S',
        chord: 'gs',
        iconKey: 'status',
        keywords: 'status uptime ping shards incidents outage degraded inc id',
        action: () => location.href = '/status'
      },
      {
        group: 'Core Navigation',
        label: 'Support Hub & Diagnostics',
        desc: 'Interactive permissions checklist, tickets & troubleshooting guides',
        hint: 'G then U',
        chord: 'gu',
        iconKey: 'support',
        keywords: 'support help permissions ticket troubleshooting',
        action: () => location.href = '/support'
      },
      {
        group: 'Core Navigation',
        label: 'Team & Engineering Roster',
        desc: 'Nora Studios staff profiles, social links & Team Card Studio',
        hint: 'G then T',
        chord: 'gt',
        iconKey: 'team',
        keywords: 'team demi lunarzlynz staff developers card studio',
        action: () => location.href = '/team'
      },
      {
        group: 'Core Navigation',
        label: 'Zero-Access Legal & Privacy',
        desc: 'RAM-only processing policy, child safety, ToS & /mycard erasure',
        hint: 'G then L',
        chord: 'gl',
        iconKey: 'legal',
        keywords: 'legal privacy terms child safety gdpr mycard erase',
        action: () => location.href = '/legal'
      },
      {
        group: 'Core Navigation',
        label: 'Add Nora to Discord',
        desc: 'Invite official hosted Nora to your Discord server',
        hint: 'G then I',
        chord: 'gi',
        iconKey: 'install',
        keywords: 'install invite oauth add bot discord',
        action: () => location.href = '/install'
      },
      {
        group: 'Core Navigation',
        label: 'Tester Portal & Stage',
        desc: 'Authorized QA tester environment & stage verification',
        hint: 'G then P',
        chord: 'gp',
        iconKey: 'tester',
        keywords: 'tester qa beta stage',
        action: () => location.href = '/tester'
      },
      {
        group: 'Nora Games, Modules & Developer API',
        label: 'Nora Games & Leaderboards',
        desc: 'Play 2048 Merge, Cyber Serpent, Frost Memory, Reflex Blitz & Overdrive',
        badge: '5 Games',
        badgeOn: true,
        hint: 'G then G',
        chord: 'gg',
        iconKey: 'games',
        keywords: 'games arcade 2048 snake serpent memory reflex overdrive mobile pc leaderboard',
        action: () => location.href = '/games'
      },
      {
        group: 'Nora Games, Modules & Developer API',
        label: 'Public Stats & Embeds API',
        desc: 'JSON stats, SVG count badges, Shields.io & Discord.js embed snippets',
        badge: 'REST + SVG',
        hint: '/docs#public-api',
        chord: 'api',
        iconKey: 'api',
        keywords: 'public api embed badge svg shields server count stats json bot dev',
        action: () => location.href = '/docs#public-api'
      },
      {
        group: 'Nora Games, Modules & Developer API',
        label: 'Incident Log & Diagnostics Filter',
        desc: 'Inspect all outage/degraded events with Dev Incident IDs (INC-...)',
        hint: '/status#incidents',
        chord: 'incidents',
        iconKey: 'offline',
        keywords: 'incidents outage degraded offline id telemetry snapshot',
        action: () => location.href = '/status#incidents'
      },
      {
        group: 'Nora Games, Modules & Developer API',
        label: 'NoraAI Documentation',
        desc: 'NoraAI conversational & multimodal Gemini server assistant',
        hint: 'G then A',
        chord: 'ga',
        iconKey: 'ai',
        keywords: 'ai noraai gemini copilot neural',
        action: () => location.href = '/docs#ai'
      },
      {
        group: 'Nora Games, Modules & Developer API',
        label: 'Roblox Open Cloud Portal',
        desc: 'Link Roblox accounts & sync community group ranks to Discord roles',
        hint: 'G then V',
        chord: 'gv',
        iconKey: 'roblox',
        keywords: 'roblox verify open cloud group rank sync',
        action: () => location.href = '/verify'
      },
      {
        group: 'Nora Games, Modules & Developer API',
        label: 'Billing & FAQ',
        desc: 'Studio Pro ($4.99/mo) workspace quotas, FAQ & Discord subscriptions',
        hint: 'G then B',
        chord: 'gb',
        iconKey: 'billing',
        keywords: 'billing store faq studio pro subscription pricing',
        action: () => location.href = '/billing'
      },
      {
        group: 'Quick Actions',
        label: 'Customize Flux UI (Accent, Contrast, Motion)',
        desc: 'Personalize accent color, surface contrast, density, font scale & animations',
        hint: 'Site Theme',
        chord: 'customize',
        iconKey: 'dashboard',
        keywords: 'customize theme accent color motion font compact flux ui appearance',
        action: () => {
          if (typeof window.openNoraFluxCustomizer === 'function') window.openNoraFluxCustomizer();
        }
      },
      {
        group: 'Quick Actions',
        label: 'Copy Current Origin URL',
        desc: 'Copy ' + window.location.origin + ' to your clipboard',
        hint: 'Clipboard',
        chord: 'copy',
        iconKey: 'copy',
        keywords: 'copy url origin link share',
        action: () => {
          navigator.clipboard?.writeText(window.location.origin).then(() => window.noraToast('Copied ' + window.location.origin, 'success'));
        }
      },
      {
        group: 'Creator & Community Channels',
        label: 'YouTube (LunarzLynz)',
        desc: 'Devlogs, feature updates & walkthroughs on YouTube',
        hint: 'External',
        chord: 'youtube',
        iconKey: 'youtube',
        keywords: 'youtube vaztinix video channel tutorial',
        action: () => window.open('https://www.youtube.com/@Vaztinix', '_blank', 'noopener')
      },
      {
        group: 'Creator & Community Channels',
        label: 'Join Nora Discord Community',
        desc: 'Official support guild, announcements, suggestions & tester news',
        hint: 'Discord',
        chord: 'discord',
        iconKey: 'discord',
        keywords: 'discord server community invite support',
        action: () => window.open('https://discord.gg/m9WPYV287q', '_blank', 'noopener')
      },
      {
        group: 'Creator & Community Channels',
        label: 'GitHub Repository (nora-studio)',
        desc: 'Open-source packages, setup guides & release notes on GitHub',
        hint: 'External',
        chord: 'github',
        iconKey: 'github',
        keywords: 'github source code repo vaztinix self host',
        action: () => window.open('https://github.com/Vaztinix/nora-studio', '_blank', 'noopener')
      }
    ];
  }

  let cmdkActiveIdx = 0;
  let lastGKeyTime = 0;
  let modalGActive = false;
  let chordHudTimer = null;

  function showGlobalChordHud(active) {
    let hud = document.getElementById('nora-global-chord-hud');
    if (!active) {
      if (hud) hud.classList.remove('open');
      clearTimeout(chordHudTimer);
      return;
    }
    if (!hud && document.body) {
      hud = document.createElement('div');
      hud.id = 'nora-global-chord-hud';
      hud.innerHTML = '<strong>G &rarr;</strong> <span>[H] Home</span> &bull; <span>[D] Dashboard</span> &bull; <span>[O] Docs</span> &bull; <span>[C] Slash Guide</span> &bull; <span>[G] Games</span> &bull; <span>[S] Status</span> &bull; <span>[T] Team</span> &bull; <span>[L] Legal</span>';
      document.body.appendChild(hud);
    }
    if (hud) {
      hud.classList.add('open');
      clearTimeout(chordHudTimer);
      chordHudTimer = setTimeout(() => hud.classList.remove('open'), 1100);
    }
  }

  function setModalChordArmed(armed) {
    modalGActive = !!armed;
    const bar = document.getElementById('nora-cmdk-chord-bar');
    if (bar) {
      bar.style.display = modalGActive ? 'flex' : 'none';
    }
  }

  function ensureCmdkModal() {
    if (document.getElementById('nora-cmdk-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'nora-cmdk-modal';
    modal.innerHTML = `
      <div class="nora-cmdk-box" role="dialog" aria-modal="true" aria-label="Nora Search Hub">
        <div class="nora-cmdk-input-wrap">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#62666d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="nora-cmdk-input" class="nora-cmdk-input" placeholder="Search pages, games, Public API, Slash guide, Winter Mode, or press G..." autocomplete="off">
          <span class="linear-kbd">ESC</span>
        </div>
        <div id="nora-cmdk-chord-bar" class="nora-cmdk-chord-bar" style="display:none;">
          <span style="color:#38bdf8;font-weight:700;">G &rarr;</span>
          <a href="/">H Home</a>
          <a href="/dashboard">D Dashboard</a>
          <a href="/docs">O Docs</a>
          <a href="/docs#slash-commands">C Slash Guide</a>
          <a href="/games">G Games</a>
          <a href="/status">S Status</a>
          <a href="/support">U Support</a>
          <a href="/team">T Team</a>
          <a href="/legal">L Legal</a>
        </div>
        <div class="nora-cmdk-list" id="nora-cmdk-list"></div>
        <div class="nora-cmdk-footer">
          <span>Nora 5.0 Search Hub</span>
          <span>&uarr;&darr; Navigate &nbsp; &#8629; Open &nbsp; G+Key Jump</span>
        </div>
      </div>
    `;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeCmdk();
    });
    document.body.appendChild(modal);

    const input = document.getElementById('nora-cmdk-input');
    input.addEventListener('input', () => {
      const val = input.value.trim().toLowerCase();
      if (val.length === 2 && val[0] === 'g' && G_CHORD_ROUTES[val[1]]) {
        const dest = G_CHORD_ROUTES[val[1]];
        input.value = '';
        setModalChordArmed(false);
        closeCmdk();
        location.href = dest;
        return;
      }
      cmdkActiveIdx = 0;
      renderCmdkList(input.value);
    });
    input.addEventListener('keydown', (e) => {
      const visible = [...document.querySelectorAll('.nora-cmdk-item')];
      const key = e.key ? e.key.toLowerCase() : '';

      if (e.key === 'ArrowDown' || (e.ctrlKey && key === 'n') || (e.key === 'Tab' && !e.shiftKey)) {
        e.preventDefault();
        setModalChordArmed(false);
        cmdkActiveIdx = Math.min(visible.length - 1, cmdkActiveIdx + 1);
        updateActiveCmdk(visible);
        return;
      }
      if (e.key === 'ArrowUp' || (e.ctrlKey && key === 'p') || (e.key === 'Tab' && e.shiftKey)) {
        e.preventDefault();
        setModalChordArmed(false);
        cmdkActiveIdx = Math.max(0, cmdkActiveIdx - 1);
        updateActiveCmdk(visible);
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        cmdkActiveIdx = 0;
        updateActiveCmdk(visible);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        cmdkActiveIdx = Math.max(0, visible.length - 1);
        updateActiveCmdk(visible);
        return;
      }
      if (e.key === 'PageDown') {
        e.preventDefault();
        cmdkActiveIdx = Math.min(visible.length - 1, cmdkActiveIdx + 5);
        updateActiveCmdk(visible);
        return;
      }
      if (e.key === 'PageUp') {
        e.preventDefault();
        cmdkActiveIdx = Math.max(0, cmdkActiveIdx - 5);
        updateActiveCmdk(visible);
        return;
      }
      if (e.key === 'Enter' && visible[cmdkActiveIdx]) {
        e.preventDefault();
        setModalChordArmed(false);
        if (e.ctrlKey || e.metaKey) {
          const itemObj = visible[cmdkActiveIdx];
          itemObj.click();
        } else {
          visible[cmdkActiveIdx].click();
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (modalGActive) {
          setModalChordArmed(false);
          if (input.value.toLowerCase() === 'g') {
            input.value = '';
            renderCmdkList('');
          }
          return;
        }
        closeCmdk();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (modalGActive) {
          if (G_CHORD_ROUTES[key]) {
            e.preventDefault();
            const dest = G_CHORD_ROUTES[key];
            input.value = '';
            setModalChordArmed(false);
            closeCmdk();
            location.href = dest;
            return;
          }
          if (e.key === 'Backspace') {
            setModalChordArmed(false);
            return;
          }
          if (key !== 'g') {
            setModalChordArmed(false);
          }
        } else if (key === 'g' && input.value.trim() === '') {
          setModalChordArmed(true);
        }
      }
    });
  }

  function updateActiveCmdk(items) {
    items.forEach((el, i) => {
      el.classList.toggle('active', i === cmdkActiveIdx);
      if (i === cmdkActiveIdx) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function renderCmdkList(query = '') {
    const list = document.getElementById('nora-cmdk-list');
    if (!list) return;
    const q = query.trim().toLowerCase();
    const allItems = getCmdItems();
    const filtered = allItems.filter(item =>
      !q ||
      item.label.toLowerCase().includes(q) ||
      (item.desc && item.desc.toLowerCase().includes(q)) ||
      item.group.toLowerCase().includes(q) ||
      (item.hint && item.hint.toLowerCase().includes(q)) ||
      (item.chord && item.chord.toLowerCase().includes(q)) ||
      (item.keywords && item.keywords.toLowerCase().includes(q))
    );
    if (!filtered.length) {
      list.innerHTML = '<div style="padding:24px;text-align:center;color:#62666d;font-size:0.85rem;">No matching destinations, games, APIs, or actions found.</div>';
      return;
    }
    const groups = {};
    filtered.forEach(it => {
      groups[it.group] = groups[it.group] || [];
      groups[it.group].push(it);
    });
    list.innerHTML = '';
    let globalIdx = 0;
    Object.entries(groups).forEach(([groupName, entries]) => {
      const gLabel = document.createElement('div');
      gLabel.className = 'nora-cmdk-group-label';
      gLabel.textContent = groupName;
      list.appendChild(gLabel);
      entries.forEach((item) => {
        const idx = globalIdx++;
        const row = document.createElement('div');
        row.className = 'nora-cmdk-item' + (idx === cmdkActiveIdx ? ' active' : '');
        const svgHtml = CMD_SVG_ICONS[item.iconKey] || CMD_SVG_ICONS.nora;
        const badgeHtml = item.badge
          ? `<span class="nora-cmdk-item-badge${item.badgeOn ? ' on' : ''}">${item.badge}</span>`
          : '';
        row.innerHTML = `
          <div class="nora-cmdk-item-left">
            <div class="nora-cmdk-icon" aria-hidden="true">${svgHtml}</div>
            <div class="nora-cmdk-item-info">
              <div class="nora-cmdk-item-title-row">
                <span class="nora-cmdk-item-title">${item.label}</span>
                ${badgeHtml}
              </div>
              <div class="nora-cmdk-item-desc">${item.desc || ''}</div>
            </div>
          </div>
          <div class="nora-cmdk-item-right">
            <span class="linear-kbd">${item.hint}</span>
          </div>
        `;
        row.addEventListener('click', () => {
          closeCmdk();
          item.action();
        });
        list.appendChild(row);
      });
    });
  }

  window.openNoraCmdk = function () {
    ensureCmdkModal();
    const modal = document.getElementById('nora-cmdk-modal');
    const input = document.getElementById('nora-cmdk-input');
    modal.classList.add('open');
    setModalChordArmed(false);
    cmdkActiveIdx = 0;
    if (input) {
      input.value = '';
      renderCmdkList('');
      setTimeout(() => input.focus(), 20);
    }
  };

  function closeCmdk() {
    setModalChordArmed(false);
    const modal = document.getElementById('nora-cmdk-modal');
    if (modal) modal.classList.remove('open');
  }

  // Global keyboard shortcuts (⌘K / Ctrl+K, /, Escape, G+H/D/O/S/U/T/L/I/A/B/V)
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;
    const modal = document.getElementById('nora-cmdk-modal');
    const modalOpen = modal && modal.classList.contains('open');

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (modalOpen) closeCmdk();
      else window.openNoraCmdk();
      return;
    }

    if (e.key === 'Escape' && modalOpen && !isTyping) {
      e.preventDefault();
      closeCmdk();
      return;
    }

    if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === '/' && !modalOpen) {
      e.preventDefault();
      window.openNoraCmdk();
      return;
    }

    const now = Date.now();
    const key = e.key ? e.key.toLowerCase() : '';
    if (key === 'g') {
      lastGKeyTime = now;
      showGlobalChordHud(true);
      return;
    }
    if (now - lastGKeyTime < 1100) {
      lastGKeyTime = 0;
      showGlobalChordHud(false);
      if (G_CHORD_ROUTES[key]) {
        e.preventDefault();
        location.href = G_CHORD_ROUTES[key];
      }
    }
  });

  // 5. Shared Mobile Drawer Toggle
  window.toggleLinearMobileNav = function () {
    const drawer = document.getElementById('linear-mobile-drawer');
    if (drawer) drawer.classList.toggle('open');
  };

  // 6. Founder Easter Egg (5x Clicks on Brand Logo -> Linear Vault Modal)
  function initLogoEasterEgg() {
    let clicks = 0;
    let timer = null;
    document.querySelectorAll('.linear-brand img, .brand img').forEach((logoImg) => {
      logoImg.style.cursor = 'pointer';
      logoImg.addEventListener('click', (e) => {
        clicks++;
        clearTimeout(timer);
        if (clicks >= 2) e.preventDefault();
        if (clicks >= 5) {
          e.preventDefault();
          clicks = 0;
          window.noraToast('Nora Studio Vault Unlocked — Zero-Access Verified.', 'success');
          const vault = document.getElementById('nora-secret-vault-modal');
          if (vault) vault.style.display = 'flex';
        } else {
          timer = setTimeout(() => { clicks = 0; }, 1600);
        }
      });
    });
  }

  // 7. Konami & Christmas Web Easter Egg (↑ ↑ ↓ ↓ ← → ← → B A)
  function initKonamiEasterEgg() {
    const seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let idx = 0;
    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === seq[idx]) {
        idx++;
        if (idx === seq.length) {
          idx = 0;
          try { localStorage.setItem('nora_obsidian_seeker_discovered', new Date().toISOString()); } catch (_) {}
          window.noraToast('Obsidian Seeker unlocked — run /secret in Discord to equip your /mycard title!', 'success');
          const badge = document.createElement('div');
          badge.id = 'nora-konami-banner';
          badge.style.cssText = 'position:fixed;top:76px;right:20px;z-index:99999;background:#0f1014;border:1px solid rgba(94,106,210,0.45);border-radius:12px;padding:12px 16px;color:#f7f8f8;font-size:13px;box-shadow:0 16px 40px rgba(0,0,0,0.65);max-width:320px;';
          badge.innerHTML = '<div style="font-weight:700;color:#fff;margin-bottom:4px;">Secret Sequence Verified</div><div style="color:#a1a7b3;line-height:1.45;">Obsidian Seeker &amp; Winter Vanguard titles can be equipped anytime via <code style="color:#fff;">/secret</code>, <code style="color:#fff;">/christmas</code>, and <code style="color:#fff;">/mycard</code>.</div>';
          const prev = document.getElementById('nora-konami-banner');
          if (prev) prev.remove();
          document.body.appendChild(badge);
          setTimeout(() => badge.remove(), 6500);
        }
      } else {
        idx = key === seq[0] ? 1 : 0;
      }
    });
  }

  function initSkyAuraBackdrop() {
    if (!document.body) return;
    if (!document.querySelector('.linear-horizon')) {
      const h = document.createElement('div');
      h.className = 'linear-horizon';
      h.setAttribute('aria-hidden', 'true');
      document.body.prepend(h);
    }
    if (!document.querySelector('.nora-sky-aura')) {
      const aura = document.createElement('div');
      aura.className = 'nora-sky-aura';
      aura.setAttribute('aria-hidden', 'true');
      aura.innerHTML = '<div class="nora-sky-orb nora-sky-orb-1"></div><div class="nora-sky-orb nora-sky-orb-2"></div><div class="nora-sky-orb nora-sky-orb-3"></div>';
      document.body.prepend(aura);
    }
  }

  // 8. Universal Tester Stage Pop-Up & Pre-Logout Copy-Notes Confirmation
  const TESTER_STAGE_ALLOWED_IDS = new Set([
    '1214048435632603137',
    '930089787052916797',
    '1367049859114205234'
  ]);
  const TESTER_NOTES_STORAGE_KEY = 'nora_tester_stage_notes';
  const TESTER_MIN_STORAGE_KEY = 'nora_tester_stage_minimized';
  let testerStageSyncTimer = null;

  function getTesterStageApiBase() {
    if (typeof window.getApiBaseUrl === 'function') return window.getApiBaseUrl();
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1') {
      return window.location.origin;
    }
    return window.__NORA_API_BASE_URL__ || 'https://api.vaztinix.dev';
  }

  function getTesterStageSession() {
    try {
      const token = localStorage.getItem('nora_tester_bypass_token');
      const rawUser = localStorage.getItem('nora_tester_user');
      if (!token || !rawUser) return null;
      const user = JSON.parse(rawUser);
      if (!user || !user.id || !TESTER_STAGE_ALLOWED_IDS.has(String(user.id))) return null;
      return { token, user };
    } catch (_) {
      return null;
    }
  }

  function ensureTesterStageStyles() {
    if (document.getElementById('nora-tester-stage-styles')) return;
    const style = document.createElement('style');
    style.id = 'nora-tester-stage-styles';
    style.textContent = `
      #nora-tester-stage,
      #nora-tester-login-popup {
        position: fixed;
        left: 18px;
        bottom: 18px;
        width: 340px;
        max-width: calc(100vw - 24px);
        background: rgba(15, 16, 20, 0.96);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 14px;
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(56, 189, 248, 0.1);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        color: #f7f8f8;
        font-family: 'Inter', 'Plus Jakarta Sans', system-ui, sans-serif;
        overflow: hidden;
      }
      #nora-tester-stage { z-index: 2147483645; width: 360px; }
      #nora-tester-login-popup { z-index: 2147483647; border-color: rgba(56, 189, 248, 0.28); }
      #nora-tester-stage.minimized,
      #nora-tester-login-popup.minimized { width: auto; min-width: 210px; }
      .nora-ts-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        background: rgba(255, 255, 255, 0.03);
        border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      }
      #nora-tester-stage.minimized .nora-ts-header,
      #nora-tester-login-popup.minimized .nora-ts-header { border-bottom: none; }
      .nora-ts-brand {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        cursor: pointer;
      }
      .nora-ts-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #34d399;
        box-shadow: 0 0 8px rgba(52, 211, 153, 0.7);
        flex-shrink: 0;
      }
      .nora-ts-dot.login {
        background: #38bdf8;
        box-shadow: 0 0 8px rgba(56, 189, 248, 0.75);
      }
      .nora-ts-title {
        font-size: 0.8rem;
        font-weight: 700;
        color: #f7f8f8;
        white-space: nowrap;
      }
      .nora-ts-user-pill {
        font-size: 0.7rem;
        font-weight: 600;
        color: #7dd3fc;
        background: rgba(56, 189, 248, 0.1);
        border: 1px solid rgba(56, 189, 248, 0.25);
        padding: 2px 7px;
        border-radius: 999px;
        max-width: 115px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .nora-ts-hdr-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
      .nora-ts-icon-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #cbd5e1;
        border-radius: 7px;
        padding: 4px 8px;
        font-size: 0.72rem;
        font-weight: 600;
        cursor: pointer;
      }
      .nora-ts-icon-btn:hover { background: rgba(255, 255, 255, 0.11); color: #ffffff; }
      .nora-ts-icon-btn.danger {
        color: #fda4af;
        border-color: rgba(244, 63, 94, 0.28);
        background: rgba(244, 63, 94, 0.08);
      }
      .nora-ts-icon-btn.danger:hover { background: rgba(244, 63, 94, 0.18); }
      .nora-ts-discord-btn {
        width: 100%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 9px 14px;
        border-radius: 9px;
        background: #5865f2;
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.16);
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.16s ease, transform 0.16s ease;
      }
      .nora-ts-discord-btn:hover { background: #4752c4; transform: translateY(-1px); }
      .nora-ts-body { padding: 12px; }
      #nora-tester-stage.minimized .nora-ts-body,
      #nora-tester-login-popup.minimized .nora-ts-body { display: none; }
      .nora-ts-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 0.72rem;
        color: #8a8f98;
        margin-bottom: 8px;
      }
      #nora-tester-notes-input {
        width: 100%;
        min-height: 118px;
        max-height: 220px;
        resize: vertical;
        background: #08090a;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 9px;
        padding: 9px 11px;
        color: #f7f8f8;
        font-size: 0.8rem;
        line-height: 1.5;
        outline: none;
        box-sizing: border-box;
        font-family: inherit;
      }
      #nora-tester-notes-input:focus { border-color: rgba(56, 189, 248, 0.5); }
      .nora-ts-owner-box {
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .nora-ts-owner-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 0.74rem;
        font-weight: 600;
        color: #e2e8f0;
      }
      .nora-ts-owner-input,
      .nora-ts-owner-textarea {
        width: 100%;
        box-sizing: border-box;
        background: rgba(8, 10, 14, 0.9);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        color: #f7f8f8;
        font-family: inherit;
        font-size: 0.78rem;
        padding: 7px 10px;
        outline: none;
      }
      .nora-ts-owner-textarea {
        min-height: 68px;
        resize: vertical;
        line-height: 1.45;
      }
      .nora-ts-owner-input:focus,
      .nora-ts-owner-textarea:focus {
        border-color: rgba(94, 106, 210, 0.65);
      }
      .nora-ts-owner-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .nora-ts-send-btn {
        padding: 6px 12px;
        border-radius: 7px;
        border: 1px solid rgba(94, 106, 210, 0.5);
        background: #5865f2;
        color: #ffffff;
        font-size: 0.74rem;
        font-weight: 600;
        cursor: pointer;
      }
      .nora-ts-send-btn:hover:not(:disabled) { background: #4752c4; }
      .nora-ts-send-btn:disabled { opacity: 0.55; cursor: not-allowed; }
      #nora-ts-owner-status {
        font-size: 0.71rem;
        color: #8a8f98;
      }
      .nora-ts-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 9px;
      }
      #nora-tester-logout-modal {
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: rgba(4, 5, 8, 0.84);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
      }
      .nora-ts-modal-card {
        width: 100%;
        max-width: 470px;
        background: #0f1014;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 16px;
        padding: 22px;
        color: #f7f8f8;
        box-shadow: 0 28px 68px rgba(0, 0, 0, 0.8);
      }
      #nora-tester-logout-preview {
        width: 100%;
        min-height: 120px;
        max-height: 220px;
        background: #08090a;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 9px;
        padding: 10px 12px;
        color: #e2e8f0;
        font-size: 0.8rem;
        line-height: 1.5;
        resize: vertical;
        box-sizing: border-box;
        margin: 12px 0 14px;
        font-family: inherit;
      }
      .nora-ts-modal-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: flex-end;
      }
      .nora-ts-btn-primary {
        background: #ffffff;
        color: #08090a;
        border: 1px solid #ffffff;
        border-radius: 8px;
        padding: 8px 14px;
        font-size: 0.8rem;
        font-weight: 700;
        cursor: pointer;
      }
      .nora-ts-btn-primary:hover { background: #e2e8f0; }
      @media (max-width: 540px) {
        #nora-tester-stage,
        #nora-tester-login-popup { left: 12px; right: 12px; bottom: 12px; width: auto; }
        #nora-tester-stage.minimized,
        #nora-tester-login-popup.minimized { left: 12px; right: auto; }
      }
    `;
    document.head.appendChild(style);
  }

  async function copyTextWithFallback(text) {
    const val = String(text || '');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(val);
        return true;
      } catch (_) {}
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (_) {
      return false;
    }
  }

  function getCurrentTesterNotes() {
    const input = document.getElementById('nora-tester-notes-input');
    if (input) return input.value;
    try { return localStorage.getItem(TESTER_NOTES_STORAGE_KEY) || ''; } catch (_) { return ''; }
  }

  async function syncTesterNotesRemote(notes, statusEl) {
    const session = getTesterStageSession();
    if (!session) return;
    if (statusEl) statusEl.textContent = 'Saving...';
    try {
      const res = await fetch(getTesterStageApiBase() + '/api/tester-portal/notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + session.token
        },
        body: JSON.stringify({ notes: String(notes || '') })
      });
      if (res.ok) {
        if (statusEl) statusEl.textContent = 'Synced to account';
      } else if (statusEl) {
        statusEl.textContent = 'Saved locally';
      }
    } catch (_) {
      if (statusEl) statusEl.textContent = 'Saved locally';
    }
  }

  async function performTesterLogout() {
    const session = getTesterStageSession();
    const notes = getCurrentTesterNotes();
    try { localStorage.setItem(TESTER_NOTES_STORAGE_KEY, notes); } catch (_) {}

    if (session) {
      try {
        await fetch(getTesterStageApiBase() + '/api/tester-portal/notes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + session.token
          },
          body: JSON.stringify({ notes })
        }).catch(() => {});
      } catch (_) {}

      try {
        await fetch(getTesterStageApiBase() + '/api/auth/logout', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + session.token }
        }).catch(() => {});
      } catch (_) {}
    }

    ['nora_tester_bypass_token', 'nora_tester_user', 'discord_token', 'discord_token_val', 'discord_token_time', 'nora_discord_token', 'nora_auth_token', 'nora_session_expires_at'].forEach((k) => {
      try { localStorage.removeItem(k); } catch (_) {}
      try { sessionStorage.removeItem(k); } catch (_) {}
    });

    const stage = document.getElementById('nora-tester-stage');
    if (stage) stage.remove();
    const modal = document.getElementById('nora-tester-logout-modal');
    if (modal) modal.remove();

    window.noraToast('Logged out of Tester Stage. Site hiatus lock restored.', 'info');
    if ((window.location.pathname || '').toLowerCase().startsWith('/tester')) {
      window.location.href = '/tester';
      return;
    }
    if (typeof window.noraReEvaluateLockout === 'function') {
      await window.noraReEvaluateLockout();
    }
    window.initNoraTesterLoginPopup();
  }

  window.startNoraTesterLoginFromCorner = function () {
    try {
      const curr = (window.location.pathname || '/') + (window.location.search || '');
      if (curr && curr.startsWith('/') && !curr.startsWith('//') && !curr.toLowerCase().startsWith('/tester')) {
        sessionStorage.setItem('nora_tester_return_to', curr);
      }
    } catch (_) {}
    const clientId = window.__NORA_CLIENT_ID__ || '1375943730951098549';
    const host = window.location.hostname;
    const baseOrigin = (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1')
      ? window.location.origin
      : 'https://vaztinix.dev';
    const redirectUri = encodeURIComponent(baseOrigin + '/dashboard');
    window.location.href = `https://discord.com/oauth2/authorize?client_id=${clientId}&response_type=token&redirect_uri=${redirectUri}&scope=identify+guilds&state=nora_tester_portal&prompt=consent`;
  };

  window.initNoraTesterLoginPopup = function () {
    if (!document.body) return;
    const p = (window.location.pathname || '/').toLowerCase();
    if (p === '/tester' || p === '/tester.html' || p === '/tester-portal' || p === '/tester-portal.html') {
      document.getElementById('nora-tester-login-popup')?.remove();
      return;
    }
    if (getTesterStageSession()) {
      document.getElementById('nora-tester-login-popup')?.remove();
      return;
    }
    ensureTesterStageStyles();
    if (document.getElementById('nora-tester-login-popup')) return;

    let isMin = false;
    try {
      const lockoutActive = Boolean(document.getElementById('nora-lockout-overlay'));
      isMin = !lockoutActive && localStorage.getItem('nora_tester_login_minimized') === '1';
    } catch (_) {}

    const box = document.createElement('aside');
    box.id = 'nora-tester-login-popup';
    box.setAttribute('aria-label', 'Tester Login');
    if (isMin) box.classList.add('minimized');
    box.innerHTML = `
      <div class="nora-ts-header">
        <div class="nora-ts-brand" id="nora-tl-brand-toggle">
          <span class="nora-ts-dot login"></span>
          <span class="nora-ts-title">Tester Login</span>
        </div>
        <div class="nora-ts-hdr-actions">
          <button type="button" id="nora-tl-toggle-btn" class="nora-ts-icon-btn">${isMin ? 'Login' : '—'}</button>
        </div>
      </div>
      <div class="nora-ts-body">
        <div class="nora-ts-meta" style="margin-bottom:10px;">
          <span>Authorized Testers Only</span>
          <a href="/tester" style="color:#7dd3fc;text-decoration:none;font-weight:600;">Portal &rarr;</a>
        </div>
        <p style="margin:0 0 10px;font-size:0.78rem;color:#9aa1ad;line-height:1.45;">
          Sign in with an approved Discord tester account to bypass the hiatus notice and open Tester Stage.
        </p>
        <button type="button" id="nora-tl-discord-btn" class="nora-ts-discord-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>
          <span>Sign in with Discord</span>
        </button>
      </div>
    `;
    document.body.appendChild(box);

    const togglePopup = () => {
      const nextMin = !box.classList.contains('minimized');
      box.classList.toggle('minimized', nextMin);
      const btn = document.getElementById('nora-tl-toggle-btn');
      if (btn) btn.textContent = nextMin ? 'Login' : '—';
      try { localStorage.setItem('nora_tester_login_minimized', nextMin ? '1' : '0'); } catch (_) {}
    };
    document.getElementById('nora-tl-toggle-btn')?.addEventListener('click', togglePopup);
    document.getElementById('nora-tl-brand-toggle')?.addEventListener('click', () => {
      if (box.classList.contains('minimized')) togglePopup();
    });
    document.getElementById('nora-tl-discord-btn')?.addEventListener('click', () => window.startNoraTesterLoginFromCorner());
  };

  window.requestTesterStageLogout = function () {
    const existing = document.getElementById('nora-tester-logout-modal');
    if (existing) existing.remove();
    ensureTesterStageStyles();

    const currentNotes = getCurrentTesterNotes();
    const modal = document.createElement('div');
    modal.id = 'nora-tester-logout-modal';
    modal.innerHTML = `
      <div class="nora-ts-modal-card" role="dialog" aria-modal="true" aria-labelledby="nora-ts-logout-title">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <h3 id="nora-ts-logout-title" style="margin:0;font-size:1.05rem;font-weight:700;color:#f7f8f8;">Copy Your Tester Notes Before Logging Out</h3>
          <button type="button" id="nora-ts-modal-close" class="nora-ts-icon-btn" aria-label="Close">✕</button>
        </div>
        <p style="margin:8px 0 0;font-size:0.82rem;color:#8a8f98;line-height:1.55;">
          Review and copy your Tester Stage notes before ending your session. Logging out re-enables the temporary hiatus notice on non-local hosts.
        </p>
        <textarea id="nora-tester-logout-preview" readonly placeholder="No tester notes written yet."></textarea>
        <div class="nora-ts-modal-actions">
          <button type="button" id="nora-ts-logout-cancel" class="nora-ts-icon-btn">Cancel</button>
          <button type="button" id="nora-ts-logout-copy-only" class="nora-ts-icon-btn">Copy Notes</button>
          <button type="button" id="nora-ts-logout-skip" class="nora-ts-icon-btn danger">Log Out Without Copying</button>
          <button type="button" id="nora-ts-logout-copy-go" class="nora-ts-btn-primary">Copy Notes &amp; Log Out</button>
        </div>
      </div>
    `;

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
    document.body.appendChild(modal);

    const preview = document.getElementById('nora-tester-logout-preview');
    if (preview) preview.value = currentNotes;

    document.getElementById('nora-ts-modal-close')?.addEventListener('click', () => modal.remove());
    document.getElementById('nora-ts-logout-cancel')?.addEventListener('click', () => modal.remove());
    document.getElementById('nora-ts-logout-copy-only')?.addEventListener('click', async () => {
      const ok = await copyTextWithFallback(preview ? preview.value : currentNotes);
      window.noraToast(ok ? 'Tester notes copied to clipboard!' : 'Clipboard unavailable — copy manually from box.', ok ? 'success' : 'warn');
    });
    document.getElementById('nora-ts-logout-skip')?.addEventListener('click', () => performTesterLogout());
    document.getElementById('nora-ts-logout-copy-go')?.addEventListener('click', async () => {
      const ok = await copyTextWithFallback(preview ? preview.value : currentNotes);
      if (ok) window.noraToast('Notes copied cleanly! Logging out...', 'success');
      await performTesterLogout();
    });
  };

  window.openNoraTesterStage = function (initialTab) {
    if (!document.getElementById('nora-tester-stage')) {
      window.initNoraTesterStage();
    }
    const stage = document.getElementById('nora-tester-stage');
    if (stage) {
      stage.classList.remove('minimized');
      try { localStorage.setItem(TESTER_MIN_STORAGE_KEY, '0'); } catch (_) {}
      const btn = document.getElementById('nora-ts-toggle-btn');
      if (btn) btn.textContent = 'Minimize';
      if (initialTab === 'stress' || initialTab === 'notes') {
        const tabBtn = stage.querySelector(`.nora-ts-tab[data-ts-tab="${initialTab}"]`);
        if (tabBtn) tabBtn.click();
      }
    }
  };

  window.initNoraTesterStage = async function () {
    if (!document.body) return;
    const session = getTesterStageSession();
    if (!session) {
      document.getElementById('nora-tester-stage')?.remove();
      window.initNoraTesterLoginPopup();
      return;
    }
    document.getElementById('nora-tester-login-popup')?.remove();
    ensureTesterStageStyles();

    if (!document.getElementById('nora-tester-stage')) {
      const stage = document.createElement('section');
      stage.id = 'nora-tester-stage';
      stage.setAttribute('aria-label', 'Universal Tester Stage');
      let isMin = false;
      try { isMin = localStorage.getItem(TESTER_MIN_STORAGE_KEY) === '1'; } catch (_) {}
      if (isMin) stage.classList.add('minimized');

      const displayHandle = '@' + String(session.user.username || session.user.global_name || session.user.id);
      stage.innerHTML = `
        <div class="nora-ts-header">
          <div class="nora-ts-brand" id="nora-ts-brand-toggle">
            <span class="nora-ts-dot"></span>
            <span class="nora-ts-title">Tester Stage</span>
            <span class="nora-ts-user-pill" data-no-translate="true"></span>
          </div>
          <div class="nora-ts-hdr-actions">
            <button type="button" id="nora-ts-toggle-btn" class="nora-ts-icon-btn">${isMin ? 'Notes' : 'Minimize'}</button>
            <button type="button" id="nora-ts-header-logout" class="nora-ts-icon-btn danger">Log Out</button>
          </div>
        </div>
        <div class="nora-ts-body">
          <div class="nora-ts-meta">
            <span>Tester Access Active</span>
            <span id="nora-ts-sync-status">Saved locally</span>
          </div>
          <div class="nora-ts-tabs" role="tablist">
            <button type="button" class="nora-ts-tab active" data-ts-tab="notes">Notes &amp; Owner</button>
            <button type="button" class="nora-ts-tab" data-ts-tab="stress">Stress Test Lab</button>
          </div>
          <div id="nora-ts-panel-notes">
            <textarea id="nora-tester-notes-input" placeholder="Write personal testing scratchpad notes across any page..."></textarea>
            <div class="nora-ts-owner-box" aria-label="Send Note to Owner">
              <div class="nora-ts-owner-head">
                <span>Send Note to Owner</span>
                <button type="button" id="nora-ts-use-scratchpad" class="nora-ts-icon-btn" title="Copy scratchpad into owner note">Use Scratchpad</button>
              </div>
              <input type="text" id="nora-ts-owner-subject" class="nora-ts-owner-input" maxlength="100" placeholder="Subject (optional, e.g. Bug, UI feedback)">
              <textarea id="nora-ts-owner-msg" class="nora-ts-owner-textarea" maxlength="1800" placeholder="Write a note to send directly to the owner (Demi / LunarzLynz)..."></textarea>
              <div class="nora-ts-owner-actions">
                <span id="nora-ts-owner-status">Direct to Owner (1214048435632603137)</span>
                <button type="button" id="nora-ts-owner-send-btn" class="nora-ts-send-btn">Send to Owner</button>
              </div>
            </div>
          </div>
          <div id="nora-ts-panel-stress" style="display:none;">
            <div class="nora-ts-stress-grid">
              <div class="nora-ts-metric"><span>Live FPS</span><strong id="nora-ts-fps">--</strong></div>
              <div class="nora-ts-metric"><span>DOM Nodes</span><strong id="nora-ts-dom">--</strong></div>
              <div class="nora-ts-metric"><span>API Avg / P95</span><strong id="nora-ts-lat">--</strong></div>
              <div class="nora-ts-metric"><span>OK / 429 / Err</span><strong id="nora-ts-counts">--</strong></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 64px 64px;gap:6px;margin-bottom:8px;">
              <select id="nora-ts-stress-ep" class="nora-ts-owner-input" style="padding:5px 7px;">
                <option value="/api/health">/api/health</option>
                <option value="/api/public/stats">/api/public/stats</option>
                <option value="/api/public/commands">/api/public/commands</option>
                <option value="/api/public/fun">/api/public/fun</option>
                <option value="/api/games/leaderboard">/api/games/leaderboard</option>
              </select>
              <input id="nora-ts-stress-n" type="number" min="3" max="25" value="10" title="Total Requests" class="nora-ts-owner-input" style="padding:5px 7px;">
              <input id="nora-ts-stress-c" type="number" min="1" max="8" value="3" title="Concurrency" class="nora-ts-owner-input" style="padding:5px 7px;">
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
              <button type="button" id="nora-ts-run-burst" class="nora-ts-send-btn" style="flex:1;">Run API Burst</button>
              <button type="button" id="nora-ts-run-i18n" class="nora-ts-icon-btn">i18n Bench</button>
              <button type="button" id="nora-ts-clear-cache" class="nora-ts-icon-btn">Clear Cache</button>
            </div>
            <pre id="nora-ts-stress-log" class="nora-ts-stress-log">Ready. Pick an endpoint + requests/concurrency and run a stress test.</pre>
            <div style="display:flex;gap:6px;margin-top:8px;">
              <button type="button" id="nora-ts-copy-diag" class="nora-ts-icon-btn" style="flex:1;">Copy Snapshot</button>
              <button type="button" id="nora-ts-send-stress" class="nora-ts-send-btn" style="flex:1;">Send Report to Owner</button>
            </div>
          </div>
          <div class="nora-ts-footer">
            <div style="display:flex;gap:6px;">
              <button type="button" id="nora-ts-copy-btn" class="nora-ts-icon-btn">Copy Notes</button>
              <a href="/tester" class="nora-ts-icon-btn" style="text-decoration:none;display:inline-flex;align-items:center;">Portal</a>
            </div>
            <button type="button" id="nora-ts-logout-btn" class="nora-ts-icon-btn danger">Log Out</button>
          </div>
        </div>
      `;

      document.body.appendChild(stage);
      const pill = stage.querySelector('.nora-ts-user-pill');
      if (pill) pill.textContent = displayHandle;

      const textarea = document.getElementById('nora-tester-notes-input');
      const statusEl = document.getElementById('nora-ts-sync-status');
      try {
        textarea.value = localStorage.getItem(TESTER_NOTES_STORAGE_KEY) || '';
      } catch (_) {}

      textarea?.addEventListener('input', () => {
        try { localStorage.setItem(TESTER_NOTES_STORAGE_KEY, textarea.value); } catch (_) {}
        if (statusEl) statusEl.textContent = 'Unsaved...';
        clearTimeout(testerStageSyncTimer);
        testerStageSyncTimer = setTimeout(() => syncTesterNotesRemote(textarea.value, statusEl), 800);
      });

      const toggleStage = () => {
        const nextMin = !stage.classList.contains('minimized');
        stage.classList.toggle('minimized', nextMin);
        const btn = document.getElementById('nora-ts-toggle-btn');
        if (btn) btn.textContent = nextMin ? 'Notes' : 'Minimize';
        try { localStorage.setItem(TESTER_MIN_STORAGE_KEY, nextMin ? '1' : '0'); } catch (_) {}
      };
      document.getElementById('nora-ts-toggle-btn')?.addEventListener('click', toggleStage);
      document.getElementById('nora-ts-brand-toggle')?.addEventListener('click', () => {
        if (stage.classList.contains('minimized')) toggleStage();
      });
      document.getElementById('nora-ts-copy-btn')?.addEventListener('click', async () => {
        const ok = await copyTextWithFallback(getCurrentTesterNotes());
        window.noraToast(ok ? 'Tester notes copied to clipboard!' : 'Failed to copy notes.', ok ? 'success' : 'warn');
      });
      document.getElementById('nora-ts-use-scratchpad')?.addEventListener('click', () => {
        const ownerMsgEl = document.getElementById('nora-ts-owner-msg');
        const scratch = getCurrentTesterNotes().trim();
        if (!scratch) {
          window.noraToast('Your scratchpad is currently empty.', 'info');
          return;
        }
        if (ownerMsgEl) {
          ownerMsgEl.value = scratch.slice(0, 1800);
          ownerMsgEl.focus();
        }
      });
      document.getElementById('nora-ts-owner-send-btn')?.addEventListener('click', async () => {
        const btn = document.getElementById('nora-ts-owner-send-btn');
        const subjEl = document.getElementById('nora-ts-owner-subject');
        const msgEl = document.getElementById('nora-ts-owner-msg');
        const stEl = document.getElementById('nora-ts-owner-status');
        const curSession = getTesterStageSession();
        if (!curSession || !curSession.token) {
          window.noraToast('Please sign in to Tester Stage first.', 'warn');
          return;
        }
        const message = (msgEl?.value || '').trim();
        const subject = (subjEl?.value || '').trim() || 'Tester Stage Note';
        if (!message) {
          if (stEl) stEl.textContent = 'Write a note first.';
          msgEl?.focus();
          return;
        }
        if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
        if (stEl) stEl.textContent = 'Delivering to owner...';
        try {
          const res = await fetch(getTesterStageApiBase() + '/api/tester-portal/send-owner-note', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ' + curSession.token
            },
            body: JSON.stringify({
              subject,
              message,
              pageUrl: window.location.href
            })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.success) {
            const errMsg = data.error || 'Failed to send note.';
            if (stEl) stEl.textContent = errMsg;
            window.noraToast(errMsg, 'warn');
          } else {
            if (subjEl) subjEl.value = '';
            if (msgEl) msgEl.value = '';
            const okText = data.dmDelivered
              ? `Sent (${data.noteId}) • DM delivered`
              : `Saved for Owner (${data.noteId})`;
            if (stEl) stEl.textContent = okText;
            window.noraToast('Note sent directly to the owner!', 'success');
          }
        } catch (_) {
          if (stEl) stEl.textContent = 'Network error — try again.';
          window.noraToast('Could not reach server to send note.', 'warn');
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = 'Send to Owner'; }
        }
      });
      document.getElementById('nora-ts-header-logout')?.addEventListener('click', () => window.requestTesterStageLogout());
      document.getElementById('nora-ts-logout-btn')?.addEventListener('click', () => window.requestTesterStageLogout());

      // Tester Stage Tabs & Stress Test Lab
      let lastStressSummary = '';
      let fpsRafId = null;
      let fpsFrames = 0;
      let fpsLastTs = performance.now();

      const startStressMeters = () => {
        if (fpsRafId) return;
        const tick = (now) => {
          fpsFrames++;
          if (now - fpsLastTs >= 600) {
            const fps = Math.round((fpsFrames * 1000) / (now - fpsLastTs));
            const fpsEl = document.getElementById('nora-ts-fps');
            const domEl = document.getElementById('nora-ts-dom');
            if (fpsEl) fpsEl.textContent = fps + ' fps';
            if (domEl) domEl.textContent = document.getElementsByTagName('*').length.toLocaleString();
            fpsFrames = 0;
            fpsLastTs = now;
          }
          const panel = document.getElementById('nora-ts-panel-stress');
          if (panel && panel.style.display !== 'none' && !stage.classList.contains('minimized')) {
            fpsRafId = requestAnimationFrame(tick);
          } else {
            fpsRafId = null;
          }
        };
        fpsRafId = requestAnimationFrame(tick);
      };

      stage.querySelectorAll('.nora-ts-tab').forEach(tabBtn => {
        tabBtn.addEventListener('click', () => {
          const target = tabBtn.getAttribute('data-ts-tab');
          stage.querySelectorAll('.nora-ts-tab').forEach(b => b.classList.toggle('active', b === tabBtn));
          const notesP = document.getElementById('nora-ts-panel-notes');
          const stressP = document.getElementById('nora-ts-panel-stress');
          if (notesP) notesP.style.display = target === 'notes' ? '' : 'none';
          if (stressP) stressP.style.display = target === 'stress' ? '' : 'none';
          if (target === 'stress') startStressMeters();
        });
      });

      document.getElementById('nora-ts-run-burst')?.addEventListener('click', async () => {
        const btn = document.getElementById('nora-ts-run-burst');
        const ep = document.getElementById('nora-ts-stress-ep')?.value || '/api/health';
        const total = Math.max(3, Math.min(25, parseInt(document.getElementById('nora-ts-stress-n')?.value || '10', 10)));
        const conc = Math.max(1, Math.min(8, parseInt(document.getElementById('nora-ts-stress-c')?.value || '3', 10)));
        const logEl = document.getElementById('nora-ts-stress-log');
        const latEl = document.getElementById('nora-ts-lat');
        const cntEl = document.getElementById('nora-ts-counts');
        if (btn) { btn.disabled = true; btn.textContent = 'Running...'; }
        if (logEl) logEl.textContent = `Running ${total} requests (${conc}x concurrency) against ${ep}...`;

        const times = [];
        let ok = 0, rl429 = 0, errs = 0;
        let cursor = 0;
        const base = getTesterStageApiBase();
        const tStart = performance.now();

        async function worker() {
          while (cursor < total) {
            const idx = cursor++;
            const t0 = performance.now();
            try {
              const r = await fetch(`${base}${ep}${ep.includes('?') ? '&' : '?'}st=${Date.now()}_${idx}`, { cache: 'no-store' });
              const dt = Math.round(performance.now() - t0);
              times.push(dt);
              if (r.status === 429) rl429++;
              else if (r.ok) ok++;
              else errs++;
            } catch (_) {
              times.push(Math.round(performance.now() - t0));
              errs++;
            }
          }
        }
        await Promise.all(Array.from({ length: conc }, () => worker()));
        const totalMs = Math.round(performance.now() - tStart);
        times.sort((a, b) => a - b);
        const min = times[0] || 0;
        const max = times[times.length - 1] || 0;
        const avg = Math.round(times.reduce((a, b) => a + b, 0) / Math.max(1, times.length));
        const p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))] || max;

        if (latEl) latEl.textContent = `${avg} / ${p95} ms`;
        if (cntEl) cntEl.textContent = `${ok} / ${rl429} / ${errs}`;
        lastStressSummary = `API Stress Test (${ep})\nTotal: ${total} reqs @ ${conc}x in ${totalMs}ms\nOK: ${ok} | 429: ${rl429} | Errors: ${errs}\nLatency: min ${min}ms | avg ${avg}ms | p95 ${p95}ms | max ${max}ms\nDOM Nodes: ${document.getElementsByTagName('*').length}`;
        if (logEl) logEl.textContent = lastStressSummary;
        if (btn) { btn.disabled = false; btn.textContent = 'Run API Burst'; }
      });

      document.getElementById('nora-ts-run-i18n')?.addEventListener('click', async () => {
        const logEl = document.getElementById('nora-ts-stress-log');
        if (typeof window.applyLanguageTranslations !== 'function') {
          if (logEl) logEl.textContent = 'Translation engine not loaded.';
          return;
        }
        const origLang = localStorage.getItem('nora_language') || 'en';
        const seq = ['es', 'ja', origLang];
        const lines = ['Running i18n Switch Benchmark...'];
        if (logEl) logEl.textContent = lines.join('\n');
        for (const l of seq) {
          const t0 = performance.now();
          await window.applyLanguageTranslations(l, { silent: true });
          const dt = Math.round(performance.now() - t0);
          lines.push(`Switch -> ${l.toUpperCase()}: ${dt} ms`);
          if (logEl) logEl.textContent = lines.join('\n');
        }
        lastStressSummary = lines.join('\n');
      });

      document.getElementById('nora-ts-clear-cache')?.addEventListener('click', async () => {
        try {
          if (typeof caches !== 'undefined') {
            const keys = await caches.keys();
            for (const k of keys) if (k.includes('nora-i18n')) await caches.delete(k);
          }
          Object.keys(localStorage).forEach(k => { if (k.startsWith('nora_ai_trans_')) localStorage.removeItem(k); });
          window.noraToast('Cleared i18n Cache API & runtime translation cache.', 'success');
        } catch (_) {}
      });

      document.getElementById('nora-ts-copy-diag')?.addEventListener('click', async () => {
        const snap = JSON.stringify({
          url: window.location.href,
          lang: localStorage.getItem('nora_language') || 'en',
          domNodes: document.getElementsByTagName('*').length,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          stress: lastStressSummary || null,
          timestamp: new Date().toISOString()
        }, null, 2);
        const ok = await copyTextWithFallback(snap);
        window.noraToast(ok ? 'Diagnostic snapshot copied!' : 'Copy failed.', ok ? 'success' : 'warn');
      });

      document.getElementById('nora-ts-send-stress')?.addEventListener('click', async () => {
        const curSession = getTesterStageSession();
        if (!curSession || !curSession.token) return;
        const report = lastStressSummary || `Page Diagnostics: ${document.getElementsByTagName('*').length} DOM nodes @ ${window.innerWidth}x${window.innerHeight}`;
        const res = await fetch(getTesterStageApiBase() + '/api/tester-portal/send-owner-note', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + curSession.token },
          body: JSON.stringify({ subject: 'Tester Stress Test Report', message: report, pageUrl: window.location.href })
        }).catch(() => null);
        const data = res ? await res.json().catch(() => ({})) : {};
        window.noraToast(data.success ? `Stress report sent to Owner (${data.noteId})!` : (data.error || 'Failed to send report.'), data.success ? 'success' : 'warn');
      });
    }

    // Background verify session & hydrate notes from backend
    try {
      const res = await fetch(getTesterStageApiBase() + '/api/tester-portal/verify', {
        headers: { 'Authorization': 'Bearer ' + session.token }
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 || res.status === 403 || data.allowed === false) {
        ['nora_tester_bypass_token', 'nora_tester_user'].forEach(k => { try { localStorage.removeItem(k); } catch (_) {} });
        document.getElementById('nora-tester-stage')?.remove();
        if (typeof window.noraReEvaluateLockout === 'function') window.noraReEvaluateLockout();
        window.initNoraTesterLoginPopup();
        return;
      }
      if (res.ok && data.allowed) {
        const notesRes = await fetch(getTesterStageApiBase() + '/api/tester-portal/notes', {
          headers: { 'Authorization': 'Bearer ' + session.token }
        });
        const notesData = await notesRes.json().catch(() => ({}));
        const textarea = document.getElementById('nora-tester-notes-input');
        const statusEl = document.getElementById('nora-ts-sync-status');
        if (notesRes.ok && notesData.success && textarea && !textarea.value && notesData.notes) {
          textarea.value = notesData.notes;
          try { localStorage.setItem(TESTER_NOTES_STORAGE_KEY, notesData.notes); } catch (_) {}
          if (statusEl) statusEl.textContent = 'Synced to account';
        }
      }
    } catch (_) {}
  };

  // 9. Global UI Glass Opacity (10-100), Blur (0-100), & Interactive Winter Mode (with ON/OFF Switch — Non-Santa Frost & Northern Starlight)
  function computeWinterLockUntilMs(nowMs = Date.now()) {
    const d = new Date(nowMs);
    let yr = d.getFullYear();
    const thisJan27 = new Date(yr, 0, 27, 23, 59, 59, 999).getTime();
    if (nowMs > thisJan27) yr += 1;
    return new Date(yr, 0, 27, 23, 59, 59, 999).getTime();
  }

  window.getNoraUiAppearance = function() {
    try {
      const raw = JSON.parse(localStorage.getItem('nora_ui_appearance_v1') || 'null');
      if (raw && typeof raw === 'object') {
        const opacity = Math.max(10, Math.min(100, parseInt(raw.opacity, 10) || 92));
        const blur = Math.max(0, Math.min(100, Number.isFinite(parseInt(raw.blur, 10)) ? parseInt(raw.blur, 10) : 16));
        return { opacity, blur, customized: Boolean(raw.customized) };
      }
    } catch (_) {}
    return { opacity: 92, blur: 16, customized: false };
  };

  window.applyNoraUiAppearance = function(opacityPct, blurPx, persist = false) {
    const op = Math.max(10, Math.min(100, parseInt(opacityPct, 10) || 92));
    const bl = Math.max(0, Math.min(100, Number.isFinite(parseInt(blurPx, 10)) ? parseInt(blurPx, 10) : 16));
    const root = document.documentElement;
    if (root && root.style) {
      const alpha = (op / 100).toFixed(2);
      root.style.setProperty('--nora-ui-opacity', alpha);
      root.style.setProperty('--nora-ui-blur', `${bl}px`);
      root.style.setProperty('--nora-glass-bg', `rgba(14, 16, 21, ${alpha})`);
      root.style.setProperty('--nora-glass-surface', `rgba(15, 16, 20, ${alpha})`);
      root.style.setProperty('--nora-glass-backdrop', `blur(${bl}px) saturate(${bl > 0 ? 150 : 100}%)`);
      root.classList.add('nora-has-glass-override');
    }
    if (persist) {
      try {
        localStorage.setItem('nora_ui_appearance_v1', JSON.stringify({ opacity: op, blur: bl, customized: true }));
      } catch (_) {}
    }
    return { opacity: op, blur: bl };
  };

  function getDefaultWinterPrefs() {
    return {
      enabled: false,
      intensity: 'gentle',
      aurora: true,
      garland: true,
      interactiveSparks: true,
      showFloatingPill: true,
      updatedAt: 0
    };
  }

  function getStoredWinterEventState() {
    try {
      const raw = JSON.parse(localStorage.getItem('nora_winter_event_mode_v1') || 'null');
      if (raw && typeof raw === 'object') {
        const merged = Object.assign(getDefaultWinterPrefs(), raw);
        if (merged.enabled) return merged;
      }
    } catch (_) {}
    return null;
  }

  window.getNoraWinterPrefs = function() {
    try {
      const raw = JSON.parse(localStorage.getItem('nora_winter_event_mode_v1') || 'null');
      if (raw && typeof raw === 'object') {
        return Object.assign(getDefaultWinterPrefs(), raw);
      }
    } catch (_) {}
    return getDefaultWinterPrefs();
  };

  function saveWinterPrefs(nextObj) {
    try {
      const prev = window.getNoraWinterPrefs();
      const merged = Object.assign(prev, nextObj || {}, { updatedAt: Date.now() });
      localStorage.setItem('nora_winter_event_mode_v1', JSON.stringify(merged));
      return merged;
    } catch (_) {
      return Object.assign(getDefaultWinterPrefs(), nextObj || {});
    }
  }

  window.spawnWinterFrostBurst = function(x, y, count = 10) {
    if (!document.body) return;
    const cx = Number.isFinite(x) ? x : (window.innerWidth / 2);
    const cy = Number.isFinite(y) ? y : (window.innerHeight / 2);
    const glyphs = ['❄', '✦', '✧', '✶', '❅'];
    const total = Math.max(4, Math.min(20, count));
    for (let i = 0; i < total; i++) {
      const el = document.createElement('span');
      el.className = 'nora-winter-frost-spark';
      const angle = (Math.PI * 2 * i) / total + (Math.random() * 0.4 - 0.2);
      const dist = 26 + Math.random() * 44;
      el.textContent = glyphs[i % glyphs.length];
      el.style.left = `${cx}px`;
      el.style.top = `${cy}px`;
      el.style.color = ['#bae6fd', '#e0f2fe', '#7dd3fc', '#a7f3d0'][i % 4];
      el.style.setProperty('--fx', `${Math.round(Math.cos(angle) * dist)}px`);
      el.style.setProperty('--fy', `${Math.round(Math.sin(angle) * dist)}px`);
      el.style.setProperty('--fr', `${Math.round((Math.random() - 0.5) * 180)}deg`);
      document.body.appendChild(el);
      setTimeout(() => { try { el.remove(); } catch (_) {} }, 760);
    }
  };

  let winterSnowRaf = null;
  let winterResizeHandler = null;
  let winterPointerHandler = null;
  let winterClickBurstHandler = null;
  let winterPointerWind = 0;

  function syncWinterFloatingPill(prefs) {
    const existing = document.getElementById('nora-winter-floating-pill');
    if (!prefs || !prefs.enabled || prefs.showFloatingPill === false || window.location.pathname.startsWith('/arcade') || window.location.pathname.startsWith('/games')) {
      if (existing) existing.remove();
      return;
    }
    let pill = existing;
    if (!pill && document.body) {
      pill = document.createElement('div');
      pill.id = 'nora-winter-floating-pill';
      pill.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:5px;">&#10052;&#65039; <span>Winter</span></span>
        <button type="button" id="nora-winter-pill-intensity" title="Switch snow intensity"></button>
        <button type="button" class="winter-off-btn" id="nora-winter-pill-off" title="Turn off Winter Mode">Off</button>
      `;
      document.body.appendChild(pill);
      const intBtn = pill.querySelector('#nora-winter-pill-intensity');
      const offBtn = pill.querySelector('#nora-winter-pill-off');
      if (intBtn) {
        intBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const cur = window.getNoraWinterPrefs();
          const nextMode = cur.intensity === 'blizzard' ? 'gentle' : 'blizzard';
          window.updateNoraWinterPrefs({ intensity: nextMode });
          const rect = intBtn.getBoundingClientRect();
          window.spawnWinterFrostBurst(rect.left + rect.width / 2, rect.top, 8);
        });
      }
      if (offBtn) {
        offBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          window.setNoraWinterMode(false, { persistRemote: true });
          if (typeof window.noraToast === 'function') {
            window.noraToast('Winter Mode turned off. You can re-enable it anytime in Settings or Ctrl+K.', 'info');
          }
        });
      }
    }
    const labelBtn = document.getElementById('nora-winter-pill-intensity');
    if (labelBtn) {
      labelBtn.textContent = prefs.intensity === 'blizzard' ? 'Blizzard' : 'Cozy Snow';
    }
  }

  function unmountWinterAnimations() {
    if (winterSnowRaf) {
      cancelAnimationFrame(winterSnowRaf);
      winterSnowRaf = null;
    }
    if (winterResizeHandler) {
      window.removeEventListener('resize', winterResizeHandler);
      winterResizeHandler = null;
    }
    if (winterPointerHandler) {
      window.removeEventListener('pointermove', winterPointerHandler);
      winterPointerHandler = null;
    }
    if (winterClickBurstHandler) {
      document.removeEventListener('click', winterClickBurstHandler);
      winterClickBurstHandler = null;
    }
    winterPointerWind = 0;
    if (document.documentElement) {
      document.documentElement.classList.remove('nora-winter-mode', 'nora-winter-no-aurora');
    }
    ['nora-winter-garland-bar', 'nora-winter-snow-canvas', 'nora-winter-floating-pill'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
  }

  function drawCrystalFlake(ctx, x, y, r, rot, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = Math.max(0.8, r * 0.22);
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  function mountWinterAnimations(customPrefs) {
    if (!document.body || !document.documentElement) return;
    const prefs = customPrefs || window.getNoraWinterPrefs();
    document.documentElement.classList.add('nora-winter-mode');
    document.documentElement.classList.toggle('nora-winter-no-aurora', prefs.aurora === false);

    // Clear previous elements when re-configuring density/garland
    if (winterSnowRaf) { cancelAnimationFrame(winterSnowRaf); winterSnowRaf = null; }
    const oldCanvas = document.getElementById('nora-winter-snow-canvas');
    if (oldCanvas) oldCanvas.remove();

    const oldGarland = document.getElementById('nora-winter-garland-bar');
    if (prefs.garland === false) {
      if (oldGarland) oldGarland.remove();
    } else if (!oldGarland) {
      const bar = document.createElement('div');
      bar.id = 'nora-winter-garland-bar';
      bar.setAttribute('aria-hidden', 'true');
      const bulbColors = ['#7dd3fc', '#bae6fd', '#34d399', '#e0f2fe', '#a5f3fc', '#c4b5fd'];
      const totalBulbs = 30;
      for (let i = 0; i < totalBulbs; i++) {
        const b = document.createElement('span');
        b.className = 'nora-winter-bulb';
        const col = bulbColors[i % bulbColors.length];
        b.style.background = col;
        b.style.boxShadow = `0 0 10px ${col}`;
        b.style.animationDelay = `${(i % 7) * 0.28}s`;
        bar.appendChild(b);
      }
      document.body.appendChild(bar);
    }

    syncWinterFloatingPill(prefs);

    if (!winterClickBurstHandler) {
      winterClickBurstHandler = (e) => {
        const cur = window.getNoraWinterPrefs();
        if (!cur.enabled || cur.interactiveSparks === false) return;
        if (e.target && e.target.closest('a, button, input, select, textarea, canvas, [role="button"]')) return;
        window.spawnWinterFrostBurst(e.clientX, e.clientY, 6);
      };
      document.addEventListener('click', winterClickBurstHandler);
    }

    const canvas = document.createElement('canvas');
    canvas.id = 'nora-winter-snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    const ctx = canvas.getContext && canvas.getContext('2d');
    if (ctx) {
      const isBlizzard = prefs.intensity === 'blizzard';
      const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      };
      resize();
      if (winterResizeHandler) window.removeEventListener('resize', winterResizeHandler);
      winterResizeHandler = resize;
      window.addEventListener('resize', winterResizeHandler, { passive: true });

      if (winterPointerHandler) window.removeEventListener('pointermove', winterPointerHandler);
      winterPointerHandler = (ev) => {
        const ratio = (ev.clientX / Math.max(1, window.innerWidth)) - 0.5;
        winterPointerWind = ratio * (isBlizzard ? 1.8 : 0.8);
      };
      window.addEventListener('pointermove', winterPointerHandler, { passive: true });

      const flakeCount = isBlizzard ? 118 : 64;
      const flakes = Array.from({ length: flakeCount }, (_, idx) => ({
        x: Math.random() * (window.innerWidth || 1280),
        y: Math.random() * (window.innerHeight || 720),
        r: isBlizzard ? (1.4 + Math.random() * 3.4) : (1.2 + Math.random() * 2.8),
        vy: isBlizzard ? (1.0 + Math.random() * 1.9) : (0.45 + Math.random() * 1.05),
        vx: (Math.random() - 0.5) * (isBlizzard ? 1.1 : 0.45),
        sway: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.025,
        crystal: idx % 5 === 0,
        alpha: 0.35 + Math.random() * 0.52
      }));

      const tick = () => {
        if (!document.documentElement.classList.contains('nora-winter-mode')) {
          winterSnowRaf = null;
          return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const f of flakes) {
          f.sway += isBlizzard ? 0.024 : 0.015;
          f.rot += f.vRot;
          f.x += f.vx + winterPointerWind + Math.sin(f.sway) * (isBlizzard ? 0.65 : 0.35);
          f.y += f.vy;
          if (f.y > canvas.height + 10) {
            f.y = -10;
            f.x = Math.random() * canvas.width;
          }
          if (f.x > canvas.width + 10) f.x = -10;
          if (f.x < -10) f.x = canvas.width + 10;
          if (f.crystal && f.r >= 2.1) {
            drawCrystalFlake(ctx, f.x, f.y, f.r * 1.45, f.rot, f.alpha);
          } else {
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(224, 242, 254, ${f.alpha})`;
            ctx.fill();
          }
        }
        winterSnowRaf = requestAnimationFrame(tick);
      };
      winterSnowRaf = requestAnimationFrame(tick);
    }
  }

  window.getNoraApiBase = function() {
    if (typeof window.getApiBaseUrl === 'function') return String(window.getApiBaseUrl() || '').replace(/\/$/, '');
    const h = ((window.location && window.location.hostname) || '').toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1' || h === 'api.vaztinix.dev') {
      return (window.location && window.location.origin) || '';
    }
    return (window.__NORA_API_BASE_URL__ || 'https://api.vaztinix.dev').replace(/\/$/, '');
  };

  async function persistWinterRemotePrefs(prefs) {
    try {
      const t = sessionStorage.getItem('discord_token') || localStorage.getItem('discord_token');
      if (!t) return;
      const apiBase = window.getNoraApiBase();
      await fetch(apiBase + '/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
        body: JSON.stringify({
          winterModeEnabled: Boolean(prefs.enabled),
          winterModePrefs: prefs
        })
      });
    } catch (_) {}
  }

  window.isNoraWinterModeActive = function() {
    return false;
  };

  window.isNoraWinterEventLocked = function() {
    return false;
  };

  window.getNoraWinterEventLockDate = function() {
    return 0;
  };

  window.mountWinterAnimations = function() {
    try { localStorage.removeItem('nora_winter_mode_prefs'); } catch (_) {}
    unmountWinterAnimations();
    return { enabled: false };
  };

  window.unmountWinterAnimations = unmountWinterAnimations;

  window.setNoraWinterMode = function() {
    try { localStorage.removeItem('nora_winter_mode_prefs'); } catch (_) {}
    unmountWinterAnimations();
    return { enabled: false };
  };

  window.toggleNoraWinterMode = function() {
    unmountWinterAnimations();
    return { enabled: false };
  };

  window.updateNoraWinterPrefs = function() {
    unmountWinterAnimations();
    return { enabled: false };
  };

  window.activateNoraWinterEventMode = function() {
    unmountWinterAnimations();
    return 0;
  };

  // Apply persisted glass appearance & winter mode immediately on boot
  try {
    const initialGlass = window.getNoraUiAppearance();
    if (initialGlass.customized) {
      window.applyNoraUiAppearance(initialGlass.opacity, initialGlass.blur, false);
    }
    if (localStorage.getItem('nora_motion_mode') === 'reduced' && document.documentElement) {
      document.documentElement.classList.add('nora-reduced-motion');
    }
  } catch (_) {}

  function mountHeaderWinterToggle() {
    const actionsEl = document.querySelector('.linear-header-actions');
    if (!actionsEl || document.getElementById('nora-header-winter-toggle')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'nora-header-winter-toggle';
    btn.className = 'linear-winter-header-btn';
    btn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="2" x2="12" y2="22"/><line x1="3.34" y1="7" x2="20.66" y2="17"/><line x1="20.66" y1="7" x2="3.34" y2="17"/><path d="m9.5 4.5 2.5 2.5 2.5-2.5"/><path d="m9.5 19.5 2.5-2.5 2.5 2.5"/><path d="m4.5 9.5 3.3 1-1 3.3"/><path d="m19.5 14.5-3.3-1 1-3.3"/></svg>';
    const syncBtnState = () => {
      const active = typeof window.isNoraWinterModeActive === 'function' && window.isNoraWinterModeActive();
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('title', active ? 'Winter Mode: ON (Click to turn OFF)' : 'Winter Mode: OFF (Click to turn ON)');
    };
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof window.toggleNoraWinterMode === 'function') window.toggleNoraWinterMode();
      syncBtnState();
    });
    window.addEventListener('nora:winterchange', syncBtnState);
    syncBtnState();
    const searchBtn = actionsEl.querySelector('.linear-cmdk-trigger');
    if (searchBtn) actionsEl.insertBefore(btn, searchBtn);
    else actionsEl.prepend(btn);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const ap = window.getNoraUiAppearance();
    if (ap.customized) window.applyNoraUiAppearance(ap.opacity, ap.blur, false);
    try { localStorage.removeItem('nora_winter_mode_prefs'); localStorage.removeItem('nora_winter_event_lock_until'); } catch (_) {}
    unmountWinterAnimations();
  initSkyAuraBackdrop();
  if (typeof window.applyDeviceSearchShortcuts === 'function') window.applyDeviceSearchShortcuts();
  window.addEventListener('resize', () => {
    if (typeof window.applyDeviceSearchShortcuts === 'function') window.applyDeviceSearchShortcuts();
  });
    initReveals();
    initSpotlights();
    initLogoEasterEgg();
    initKonamiEasterEgg();
    window.initNoraTesterStage();

    // Ensure hiatus lockout enforcement loads across all public pages unless on /tester
    if (!window.location.pathname.toLowerCase().startsWith('/tester') && !document.querySelector('script[src*="nora-lockout.js"]')) {
      const lockScript = document.createElement('script');
      lockScript.src = '/nora-lockout.js?v=nora-hiatus-2027';
      lockScript.async = true;
      document.head.appendChild(lockScript);
    }

    // Load global site localization engine automatically on all public pages & workspaces (fallback if not preloaded in <head>)
    if (typeof window.applyLanguageTranslations !== 'function' && !document.querySelector('script[src*="/translate.js"]')) {
      const trScript = document.createElement('script');
      trScript.src = '/translate.js?v=5.8';
      trScript.async = true;
      trScript.onload = () => {
        if (typeof window.noraInitGlobalI18n === 'function') window.noraInitGlobalI18n();
        if (typeof window.applyDeviceSearchShortcuts === 'function') window.applyDeviceSearchShortcuts();
      };
      document.head.appendChild(trScript);
    }
  });
})();

// Navbar Dropdown Click & Outside-Click Manager (data-nora-dropdown-init)
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.linear-nav-item').forEach(item => {
    const trigger = item.querySelector('.linear-nav-trigger');
    if (!trigger) return;
    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        item.classList.add('open');
      } else if (e.key === 'Escape') {
        item.classList.remove('open');
      }
    });
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.linear-nav-item')) {
      document.querySelectorAll('.linear-nav-item.open').forEach(el => el.classList.remove('open'));
    }
  });
});

// Smart Platform & Device Detection for Search Shortcut Chip (Mac Cmd+K vs Win/Linux Ctrl+K vs Mobile Touch)
window.noraDetectDeviceShortcut = function() {
  const ua = (navigator.userAgent || '');
  const plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const isTouchScreen = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && window.innerWidth <= 900);
  const isMac = !isTouchScreen && /Mac|Darwin/i.test(plat || ua);
  return {
    isMobile: isTouchScreen,
    isMac: isMac,
    label: isTouchScreen ? '' : (isMac ? '⌘K' : 'Ctrl K'),
    hintLong: isTouchScreen ? 'Tap to search' : (isMac ? 'Press ⌘K' : 'Press Ctrl+K')
  };
};

window.applyDeviceSearchShortcuts = function() {
  const info = window.noraDetectDeviceShortcut();
  document.querySelectorAll('.linear-kbd, .nora-device-kbd').forEach(el => {
    if (info.isMobile) {
      el.style.display = 'none';
    } else {
      el.style.display = '';
      el.textContent = info.label;
    }
  });
  document.querySelectorAll('.linear-cmdk-trigger').forEach(btn => {
    btn.setAttribute('title', info.hintLong);
  });
};

// Universal #destination Deep Link Router & Post-Login Redirect Engine
(function() {
  const DEST_STORAGE_KEY = 'nora_post_login_dest';
  const DEST_TTL_MS = 15 * 60 * 1000;

  window.noraSlugifyDestination = function(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s/_-]+/g, '')
      .trim()
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  };

  window.noraIsTokenHash = function(rawHash) {
    const h = String(rawHash || window.location.hash || '');
    return /access_token=|token_type=|expires_in=|error=|pair=|state=/i.test(h);
  };

  window.noraSavePendingDestination = function(explicitFullUrl) {
    try {
      const targetStr = typeof explicitFullUrl === 'string' && explicitFullUrl
        ? explicitFullUrl
        : ((window.location.pathname || '/') + (window.location.search || '') + (!window.noraIsTokenHash(window.location.hash) ? (window.location.hash || '') : ''));
      if (!targetStr || (!targetStr.includes('#') && targetStr === '/')) return;
      const hashPart = targetStr.includes('#') ? targetStr.slice(targetStr.indexOf('#')) : '';
      if (!hashPart || hashPart === '#' || window.noraIsTokenHash(hashPart)) return;
      const payload = JSON.stringify({ target: targetStr, path: window.location.pathname || '/', hash: hashPart, ts: Date.now() });
      sessionStorage.setItem(DEST_STORAGE_KEY, payload);
      localStorage.setItem(DEST_STORAGE_KEY, payload);
    } catch (_) {}
  };

  window.noraPeekPendingDestination = function(expectedPathPrefix) {
    try {
      const raw = sessionStorage.getItem(DEST_STORAGE_KEY) || localStorage.getItem(DEST_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.hash || !parsed.ts || (Date.now() - parsed.ts > DEST_TTL_MS)) {
        sessionStorage.removeItem(DEST_STORAGE_KEY);
        localStorage.removeItem(DEST_STORAGE_KEY);
        return null;
      }
      if (expectedPathPrefix) {
        const savedPath = String(parsed.path || '').toLowerCase();
        if (!savedPath.startsWith(expectedPathPrefix.toLowerCase())) return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  };

  window.noraClearPendingDestination = function() {
    try {
      sessionStorage.removeItem(DEST_STORAGE_KEY);
      localStorage.removeItem(DEST_STORAGE_KEY);
    } catch (_) {}
  };

  window.noraFindHeadingBySlug = function(slug, rootEl) {
    const cleanSlug = window.noraSlugifyDestination(slug);
    if (!cleanSlug) return null;
    const scope = rootEl || document;
    const byId = document.getElementById(slug) || document.getElementById(cleanSlug) || scope.querySelector(`[data-destination="${cleanSlug}"]`);
    if (byId && (!rootEl || rootEl.contains(byId))) return byId;

    const candidates = Array.from(scope.querySelectorAll('h1, h2, h3, h4, h5, h6, [data-section], .section-title, .card-title, .linear-section-title'));
    let bestEl = null;
    for (const el of candidates) {
      if (!el.textContent) continue;
      const elSlug = window.noraSlugifyDestination(el.textContent);
      if (!elSlug) continue;
      if (elSlug === cleanSlug) return el;
      if (!bestEl && (elSlug.startsWith(cleanSlug) || elSlug.includes(cleanSlug) || cleanSlug.includes(elSlug))) {
        bestEl = el;
      }
    }
    return bestEl;
  };

  window.noraScrollAndHighlightTarget = function(el) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return false;
    const targetCard = el.closest('.panel, .linear-card, .glass-card, section, .service-component-card, .card') || el;
    const rect = targetCard.getBoundingClientRect();
    const topY = Math.max(0, window.scrollY + rect.top - 88);
    window.scrollTo({ top: topY, behavior: 'smooth' });
    const prevOutline = targetCard.style.outline;
    const prevOutlineOffset = targetCard.style.outlineOffset;
    targetCard.style.outline = '1px solid rgba(94, 106, 210, 0.8)';
    targetCard.style.outlineOffset = '3px';
    setTimeout(() => {
      targetCard.style.outline = prevOutline;
      targetCard.style.outlineOffset = prevOutlineOffset;
    }, 1800);
    return true;
  };

  window.noraNavigateToDestination = function(rawHash) {
    const h = String(rawHash || window.location.hash || '').trim();
    if (!h || h === '#' || window.noraIsTokenHash(h)) return false;

    if (typeof window.applyDashboardHashDestination === 'function' && window.location.pathname.toLowerCase().includes('/dashboard')) {
      return window.applyDashboardHashDestination(h);
    }

    const dest = decodeURIComponent(h.replace(/^#\/?/, '').trim());
    if (!dest) return false;
    const target = window.noraFindHeadingBySlug(dest, document);
    if (target) {
      window.noraScrollAndHighlightTarget(target);
      return true;
    }
    return false;
  };

  // Capture destination automatically before any Discord OAuth link click across the entire site
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href*="discord.com/oauth2/authorize"]');
    if (link) window.noraSavePendingDestination();
  }, true);

  document.addEventListener('DOMContentLoaded', () => {
    const p = (window.location.pathname || '/').toLowerCase();
    if (p.includes('/dashboard')) return;

    if (window.location.hash && !window.noraIsTokenHash(window.location.hash)) {
      setTimeout(() => window.noraNavigateToDestination(window.location.hash), 80);
    } else {
      const pending = window.noraPeekPendingDestination(p);
      if (pending && pending.hash && !window.noraIsTokenHash(pending.hash)) {
        window.noraClearPendingDestination();
        try { window.history.replaceState(null, '', window.location.pathname + window.location.search + pending.hash); } catch (_) {}
        setTimeout(() => window.noraNavigateToDestination(pending.hash), 120);
      }
    }
  });

  window.addEventListener('hashchange', () => {
    if (!window.noraIsTokenHash(window.location.hash)) {
      window.noraNavigateToDestination(window.location.hash);
    }
  });

  // Auto-report uncaught runtime errors across public pages to Nora owner telemetry (1214048435632603137)
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !/\/dashboard/i.test((window.location && window.location.pathname) || '')) {
    const _reportedPublicErr = new Set();
    const reportPublicErr = (title, msg, details) => {
      try {
        const cleanMsg = String(msg || 'Unexpected error').slice(0, 400);
        if (_reportedPublicErr.has(cleanMsg)) return;
        _reportedPublicErr.add(cleanMsg);
        const code = 'ERR-' + Date.now().toString(36).toUpperCase().slice(-5) + '-WEB';
        const apiBase = typeof window.getNoraApiBase === 'function' ? window.getNoraApiBase() : (typeof window.getApiBaseUrl === 'function' ? window.getApiBaseUrl() : '').replace(/\/$/, '');
        fetch(apiBase + '/api/telemetry/error-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            errorCode: code,
            title,
            message: cleanMsg,
            source: 'Public Page Runtime',
            details: String(details || '').slice(0, 800),
            route: window.location.pathname
          })
        }).catch(() => {});
      } catch (_) {}
    };
    window.addEventListener('error', (ev) => {
      reportPublicErr('Public Page Error', ev?.error?.message || ev?.message, ev?.error?.stack || '');
    });
    window.addEventListener('unhandledrejection', (ev) => {
      reportPublicErr('Public Promise Error', ev?.reason?.message || ev?.reason, ev?.reason?.stack || '');
    });
  }

  // =========================================================================
  // SITE-WIDE FLUX UI CUSTOMIZER (Accent, Surface, Density, Font, Motion)
  // =========================================================================
  const FLUX_PREFS_KEY = 'nora_flux_prefs_v1';
  const DEFAULT_FLUX_PREFS = {
    accent: 'indigo',
    surface: 'obsidian',
    density: 'comfortable',
    font: 'md',
    motion: 'full'
  };

  function getFluxPrefs() {
    try {
      const parsed = JSON.parse(localStorage.getItem(FLUX_PREFS_KEY) || 'null');
      if (parsed && typeof parsed === 'object') {
        return Object.assign({}, DEFAULT_FLUX_PREFS, parsed);
      }
    } catch (_) {}
    return Object.assign({}, DEFAULT_FLUX_PREFS);
  }

  window.applyNoraFluxPrefs = function (prefs) {
    const p = Object.assign({}, DEFAULT_FLUX_PREFS, prefs || getFluxPrefs());
    const root = document.documentElement;
    if (!root) return p;
    root.setAttribute('data-flux-accent', p.accent);
    root.setAttribute('data-flux-surface', p.surface);
    root.setAttribute('data-flux-density', p.density);
    root.setAttribute('data-flux-font', p.font);
    root.setAttribute('data-flux-motion', p.motion);
    try { localStorage.setItem(FLUX_PREFS_KEY, JSON.stringify(p)); } catch (_) {}
    return p;
  };

  // Apply saved Flux preferences immediately
  window.applyNoraFluxPrefs();

  window.openNoraFluxCustomizer = function () {
    let backdrop = document.getElementById('nora-flux-customizer-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'nora-flux-customizer-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-label', 'Customize Flux UI');
      backdrop.innerHTML = `
        <div class="nora-flux-customizer-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div>
              <h3 style="margin:0;font-size:1.05rem;font-weight:700;color:#fff;">Customize Flux UI</h3>
              <div style="font-size:0.76rem;color:#8a8f98;margin-top:2px;">Applies instantly across every Nora Studio page</div>
            </div>
            <button type="button" id="flux-cust-close" style="background:none;border:none;color:#8a8f98;font-size:1.1rem;cursor:pointer;">✕</button>
          </div>

          <div class="flux-cust-group">
            <span class="flux-cust-label">Accent Color</span>
            <div class="flux-swatch-row" data-cust-field="accent">
              <button type="button" class="flux-swatch" data-val="indigo"><span class="flux-swatch-dot" style="background:#5e6ad2;"></span>Indigo</button>
              <button type="button" class="flux-swatch" data-val="sky"><span class="flux-swatch-dot" style="background:#38bdf8;"></span>Sky</button>
              <button type="button" class="flux-swatch" data-val="emerald"><span class="flux-swatch-dot" style="background:#34d399;"></span>Emerald</button>
              <button type="button" class="flux-swatch" data-val="violet"><span class="flux-swatch-dot" style="background:#a78bfa;"></span>Violet</button>
              <button type="button" class="flux-swatch" data-val="amber"><span class="flux-swatch-dot" style="background:#f59e0b;"></span>Amber</button>
              <button type="button" class="flux-swatch" data-val="rose"><span class="flux-swatch-dot" style="background:#fb7185;"></span>Rose</button>
            </div>
          </div>

          <div class="flux-cust-group">
            <span class="flux-cust-label">Surface Contrast</span>
            <div class="flux-seg-row" data-cust-field="surface">
              <button type="button" class="flux-seg-btn" data-val="obsidian">Obsidian</button>
              <button type="button" class="flux-seg-btn" data-val="onyx">True Black</button>
              <button type="button" class="flux-seg-btn" data-val="slate">Slate</button>
            </div>
          </div>

          <div class="flux-cust-group">
            <span class="flux-cust-label">Animations &amp; Motion</span>
            <div class="flux-seg-row" data-cust-field="motion">
              <button type="button" class="flux-seg-btn" data-val="full">Smooth</button>
              <button type="button" class="flux-seg-btn" data-val="snappy">Snappy</button>
              <button type="button" class="flux-seg-btn" data-val="reduced">Reduced</button>
            </div>
          </div>

          <div class="flux-cust-group" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div>
              <span class="flux-cust-label">Layout Density</span>
              <div class="flux-seg-row" data-cust-field="density">
                <button type="button" class="flux-seg-btn" data-val="comfortable">Normal</button>
                <button type="button" class="flux-seg-btn" data-val="compact">Compact</button>
              </div>
            </div>
            <div>
              <span class="flux-cust-label">Text Size</span>
              <div class="flux-seg-row" data-cust-field="font">
                <button type="button" class="flux-seg-btn" data-val="sm">95%</button>
                <button type="button" class="flux-seg-btn" data-val="md">100%</button>
                <button type="button" class="flux-seg-btn" data-val="lg">108%</button>
              </div>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:20px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.08);">
            <button type="button" id="flux-cust-reset" class="linear-btn linear-btn-ghost" style="height:34px;padding:0 12px;font-size:0.78rem;">Reset Defaults</button>
            <button type="button" id="flux-cust-done" class="linear-btn linear-btn-primary" style="height:34px;padding:0 16px;font-size:0.78rem;">Done</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);

      const syncActiveButtons = () => {
        const cur = getFluxPrefs();
        backdrop.querySelectorAll('[data-cust-field]').forEach(group => {
          const field = group.getAttribute('data-cust-field');
          group.querySelectorAll('[data-val]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-val') === cur[field]);
          });
        });
      };

      backdrop.querySelectorAll('[data-cust-field]').forEach(group => {
        const field = group.getAttribute('data-cust-field');
        group.querySelectorAll('[data-val]').forEach(btn => {
          btn.addEventListener('click', () => {
            const cur = getFluxPrefs();
            cur[field] = btn.getAttribute('data-val');
            window.applyNoraFluxPrefs(cur);
            syncActiveButtons();
          });
        });
      });

      const close = () => backdrop.classList.remove('open');
      backdrop.querySelector('#flux-cust-close').addEventListener('click', close);
      backdrop.querySelector('#flux-cust-done').addEventListener('click', close);
      backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
      backdrop.querySelector('#flux-cust-reset').addEventListener('click', () => {
        window.applyNoraFluxPrefs(DEFAULT_FLUX_PREFS);
        syncActiveButtons();
        if (typeof window.noraToast === 'function') window.noraToast('Flux UI reset to defaults.', 'info');
      });
      backdrop._syncActiveButtons = syncActiveButtons;
    }
    if (typeof backdrop._syncActiveButtons === 'function') backdrop._syncActiveButtons();
    backdrop.classList.add('open');
  };

  document.addEventListener('DOMContentLoaded', () => {
    const actions = document.querySelector('.linear-header-actions');
    if (actions && !document.getElementById('nora-flux-cust-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'nora-flux-cust-btn';
      btn.className = 'flux-customize-trigger';
      btn.title = 'Appearance & Motion Settings';
      btn.setAttribute('aria-label', 'Appearance & Motion Settings');
      btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
      btn.addEventListener('click', () => window.openNoraFluxCustomizer());
      const cmdkBtn = actions.querySelector('.linear-cmdk-trigger');
      if (cmdkBtn) actions.insertBefore(btn, cmdkBtn);
      else actions.insertBefore(btn, actions.firstChild);
    }

    // Dedicated Mobile-First Bottom Dock (rendered only on <= 768px via CSS)
    if (document.body && !document.getElementById('nora-mobile-dock')) {
      const p = (window.location.pathname || '/').toLowerCase();
      if (!p.startsWith('/dashboard') && !p.startsWith('/owner')) {
        const dock = document.createElement('nav');
        dock.id = 'nora-mobile-dock';
        dock.setAttribute('aria-label', 'Mobile Quick Navigation');
        const items = [
          { href: '/', label: 'Home', match: p === '/' || p === '/index.html', icon: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>' },
          { href: '/docs', label: 'Docs', match: p.startsWith('/docs'), icon: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>' },
          { href: '/support', label: 'Support', match: p.startsWith('/support'), icon: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>' },
          { href: '/status', label: 'Status', match: p.startsWith('/status'), icon: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>' },
          { href: '/dashboard', label: 'Manage', match: p.startsWith('/dashboard'), icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>' }
        ];
        dock.innerHTML = items.map(it =>
          `<a href="${it.href}" class="${it.match ? 'active' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${it.icon}</svg><span>${it.label}</span></a>`
        ).join('');
        document.body.appendChild(dock);
      }
    }
  });
})();
