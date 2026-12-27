/* ==========================================================================
   NORA STUDIO — BESPOKE DUOTONE ICON LIBRARY (28 Original Vector Icons)
   100% original crafted SVG geometry for Nora & Nora Studio.
   Usage: <nora-icon name="shield-mod" size="22"></nora-icon>
   Or JS: window.NoraIcons.render('nora-spark', { size: 24, className: '...' })
   ========================================================================== */
(function () {
  const ICONS = {
    'nora-spark': `
      <path d="M12 2.2c.8 4.4 2.4 6.6 6.8 7.8-4.4 1.2-6 3.4-6.8 7.8-.8-4.4-2.4-6.6-6.8-7.8 4.4-1.2 6-3.4 6.8-7.8Z" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <circle cx="18.6" cy="5.4" r="1.4" fill="var(--ni-accent)"/>
      <circle cx="5.4" cy="18.6" r="1.1" fill="var(--ni-accent)" opacity="0.8"/>
    `,
    'shield-mod': `
      <path d="M12 2.8 4.6 5.9v5.6c0 4.8 3.1 8.8 7.4 10 4.3-1.2 7.4-5.2 7.4-10V5.9L12 2.8Z" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="m9.1 12.2 2 2 4-4.2" fill="none" stroke="var(--ni-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    'slowmode-wave': `
      <rect x="3.5" y="13.5" width="3.2" height="6.5" rx="1.6" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.5"/>
      <rect x="8.6" y="8.5" width="3.2" height="11.5" rx="1.6" fill="var(--ni-accent)"/>
      <rect x="13.7" y="4.5" width="3.2" height="15.5" rx="1.6" fill="var(--ni-accent)" opacity="0.85"/>
      <rect x="18.4" y="10.5" width="2.6" height="9.5" rx="1.3" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.4"/>
    `,
    'roblox-sync': `
      <rect x="6.2" y="6.2" width="11.6" height="11.6" rx="2.6" transform="rotate(14 12 12)" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <rect x="10.2" y="10.2" width="3.6" height="3.6" rx="0.8" transform="rotate(14 12 12)" fill="var(--ni-accent)"/>
      <path d="M19.5 6.5A8.8 8.8 0 0 0 8.5 3.6" fill="none" stroke="var(--ni-accent)" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M4.5 17.5a8.8 8.8 0 0 0 11 2.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>
    `,
    'voice-ai': `
      <rect x="3.5" y="9.5" width="2.4" height="5" rx="1.2" fill="currentColor" opacity="0.65"/>
      <rect x="7.4" y="6.2" width="2.4" height="11.6" rx="1.2" fill="var(--ni-accent)"/>
      <rect x="11.2" y="3.5" width="2.6" height="17" rx="1.3" fill="var(--ni-accent)"/>
      <rect x="15.2" y="7.2" width="2.4" height="9.6" rx="1.2" fill="currentColor"/>
      <rect x="19" y="10" width="2" height="4" rx="1" fill="currentColor" opacity="0.65"/>
    `,
    'ram-vault': `
      <rect x="5" y="5" width="14" height="14" rx="3.2" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <rect x="9" y="9" width="6" height="6" rx="1.5" fill="var(--ni-accent)"/>
      <path d="M9 2.5V5M15 2.5V5M9 19v2.5M15 19v2.5M2.5 9H5M2.5 15H5M19 9h2.5M19 15h2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `,
    'mycard-id': `
      <rect x="2.8" y="4.8" width="18.4" height="14.4" rx="3.2" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <circle cx="8.4" cy="11" r="2.2" fill="var(--ni-accent)"/>
      <path d="M5.6 15.8c.7-1.4 1.6-2 2.8-2s2.1.6 2.8 2" fill="none" stroke="var(--ni-accent)" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M13.5 9.8h4.6M13.5 13.4h3.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
    `,
    'slash-cmd': `
      <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="4.2" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <path d="M14.2 7.2 9.8 16.8" stroke="var(--ni-accent)" stroke-width="2.1" stroke-linecap="round"/>
    `,
    'case-file': `
      <path d="M6.5 3.5h7.6l4.4 4.4V19a1.8 1.8 0 0 1-1.8 1.8H6.5A1.8 1.8 0 0 1 4.7 19V5.3A1.8 1.8 0 0 1 6.5 3.5Z" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M14 3.5V8h4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M8.5 12.2h7M8.5 15.8h4.8" stroke="var(--ni-accent)" stroke-width="1.8" stroke-linecap="round"/>
    `,
    'raid-radar': `
      <circle cx="12" cy="12" r="8.8" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.6"/>
      <circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.55"/>
      <path d="M12 12 18.2 5.8" stroke="var(--ni-accent)" stroke-width="2" stroke-linecap="round"/>
      <circle cx="12" cy="12" r="1.7" fill="var(--ni-accent)"/>
    `,
    'globe-lang': `
      <circle cx="12" cy="12" r="8.8" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <ellipse cx="12" cy="12" rx="4.1" ry="8.8" fill="none" stroke="var(--ni-accent)" stroke-width="1.5"/>
      <path d="M3.6 9.2h16.8M3.6 14.8h16.8" stroke="currentColor" stroke-width="1.4" opacity="0.75"/>
    `,
    'games-pad': `
      <path d="M6.5 8h11a4.2 4.2 0 0 1 4 5.3l-.9 3.2a2.6 2.6 0 0 1-4.3 1.1l-1.9-1.8H9.6l-1.9 1.8a2.6 2.6 0 0 1-4.3-1.1l-.9-3.2A4.2 4.2 0 0 1 6.5 8Z" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M7.6 11v3M6.1 12.5h3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
      <circle cx="15.8" cy="11.6" r="1.1" fill="var(--ni-accent)"/>
      <circle cx="17.6" cy="13.4" r="1.1" fill="var(--ni-accent)"/>
    `,
    'trophy-rank': `
      <path d="M7.5 4.2h9v5.2a4.5 4.5 0 0 1-9 0V4.2Z" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <path d="M7.5 6.2H4.8a2 2 0 0 0 0 4h2.7M16.5 6.2h2.7a2 2 0 0 1 0 4h-2.7" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <path d="M12 13.9V18M8.5 19.6h7" stroke="var(--ni-accent)" stroke-width="1.9" stroke-linecap="round"/>
    `,
    'api-key': `
      <circle cx="8.2" cy="12" r="4.2" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <circle cx="8.2" cy="12" r="1.4" fill="var(--ni-accent)"/>
      <path d="M12.4 12h8.2M17.2 12v3.2M20.2 12v2.2" stroke="var(--ni-accent)" stroke-width="1.9" stroke-linecap="round"/>
    `,
    'status-pulse': `
      <rect x="3" y="4" width="18" height="16" rx="4" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.6"/>
      <path d="M5.5 12.5h3.2l1.8-4.2 2.8 7.4 2-3.2h3.2" fill="none" stroke="var(--ni-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    'support-lifebuoy': `
      <circle cx="12" cy="12" r="8.8" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <circle cx="12" cy="12" r="3.8" fill="none" stroke="var(--ni-accent)" stroke-width="1.8"/>
      <path d="M5.9 5.9 9.3 9.3M18.1 5.9l-3.4 3.4M18.1 18.1l-3.4-3.4M5.9 18.1l3.4-3.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    `,
    'docs-book': `
      <path d="M4.2 5.2A2.4 2.4 0 0 1 6.6 3h12.2v15.4H6.6a2.4 2.4 0 0 0-2.4 2.4V5.2Z" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M4.2 18.4A2.4 2.4 0 0 1 6.6 16h12.2" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <path d="M8.5 7.4h6.4M8.5 10.6h4.5" stroke="var(--ni-accent)" stroke-width="1.8" stroke-linecap="round"/>
    `,
    'team-crown': `
      <path d="M3.6 17.5 5 7.8l4.5 3.6L12 5.6l2.5 5.8L19 7.8l1.4 9.7H3.6Z" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <circle cx="12" cy="13.5" r="1.5" fill="var(--ni-accent)"/>
    `,
    'legal-scale': `
      <path d="M12 4v15.5M7 19.5h10M5.2 7.5h13.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M5.2 7.5 3 13h4.4L5.2 7.5ZM18.8 7.5 16.6 13H21l-2.2-5.5Z" fill="var(--ni-fill)" stroke="var(--ni-accent)" stroke-width="1.6" stroke-linejoin="round"/>
    `,
    'dashboard-grid': `
      <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2" fill="var(--ni-accent)"/>
      <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="2" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.6"/>
      <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.6"/>
      <rect x="13.3" y="13.3" width="7.2" height="7.2" rx="2" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.6"/>
    `,
    'bolt-fast': `
      <path d="M13.2 2.8 5.2 13h6l-1 8.2 8.6-10.6h-6l.4-7.8Z" fill="var(--ni-fill)" stroke="var(--ni-accent)" stroke-width="1.8" stroke-linejoin="round"/>
    `,
    'gift-drop': `
      <rect x="4" y="9" width="16" height="11" rx="2.4" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <path d="M12 9v11M4 13h16" stroke="var(--ni-accent)" stroke-width="1.7"/>
      <path d="M12 9c-1.8 0-3.5-1.1-3.5-2.6S9.7 4 11 5.2L12 6.5l1-1.3C14.3 4 15.5 4.9 15.5 6.4S13.8 9 12 9Z" fill="none" stroke="var(--ni-accent)" stroke-width="1.6"/>
    `,
    'poll-bars': `
      <rect x="3.8" y="5" width="11" height="3.6" rx="1.8" fill="var(--ni-accent)"/>
      <rect x="3.8" y="10.2" width="16.4" height="3.6" rx="1.8" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.5"/>
      <rect x="3.8" y="15.4" width="7.8" height="3.6" rx="1.8" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.5"/>
    `,
    'ticket-pass': `
      <path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h13a2 2 0 0 1 2 2v2.4a2.1 2.1 0 0 0 0 4.2v2.4a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-2.4a2.1 2.1 0 0 0 0-4.2V7.5Z" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7"/>
      <path d="M10 6.5v11" stroke="var(--ni-accent)" stroke-width="1.7" stroke-dasharray="2.4 2.4" stroke-linecap="round"/>
    `,
    'bell-ping': `
      <path d="M18 15.5H6l1.4-2.2V10a4.6 4.6 0 0 1 9.2 0v3.3l1.4 2.2Z" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M10 18.2a2.2 2.2 0 0 0 4 0" fill="none" stroke="var(--ni-accent)" stroke-width="1.8" stroke-linecap="round"/>
    `,
    'search-lens': `
      <circle cx="10.8" cy="10.8" r="6.4" fill="var(--ni-fill)" stroke="currentColor" stroke-width="1.8"/>
      <path d="m15.6 15.6 4.6 4.6" stroke="var(--ni-accent)" stroke-width="2.1" stroke-linecap="round"/>
    `,
    'sliders-tune': `
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>
      <circle cx="9" cy="7" r="2.2" fill="var(--ni-accent)"/>
      <circle cx="15.5" cy="12" r="2.2" fill="var(--ni-accent)"/>
      <circle cx="10.5" cy="17" r="2.2" fill="var(--ni-accent)"/>
    `,
    'discord-mark': `
      <path d="M18.9 5.5a15.3 15.3 0 0 0-3.8-1.2l-.5 1a14 14 0 0 0-5.2 0l-.5-1A15.3 15.3 0 0 0 5.1 5.5C2.7 9.1 2 12.6 2.3 16a15.5 15.5 0 0 0 4.7 2.4l1-1.6a9.8 9.8 0 0 1-1.5-.7l.4-.3a11 11 0 0 0 10.2 0l.4.3a9.8 9.8 0 0 1-1.5.7l1 1.6a15.5 15.5 0 0 0 4.7-2.4c.4-3.9-.6-7.4-2.8-10.5ZM8.8 13.9c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Zm6.4 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8Z" fill="currentColor"/>
    `
  };

  function renderIconSvg(name, opts = {}) {
    const size = Number(opts.size) || 20;
    const cls = opts.className ? `nora-icon-svg ${opts.className}` : 'nora-icon-svg';
    const body = ICONS[name] || ICONS['nora-spark'];
    return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${body}</svg>`;
  }

  function hydrateIcons(root) {
    const nodes = (root || document).querySelectorAll('nora-icon[name]');
    nodes.forEach((el) => {
      const name = el.getAttribute('name');
      const size = el.getAttribute('size') || 20;
      el.innerHTML = renderIconSvg(name, { size });
    });
  }

  window.NoraIcons = {
    list: Object.keys(ICONS),
    render: renderIconSvg,
    hydrate: hydrateIcons
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => hydrateIcons(document));
  } else {
    hydrateIcons(document);
  }
})();
