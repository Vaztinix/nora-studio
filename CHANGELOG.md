# Changelog

## [5.0.0-rc.3] — 2027 Comeback Edition, Community Manager, Gemini Limits, Visual Voice AI & Smart GIF Chat
### Added
- **Rebuilt Community Manager (`/dashboard`) & Google Gemini Plan Limits (`src/web/dashboard.html`, `src/utils/aiCreditManager.js`, `src/api/routes/guilds.js`)**:
  - Replaced legacy Server Manager UI with **Community Manager** ("We build it — your community commands it"), unified `#nora-cm-ai-demand-bar`, and per-module Gemini shortcuts.
  - Added `#gemini-limits-panel` inside Settings (`#view-prefs`) alongside synchronized controls in `#tab-ai`, backed by `GET/POST /api/guilds/:guildId/ai-settings` enforcing **Free** (`1,000/d`, `12 RPM`, max `35%` GIF) vs **Studio Pro** (`5,000/d`, `60 RPM`, `gemini-3.8-flash`, max `45%` GIF) caps.
- **Visual Voice AI HUD & Probabilistic GIF Text Chat (`src/utils/gifEngine.js`, `src/events/chatAI.js`, `src/utils/noraVoiceAIManager.js`, `src/commands/utility/voiceAI.js`)**:
  - Upgraded Voice AI with real-time HUD states (**Listening**, **Thinking**, **Speaking**), live latency telemetry, and RAM-only audio disclosure; removed broken 404 Giphy URL and `Milo's World` artifacts.
  - Built `gifEngine.js` using volatile RAM `sharp` frame-0 extraction so Gemini Vision reads incoming GIFs and selects verified `200 image/gif` SFW reaction GIFs randomly (`28%` default, capped `<= 45%`, cooldown + serious-turn suppression).
- **2027 Legal Charter (`Policy Version 2027.1`), Google SEO & Local-Only Silent Broadcast Videos**:
  - Updated `src/web/legal.html` and `LEGAL_NOTICE.md` to take effect **January 5, 2027**.
  - Added `nora-worth-the-wait.jpg`, `nora-voice-gif-ai.jpg`, and Voice HUD banners; added `WebSite` + `FAQPage` JSON-LD on `/`; rebuilt silent WebM broadcast assets strictly locally under gitignored `Broadcast-Media-Local/`.

## [5.0.0-rc.2] — Security Hardening, Privacy Controls, Mobile UX & Indexing Candidate
### Added
- **Security Center, Read-Only Guild Audit & Test-Guild Simulation (`src/web/dashboard.html`, `src/index.js`, `src/api/routes/guilds.js`)**: Added `GET /api/security-center/overview`, `GET /api/guilds/:guildId/security-audit`, and `POST /api/guilds/:guildId/simulate-action` dry-run validator (`ban`, `quarantine`, `purge`, `bulkrole`, `lock` with `mutatedLiveGuild: false`).
- **Team Directory Audit Trail (`src/utils/teamAudit.js`, `GET /api/team/audit`)**: Added immutable audit logging for staff card mutations and profile imports alongside Studio Audit Log panel.
- **Canonical Command Metrics (`src/utils/commandStats.js`)**: Unified **72** command module counts across runtime stats, Public API (`/api/public/stats`), installers, docs, and status telemetry.
- **AI Crawler & SEO Manifests (`src/web/llms-full.txt`, updated `src/web/sitemap.xml`, `src/web/robots.txt`)**: Added image sitemap entries, canonical URLs, `noindex` on utility/admin pages, lowercase `src/web/ai.html`, and representative rounded media showcase cards (`src/web/media/*.jpg`).

### Changed
- **Dependencies & Security Headers (`package.json`, `src/web/_headers`, `src/index.js`)**: Upgraded `minimatch`, `mongoose`, and `mongodb` via overrides (`npm audit --audit-level=low` = 0 vulnerabilities); removed unused Tailwind CDN (`team.html`, `owner.html`); enforced HSTS, frame protections (`X-Frame-Options` + `frame-ancestors`), and CSP without `'unsafe-eval'`.
- **Team Privacy & Status Confidentiality (`src/database/models/UserPrefs.js`, `src/api/routes/status.js`, `src/web/team.html`, `src/web/status.html`)**: Made staff User IDs, availability dots, bios, and external links opt-in (hidden by default with opaque keys); restricted `/api/status/report`, `/api/status/shards/simulate`, and `/api/status/updates` to operator auth while sanitizing public telemetry and auto-expiring synthetic test incidents.
- **Least-Privilege Intents, Billing, Games & Mobile i18n**: Added `NORA_INTENT_PROFILE` (`minimal|standard|full`), unified `/billing` session token checks, added retry + cache fallback on `/games` leaderboards, reconciled `< 4 ms` / `< 25 ms` RAM latency copy, improved mobile touch targets/tables in `flux-ui.css`, and extended `translate.js` to image `alt`, status labels, and visual cards.

## [5.0.0-rc.1] — Pre-Release Candidate
### Added
- **Tester Lock Guard (`src/utils/testerAccessGuard.js`)**: Enforces 3-ID tester allowlist across Discord event dispatch (`eventHandler.js`), command handlers, and 16 background schedulers while keeping the bot online cleanly.
- **Public `Tester Login`, `/tester` Portal & Universal `Tester Stage`**: Bottom-corner Discord login pop-up layered above the hiatus screen, `/tester` & `/api/tester-portal/*` verification and notes endpoints, and floating `Tester Stage` widget with pre-logout copy-notes confirmation.
- **11-Language Localization Engine**: Added `src/web/translate.js`, 10 `/i18n/<lang>.json` bundles (`es`, `fr`, `de`, `pt`, `it`, `ru`, `hi`, `ja`, `ko`, `zh`), and `src/utils/i18n.js` command/payload localization across 71 bot commands.
- **Nora Setup Assistant (`tools/nora-setup-assistant.js`, `scripts/setup-assistant.js`)**: Browser wizard, downloadable `Nora-Setup-Assistant.zip`, host RAM/storage preflight checks, ToS gate, and automated env/script generation.
- **Modular Workspace Entrypoints**: `@nora-studio/bot`, `@nora-studio/site`, `@nora-studio/full`, and multi-profile `docker-compose.yml`.
- **Nora AI Control Plane & Per-Server Audit Logs**: `GET/POST/DELETE /api/guilds/:guildId/ai-logs`, multimodal image preview lightbox, multi-turn clarification flow, and live work status HUD.
- **Smooth Telemetry & Offline Snapshot Preservation**: Monotone cubic Bezier HSL-blended `/status` curves, side-by-side working/dead ping readouts, and `GET /api/status/report`.
- **Team Card Studio Upgrades**: Full Discord profile import, custom links with title/SVG logo detection, fixed scrollable bio cards, and badge/card visibility controls.
- **Legal, Docs, Rewards & Notifications**: Dedicated Child Safety and Nora Services policies, sidebar **Find** filters, multi-week streak Weekly Rewards scaling, Notification Grouping, and custom reminder delays.

### Changed
- **Obsidian Design System (`flux-ui.css`, `flux-ui.js`)**: Unified sky-blue ambient accents, high-contrast white typography, clean top dropdown menus, Search Center `G`-chord navigation (`Ctrl+K` / `Cmd+K`), and responsive collapsible Server Manager sidebar.
- **Session Lifecycle Hardening**: 7-day `nora_sess_` expiration with immediate revocation and DB destruction on `/api/auth/logout`, plus `/dashboard` seamless OAuth handoff for `state=nora_tester_portal`.
- **Documentation & Governance**: Rewrote `README.md`, `SELF_HOSTING.md`, `SECURITY.md`, `CONTRIBUTING.md`, `RELEASES/v5.0.0-rc.1.md`, and GitHub issue/PR templates.
