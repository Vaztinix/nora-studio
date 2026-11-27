#!/usr/bin/env node
/**
 * Nora Studio 5.0 — CLI Setup Assistant (`npm run setup`)
 * Shares hardware validation, directory selection, ToS gate & feature toggles with tools/nora-setup-assistant.js.
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { execSync } = require('child_process');
const {
  HARDWARE_SPECS,
  ASSISTANT_I18N,
  getAssistantLocale,
  inspectHardware,
  provisionNoraDirectory
} = require('../tools/nora-setup-assistant');

function parseArgs(argv) {
  const args = {};
  for (const a of argv) {
    if (!a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq === -1) args[a.slice(2)] = true;
    else args[a.slice(2, eq)] = a.slice(eq + 1);
  }
  return args;
}

function ask(rl, question, defaultVal = '') {
  return new Promise((resolve) => {
    const suffix = defaultVal ? ` [${defaultVal}]` : '';
    rl.question(`${question}${suffix}: `, (ans) => {
      const clean = (ans || '').trim();
      resolve(clean || defaultVal);
    });
  });
}

async function askYesNo(rl, question, defaultYes = true) {
  const hint = defaultYes ? 'Y/n' : 'y/N';
  const ans = (await ask(rl, `${question} (${hint})`, defaultYes ? 'y' : 'n')).toLowerCase();
  return ans === 'y' || ans === 'yes';
}

async function runCliWizard() {
  const args = parseArgs(process.argv.slice(2));
  let lang = getAssistantLocale(args.lang || Intl.DateTimeFormat().resolvedOptions().locale);
  let tPack = ASSISTANT_I18N[lang] || ASSISTANT_I18N.en;
  const rawMode = args.mode === 'web' || args.web ? 'site' : (args.mode === 'bot' || args.bot ? 'bot' : (args.mode || ''));

  // Non-interactive mode
  if (args.yes || args['accept-tos'] || rawMode) {
    const mode = HARDWARE_SPECS[rawMode] ? rawMode : 'full';
    const targetDir = path.resolve(args['target-dir'] || process.cwd());
    const result = provisionNoraDirectory({
      mode,
      targetDir,
      acceptTos: Boolean(args['accept-tos'] || args.yes),
      simulateLowRam: Boolean(args['simulate-low-ram'] || args['simulate-low-hw']),
      simulateLowStorage: Boolean(args['simulate-low-storage'] || args['simulate-low-hw']),
      overrideTotalRamMB: args['force-ram-mb'] != null ? Number(args['force-ram-mb']) : null,
      overrideFreeDiskMB: args['force-disk-mb'] != null ? Number(args['force-disk-mb']) : null,
      env: {
        PORT: args.port || 3000,
        TOKEN: args.token || '',
        CLIENT_ID: args['client-id'] || '',
        CLIENT_SECRET: args['client-secret'] || '',
        OWNER_ID: args['owner-id'] || '',
        ADMIN_PASSWORD: args['admin-password'] || '',
        GEMINI_API_KEY: args['gemini-key'] || ''
      }
    });

    if (!result.ok) {
      console.error(`\n[Setup Blocked: ${result.code}] ${result.error}\n`);
      process.exit(1);
    }

    console.log(`\n[${tPack.cliTitle}] ${tPack.readyText}: ${result.packageName} (${result.targetDir})`);
    console.log(`Generated files: ${result.generatedFiles.join(', ')}`);
    if (!args['skip-build'] && fs.existsSync(path.join(result.targetDir, 'package.json'))) {
      try {
        console.log('Indexing NoraAI training vectors...');
        execSync('node scripts/train_nora_ai.js', { cwd: result.targetDir, stdio: 'inherit' });
        console.log('Building production dist/...');
        execSync('node build.js', { cwd: result.targetDir, stdio: 'inherit' });
      } catch (e) {
        console.warn('[Setup] Optional build step skipped:', e.message);
      }
    }
    console.log(`${tPack.readyText}! -> ${result.npmCmd}\n`);
    return;
  }

  // Interactive Beginner CLI Wizard (all 11 languages supported)
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('\n============================================================');
    console.log(`   ${tPack.cliTitle}`);
    console.log('   Tip: Prefer a visual browser window? Run: npm run assistant');
    console.log('============================================================\n');
    const chosenLang = (await ask(rl, 'Language [en/es/fr/de/pt/it/ru/hi/ja/ko/zh]', lang)).toLowerCase();
    lang = getAssistantLocale(chosenLang);
    tPack = ASSISTANT_I18N[lang] || ASSISTANT_I18N.en;

    console.log(`\n[${lang.toUpperCase()}] ${tPack.chooseMode} — ${tPack.chooseModeLead}`);
    console.log('  1) Site & Dashboard Only (@nora-studio/site)   [Min: 500 MB Disk, 1 GB RAM]');
    console.log('  2) Discord Bot Core Only (@nora-studio/bot)    [Min: 600 MB Disk, 1 GB RAM]');
    console.log('  3) Full Integrated Suite (@nora-studio/full)   [Min: 1.2 GB Disk, 2 GB RAM]\n');

    const choice = await ask(rl, `${tPack.chooseMode} (1/2/3)`, '3');
    const mode = choice === '1' ? 'site' : (choice === '2' ? 'bot' : 'full');
    const targetDir = await ask(rl, `${tPack.folderTitle}`, process.cwd());

    const hw = inspectHardware({ mode, targetDir });
    console.log(`\n[Hardware Check] Host: ${hw.platform}`);
    console.log(`  RAM detected:     ${hw.totalRamMB} MB (Minimum ${hw.spec.minRamMB} MB / Recommended ${hw.spec.recRamMB} MB)`);
    console.log(`  Storage detected: ${hw.freeDiskMB ?? 'Unknown'} MB free (Minimum ${hw.spec.minDiskMB} MB / Recommended ${hw.spec.recDiskMB} MB)`);
    if (!hw.canInstall) {
      console.error(`\n[BLOCKED] ${hw.notice}\n`);
      process.exit(1);
    }

    const modules = {
      webDashboard: mode !== 'bot' ? await askYesNo(rl, 'Include Web Control Panel & Dashboard?', true) : false,
      botCore: mode !== 'site' ? await askYesNo(rl, 'Include Discord Bot Core & 71 Commands?', true) : false,
      noraAI: await askYesNo(rl, 'Include NoraAI 1.0.0 Assistant?', true),
      autoModShield: mode !== 'site' ? await askYesNo(rl, 'Include AutoMod & Anti-Nuke Threat Shield?', true) : false,
      levelingCards: await askYesNo(rl, 'Include Leveling & /mycard Rank Cards?', true),
      robloxSync: await askYesNo(rl, 'Include Roblox Open Cloud Sync (/verify)?', true),
      christmasEvents: await askYesNo(rl, 'Include Seasonal / Christmas Events module?', true),
      pm2AutoStart: await askYesNo(rl, 'Generate PM2 ecosystem.config.js?', true),
      dockerKit: await askYesNo(rl, 'Generate Docker Compose configuration?', false)
    };

    const port = await ask(rl, 'Web server port', '3000');
    const token = modules.botCore ? await ask(rl, 'Discord Bot TOKEN (blank to fill later)', '') : '';
    const clientId = await ask(rl, 'Discord CLIENT_ID (blank to fill later)', '');
    const clientSecret = await ask(rl, 'Discord CLIENT_SECRET (blank to fill later)', '');
    const ownerId = await ask(rl, 'Owner Discord User ID', '');
    const adminPw = await ask(rl, 'Owner Console ADMIN_PASSWORD (optional)', '');
    const geminiKey = await ask(rl, 'Optional Gemini API Key (optional)', '');

    const acceptTos = await askYesNo(rl, tPack.termsLabel, false);

    const res = provisionNoraDirectory({
      mode,
      targetDir,
      acceptTos,
      modules,
      env: {
        PORT: port,
        TOKEN: token,
        CLIENT_ID: clientId,
        CLIENT_SECRET: clientSecret,
        OWNER_ID: ownerId,
        ADMIN_PASSWORD: adminPw,
        GEMINI_API_KEY: geminiKey
      }
    });

    if (!res.ok) {
      console.error(`\n[Setup Stopped] ${res.error}\n`);
      process.exit(1);
    }

    console.log(`\nFiles generated in ${res.targetDir}: ${res.generatedFiles.join(', ')}`);
    const buildNow = await askYesNo(rl, 'Index NoraAI vectors and build dist/ now?', true);
    if (buildNow && fs.existsSync(path.join(res.targetDir, 'package.json'))) {
      execSync('node scripts/train_nora_ai.js', { cwd: res.targetDir, stdio: 'inherit' });
      execSync('node build.js', { cwd: res.targetDir, stdio: 'inherit' });
    }
    console.log(`\n${tPack.readyText}! ${res.npmCmd} (START_NORA.bat)\n`);
  } finally {
    rl.close();
  }
}

runCliWizard().catch((err) => {
  console.error('Setup failed:', err);
  process.exit(1);
});
