(function () {
  if (typeof window === 'undefined' || window.__noraSpatialDashMounted) return;
  window.__noraSpatialDashMounted = true;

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
        <p style="margin:0;color:#cbd5e1;font-size:0.94rem;line-height:1.6;max-width:64ch;">${opts.desc}</p>
        <div class="nora-dash-spatial-quote"><i class="fas fa-quote-left" aria-hidden="true"></i> <span>${opts.quote}</span></div>
      </div>
      ${opts.scene ? `
        <div class="nora-dash-3d-pod">
          <canvas class="nora-3d-canvas" data-nora-3d="${opts.scene}" data-tilt="0.45"></canvas>
          <div class="nora-3d-hud-pill"><span class="dot"></span><span>${opts.hudLabel || 'LIVE 3D'}</span></div>
        </div>
      ` : ''}
    `;
    host.insertBefore(banner, host.firstChild);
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
    if (atrium && atrium.nextSibling) {
      prefs.insertBefore(nav, atrium.nextSibling);
    } else {
      prefs.insertBefore(nav, prefs.firstChild);
    }

    nav.addEventListener('click', (e) => {
      const btn = e.target.closest('.nora-prefs-subbtn');
      if (!btn) return;
      nav.querySelectorAll('.nora-prefs-subbtn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      const blocks = Array.from(prefs.children).filter(el =>
        !el.classList.contains('nora-dash-spatial-atrium') &&
        !el.classList.contains('nora-prefs-subnav') &&
        el.tagName !== 'STYLE' &&
        el.tagName !== 'SCRIPT'
      );
      blocks.forEach((el) => {
        if (filter === 'all') {
          el.style.removeProperty('display');
          return;
        }
        const txt = (el.textContent || '').toLowerCase();
        const id = (el.id || '').toLowerCase();
        const isGemini = id.includes('gemini') || txt.includes('gemini') || txt.includes('quota') || txt.includes('voice ai');
        const isSecurity = id.includes('security') || txt.includes('audit') || txt.includes('erase') || txt.includes('data') || txt.includes('session');
        const isApp = txt.includes('language') || txt.includes('theme') || txt.includes('winter') || txt.includes('appearance');
        const match = (filter === 'gemini' && isGemini) || (filter === 'security' && isSecurity) || (filter === 'appearance' && isApp);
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
        <div class="nora-dash-spatial-eyebrow"><i class="fas fa-waveform-lines"></i> <span>VOICE AI &bull; SPATIAL RENDERER</span></div>
        <h3 style="margin:0 0 8px;font-size:1.22rem;color:#fff;">Real-Time Voice AI Waveform Stage</h3>
        <p style="margin:0 0 14px;color:#cbd5e1;font-size:0.88rem;line-height:1.58;">Interactive multi-angle 3D audio visualization synchronized with your Voice AI and Google Gemini quota settings.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="nora-cm-demand-chip" data-voice-mode="listening">Listening</button>
          <button type="button" class="nora-cm-demand-chip" data-voice-mode="thinking">Thinking</button>
          <button type="button" class="nora-cm-demand-chip" data-voice-mode="speaking">Speaking</button>
        </div>
      </div>
      <div class="nora-dash-3d-pod" style="height:180px;">
        <canvas id="dash-voice-3d-canvas" class="nora-3d-canvas" data-nora-3d="voice-ai" data-tilt="0.65"></canvas>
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

  function applyCardTilt() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.addEventListener('mousemove', (e) => {
      const card = e.target.closest('#view-greeting .server-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const py = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      card.style.transform = `perspective(900px) rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(px * 4.5).toFixed(2)}deg) translateY(-3px)`;
    });
    document.addEventListener('mouseout', (e) => {
      const card = e.target.closest('#view-greeting .server-card');
      if (card && !card.contains(e.relatedTarget)) {
        card.style.transform = '';
      }
    });
  }

  function initSpatialDashboard() {
    ensureAtrium('view-greeting', {
      icon: 'fa-sparkles',
      eyebrow: 'Workspace & Community Hub',
      title: 'Welcome Home to Nora Studio',
      desc: 'Select any connected community below to configure moderation, security audits, Gemini limits, Voice AI, and member games in one clean workspace.',
      quote: '"Built to feel like home, wherever your community gathers"',
      scene: 'home-core',
      hudLabel: 'SPATIAL HUB 3D'
    });

    ensureAtrium('view-notifications', {
      icon: 'fa-bell',
      eyebrow: 'Prioritized Activity & Scheduler',
      title: 'Notifications & Scheduled Actions',
      desc: 'Track verification relays, security notices, trade alerts, and delayed automation jobs without clutter or buried status rows.',
      quote: '"Connected across every language, built to bring people closer"'
    });

    ensureAtrium('view-prefs', {
      icon: 'fa-sliders-h',
      eyebrow: 'Transparent Controls & Gemini Limits',
      title: 'Settings, Privacy & AI Quotas',
      desc: 'Manage Google Gemini Free and Studio Pro quotas, 11-language translation defaults, security preferences, and theme mode in cleanly grouped panels.',
      quote: '"Real worth without the bloat, the noise, or the paywall"'
    });

    ensureAtrium('view-profile', {
      icon: 'fa-id-card',
      eyebrow: 'Identity, Rank Visuals & Trades',
      title: 'Your Nora Account & Profile',
      desc: 'Inspect saved rank card geometry, linked Roblox identities, reward inventory, and marketplace trades with full data sovereignty.',
      quote: '"Your data stays yours—protected at every step"',
      scene: 'privacy-vault',
      hudLabel: 'PRIVACY VAULT 3D'
    });

    mountPrefsSubnav();
    enhanceVoiceAiTab();
    applyCardTilt();

    if (typeof window.initAllNora3DStages === 'function') {
      window.initAllNora3DStages();
    }

    if (typeof window.showTab === 'function' && !window.showTab.__noraSpatialWrapped) {
      const prevShowTab = window.showTab;
      window.showTab = function () {
        const out = prevShowTab ? prevShowTab.apply(this, arguments) : undefined;
        setTimeout(() => {
          enhanceVoiceAiTab();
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
