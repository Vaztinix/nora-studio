<!-- HTML / Website Footer or Server Portal -->
<img src="https://vaztinix.dev/api/public/badge/servers.svg" alt="Nora Servers">
<img src="https://vaztinix.dev/api/public/badge/status.svg" alt="Nora Status">

<!-- GitHub README Markdown / Shields.io Dynamic Endpoint -->
![Nora Servers](https://img.shields.io/endpoint?url=https://vaztinix.dev/api/public/badge?metric=servers&format=shields)




<div align="center">

# Nora 5.0 (`v5.0.0-rc.1`)

**Discord community infrastructure, Components V2 command runtime, and web control panel by Nora Studios.**

[![Version](https://img.shields.io/badge/release-v5.0.0--rc.1-38bdf8?style=flat-square&labelColor=08090a&color=0f1014)](RELEASES/v5.0.0-rc.1.md)
[![Relaunch](https://img.shields.io/badge/public_relaunch-Jan_5%2C_2027-f7f8f8?style=flat-square&labelColor=08090a&color=0f1014)](https://vaztinix.dev/status)
[![Languages](https://img.shields.io/badge/languages-11-38bdf8?style=flat-square&labelColor=08090a&color=0f1014)](src/web/translate.js)
[![Commands](https://img.shields.io/badge/commands-71-f7f8f8?style=flat-square&labelColor=08090a&color=0f1014)](src/commands)
[![Privacy](https://img.shields.io/badge/architecture-Zero--Access-4cb782?style=flat-square&labelColor=08090a&color=0f1014)](SECURITY.md)

[Pre-Release Notes](RELEASES/v5.0.0-rc.1.md) &bull; [Self-Hosting Manual](SELF_HOSTING.md) &bull; [Live Site](https://vaztinix.dev) &bull; [Docs](https://vaztinix.dev/docs) &bull; [System Status](https://vaztinix.dev/status) &bull; [Tester Portal](https://vaztinix.dev/tester) &bull; [Legal](https://vaztinix.dev/legal)

</div>

---

## Operational Status (`v5.0.0-rc.1` Pre-Release)

Nora is currently in **Pre-Release (`v5.0.0-rc.1`)** ahead of the **January 5, 2027** public V3 relaunch.

- **Bot Community & Event Lock (`src/utils/testerAccessGuard.js`)**: The Discord bot runs online under a strict 3-ID lock (`1214048435632603137`, `930089787052916797`, `1367049859114205234`). Passive guild events, background community schedulers, giveaways, auto-archiving, and Roblox sync do not execute outside guilds owned by those accounts, and outsider commands return an ephemeral lock notice.
- **Hiatus Notice & Bottom-Corner `Tester Login`**: Non-local visitors see the hiatus overlay on public routes along with a persistent **`Tester Login`** pop-up in the bottom-left corner (`#nora-tester-login-popup`) and dedicated [`/tester`](https://vaztinix.dev/tester) portal.
- **Universal `Tester Stage`**: Authorized Discord logins unlock the site, remove the hiatus overlay, and open the floating **`Tester Stage`** scratchpad across every page (`localStorage` + `/api/tester-portal/notes`). Logging out triggers a confirmation modal to copy saved notes before closing and revoking the session.

See [RELEASES/v5.0.0-rc.1.md](RELEASES/v5.0.0-rc.1.md) and [CHANGELOG.md](CHANGELOG.md) for the complete changelog.

---

## Architecture & Product Surfaces

Nora combines a Node.js / Express backend (`src/index.js`), a `discord.js` v14 bot client (`src/handlers/`, `src/events/`, `src/commands/`), SQLite WAL persistence (`src/database/`), and 19 dark-theme web workspaces served from `src/web/` (`dist/`).

### Web Workspaces (`src/web/`)

| Route | View | Key Capabilities |
| :--- | :--- | :--- |
| **`/`** | Landing & Showcase | Product stage switcher, command explorer, sky-blue obsidian surfaces, navigation dropdowns, footer, and `Tester Login` / `Tester Stage`. |
| **`/dashboard`** | Server Manager | Collapsible navigation rail, grid/list server selector with filters, **Setup / Analytics / Interaction Studio / Utility Suite** tabs, **Nora AI** control plane (copy, toggles, emojis, card art, clarification prompts, image lightbox, per-guild change logs & revert), **Profile Inventory & Weekly Rewards** (multi-week streak scaling), **Notifications** (grouping & custom delays), and **Settings**. |
| **`/status`** | System Telemetry | Minimalist live cluster overview with smooth monotone cubic Bezier HSL-blended latency curves, side-by-side live vs. preserved offline baselines (`status_snapshot.json`), shard simulator, and incident history. |
| **`/team`** | Team Directory & Card Studio | Fixed-size scrollable bio cards, full Discord profile import (animated avatars/banners, colors, display name, ID), up to 2 custom links with title and monochrome SVG logo detection, and visibility toggles. |
| **`/docs`** | Documentation Hub | Command directory, API endpoints, Nora AI guide, Profile/Rewards, Notifications, Team Card Studio, Self-Hosting manual, and left-sidebar live **Find** filter. |
| **`/legal`** | Privacy, ToS, Child Safety & Services | Full-length Terms of Service, Zero-Access Privacy Policy, dedicated **Child Safety** and **Nora Services** policies, and sidebar **Find** search. |
| **`/install`** | Bot Invite & Self-Hosting | Separated **Add Nora to Discord** flow vs. self-hosting packages (`site`, `bot`, `full`) and downloadable **Nora Setup Assistant** launcher (`Nora-Setup-Assistant.zip`). |
| **`/tester`** | Tester Portal | Discord OAuth2 verification (`state=nora_tester_portal`), 7-day `nora_sess_` issuance (`POST /api/tester-portal/session`), allowlist check (`GET /api/tester-portal/verify`), and persistent note sync. |
| **`/support`**, **`/verify`**, **`/ai`**, **`/billing`**, **`/arcade`** | Utility & Community Portals | Internal support guides, Roblox Open Cloud verification, neural architecture overview, Studio Pro billing FAQ, and Discord Activity launcher. |

### Command Palette & Keyboard Shortcuts (`src/web/flux-ui.js`)

Press **`Ctrl + K`** (Windows/Linux) or **`Cmd + K`** (macOS) or **`/`** anywhere outside text inputs to open Search Center. Sequence shortcuts (`G` followed by key) work both inside the modal and globally:

| Chord | Destination | Chord | Destination |
| :--- | :--- | :--- | :--- |
| `G` then `H` | Home (`/`) | `G` then `L` | Legal & Privacy (`/legal`) |
| `G` then `D` | Server Manager (`/dashboard`) | `G` then `I` | Install & Setup (`/install`) |
| `G` then `O` | Documentation (`/docs`) | `G` then `A` | Neural AI Showcase (`/ai`) |
| `G` then `S` | System Status (`/status`) | `G` then `B` | Billing FAQ (`/billing`) |
| `G` then `U` | Support Hub (`/support`) | `G` then `V` | Roblox Verification (`/verify`) |
| `G` then `T` | Team Directory (`/team`) | `G` then `P` | Tester Portal (`/tester`) |

---

## Multilingual Support (11 Languages)

Nora supports **English (`en`)**, **Spanish (`es`)**, **French (`fr`)**, **German (`de`)**, **Portuguese (`pt`)**, **Italian (`it`)**, **Russian (`ru`)**, **Hindi (`hi`)**, **Japanese (`ja`)**, **Korean (`ko`)**, and **Chinese (`zh`)**:

- **Site Translation (`src/web/translate.js`)**: Rewrites visible DOM text nodes, attributes, `<option>` labels (preserving dynamic `#channel` / guild names), and `<title>` cleanly in memory when switching languages, restoring exact original English text when returning to `en`. Language packs are bundled in `src/web/i18n/*.json`.
- **Discord Bot Localization (`src/utils/i18n.js`, `src/utils/i18n_bot_bundle.json`)**: Applies localized metadata across registered slash command definitions (`description_localizations`) and translates outbound interaction replies, embeds, and Components V2 containers per guild/user preference (`/language`).

---

## Bot Capabilities & 71 Command Modules

All command modules under `src/commands/` use native Discord Components V2 (`flags: 32768`, Containers, TextDisplays, Separators, ActionRows) with prefix support (`n!`, `n?`, `!bl`, `@Nora`):

| Category | Modules | Highlighted Systems |
| :--- | :---: | :--- |
| **Moderation** (`src/commands/moderation`) | 29 | `ban`, `tempban`, `kick`, `mute`, `warn`, `purge`, `case`, `lock`, `adaptiveslowmode`, `agesuspension`, `autoresponder`, `reactionrole`, `sticky`, `bulkrole`, `youtube` |
| **Utility** (`src/commands/utility`) | 24 | `help`, `info`, `language`, `mycard`, `afk`, `reminder`, `ticket`, `verify`, `avatar`, `serverinfo`, `userinfo`, `ping`, `support` |
| **Fun & Community** (`src/commands/fun`) | 10 | `arcade` (Overdrive Activity), `giveaway`, `starboard`, `counting`, `christmas`, `easteregg`, `secret`, `profile` |
| **Setup & Policy** (`src/commands/setup`) | 3 | Interactive `setup` panel, onboarding configuration, security policy toggles |
| **Leveling** (`src/commands/leveling`) | 2 | `rank` card generator, text + voice `leaderboard` |
| **Owner** (`src/commands/owner`) | 3 | Restricted owner diagnostics and maintenance controls |

---

## Self-Hosting & Modular Packages

Full beginner instructions live in [SELF_HOSTING.md](SELF_HOSTING.md). Two provisioning paths are supported:

### Option A: Nora Setup Assistant

Run the local setup assistant UI in your browser or download `Nora-Setup-Assistant.zip` from `/install` (`/api/download/setup-assistant`):

```bash
node tools/nora-setup-assistant.js
```

The Setup Assistant checks real host RAM and free disk space (`/api/install/preflight`), enforces Terms of Service and Child Safety acceptance, lets you choose which features to enable, generates `ENCRYPTION_KEY` and `SESSION_SECRET`, builds `dist/`, and outputs `START_NORA.bat` / `START_NORA.sh`.

### Option B: Modular NPM Entrypoints & CLI Setup

```bash
git clone https://github.com/Vaztinix/nora-studio.git
cd nora-studio
npm install
npm run setup
```

| Package | Script | Min RAM / Disk | Rec RAM / Disk | Runtime Scope |
| :--- | :--- | :--- | :--- | :--- |
| **`@nora-studio/site`** | `npm run web` | 1 GB / 500 MB | 2 GB / 1.5 GB | Express web dashboard, docs, status, legal, and team portal (`WEB_ONLY=true`, bot offline). |
| **`@nora-studio/bot`** | `npm run bot` | 1 GB / 600 MB | 2 GB / 2.0 GB | Headless Discord bot client (`BOT_ONLY=true`, web server disabled). |
| **`@nora-studio/full`** | `npm run full` | 2 GB / 1.2 GB | 4 GB / 4.0 GB | Full stack: Discord bot + web studio + Nora AI + SQLite WAL + Cloudflare Tunnel support. |

Useful maintenance scripts in `package.json`:
- `npm run build` — Copies `src/web` to `dist/` and runs `scripts/safety_filter.js` secret scanning.
- `npm run train` — Indexes commands and schemas into `aura_vector_graph.json` (`scripts/train_nora_ai.js`).
- `npm test` — Runs `scripts/safety_filter.js` over build output.

---

## Privacy & Security Architecture

- **Volatile RAM Processing**: AutoMod filters, prefix command parsing, and message checks execute in volatile memory without writing raw Discord messages to disk.
- **Encrypted Credential Storage**: Stored Discord tokens (`Session.discordToken`) and sensitive integrations use AES-256-GCM encryption (`src/utils/security.js`, `ENCRYPTION_KEY`).
- **7-Day Rolling Sessions & Immediate Revocation**: Web sessions (`nora_sess_...`) expire after 7 days, support generation-marker global invalidation (`POST /api/user/sessions/expire-all`), and destroy DB rows + revoke active tokens immediately on `POST /api/auth/logout`.
- **Automated Leak Guard**: `scripts/safety_filter.js` scans build artifacts before completion and aborts if Discord bot tokens, webhook URLs, Slack keys, or Google API keys appear inside web outputs.
- **Strict Tester Lock (`src/utils/testerAccessGuard.js`)**: Active during pre-release hiatus (`NORA_COMMUNITY_LOCK !== 'false'`), isolating live Discord gateway actions and background schedulers exclusively to allowlisted testers.

For reporting vulnerabilities, see [SECURITY.md](SECURITY.md).

---

## Repository Structure

```text
packages/
  nora-bot/              # @nora-studio/bot headless runtime wrapper
  nora-site/             # @nora-studio/site web-only wrapper
  nora-full/             # @nora-studio/full production bot + web wrapper
scripts/
  setup-assistant.js     # Interactive CLI setup wizard
  train_nora_ai.js       # Local AI corpus builder -> aura_vector_graph.json
  safety_filter.js       # Pre-build credential leak scanner
  build_i18n_bundles.js  # 10-language site & bot bundle generator
tools/
  nora-setup-assistant.js # Browser-based installer UI server (port 4190)
src/
  api/                   # Auth middleware, guild/admin/settings/status/studio routes
  bot/                   # Ticket & moderation engines + gateway middleware
  commands/              # 71 Discord Components V2 commands across 6 categories
  database/              # Sequelize models (SQLite WAL), migrations & seed helpers
  events/                # Discord gateway event listeners
  handlers/              # Command registration & central event dispatcher (with tester lock)
  utils/                 # Guard, encryption, i18n, AI brains, schedulers & managers
  web/                   # 19 HTML workspaces, flux-ui.css/js, translate.js, i18n/, nora-lockout.js
dist/                    # Generated production web distribution bundle
RELEASES/                # Versioned pre-release and release announcements
```

---

## Credits & Channels

- **Studio**: **Nora Studios**
- **Founder & Lead Architect**: **Damien Adams** (`Vaztinix` &bull; Discord `1214048435632603137`)
- **Official Site**: [https://vaztinix.dev](https://vaztinix.dev)
- **Support Hub**: [https://vaztinix.dev/support](https://vaztinix.dev/support)
- **YouTube**: [@Vaztinix](https://www.youtube.com/@Vaztinix)
- **Legal Notice & Contribution Rules**: [LEGAL_NOTICE.md](LEGAL_NOTICE.md) &bull; [CONTRIBUTING.md](CONTRIBUTING.md)
