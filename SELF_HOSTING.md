# Nora Studio 5.0 — Complete Beginner Step-by-Step Self-Hosting Manual

Maintained by **Damien Adams (`Vaztinix`)** and the **Nora Studio Team**.
Never hosted a Discord bot or website before? You are in the right place. Follow **either Option A (recommended visual software)** or **Option B (manual terminal steps)** from top to bottom without skipping a step.

---

## Hardware, Storage & RAM Requirements

Every deployment package validates your computer or VPS before installing. **Nora Setup Assistant** checks your real RAM and free disk space and will refuse installation (`Unable to install due to low Storage / RAM`) if a device falls below the minimum thresholds below:

| Package | What It Runs | Minimum RAM | Recommended RAM | Minimum Free Storage | Recommended Storage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`@nora-studio/site`** (Web Studio Only) | Control panel, Server Manager, Docs, Legal, Status & Team site (Bot offline) | **1,024 MB (1 GB)** | 2,048 MB (2 GB) | **500 MB** | 1.5 GB |
| **`@nora-studio/bot`** (Discord Bot Only) | Headless Discord bot gateway, 72 commands, AutoMod & Anti-Nuke | **1,024 MB (1 GB)** | 2,048 MB (2 GB) | **600 MB** | 2.0 GB |
| **`@nora-studio/full`** (Full Suite) | Discord Bot + Web Studio + NoraAI 1.0.0 + Roblox Sync + SQLite Vault | **2,048 MB (2 GB)** | 4,096 MB (4 GB) | **1,200 MB (1.2 GB)** | 4.0 GB |

> **Important Agreement:** Before provisioning files, you must accept the **Nora Studio Terms of Service, Privacy Policy, and Zero-Tolerance Child Safety Policy** (`/legal`).

---

## Option A: Easiest Method — Use the Downloadable **Nora Setup Assistant** (Recommended for Beginners)

If you do not want to edit config files by hand, let Nora's setup software guide you visually and build everything for you:

1. **Install Node.js (one time only):**
   - Go to [https://nodejs.org/](https://nodejs.org/) and download the **LTS (Long Term Support)** installer (`20.x` or `22.x`).
   - Double-click the downloaded file and keep clicking **Next** -> **Install** -> **Finish** (keep default options checked).
2. **Download Nora Setup Assistant:**
   - Visit your site's **`/install`** page and click **Download Nora Setup Assistant (`Nora-Setup-Assistant.zip`)**.
   - Right-click `Nora-Setup-Assistant.zip` -> click **Extract All...** (Windows) or double-click the `.zip` (macOS).
3. **Launch the Visual Setup Window:**
   - **Windows:** Double-click **`Start-Nora-Setup-Assistant.bat`**.
   - **macOS / Linux:** Open Terminal inside the extracted folder and run `bash Start-Nora-Setup-Assistant.sh`.
   - Your browser will automatically open `http://127.0.0.1:4190`.
4. **Follow the 5 On-Screen Steps:**
   - **Step 1:** Pick whether you want **Web Studio Only**, **Discord Bot Only**, or **Full Suite**.
   - **Step 2:** Click **Browse Folder...** to pick where Nora will save files (for example `Documents\Nora-Studio`). Nora checks your real RAM & free Storage automatically and alerts you if they are too low.
   - **Step 3:** Check every feature you **WANT** (`NoraAI 1.0.0`, `AutoMod Shield`, `Roblox Sync`, `PM2 Auto-Start`, `Docker Kit`, etc.) and uncheck anything you **DO NOT WANT**.
   - **Step 4:** Paste your Discord Bot Token, Application Client ID, Client Secret, Owner Discord ID, and optional Gemini/Roblox keys (cryptographic `ENCRYPTION_KEY` & `SESSION_SECRET` are generated automatically!).
   - **Step 5:** Check the **Terms of Service & Child Safety** agreement box and click **Install & Configure Nora Now**. Nora writes `.env`, `nora.setup.json`, `START_NORA.bat`, `START_NORA.sh`, and `README_FIRST.txt`, and can clone/install/build automatically until you are ready to launch!

---

## Option B: Manual Step-by-Step Guide (From Zero Experience)

### Step 1: Install Required Tools (`Node.js` & `Git`)
1. **Install Node.js:** Download **Node.js 20 LTS** from [nodejs.org](https://nodejs.org/) and run the installer.
2. **Install Git:** Download Git from [git-scm.com/downloads](https://git-scm.com/downloads) and click Next through all defaults.
3. **Verify both work:** Open **Command Prompt** or **PowerShell** (press Windows Key, type `cmd`, press Enter) — or **Terminal** on Mac — and run:
   ```bash
   node -v
   git --version
   ```
   If both print version numbers (for example `v20.18.0`), you are ready!

---

### Step 2: Download Nora & Install Packages
Choose a folder where you want Nora to live (for example your Desktop or Documents), open Terminal inside that folder, and run these 3 lines one by one:

```bash
git clone https://github.com/Vaztinix/nora-studio.git
cd nora-studio
npm install
```

Wait cleanly until `npm install` finishes downloading packages (usually 20–60 seconds).
*(Linux Ubuntu/Debian users: if an image package fails to build, run `sudo apt-get update && sudo apt-get install -y build-essential python3` first and then `npm install`.)*

---

### Step 3: Create Your Discord Bot Application (Skip if Running `Site Only`)
If you want Nora running inside Discord (`@nora-studio/bot` or `@nora-studio/full`), create a free bot in Discord:

1. Open [https://discord.com/developers/applications](https://discord.com/developers/applications) and log in.
2. Click the blue **New Application** button (top right), name it (e.g. `My Nora Bot`), accept Discord's terms, and click **Create**.
3. **Copy your Client ID & Client Secret (needed for Dashboard login):**
   - Click **OAuth2** in the left menu.
   - Copy the **Client ID** and keep it somewhere safe for Step 4.
   - Click **Reset Secret** -> **Copy Client Secret** -> keep it private! Never share this with anyone.
   - Under **Redirects**, click **Add Redirect**, paste **`http://localhost:3000/dashboard`**, and click **Save Changes** at the bottom!
4. **Copy your Bot Token & Select Least-Privilege Gateway Intents:**
   - Click **Bot** in the left menu.
   - **Privacy-First Default (`NORA_INTENT_PROFILE=minimal` — recommended)**: Nora's native **`/` Slash Commands** and **`@Nora` mentions** operate cleanly with **ALL 3 Privileged Gateway Intents turned OFF**.
   - **Optional Standard / Full Intents (`NORA_INTENT_PROFILE=standard|full`)**: Enable only the toggles your server actually needs:
     - **Message Content Intent (`NORA_ENABLE_MESSAGE_CONTENT=true`)**: Optional. Grants access to message text strictly in volatile RAM (`< 4 ms` fast-path / `< 25 ms` ceiling / `0 ms` disk storage) for keyword autoresponders, Anti-Scam link scanning, and retiring prefix commands until **Feb 25, 2027**. Leave **OFF** if using `/` + `@Nora` only.
     - **Server Members Intent (`NORA_ENABLE_MEMBERS=true`)**: Optional. Enables welcome/goodbye cards, join-gate verification, and autorole triggers (`standard` or `full`).
     - **Presence Intent (`NORA_ENABLE_PRESENCES=true`)**: Optional (`full` only). Enables opt-in Team Card availability dots and promoter activity status checks.
   - Click **Save Changes**.
   - Scroll up and click **Reset Token** -> **Yes, do it!** -> **Copy**. Paste it nowhere public!
5. **Invite the Bot to Your Test Discord Server:**
   - Click **OAuth2** -> **URL Generator** in the left menu.
   - Tick **`bot`** and **`applications.commands`**.
   - Under Bot Permissions below, tick **Administrator** (or specific moderation/manage roles permissions).
   - Copy the generated URL at the very bottom, open it in a browser tab, select your Discord server, and authorize!

---

### Step 4: Configure Nora (Setup Assistant CLI or Browser GUI)
Still inside your `nora-studio` folder in Terminal, launch either the visual GUI or terminal wizard:

```bash
# Option 1: Launch Visual Browser Setup Assistant (http://127.0.0.1:4190)
node tools/nora-setup-assistant.js

# Option 2: Interactive Terminal Setup Wizard
npm run setup

# Option 3: Instant Site-Only Preset (Non-interactive)
node scripts/setup-assistant.js --mode=site --target-dir=. --port=3000 --accept-tos
```

This checks your device's RAM & free Storage, writes `.env` + `nora.setup.json` + `START_NORA.bat` / `START_NORA.sh`, and generates private cryptographic `ENCRYPTION_KEY` & `SESSION_SECRET` tokens.

---

### Step 5: Index NoraAI & Build the Website
Run these two quick commands so Nora's local AI brain and minified production site are ready:

```bash
npm run train
npm run build
```

---

### Step 6: Start Nora!
Pick the command matching the mode you chose (or just double-click **`START_NORA.bat`** created inside your folder!):

```bash
# Web Studio Only (Dashboard + Docs + Status at http://localhost:3000 — Discord Bot stays offline)
npm run web

# Discord Bot Core Only (Connects bot to Discord — no website)
npm run bot

# Full Integrated Suite (Both Discord Bot + Web Dashboard together)
npm run full
```

Now open your web browser and visit:
- **Home Page:** `http://localhost:3000/`
- **Dashboard & Server Manager:** `http://localhost:3000/dashboard`
- **Live / Offline Cluster Status:** `http://localhost:3000/status`
- **Owner Console:** `http://localhost:3000/owner`

#### Optional: Run with Docker Compose
```bash
docker compose --profile site up -d   # Web Studio Only
docker compose --profile bot up -d    # Bot Only
docker compose --profile full up -d   # Full Suite
```

---

## Step 7: Common Beginner Problems & Instant Fixes

| Problem | Why It Happened | Exact Fix |
| :--- | :--- | :--- |
| **`Unable to install due to low Storage / RAM`** | Device or target drive lacks minimum required RAM or free disk space. | Free disk space on your target drive, or choose `Web Studio Only` (`500 MB` disk / `1 GB` RAM min). |
| **`TOKEN is invalid` or Bot won't come online** | Extra spaces in `.env` or you copied `Client Secret` instead of `Bot Token`. | Open Developer Portal -> **Bot** -> **Reset Token** and paste the long token as `TOKEN=...` with no quotes or spaces. |
| **`Disallowed intents`** | Your `.env` requests a privileged intent (`NORA_INTENT_PROFILE=standard|full`) that is toggled OFF in Discord Developer Portal. | Either match `.env` to `NORA_INTENT_PROFILE=minimal` (`/` + `@Nora` with zero privileged intents) or toggle ON only the specific matching intent under **Bot** in Discord Developer Portal. |
| **Discord login says `Invalid OAuth2 redirect_uri`** | Discord Redirect URL doesn't match the site URL. | Under **OAuth2 -> Redirects**, make sure `http://localhost:3000/dashboard` matches your `.env` `PORT`. |
| **`EADDRINUSE: port 3000 already in use`** | Another terminal or app is already using port 3000. | Change `PORT=3001` in `.env` (or close the existing Node terminal) and update your OAuth redirect URL. |
| **Need help from humans?** | Configuration or security question | Visit **`/support`** on the website or ask in our official Discord server. |
