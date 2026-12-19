<div align="center">

# Nora 5.0 (`v5.0.0-rc.3` — 2027 Comeback Edition)

**Privacy-first Discord Community Manager ("We Build, You Command"), Visual Voice AI HUD, smart GIF-enabled text chat, Google Gemini Free & Studio Pro quota controls in Settings, 72 Components V2 command modules, Security Center dry-run simulation, and 11-language Flux web studio by Nora Studios.**

[![Version](https://img.shields.io/badge/release-v5.0.0--rc.3-38bdf8?style=flat-square&labelColor=08090a&color=0f1014)](RELEASES/v5.0.0-rc.3.md)
[![Relaunch](https://img.shields.io/badge/public_relaunch-Jan_5%2C_2027-f7f8f8?style=flat-square&labelColor=08090a&color=0f1014)](https://vaztinix.dev/status)
[![Languages](https://img.shields.io/badge/languages-11-38bdf8?style=flat-square&labelColor=08090a&color=0f1014)](src/web/translate.js)
[![Commands](https://img.shields.io/badge/commands-72-f7f8f8?style=flat-square&labelColor=08090a&color=0f1014)](src/commands)
[![Audit](https://img.shields.io/badge/npm_audit-0_vulnerabilities-4cb782?style=flat-square&labelColor=08090a&color=0f1014)](package.json)
[![Live Servers](https://img.shields.io/endpoint?url=https://api.vaztinix.dev/api/public/badge?metric=servers&format=shields&style=flat-square&labelColor=08090a)](https://vaztinix.dev/status)

[Pre-Release Notes](RELEASES/v5.0.0-rc.3.md) &bull; [Self-Hosting Manual](SELF_HOSTING.md) &bull; [Live Site](https://vaztinix.dev) &bull; [Docs](https://vaztinix.dev/docs) &bull; [Slash Guide](https://vaztinix.dev/slash-commands) &bull; [NoraAI](https://vaztinix.dev/ai) &bull; [Games](https://vaztinix.dev/games) &bull; [System Status](https://vaztinix.dev/status) &bull; [2027 Legal](https://vaztinix.dev/legal)

<br>

<img src="src/web/media/nora-banner-studio.jpg" alt="Nora 5.0 by Nora Studios — Privacy-First Discord Infrastructure Banner" width="880" />

</div>

---

## Operational Status (`v5.0.0-rc.3` Pre-Release)

Nora is currently in **Pre-Release (`v5.0.0-rc.3`)** ahead of the **January 5, 2027** comeback for **100+ communities**, backed by updated **2027 Terms & Privacy (`v2027.1`, effective Jan 5, 2027)**.

- **Least-Privilege Intent Profiles (`src/index.js`)**: Supports `NORA_INTENT_PROFILE=minimal|standard|full` alongside `NORA_ENABLE_MESSAGE_CONTENT`, `NORA_ENABLE_MEMBERS`, and `NORA_ENABLE_PRESENCES`. Native `/` Slash Commands and `@Nora` Mention parity execute cleanly with privileged intents turned OFF.
- **Bot Community & Event Lock (`src/utils/testerAccessGuard.js`)**: Runs under the 3-ID pre-release tester lock (`1214048435632603137`, `930089787052916797`, `1367049859114205234`), pausing automated sweeps outside authorized tester servers.
- **Universal `Tester Stage` & `Tester Login`**: Authorized Discord testers bypass the public hiatus banner via `/tester` and sync persistent testing scratchpads across views.

See [RELEASES/v5.0.0-rc.3.md](RELEASES/v5.0.0-rc.3.md) and [CHANGELOG.md](CHANGELOG.md) for complete release notes.

---

## Security & Privacy Leadership

- **Zero-Access Volatile RAM Model**: Message inspection executes on a **`< 4 ms` fast-path** inside volatile RAM with a **`< 25 ms` hard volatile ceiling** and **`0 ms` persistent chat storage**—messages are never archived to disk or sold.
- **Security Center & Dry-Run Simulation (`/dashboard#security-center`)**:
  - `GET /api/security-center/overview` — Live gateway intents & permissions, connected Discord/Roblox Open Cloud accounts, active session count, retention guarantees, third-party asset disclosures, and combined audit trail.
  - `GET /api/guilds/:guildId/security-audit` — Non-destructive guild score evaluating bot role hierarchy, dangerous admin role exposure, AutoMod, Anti-Nuke, and verification posture.
  - `POST /api/guilds/:guildId/simulate-action` — Test-guild simulation engine for `ban`, `quarantine`, `purge`, `bulkrole`, and `lock` returning blockers, permission checks, and audit previews (`mutatedLiveGuild: false`).
- **Privacy-First Staff Directory (`/team`)**: Public team cards default personal User IDs, live availability indicators, bios, and cross-platform links to **hidden** (opt-in inside Team Card Studio), enforce strict server-side per-card authorization, and record immutable edit logs (`/api/team/audit`).
- **Operator-Protected Status Diagnostics**: `/api/status/public` serves clean public uptime, incident postmortems (`INC-*`), and latency timelines with automatic synthetic-test filtering, while `/api/status/report`, `/api/status/shards/simulate`, and `/api/status/updates` require authenticated Admin/Owner credentials.
- **Enforced HTTP Security**: Enforced `Content-Security-Policy` (no `'unsafe-eval'`, no Tailwind CDN), `Strict-Transport-Security: max-age=31536000; includeSubDomains`, strict `X-Frame-Options` & `frame-ancestors`, and AES-256-GCM encryption for stored secrets.
- **Dependabot Clean**: All open dependency advisories resolved (`npm audit --audit-level=low` = `0 vulnerabilities`).

---

## Architecture & Product Surfaces

| Route | Workspace | Highlights |
| :--- | :--- | :--- |
| **`/`** | Showcase & Explorer | Interactive Flux workspace preview, **72-Command** explorer, localized visual showcase (`src/web/media/`), and live Public API code examples. |
| **`/dashboard`** | Community Manager, Gemini Limits & Security Center | Rebuilt **Community Manager** ("You Command"), Settings-managed **Gemini Free (1,000/d) & Pro (5,000/d)** limits, Visual Voice & GIF controls, AutoMod, Velocity Slowmode, Verification, Leveling, Tickets, NoraAI Copilot, and **#security-center** + Read-Only Audit / Simulation Mode. |
| **`/games`** | Nora Games Hub | **5 PC & mobile skill games** (*2048 Neon Merge*, *Cyber Serpent*, *Frost Memory*, *Reflex Blitz*, *Nora Overdrive*) with touch swipe controls, Discord XP, and cached-resilient leaderboards. |
| **`/slash-commands`** | Slash & `@Nora` Guide | Interactive simulator, mobile autocomplete tips, least-privilege benefits, and **February 25, 2027** legacy prefix sunset timeline. |
| **`/ai`** | NoraAI Architecture | Multimodal Gemini configuration engine, consent-gated screenshot review, interactive examples, and `< 4 ms` / `< 25 ms` RAM guarantees. |
| **`/docs`** | Docs & Public Developer API | Architecture reference, **72** command matrix, zero-auth **Public Developer API** (`/api/public/stats`, SVG badges, `/api/public/fun`), and Least-Privilege Self-Hosting manual. |
| **`/status`** | Live & Preserved Status | Real-time & preserved downtime continuity, 90-day component history, smooth HSL latency curves, and sanitized public incident tracking. |
| **`/team`** | Staff Directory & Studio | Privacy-default opt-in directory cards, Discord profile importer, and immutable profile audit log viewer. |
| **`/verify`**, **`/billing`**, **`/install`**, **`/support`**, **`/legal`** | Community & Legal Portals | Roblox Open Cloud linking, Discord Store & entitlement status, downloadable `Nora-Setup-Assistant.zip`, Child Safety policy, and 1-click `/mycard` data erasure. |
| **`/#media-kit`** (`src/web/media/`) | Nora Studios Broadcast & Media Kit | 30-second Nora Commercial Ad (`nora-studio-ad-30s.webm`), Livestream Intro/Outro WebMs, crisp Linear Obsidian UI showcase graphics, and 4 downloadable Nora Studios banners. |

---

## Public Zero-Auth Developer API (`https://api.vaztinix.dev`)

Server owners and bot developers can integrate live Nora stats cleanly with zero API key:

```js
const [stats, fun] = await Promise.all([
  fetch('https://api.vaztinix.dev/api/public/stats').then((r) => r.json()),
  fetch('https://api.vaztinix.dev/api/public/fun').then((r) => r.json())
]);
console.log(stats.servers, stats.members, stats.commands, fun.supportedLanguages);
```

- **Markdown / HTML SVG Badges**: `https://api.vaztinix.dev/api/public/badge/{servers|members|status|ping|commands|uptime}.svg`
- **Shields.io JSON Endpoint**: `https://api.vaztinix.dev/api/public/badge?metric=servers&format=shields`
- **AI Crawler Manifests**: [`https://vaztinix.dev/llms.txt`](https://vaztinix.dev/llms.txt) &bull; [`https://vaztinix.dev/llms-full.txt`](https://vaztinix.dev/llms-full.txt) &bull; [`https://vaztinix.dev/sitemap.xml`](https://vaztinix.dev/sitemap.xml)

---

## Multilingual Support (11 Languages)

Nora supports **English (`en`)**, **Spanish (`es`)**, **French (`fr`)**, **German (`de`)**, **Portuguese (`pt`)**, **Italian (`it`)**, **Russian (`ru`)**, **Hindi (`hi`)**, **Japanese (`ja`)**, **Korean (`ko`)**, and **Chinese (`zh`)**:

- **Full Site & Media Translation (`src/web/translate.js`, `src/web/i18n/*.json`)**: Translates text nodes, placeholders, tooltips, image `alt` descriptions, media locale badges, `<option>` labels, and dynamic pricing cleanly while restoring exact English source on reset.
- **Bot & Slash Schema Localization (`src/utils/i18n.js`, `src/utils/i18n_bot_bundle.json`)**: Populates `description_localizations` across all **72** command modules plus localized embeds and Components V2 replies.

---

## 72 Command Modules (`src/commands/`)

All **72** modular commands under `src/commands/` use native Discord Components V2 (`flags: 32768`) with full `/` and `@Nora` parity (plus retiring `n!`, `n?`, `!bl`, `!tag` prefixes until **February 25, 2027**):

| Category | Focus Highlights |
| :--- | :--- |
| **Moderation** (`src/commands/moderation`) | `ban`, `tempban`, `kick`, `mute`, `warn`, `purge`, `case`, `lock`, `adaptiveslowmode`, `agesuspension`, `autoresponder`, `reactionrole`, `sticky`, `bulkrole` |
| **Utility** (`src/commands/utility`) | `help`, `info`, `language`, `mycard`, `afk`, `reminder`, `ticket`, `verify`, `avatar`, `serverinfo`, `userinfo`, `ping`, `support` |
| **Fun & Games** (`src/commands/fun`) | `arcade`, `giveaway`, `starboard`, `counting`, `christmas`, `easteregg`, `secret`, `profile` |
| **Setup & Leveling** (`src/commands/setup`, `src/commands/leveling`) | `setup` panels, `rank` SVG card generator, text + voice `leaderboard` |
| **Owner** (`src/commands/owner`) | Restricted maintenance & diagnostic controls |

---

## Self-Hosting & Modular Packages

See [SELF_HOSTING.md](SELF_HOSTING.md) for detailed instructions. Quick setup:

```bash
git clone https://github.com/Vaztinix/nora-studio.git
cd nora-studio
npm install
npm run setup     # Configure modules & least-privilege intents (NORA_INTENT_PROFILE=minimal|standard|full)
npm run train     # Index commands -> aura_vector_graph.json
npm run build     # Build dist/ & enforce scripts/safety_filter.js + scripts/security_guard.js
npm run full      # Launch Web Studio + Bot + NoraAI (or npm run web / npm run bot)
```

Also launch the browser setup wizard anytime via `node tools/nora-setup-assistant.js` or download `Nora-Setup-Assistant.zip` at [`/install`](https://vaztinix.dev/install).

---

## Credits & Governance

- **Studio**: **Nora Studios**
- **Founder & Lead Architect**: **Damien Adams** (`Vaztinix` &bull; Discord `1214048435632603137`)
- **Security Policy**: [SECURITY.md](SECURITY.md) &bull; **Contribution & Legal**: [CONTRIBUTING.md](CONTRIBUTING.md) &bull; [LEGAL_NOTICE.md](LEGAL_NOTICE.md)
- **Official Site**: [https://vaztinix.dev](https://vaztinix.dev) &bull; **YouTube**: [@Vaztinix](https://www.youtube.com/@Vaztinix)
