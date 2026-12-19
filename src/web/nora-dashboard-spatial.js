(function () {
  if (typeof window === 'undefined' || window.__noraSpatialDashMounted) return;
  window.__noraSpatialDashMounted = true;

  // Enforce clean distraction-free canvas even if user has old wallpaper storage
  try {
    document.body.style.removeProperty('--body-backdrop-url');
    document.body.classList.remove('has-backdrop');
  } catch (_) {}

  function ensureAtrium(viewId, opts) {
    const host = document.getElementById(viewId);
    if (!host || host.querySelector('.nora-dash-spatial-atrium')) return;
    const banner = document.createElement('section');
    banner.className = 'nora-dash-spatial-atrium' + (opts.scene ? '' : ' compact');
    banner.setAttribute('aria-label', opts.eyebrow);
    banner.innerHTML = `
      <div>
        <div class="nora-dash-spatial-eyebrow"><i class="fas ${opts.icon}"></i> <span>${opts.eyebrow}</span></div>
        <h2 class="nora-dash-spatial-title">${opts.title}</h2>
        <p style="margin:0;color:#cbd5e1;font-size:0.95rem;line-height:1.62;max-width:64ch;">${opts.desc}</p>
        <div class="nora-dash-spatial-quote"><i class="fas fa-quote-left" aria-hidden="true"></i> <span>${opts.quote}</span></div>
      </div>
      ${opts.scene ? `
        <div class="nora-dash-3d-pod">
          <canvas class="nora-3d-canvas" data-nora-3d="${opts.scene}"></canvas>
          <div class="nora-3d-hud-pill"><span class="dot"></span><span>${opts.hudLabel || 'LIVE 3D'}</span></div>
        </div>
      ` : ''}
    `;
    host.insertBefore(banner, host.firstChild);
  }

  function updateCommunityAtlasSummary() {
    const greeting = document.getElementById('view-greeting');
    const grid = document.getElementById('guilds-container');
    if (!greeting || !grid) return;

    let bar = document.getElementById('nora-atlas-summary-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'nora-atlas-summary-bar';
      bar.className = 'nora-atlas-summary';
      grid.parentElement.insertBefore(bar, grid);
    }

    const list = Array.isArray(window.allGuilds) ? window.allGuilds : (Array.isArray(window.cachedGuilds) ? window.cachedGuilds : []);
    const active = list.filter(g => g && g.hasNora);
    const totalMembers = active.reduce((acc, g) => acc + (Number(g.memberCount) || 0), 0);
    const totalOnline = active.reduce((acc, g) => acc + (Number(g.onlineCount ?? g.onlineMembers) || 0), 0);

    bar.innerHTML = `
      <div class="nora-atlas-stat">
        <span class="nora-atlas-stat-icon" style="background:rgba(45,212,191,0.16);color:#2dd4bf;"><i class="fas fa-compass"></i></span>
        <div>
          <div style="font-size:0.74rem;color:#94a3b8;font-weight:700;text-transform:uppercase;">Active Communities</div>
          <div style="font-size:1.35rem;font-weight:800;color:#fff;">${active.length || grid.querySelectorAll('.nora-sm-card').length}</div>
        </div>
      </div>
      <div class="nora-atlas-stat">
        <span class="nora-atlas-stat-icon" style="background:rgba(56,189,248,0.16);color:#38bdf8;"><i class="fas fa-users"></i></span>
        <div>
          <div style="font-size:0.74rem;color:#94a3b8;font-weight:700;text-transform:uppercase;">Protected Members</div>
          <div style="font-size:1.35rem;font-weight:800;color:#fff;">${totalMembers.toLocaleString()}</div>
        </div>
      </div>
      <div class="nora-atlas-stat">
        <span class="nora-atlas-stat-icon" style="background:rgba(244,114,182,0.16);color:#f472b6;"><i class="fas fa-signal"></i></span>
        <div>
          <div style="font-size:0.74rem;color:#94a3b8;font-weight:700;text-transform:uppercase;">Online Right Now</div>
          <div style="font-size:1.35rem;font-weight:800;color:#fff;">${totalOnline.toLocaleString()}</div>
        </div>
      </div>
      <div class="nora-atlas-stat">
        <span class="nora-atlas-stat-icon" style="background:rgba(251,191,36,0.16);color:#fbbf24;"><i class="fas fa-shield-halved"></i></span>
        <div>
          <div style="font-size:0.74rem;color:#94a3b8;font-weight:700;text-transform:uppercase;">Storage Model</div>
          <div style="font-size:1.05rem;font-weight:700;color:#5eead4;">Zero-Access RAM</div>
        </div>
      </div>
    `;
  }

  function mountInstantHeaderServerSwitcher() {
    const cfgHdr = document.querySelector('#view-config .config-header');
    if (!cfgHdr) return;
    let wrap = document.getElementById('nora-live-guild-switcher-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'nora-live-guild-switcher-wrap';
      wrap.className = 'nora-guild-quick-switch';
      wrap.innerHTML = `<i class="fas fa-arrow-right-arrow-left" style="color:#2dd4bf;"></i><select id="nora-live-guild-switcher" aria-label="Switch active community"></select>`;
      cfgHdr.appendChild(wrap);

      const sel = wrap.querySelector('#nora-live-guild-switcher');
      sel.addEventListener('change', () => {
        const list = Array.isArray(window.allGuilds) ? window.allGuilds : (Array.isArray(window.cachedGuilds) ? window.cachedGuilds : []);
        const target = list.find(g => String(g.id) === String(sel.value));
        if (target && typeof window.openConfig === 'function') {
          window.openConfig(target);
        }
      });
    }

    const sel = document.getElementById('nora-live-guild-switcher');
    const list = (Array.isArray(window.allGuilds) ? window.allGuilds : (Array.isArray(window.cachedGuilds) ? window.cachedGuilds : [])).filter(g => g && g.hasNora);
    if (!sel || !list.length) return;
    const curId = String(window.currentGuildId || window.currentServerId || '');
    sel.innerHTML = list.map(g => `<option value="${g.id}" ${String(g.id) === curId ? 'selected' : ''}>${String(g.name || 'Community').replace(/</g, '&lt;')} (${Number(g.memberCount || 0).toLocaleString()})</option>`).join('');
  }

  function mountPrefsSubnav() {
    const prefs = document.getElementById('view-prefs');
    if (!prefs || prefs.querySelector('.nora-prefs-subnav')) return;
    const nav = document.createElement('div');
    nav.className = 'nora-prefs-subnav';
    nav.setAttribute('role', 'tablist');
    nav.innerHTML = `
      <button type="button" class="nora-prefs-subbtn active" data-filter="all"><i class="fas fa-layer-group"></i> All Settings</button>
      <button type="button" class="nora-prefs-subbtn" data-filter="gemini"><i class="fas fa-wand-magic-sparkles"></i> Gemini &amp; Quotas</button>
      <button type="button" class="nora-prefs-subbtn" data-filter="security"><i class="fas fa-shield-halved"></i> Privacy &amp; Security</button>
      <button type="button" class="nora-prefs-subbtn" data-filter="appearance"><i class="fas fa-palette"></i> Language &amp; Theme</button>
    `;

    const atrium = prefs.querySelector('.nora-dash-spatial-atrium');
    if (atrium && atrium.nextSibling) prefs.insertBefore(nav, atrium.nextSibling);
    else prefs.insertBefore(nav, prefs.firstChild);

    nav.addEventListener('click', (e) => {
      const btn = e.target.closest('.nora-prefs-subbtn');
      if (!btn) return;
      nav.querySelectorAll('.nora-prefs-subbtn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      Array.from(prefs.children).forEach((el) => {
        if (el.classList.contains('nora-dash-spatial-atrium') || el.classList.contains('nora-prefs-subnav') || el.tagName === 'STYLE' || el.tagName === 'SCRIPT') return;
        if (filter === 'all') { el.style.removeProperty('display'); return; }
        const txt = (el.textContent || '').toLowerCase();
        const id = (el.id || '').toLowerCase();
        const match =
          (filter === 'gemini' && (id.includes('gemini') || txt.includes('gemini') || txt.includes('quota') || txt.includes('voice ai'))) ||
          (filter === 'security' && (id.includes('security') || txt.includes('audit') || txt.includes('erase') || txt.includes('data') || txt.includes('session'))) ||
          (filter === 'appearance' && (txt.includes('language') || txt.includes('theme') || txt.includes('winter') || txt.includes('appearance')));
        el.style.display = match ? '' : 'none';
      });
    });
  }

  function enhanceVoiceAiTab() {
    const tabAi = document.getElementById('tab-ai');
    if (!tabAi || tabAi.querySelector('.nora-tab-ai-3d-stage')) return;
    const stage = document.createElement('div');
    stage.className = 'nora-tab-ai-3d-stage';
    stage.innerHTML = `
      <div>
        <div class="nora-dash-spatial-eyebrow"><i class="fas fa-waveform-lines"></i> <span>VOICE AI &bull; SMOOTH 3D STAGE</span></div>
        <h3 style="margin:0 0 8px;font-size:1.22rem;color:#fff;">Real-Time Spatial Voice AI</h3>
        <p style="margin:0 0 14px;color:#cbd5e1;font-size:0.88rem;line-height:1.58;">Interactive multi-angle 3D audio visualization synchronized with your Voice AI and Google Gemini quota settings.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="nora-cm-demand-chip" data-voice-mode="listening">Listening</button>
          <button type="button" class="nora-cm-demand-chip" data-voice-mode="thinking">Thinking</button>
          <button type="button" class="nora-cm-demand-chip" data-voice-mode="speaking">Speaking</button>
        </div>
      </div>
      <div class="nora-dash-3d-pod" style="height:185px;">
        <canvas id="dash-voice-3d-canvas" class="nora-3d-canvas" data-nora-3d="voice-ai"></canvas>
        <div class="nora-3d-hud-pill"><span class="dot"></span><span>VOICE AI</span></div>
      </div>
    `;
    stage.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-voice-mode]');
      if (!btn) return;
      const mode = btn.dataset.voiceMode;
      const canvas = document.getElementById('dash-voice-3d-canvas');
      if (canvas && canvas._noraStage && typeof canvas._noraStage.setState === 'function') {
        canvas._noraStage.setState(mode);
      }
      if (typeof window.switchVoiceAiHudPreview === 'function') {
        try { window.switchVoiceAiHudPreview(mode); } catch (_) {}
      }
    });
    tabAi.insertBefore(stage, tabAi.firstChild);
  }

  function initSpatialDashboard() {
    ensureAtrium('view-greeting', {
      icon: 'fa-house-heart',
      eyebrow: 'Community Atlas & Overview',
      title: 'Welcome Home to Nora Studio',
      desc: 'Compare all your connected Discord communities at a glance cleanly with zero distracting backgrounds. Pick any server below to manage moderation, analytics, Voice AI, and member games.',
      quote: '"Built to feel like home, wherever your community gathers"',
      scene: 'home-core',
      hudLabel: 'SPATIAL HUB 3D'
    });

    ensureAtrium('view-notifications', {
      icon: 'fa-bell',
      eyebrow: 'Prioritized Activity & Scheduler',
      title: 'Notifications & Scheduled Actions',
      desc: 'Review verification relays, security notices, trade requests, and scheduled jobs cleanly without clutter.',
      quote: '"Connected across every language, built to bring people closer"'
    });

    ensureAtrium('view-prefs', {
      icon: 'fa-sliders-h',
      eyebrow: 'Transparent Controls & Gemini Limits',
      title: 'Settings, Privacy & AI Quotas',
      desc: 'Manage Google Gemini Free and Studio Pro quotas, 11-language defaults, and privacy controls in cleanly organized views.',
      quote: '"Real worth without the bloat, the noise, or the paywall"'
    });

    ensureAtrium('view-profile', {
      icon: 'fa-id-card',
      eyebrow: 'Identity, Rank Visuals & Trades',
      title: 'Your Nora Account & Profile',
      desc: 'Inspect saved rank card styling, Roblox links, reward items, and trades with 1-click full data sovereignty.',
      quote: '"Your data stays yours—protected at every step"',
      scene: 'privacy-vault',
      hudLabel: 'PRIVACY VAULT 3D'
    });

    mountPrefsSubnav();
    enhanceVoiceAiTab();
    updateCommunityAtlasSummary();
    mountInstantHeaderServerSwitcher();

    const grid = document.getElementById('guilds-container');
    if (grid && !grid._noraAtlasObserved && typeof MutationObserver !== 'undefined') {
      grid._noraAtlasObserved = true;
      new MutationObserver(() => {
        updateCommunityAtlasSummary();
        mountInstantHeaderServerSwitcher();
      }).observe(grid, { childList: true });
    }

    if (typeof window.initAllNora3DStages === 'function') {
      window.initAllNora3DStages();
    }

    if (typeof window.showTab === 'function' && !window.showTab.__noraSpatialWrapped) {
      const prevShowTab = window.showTab;
      window.showTab = function () {
        const out = prevShowTab ? prevShowTab.apply(this, arguments) : undefined;
        setTimeout(() => {
          enhanceVoiceAiTab();
          mountInstantHeaderServerSwitcher();
          if (typeof window.renderServerAnalyticsTab === 'function' && document.getElementById('tab-analytics')?.style.display !== 'none') {
            window.renderServerAnalyticsTab();
          }
          if (typeof window.initAllNora3DStages === 'function') {
            window.initAllNora3DStages();
          }
        }, 60);
        return out;
      };
      window.showTab.__noraSpatialWrapped = true;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSpatialDashboard);
  } else {
    initSpatialDashboard();
  }
})();
