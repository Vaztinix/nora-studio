# Changelog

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
