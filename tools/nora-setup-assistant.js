#!/usr/bin/env node
/**
 * Nora Setup Assistant 5.0 — Standalone Zero-Dependency Self-Hosting Software
 * Can be downloaded standalone via Nora Web Studio (/install) or invoked directly inside the repository.
 *
 * Features:
 * - Local Obsidian + Sky-Blue Desktop GUI (http://127.0.0.1:4190) + Full --cli Mode
 * - Directory Picker & Validation
 * - Real Host RAM & Disk Space Measurement vs Minimum / Recommended Specifications
 * - Hard Blocker Notice ("Unable to install due to low Storage / RAM")
 * - Granular Module Toggles (Want vs Do Not Want per subsystem)
 * - Complete .env Configuration Generator (Auto AES-256 / Session secrets)
 * - Mandatory ToS, Privacy Policy & Child Safety Acceptance Gate
 * - Automated Scaffolding (START_NORA.bat, START_NORA.sh, PM2 ecosystem, Docker Compose, optional install/train/build)
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execSync, execFileSync, spawn } = require('child_process');

const ASSISTANT_I18N = {
  en: {
    chooseMode: 'Choose deployment mode', chooseModeLead: 'Select which parts of Nora you want to host on this computer or server.',
    folderTitle: 'Installation folder & system check', folderLead: 'Choose where Nora should create configuration and launcher files.',
    modTitle: 'Select modules', modLead: 'Enable only the features you want written into your configuration.',
    envTitle: 'Environment configuration', envLead: 'Enter your Discord and site keys below.',
    reviewTitle: 'Review & install', reviewLead: 'Confirm license terms and write your configured environment files.',
    installBtn: 'Install & Configure Nora', back: 'Back', next: 'Continue',
    termsLabel: 'I accept the Nora Studio Terms of Service, Privacy Policy, and Child Safety Policy (13+).',
    stepLabel: 'Step {cur} of 5', cliTitle: 'Nora Studio 5.0 — Setup Assistant', readyText: 'Setup finished cleanly'
  },
  es: {
    chooseMode: 'Elige el modo de instalación', chooseModeLead: 'Selecciona qué partes de Nora deseas alojar en este equipo o servidor.',
    folderTitle: 'Carpeta de instalación y sistema', folderLead: 'Elige dónde Nora creará la configuración y los iniciadores.',
    modTitle: 'Seleccionar módulos', modLead: 'Activa solo las funciones que deseas incluir.',
    envTitle: 'Configuración de entorno', envLead: 'Introduce tus claves de Discord y del sitio.',
    reviewTitle: 'Revisar e instalar', reviewLead: 'Confirma los términos y genera tu configuración.',
    installBtn: 'Instalar y Configurar Nora', back: 'Atrás', next: 'Continuar',
    termsLabel: 'Acepto los Términos de Servicio, Privacidad y Política de Seguridad Infantil (13+).',
    stepLabel: 'Paso {cur} de 5', cliTitle: 'Nora Studio 5.0 — Asistente de Instalación', readyText: 'Instalación completada con éxito'
  },
  fr: {
    chooseMode: 'Choisir le mode de déploiement', chooseModeLead: 'Sélectionnez les composants Nora à héberger.',
    folderTitle: 'Dossier et vérification système', folderLead: 'Choisissez le dossier de destination.',
    modTitle: 'Sélectionner les modules', modLead: 'Activez uniquement les fonctionnalités souhaitées.',
    envTitle: 'Configuration des clés', envLead: 'Saisissez vos identifiants Discord et du site.',
    reviewTitle: 'Vérifier et installer', reviewLead: 'Acceptez les conditions et écrivez la configuration.',
    installBtn: 'Installer et Configurer Nora', back: 'Retour', next: 'Continuer',
    termsLabel: 'J’accepte les Conditions d’Utilisation, Confidentialité et Sécurité des Enfants (13+).',
    stepLabel: 'Étape {cur} sur 5', cliTitle: 'Nora Studio 5.0 — Assistant d’Installation', readyText: 'Installation terminée avec succès'
  },
  de: {
    chooseMode: 'Bereitstellungsmodus wählen', chooseModeLead: 'Wähle aus, welche Nora-Teile gehostet werden sollen.',
    folderTitle: 'Ordner & Systemprüfung', folderLead: 'Wähle den Zielordner für Konfiguration und Starter.',
    modTitle: 'Module auswählen', modLead: 'Aktiviere nur die gewünschten Funktionen.',
    envTitle: 'Umgebungskonfiguration', envLead: 'Gib unten deine Discord- und Seiten-Schlüssel ein.',
    reviewTitle: 'Prüfen & installieren', reviewLead: 'Nutzungsbedingungen bestätigen und Dateien schreiben.',
    installBtn: 'Nora installieren & konfigurieren', back: 'Zurück', next: 'Weiter',
    termsLabel: 'Ich akzeptiere Nutzungsbedingungen, Datenschutz & Jugendschutzrichtlinie (13+).',
    stepLabel: 'Schritt {cur} von 5', cliTitle: 'Nora Studio 5.0 — Einrichtungsassistent', readyText: 'Einrichtung erfolgreich abgeschlossen'
  },
  pt: {
    chooseMode: 'Escolha o modo de instalação', chooseModeLead: 'Selecione quais módulos do Nora deseja hospedar.',
    folderTitle: 'Pasta e verificação do sistema', folderLead: 'Escolha onde salvar os arquivos de configuração.',
    modTitle: 'Selecionar módulos', modLead: 'Ative apenas os recursos desejados.',
    envTitle: 'Configuração de ambiente', envLead: 'Insira suas chaves do Discord e do site.',
    reviewTitle: 'Revisar e instalar', reviewLead: 'Confirme os termos e finalize a instalação.',
    installBtn: 'Instalar e Configurar Nora', back: 'Voltar', next: 'Continuar',
    termsLabel: 'Aceito os Termos de Serviço, Privacidade e Política de Segurança Infantil (13+).',
    stepLabel: 'Passo {cur} de 5', cliTitle: 'Nora Studio 5.0 — Assistente de Instalação', readyText: 'Instalação concluída'
  },
  it: {
    chooseMode: 'Scegli modalità di installazione', chooseModeLead: 'Seleziona quali componenti Nora ospitare.',
    folderTitle: 'Cartella e verifica sistema', folderLead: 'Scegli dove salvare configurazione e file di avvio.',
    modTitle: 'Seleziona moduli', modLead: 'Attiva solo le funzionalità desiderate.',
    envTitle: 'Configurazione ambiente', envLead: 'Inserisci le tue chiavi Discord e del sito.',
    reviewTitle: 'Rivedi e installa', reviewLead: 'Accetta i termini e crea i file.',
    installBtn: 'Installa e Configura Nora', back: 'Indietro', next: 'Continua',
    termsLabel: 'Accetto Termini di Servizio, Privacy e Sicurezza dei Minori (13+).',
    stepLabel: 'Passo {cur} di 5', cliTitle: 'Nora Studio 5.0 — Assistente di Configurazione', readyText: 'Configurazione completata'
  },
  ru: {
    chooseMode: 'Выберите режим установки', chooseModeLead: 'Укажите, какие компоненты Nora нужно развернуть.',
    folderTitle: 'Папка и проверка системы', folderLead: 'Выберите директорию для конфигурации и запуска.',
    modTitle: 'Выбор модулей', modLead: 'Включите только нужные функции.',
    envTitle: 'Переменные окружения', envLead: 'Введите ключи Discord и настройки порта.',
    reviewTitle: 'Проверка и установка', reviewLead: 'Подтвердите правила и запишите конфигурацию.',
    installBtn: 'Установить и настроить Nora', back: 'Назад', next: 'Далее',
    termsLabel: 'Я принимаю Условия использования, Политику конфиденциальности и защиты детей (13+).',
    stepLabel: 'Шаг {cur} из 5', cliTitle: 'Nora Studio 5.0 — Мастер установки', readyText: 'Установка успешно завершена'
  },
  hi: {
    chooseMode: 'इंस्टॉलेशन मोड चुनें', chooseModeLead: 'चुनें कि आप Nora के कौन-से भाग होस्ट करना चाहते हैं।',
    folderTitle: 'फ़ोल्डर और सिस्टम जाँच', folderLead: 'कॉन्फ़िगरेशन फ़ाइलों के लिए फ़ोल्डर चुनें।',
    modTitle: 'मॉड्यूल चुनें', modLead: 'केवल आवश्यक सुविधाएँ सक्षम करें।',
    envTitle: 'पर्यावरण कुंजियाँ', envLead: 'अपनी Discord और साइट कुंजियाँ दर्ज करें।',
    reviewTitle: 'समीक्षा और इंस्टॉल', reviewLead: 'शर्तों की पुष्टि करें और इंस्टॉलेशन पूरा करें।',
    installBtn: 'Nora इंस्टॉल व कॉन्फ़िगर करें', back: 'पीछे', next: 'आगे',
    termsLabel: 'मैं सेवा की शर्तों, गोपनीयता और बाल सुरक्षा नीति (13+) से सहमत हूँ।',
    stepLabel: 'चरण {cur} / 5', cliTitle: 'Nora Studio 5.0 — सेटअप सहायक', readyText: 'सेटअप सफलतापूर्वक पूरा हुआ'
  },
  ja: {
    chooseMode: '導入モードを選択', chooseModeLead: 'ホストする Nora のコンポーネントを選択してください。',
    folderTitle: '保存フォルダとシステム診断', folderLead: '設定ファイルと起動スクリプトの保存先を選択します。',
    modTitle: 'モジュールの選択', modLead: '有効にする機能だけを選択してください。',
    envTitle: '環境変数とキー設定', envLead: 'Discord アプリケーション情報を入力してください。',
    reviewTitle: '確認してインストール', reviewLead: '利用規約に同意して構成を書き込みます。',
    installBtn: 'Nora をインストールして設定', back: '戻る', next: '次へ',
    termsLabel: '利用規約、プライバシーポリシー、児童安全ポリシー(13歳以上)に同意します。',
    stepLabel: 'ステップ {cur} / 5', cliTitle: 'Nora Studio 5.0 — セットアップ支援', readyText: 'セットアップが完了しました'
  },
  ko: {
    chooseMode: '배포 모드 선택', chooseModeLead: '호스팅할 Nora 구성 요소를 선택하세요.',
    folderTitle: '설치 폴더 및 시스템 확인', folderLead: '설정 및 실행 파일을 생성할 폴더를 선택하세요.',
    modTitle: '모듈 선택', modLead: '원하는 기능만 활성화하세요.',
    envTitle: '환경 변수 및 키 설정', envLead: 'Discord 봇 및 사이트 키를 입력하세요.',
    reviewTitle: '검토 및 설치', reviewLead: '약관에 동의하고 설정을 저장합니다.',
    installBtn: 'Nora 설치 및 구성', back: '이전', next: '다음',
    termsLabel: '서비스 약관, 개인정보 처리방침 및 아동 안전 정책(13+)에 동의합니다.',
    stepLabel: '단계 {cur} / 5', cliTitle: 'Nora Studio 5.0 — 설치 도우미', readyText: '설정이 완료되었습니다'
  },
  zh: {
    chooseMode: '选择部署模式', chooseModeLead: '选择需要在此设备上自托管的 Nora 组件。',
    folderTitle: '安装目录与系统检查', folderLead: '选择生成配置文件和启动脚本的目录。',
    modTitle: '选择功能模块', modLead: '仅启用您需要的功能模块。',
    envTitle: '环境变量与密钥配置', envLead: '在下方填入 Discord 与站点密钥。',
    reviewTitle: '确认并安装', reviewLead: '确认协议并写入配置文件。',
    installBtn: '安装并配置 Nora', back: '上一步', next: '下一步',
    termsLabel: '我同意 Nora Studio 服务条款、隐私政策和儿童安全政策 (13+)。',
    stepLabel: '第 {cur} / 5 步', cliTitle: 'Nora Studio 5.0 — 安装助手', readyText: '安装配置已完成'
  }
};

function getAssistantLocale(langCode) {
  const short = String(langCode || Intl.DateTimeFormat().resolvedOptions().locale || 'en').slice(0, 2).toLowerCase();
  return ASSISTANT_I18N[short] ? short : 'en';
}

const HARDWARE_SPECS = {
  site: {
    id: 'site',
    packageName: '@nora-studio/site',
    title: 'Web Studio Only',
    description: 'Control panel, server manager UI, status diagnostics, docs, legal center & team directory. Keeps Discord bot offline.',
    minRamMB: 1024,
    recRamMB: 2048,
    minDiskMB: 500,
    recDiskMB: 1500
  },
  bot: {
    id: 'bot',
    packageName: '@nora-studio/bot',
    title: 'Discord Bot Core Only',
    description: 'Headless Discord bot gateway with 72 slash & mention/prefix commands, AutoMod shield, Anti-Nuke & leveling.',
    minRamMB: 1024,
    recRamMB: 2048,
    minDiskMB: 600,
    recDiskMB: 2000
  },
  full: {
    id: 'full',
    packageName: '@nora-studio/full',
    title: 'Full Integrated Suite',
    description: 'Both Discord Bot Gateway and Nora Web Studio running together with NoraAI 1.0.0, Roblox Sync & SQLite Vault.',
    minRamMB: 2048,
    recRamMB: 4096,
    minDiskMB: 1200,
    recDiskMB: 4000
  }
};

function resolveExistingAncestor(targetDir) {
  let current = path.resolve(targetDir || os.homedir());
  while (current && !fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (!parent || parent === current) break;
    current = parent;
  }
  return fs.existsSync(current) ? current : os.homedir();
}

function getFreeDiskMB(probePath) {
  const safePath = resolveExistingAncestor(probePath);
  try {
    if (typeof fs.statfsSync === 'function') {
      const stats = fs.statfsSync(safePath);
      const bavail = typeof stats.bavail === 'bigint' ? Number(stats.bavail) : Number(stats.bavail);
      const bsize = typeof stats.bsize === 'bigint' ? Number(stats.bsize) : Number(stats.bsize);
      if (Number.isFinite(bavail) && Number.isFinite(bsize) && bsize > 0) {
        return Math.max(0, Math.floor((bavail * bsize) / (1024 * 1024)));
      }
    }
  } catch (_) {}

  try {
    if (process.platform === 'win32') {
      let driveRoot = path.parse(safePath).root || 'C';
      while (driveRoot.endsWith('\\') || driveRoot.endsWith('/')) {
        driveRoot = driveRoot.slice(0, -1);
      }
      const rawDrive = driveRoot.replace(':', '') || 'C';
      const drive = /^[A-Za-z]$/.test(rawDrive) ? rawDrive.toUpperCase() : 'C';
      const out = execFileSync(
        'powershell',
        ['-NoProfile', '-NonInteractive', '-Command', '(Get-PSDrive -Name $env:NORA_CHECK_DRIVE).Free'],
        {
          encoding: 'utf8',
          timeout: 4000,
          env: { ...process.env, NORA_CHECK_DRIVE: drive }
        }
      ).trim();
      const bytes = Number(out);
      if (Number.isFinite(bytes) && bytes > 0) return Math.floor(bytes / (1024 * 1024));
    } else {
      const dfOut = execFileSync('df', ['-Pm', safePath], { encoding: 'utf8', timeout: 4000 }).trim();
      const lines = dfOut.split(/\r?\n/).filter(Boolean);
      const out = lines.length > 0 ? lines[lines.length - 1] : '';
      const parts = out.split(/\s+/);
      const avail = Number(parts[3]);
      if (Number.isFinite(avail) && avail >= 0) return avail;
    }
  } catch (_) {}

  return null;
}

function formatSizeMB(mb) {
  if (mb == null || !Number.isFinite(Number(mb))) return 'Unknown';
  const val = Number(mb);
  if (val >= 1024) return `${(val / 1024).toFixed(2)} GB (${val} MB)`;
  return `${val} MB`;
}

function inspectHardware(options = {}) {
  const mode = HARDWARE_SPECS[options.mode] ? options.mode : 'full';
  const spec = HARDWARE_SPECS[mode];
  const targetDir = path.resolve(options.targetDir || path.join(os.homedir(), 'Desktop', 'Nora-Studio'));
  const existingProbePath = resolveExistingAncestor(targetDir);

  let totalRamMB = Math.round(os.totalmem() / (1024 * 1024));
  let freeRamMB = Math.round(os.freemem() / (1024 * 1024));
  let freeDiskMB = getFreeDiskMB(existingProbePath);

  if (options.overrideTotalRamMB != null && Number.isFinite(Number(options.overrideTotalRamMB))) {
    totalRamMB = Math.max(64, Math.floor(Number(options.overrideTotalRamMB)));
    freeRamMB = Math.min(freeRamMB, Math.max(32, Math.floor(totalRamMB * 0.5)));
  }
  if (options.overrideFreeDiskMB != null && Number.isFinite(Number(options.overrideFreeDiskMB))) {
    freeDiskMB = Math.max(0, Math.floor(Number(options.overrideFreeDiskMB)));
  }

  if (options.simulateLowRam) {
    totalRamMB = Math.min(totalRamMB, Math.max(256, spec.minRamMB - 512));
    freeRamMB = Math.min(freeRamMB, 180);
  }
  if (options.simulateLowStorage) {
    freeDiskMB = 120;
  }

  const ramOk = totalRamMB >= spec.minRamMB;
  const diskOk = freeDiskMB === null ? true : freeDiskMB >= spec.minDiskMB;
  const canInstall = ramOk && diskOk;
  const meetsRecommended =
    totalRamMB >= spec.recRamMB &&
    (freeDiskMB === null || freeDiskMB >= spec.recDiskMB);

  const blockReasons = [];
  if (!diskOk) {
    blockReasons.push(
      `Low Storage at "${existingProbePath}": ${formatSizeMB(freeDiskMB)} free, but ${formatSizeMB(spec.minDiskMB)} minimum is required for ${spec.title} (recommended ${formatSizeMB(spec.recDiskMB)}).`
    );
  }
  if (!ramOk) {
    blockReasons.push(
      `Low RAM on this device: ${formatSizeMB(totalRamMB)} detected, but ${formatSizeMB(spec.minRamMB)} minimum is required for ${spec.title} (recommended ${formatSizeMB(spec.recRamMB)}).`
    );
  }

  let notice = '';
  if (!canInstall) {
    const nouns = [!diskOk ? 'Storage' : null, !ramOk ? 'RAM' : null].filter(Boolean).join(' and ');
    notice = `Unable to install due to low ${nouns}. ${blockReasons.join(' ')}`;
  }

  return {
    mode,
    spec,
    targetDir,
    existingProbePath,
    platform: `${os.type()} ${os.release()} (${os.arch()})`,
    cpus: os.cpus()?.length || 1,
    totalRamMB,
    freeRamMB,
    freeDiskMB,
    ramOk,
    diskOk,
    canInstall,
    meetsRecommended,
    blockReasons,
    notice
  };
}

function defaultModulesForMode(mode) {
  return {
    webDashboard: mode === 'site' || mode === 'full',
    botCore: mode === 'bot' || mode === 'full',
    noraAI: true,
    autoModShield: mode !== 'site',
    levelingCards: true,
    robloxSync: true,
    christmasEvents: true,
    pm2AutoStart: true,
    dockerKit: false
  };
}

function validateProvisionRequest(payload = {}) {
  const mode = HARDWARE_SPECS[payload.mode] ? payload.mode : 'full';
  const targetDirRaw = String(payload.targetDir || '').trim();
  if (!targetDirRaw) {
    return { ok: false, code: 'INVALID_DIR', error: 'Please select an installation directory before continuing.' };
  }

  if (payload.acceptTos !== true) {
    return {
      ok: false,
      code: 'TOS_REQUIRED',
      error: 'You must read and accept the Nora Studio Terms of Service, Privacy Policy, and Child Safety Policy before installation.'
    };
  }

  const hardware = inspectHardware({
    mode,
    targetDir: targetDirRaw,
    simulateLowRam: !!payload.simulateLowRam,
    simulateLowStorage: !!payload.simulateLowStorage,
    overrideTotalRamMB: payload.overrideTotalRamMB,
    overrideFreeDiskMB: payload.overrideFreeDiskMB
  });

  if (!hardware.canInstall) {
    return {
      ok: false,
      blocked: true,
      code: 'INSUFFICIENT_HARDWARE',
      error: hardware.notice,
      hardware
    };
  }

  return { ok: true, mode, targetDir: hardware.targetDir, hardware };
}

function sanitizeEnvValue(v) {
  return String(v == null ? '' : v).replace(/[\r\n]/g, '').trim();
}

function provisionNoraDirectory(payload = {}) {
  const check = validateProvisionRequest(payload);
  if (!check.ok) return check;

  const { mode, targetDir, hardware } = check;
  const modules = Object.assign(defaultModulesForMode(mode), payload.modules || {});
  const envInput = payload.env || {};

  fs.mkdirSync(targetDir, { recursive: true });

  const envPath = path.join(targetDir, '.env');
  const existingEnv = {};
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) existingEnv[m[1]] = m[2];
    }
  }

  const port = Math.min(65535, Math.max(80, Number(envInput.PORT || existingEnv.PORT || 3000) || 3000));
  const dashboardUrl = sanitizeEnvValue(envInput.API_BASE_URL || envInput.DASHBOARD_URL || existingEnv.API_BASE_URL || `http://localhost:${port}`);
  const encryptionKey = sanitizeEnvValue(envInput.ENCRYPTION_KEY || existingEnv.ENCRYPTION_KEY) || crypto.randomBytes(32).toString('hex');
  const sessionSecret = sanitizeEnvValue(envInput.SESSION_SECRET || existingEnv.SESSION_SECRET) || crypto.randomBytes(32).toString('hex');

  const envMap = {
    NORA_PACKAGE: hardware.spec.packageName,
    PORT: String(port),
    API_BASE_URL: dashboardUrl,
    DASHBOARD_URL: dashboardUrl,
    WEB_DISABLED: modules.webDashboard ? 'false' : 'true',
    BOT_ONLY: !modules.webDashboard && modules.botCore ? 'true' : 'false',
    BOT_DISABLED: modules.botCore ? 'false' : 'true',
    DISCORD_BOT_DISABLED: modules.botCore ? 'false' : 'true',
    WEB_ONLY: modules.webDashboard && !modules.botCore ? 'true' : 'false',
    TOKEN: sanitizeEnvValue(envInput.TOKEN || envInput.DISCORD_BOT_TOKEN || existingEnv.TOKEN),
    CLIENT_ID: sanitizeEnvValue(envInput.CLIENT_ID || envInput.DISCORD_CLIENT_ID || existingEnv.CLIENT_ID),
    CLIENT_SECRET: sanitizeEnvValue(envInput.CLIENT_SECRET || envInput.DISCORD_CLIENT_SECRET || existingEnv.CLIENT_SECRET),
    OWNER_ID: sanitizeEnvValue(envInput.OWNER_ID || existingEnv.OWNER_ID),
    APP_OWNER_ID: sanitizeEnvValue(envInput.OWNER_ID || existingEnv.APP_OWNER_ID || existingEnv.OWNER_ID),
    ADMIN_PASSWORD: sanitizeEnvValue(envInput.ADMIN_PASSWORD || existingEnv.ADMIN_PASSWORD),
    GEMINI_API_KEY: sanitizeEnvValue(envInput.GEMINI_API_KEY || existingEnv.GEMINI_API_KEY),
    OPENAI_API_KEY: sanitizeEnvValue(envInput.OPENAI_API_KEY || existingEnv.OPENAI_API_KEY),
    ROBLOX_CLIENT_ID: sanitizeEnvValue(envInput.ROBLOX_CLIENT_ID || existingEnv.ROBLOX_CLIENT_ID),
    ROBLOX_CLIENT_SECRET: sanitizeEnvValue(envInput.ROBLOX_CLIENT_SECRET || existingEnv.ROBLOX_CLIENT_SECRET),
    ROBLOX_REDIRECT_URI: sanitizeEnvValue(envInput.ROBLOX_REDIRECT_URI || existingEnv.ROBLOX_REDIRECT_URI || `${dashboardUrl.replace(/\/+$/, '')}/api/user/roblox/callback`),
    TOPGG_TOKEN: sanitizeEnvValue(envInput.TOPGG_TOKEN || existingEnv.TOPGG_TOKEN),
    ENCRYPTION_KEY: encryptionKey,
    SESSION_SECRET: sessionSecret,
    NORA_MODULE_DASHBOARD: String(!!modules.webDashboard),
    NORA_MODULE_BOT: String(!!modules.botCore),
    NORA_MODULE_AI: String(!!modules.noraAI),
    NORA_MODULE_AUTOMOD: String(!!modules.autoModShield),
    NORA_MODULE_LEVELING: String(!!modules.levelingCards),
    NORA_MODULE_ROBLOX: String(!!modules.robloxSync),
    NORA_MODULE_CHRISTMAS: String(!!modules.christmasEvents),
    NORA_INTENT_PROFILE: sanitizeEnvValue(envInput.NORA_INTENT_PROFILE || existingEnv.NORA_INTENT_PROFILE || (modules.botCore ? 'standard' : 'minimal')),
    NORA_ENABLE_MESSAGE_CONTENT: sanitizeEnvValue(envInput.NORA_ENABLE_MESSAGE_CONTENT || existingEnv.NORA_ENABLE_MESSAGE_CONTENT || (modules.botCore && modules.autoModShield ? 'true' : 'false')),
    NORA_ENABLE_MEMBERS: sanitizeEnvValue(envInput.NORA_ENABLE_MEMBERS || existingEnv.NORA_ENABLE_MEMBERS || (modules.botCore ? 'true' : 'false')),
    NORA_ENABLE_PRESENCES: sanitizeEnvValue(envInput.NORA_ENABLE_PRESENCES || existingEnv.NORA_ENABLE_PRESENCES || 'false'),
    NORA_TOS_ACCEPTED: 'true',
    NORA_TOS_VERSION: '2026.11'
  };

  const merged = Object.assign({}, existingEnv, envMap);
  const envLines = [
    '# Generated by Nora Setup Assistant 5.0',
    `# Target Mode: ${hardware.spec.title} (${hardware.spec.packageName})`,
    `# Generated At: ${new Date().toISOString()}`,
    ''
  ];
  for (const [k, v] of Object.entries(merged)) {
    envLines.push(`${k}=${v}`);
  }
  fs.writeFileSync(envPath, envLines.join('\n') + '\n', 'utf8');

  const manifest = {
    assistantVersion: '5.0.0',
    generatedAt: new Date().toISOString(),
    mode,
    packageName: hardware.spec.packageName,
    targetDir,
    termsAccepted: {
      accepted: true,
      policyVersion: '2026.11',
      includesChildSafetyAndPrivacy: true,
      acceptedAt: new Date().toISOString()
    },
    hardwareSnapshot: {
      platform: hardware.platform,
      totalRamMB: hardware.totalRamMB,
      freeDiskMB: hardware.freeDiskMB,
      minRamMB: hardware.spec.minRamMB,
      minDiskMB: hardware.spec.minDiskMB,
      meetsRecommended: hardware.meetsRecommended
    },
    modules
  };
  const manifestPath = path.join(targetDir, 'nora.setup.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  const npmCmd = mode === 'site' ? 'npm run web' : (mode === 'bot' ? 'npm run bot' : 'npm run full');
  const generatedFiles = ['.env', 'nora.setup.json'];

  const startBat = [
    '@echo off',
    'setlocal EnableDelayedExpansion',
    `title Nora Studio 5.0 - ${hardware.spec.title}`,
    'cd /d "%~dp0"',
    'if not exist "package.json" (',
    '  echo [Nora] Downloading repository into "%cd%"...',
    '  where git >nul 2>nul',
    '  if %errorlevel% equ 0 (',
    '    git clone --depth 1 https://github.com/Vaztinix/nora-studio.git .',
    '  ) else (',
    '    echo [Nora] Git not found — downloading ZIP archive via PowerShell...',
    '    powershell -NoProfile -Command "$ProgressPreference=\'SilentlyContinue\'; Invoke-WebRequest -Uri \'https://github.com/Vaztinix/nora-studio/archive/refs/heads/main.zip\' -OutFile \'_nora_src.zip\'; Expand-Archive -LiteralPath \'_nora_src.zip\' -DestinationPath \'_nora_tmp\' -Force; $sub = Get-ChildItem \'_nora_tmp\' | Select-Object -First 1; Copy-Item -Path ($sub.FullName + \'\\*\') -Destination \'.\' -Recurse -Force; Remove-Item \'_nora_src.zip\', \'_nora_tmp\' -Recurse -Force"',
    '  )',
    '  if not exist "package.json" ( echo [Nora] Download failed. Verify internet connection and try again. & pause & exit /b 1 )',
    ')',
    'if not exist "node_modules" (',
    '  echo [Nora] Installing npm packages (first run)...',
    '  call npm install --no-audit --no-fund',
    '  if %errorlevel% neq 0 ( call npm install --no-audit --no-fund --legacy-peer-deps )',
    ')',
    'if not exist "dist" (',
    '  echo [Nora] Indexing NoraAI & compiling production studio...',
    '  call npm run train',
    '  call npm run build',
    ')',
    `echo [Nora] Launching ${hardware.spec.packageName} on port ${port}...`,
    `if /i "${modules.webDashboard}"=="true" start "" "http://localhost:${port}/dashboard"`,
    `call ${npmCmd}`,
    'pause',
    ''
  ].join('\r\n');
  fs.writeFileSync(path.join(targetDir, 'START_NORA.bat'), startBat, 'utf8');
  generatedFiles.push('START_NORA.bat');

  const startSh = [
    '#!/usr/bin/env bash',
    'set -e',
    'cd "$(dirname "$0")"',
    'if [ ! -f "package.json" ]; then',
    '  echo "[Nora] Downloading repository into $(pwd)..."',
    '  if command -v git >/dev/null 2>&1; then',
    '    git clone --depth 1 https://github.com/Vaztinix/nora-studio.git .',
    '  elif command -v curl >/dev/null 2>&1; then',
    '    curl -sL "https://github.com/Vaztinix/nora-studio/archive/refs/heads/main.tar.gz" | tar -xz --strip-components=1',
    '  else',
    '    echo "Please install git or curl to download Nora Studio." && exit 1',
    '  fi',
    'fi',
    'if [ ! -d "node_modules" ]; then',
    '  echo "[Nora] Installing npm dependencies..."',
    '  npm install --no-audit --no-fund || npm install --no-audit --no-fund --legacy-peer-deps',
    'fi',
    'if [ ! -d "dist" ]; then',
    '  npm run train',
    '  npm run build',
    'fi',
    `echo "[Nora] Launching ${hardware.spec.packageName} on port ${port}..."`,
    `(sleep 3 && command -v xdg-open >/dev/null 2>&1 && xdg-open "http://localhost:${port}/dashboard" || true) &`,
    npmCmd,
    ''
  ].join('\n');
  const startShPath = path.join(targetDir, 'START_NORA.sh');
  fs.writeFileSync(startShPath, startSh, 'utf8');
  try { fs.chmodSync(startShPath, 0o755); } catch (_) {}
  generatedFiles.push('START_NORA.sh');

  if (modules.pm2AutoStart) {
    const pm2Script = mode === 'site'
      ? './packages/nora-site/index.js'
      : (mode === 'bot' ? './packages/nora-bot/index.js' : './packages/nora-full/index.js');
    const pm2Config = `module.exports = {\n  apps: [{\n    name: 'nora-studio-${mode}',\n    script: '${pm2Script}',\n    cwd: __dirname,\n    max_memory_restart: '${Math.max(400, Math.floor(hardware.spec.minRamMB * 0.85))}M',\n    env_file: '.env',\n    env: { NODE_ENV: 'production' }\n  }]\n};\n`;
    fs.writeFileSync(path.join(targetDir, 'ecosystem.config.js'), pm2Config, 'utf8');
    generatedFiles.push('ecosystem.config.js');
  }

  if (modules.dockerKit) {
    const profile = mode === 'site' ? 'site' : (mode === 'bot' ? 'bot' : 'full');
    const dockerYml = [
      'services:',
      `  nora-${profile}:`,
      '    build: .',
      `    command: ${npmCmd}`,
      '    env_file: .env',
      '    ports:',
      `      - "${port}:${port}"`,
      '    restart: unless-stopped',
      ''
    ].join('\n');
    fs.writeFileSync(path.join(targetDir, 'docker-compose.nora.yml'), dockerYml, 'utf8');
    generatedFiles.push('docker-compose.nora.yml');
  }

  const readmeTxt = [
    '========================================================================',
    `  NORA STUDIO 5.0 - YOUR GENERATED INSTANCE GUIDE (${hardware.spec.title})`,
    '========================================================================',
    '',
    `Installation Folder: ${targetDir}`,
    `Package Selected:    ${hardware.spec.packageName}`,
    `Dashboard URL:       ${dashboardUrl}/dashboard`,
    `Owner Console URL:   ${dashboardUrl}/owner`,
    `Status Monitor URL:  ${dashboardUrl}/status`,
    '',
    'CHECKLIST:',
    envMap.BOT_DISABLED === 'false' && !envMap.TOKEN
      ? '  [!] ACTION NEEDED: Open .env and paste your Discord Bot TOKEN before running the bot!'
      : '  [OK] Discord Bot token state verified for your chosen mode.',
    `  [OK] Open Discord Developer Portal -> OAuth2 -> Redirects and add: ${dashboardUrl}/dashboard`,
    `  [OK] Least-Privilege Intents: Slash (/) & @Nora mention commands work with ALL privileged intents OFF (NORA_INTENT_PROFILE=minimal).`,
    `       Optional toggles (Bot -> Privileged Gateway Intents):`,
    `         - Message Content: ONLY needed for legacy prefix commands (!n / n!) & text-regex AutoMod (NORA_ENABLE_MESSAGE_CONTENT=true).`,
    `         - Server Members: Needed for Welcome cards, Anti-Nuke member auditing & role sync (NORA_ENABLE_MEMBERS=true).`,
    `         - Presence Intent: Optional — disabled by default unless live Rich Presence widgets are needed (NORA_ENABLE_PRESENCES=true).`,
    '',
    'HOW TO START NORA ANYTIME:',
    '  - Windows:       Double-click START_NORA.bat',
    '  - macOS / Linux: Run ./START_NORA.sh',
    `  - Manual CLI:    ${npmCmd}`,
    ''
  ].join('\r\n');
  fs.writeFileSync(path.join(targetDir, 'README_FIRST.txt'), readmeTxt, 'utf8');
  generatedFiles.push('README_FIRST.txt');

  const warnings = [];
  if (modules.botCore && !envMap.TOKEN) {
    warnings.push('Bot Core is enabled, but TOKEN is currently blank in .env. Paste your Discord Bot Token into .env before starting the bot.');
  }

  return {
    ok: true,
    mode,
    targetDir,
    packageName: hardware.spec.packageName,
    dashboardUrl,
    npmCmd,
    generatedFiles,
    warnings,
    hardware
  };
}

function browseFolderDialog(initialDir) {
  const startDir = resolveExistingAncestor(initialDir);
  try {
    if (process.platform === 'win32') {
      const psScript = "Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = 'Choose folder where Nora Studio will be installed'; if ($env:NORA_INIT_DIR) { $d.SelectedPath = $env:NORA_INIT_DIR }; if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.SelectedPath }";
      const picked = execFileSync(
        'powershell',
        ['-NoProfile', '-STA', '-NonInteractive', '-Command', psScript],
        {
          encoding: 'utf8',
          timeout: 60000,
          env: { ...process.env, NORA_INIT_DIR: startDir }
        }
      ).trim();
      return picked || null;
    }
    if (process.platform === 'darwin') {
      return execFileSync(
        'osascript',
        ['-e', 'POSIX path of (choose folder with prompt "Choose Nora installation directory")'],
        { encoding: 'utf8', timeout: 60000 }
      ).trim() || null;
    }
    return execSync(`zenity --file-selection --directory --title="Choose Nora installation folder"`, { encoding: 'utf8', timeout: 60000 }).trim() || null;
  } catch (_) {
    return null;
  }
}

function getWizardHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Nora Setup Assistant 5.0</title>
  <style>
    :root {
      --bg: #08090c;
      --win: #0e1015;
      --rail: #0a0c10;
      --surface: #13161d;
      --border: rgba(255, 255, 255, 0.08);
      --border-strong: rgba(255, 255, 255, 0.15);
      --sky: #38bdf8;
      --blue: #2563eb;
      --ok: #34d399;
      --err: #ef4444;
      --text: #f3f4f6;
      --muted: #8b92a1;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
      background:
        radial-gradient(ellipse 80% 50% at 50% -15%, rgba(56, 189, 248, 0.12), transparent 65%),
        var(--bg);
      color: var(--text);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
    }
    .installer-window {
      width: 100%;
      max-width: 940px;
      min-height: 600px;
      background: var(--win);
      border: 1px solid var(--border-strong);
      border-radius: 14px;
      box-shadow: 0 32px 84px rgba(0, 0, 0, 0.72);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .win-titlebar {
      height: 46px;
      padding: 0 18px;
      border-bottom: 1px solid var(--border);
      background: #0b0d11;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.81rem;
    }
    .win-title-left { display: flex; align-items: center; gap: 10px; font-weight: 600; color: #fff; }
    .win-dots { display: flex; gap: 6px; margin-right: 4px; }
    .win-dot { width: 10px; height: 10px; border-radius: 50%; background: rgba(255, 255, 255, 0.14); }
    .win-host { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.73rem; color: var(--muted); }
    .win-body { flex: 1; display: grid; grid-template-columns: 230px 1fr; min-height: 0; }
    @media (max-width: 760px) {
      .win-body { grid-template-columns: 1fr; }
      .win-rail { border-right: none !important; border-bottom: 1px solid var(--border); display: flex; flex-wrap: wrap; gap: 6px; }
      .rail-hw-box { display: none; }
    }
    .win-rail {
      background: var(--rail);
      border-right: 1px solid var(--border);
      padding: 18px 12px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .rail-step {
      width: 100%;
      text-align: left;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 8px;
      padding: 9px 11px;
      color: var(--muted);
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 3px;
      transition: background 0.14s ease, color 0.14s ease;
    }
    .rail-step:hover { background: rgba(255, 255, 255, 0.04); color: #fff; }
    .rail-step.active { background: rgba(56, 189, 248, 0.10); border-color: rgba(56, 189, 248, 0.28); color: #fff; font-weight: 600; }
    .rail-num {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.72rem;
      color: var(--sky);
      width: 18px;
    }
    .rail-hw-box {
      border-top: 1px solid var(--border);
      padding-top: 14px;
      margin-top: 14px;
      font-size: 0.74rem;
      color: var(--muted);
      line-height: 1.6;
    }
    .hw-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 6px; }
    .win-stage {
      padding: 28px 30px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow-y: auto;
    }
    .step-pane { display: none; }
    .step-pane.active { display: block; }
    h1 { margin: 0 0 6px; font-size: 1.24rem; font-weight: 600; letter-spacing: -0.02em; color: #fff; }
    .lead { margin: 0 0 20px; font-size: 0.86rem; color: var(--muted); line-height: 1.5; }
    .tier-list { display: grid; gap: 10px; }
    .tier-row {
      text-align: left;
      width: 100%;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px 16px;
      color: var(--text);
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      transition: border-color 0.15s ease, background 0.15s ease;
    }
    .tier-row:hover { border-color: var(--border-strong); }
    .tier-row.active { border-color: var(--sky); background: rgba(56, 189, 248, 0.06); }
    .tier-spec { font-family: ui-monospace, monospace; font-size: 0.74rem; color: var(--muted); white-space: nowrap; }
    .row-flex { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    input[type="text"], input[type="password"], input[type="number"] {
      width: 100%;
      background: #08090c;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 8px;
      color: #fff;
      padding: 9px 11px;
      font-size: 0.84rem;
      outline: none;
    }
    input:focus { border-color: var(--sky); }
    .specs-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-top: 14px; }
    .spec-box { background: #0a0c10; border: 1px solid var(--border); border-radius: 9px; padding: 12px 14px; }
    .spec-box.fail { border-color: rgba(239, 68, 68, 0.65); background: rgba(239, 68, 68, 0.07); }
    .blocker-banner {
      display: none;
      margin-top: 14px;
      padding: 12px 14px;
      border-radius: 9px;
      background: rgba(239, 68, 68, 0.11);
      border: 1px solid rgba(239, 68, 68, 0.55);
      color: #fecaca;
      font-size: 0.83rem;
      line-height: 1.5;
    }
    .mod-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; }
    .mod-item {
      display: flex; align-items: flex-start; gap: 9px; padding: 10px 12px; border-radius: 8px;
      background: #0a0c10; border: 1px solid var(--border); font-size: 0.82rem; cursor: pointer;
    }
    .mod-item input { margin-top: 2px; accent-color: var(--sky); }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
    label.field span { display: block; font-size: 0.77rem; font-weight: 500; color: #d1d5db; margin-bottom: 5px; }
    label.field small { display: block; font-size: 0.71rem; color: var(--muted); margin-top: 4px; }
    .tos-row {
      display: flex; gap: 10px; align-items: flex-start; padding: 13px 14px; border-radius: 9px;
      background: #0a0c10; border: 1px solid var(--border-strong); margin-bottom: 14px;
    }
    .log-box {
      background: #060709; border: 1px solid var(--border); border-radius: 8px;
      padding: 12px; font-family: ui-monospace, monospace; font-size: 0.76rem; color: #cbd5e1;
      max-height: 180px; overflow-y: auto; white-space: pre-wrap; margin-top: 12px; display: none;
    }
    .win-footer {
      border-top: 1px solid var(--border);
      padding-top: 16px;
      margin-top: 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .btn {
      border: 1px solid rgba(255, 255, 255, 0.13);
      background: var(--surface);
      color: #fff;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
    }
    .btn:hover:not(:disabled) { border-color: rgba(255, 255, 255, 0.28); }
    .btn-primary {
      background: #0284c7;
      border-color: #38bdf8;
      color: #fff;
      font-weight: 600;
    }
    .btn-primary:hover:not(:disabled) { background: #0ea5e9; }
    .btn:disabled { opacity: 0.4; cursor: not-allowed; }
  </style>
</head>
<body>
<div class="installer-window">
  <div class="win-titlebar">
    <div class="win-title-left">
      <div class="win-dots" aria-hidden="true"><span class="win-dot"></span><span class="win-dot"></span><span class="win-dot"></span></div>
      <span>Nora Setup Assistant</span>
      <span style="font-family:ui-monospace,monospace;font-size:0.71rem;color:#38bdf8;">v5.0</span>
    </div>
    <div id="host-pill" class="win-host">Checking host...</div>
  </div>

  <div class="win-body">
    <aside class="win-rail">
      <div>
        <button type="button" class="rail-step active" data-step="0" onclick="goStep(0)"><span class="rail-num">01</span> Deployment Mode</button>
        <button type="button" class="rail-step" data-step="1" onclick="goStep(1)"><span class="rail-num">02</span> Folder &amp; System</button>
        <button type="button" class="rail-step" data-step="2" onclick="goStep(2)"><span class="rail-num">03</span> Modules</button>
        <button type="button" class="rail-step" data-step="3" onclick="goStep(3)"><span class="rail-num">04</span> Keys &amp; Secrets</button>
        <button type="button" class="rail-step" data-step="4" onclick="goStep(4)"><span class="rail-num">05</span> Terms &amp; Install</button>
      </div>
      <div class="rail-hw-box">
        <div><span class="hw-dot" id="rail-ram-dot" style="background:#34d399;"></span>RAM: <span id="rail-ram-mini">--</span></div>
        <div><span class="hw-dot" id="rail-disk-dot" style="background:#34d399;"></span>Disk: <span id="rail-disk-mini">--</span></div>
      </div>
    </aside>

    <div class="win-stage">
      <div>
        <!-- STEP 1 -->
        <section class="step-pane active" id="pane-0">
          <h1>Choose deployment mode</h1>
          <p class="lead">Select which parts of Nora you want to host on this computer or server.</p>
          <div class="tier-list">
            <button type="button" class="tier-row" data-mode="site" onclick="selectMode('site')">
              <div>
                <div style="font-weight:600;font-size:0.92rem;">Web Studio Only <span style="color:#8b92a1;font-weight:400;">(@nora-studio/site)</span></div>
                <div style="font-size:0.79rem;color:#8b92a1;margin-top:3px;">Dashboard, docs, status page, legal &amp; team site. Bot remains offline.</div>
              </div>
              <div class="tier-spec">Min 500 MB / 1 GB RAM<br>Rec 1.5 GB / 2 GB RAM</div>
            </button>
            <button type="button" class="tier-row" data-mode="bot" onclick="selectMode('bot')">
              <div>
                <div style="font-weight:600;font-size:0.92rem;">Discord Bot Core Only <span style="color:#8b92a1;font-weight:400;">(@nora-studio/bot)</span></div>
                <div style="font-size:0.79rem;color:#8b92a1;margin-top:3px;">Headless Discord bot with 72 commands, AutoMod &amp; leveling.</div>
              </div>
              <div class="tier-spec">Min 600 MB / 1 GB RAM<br>Rec 2.0 GB / 2 GB RAM</div>
            </button>
            <button type="button" class="tier-row active" data-mode="full" onclick="selectMode('full')">
              <div>
                <div style="font-weight:600;font-size:0.92rem;">Full Integrated Suite <span style="color:#8b92a1;font-weight:400;">(@nora-studio/full)</span></div>
                <div style="font-size:0.79rem;color:#8b92a1;margin-top:3px;">Discord Bot, Web Dashboard, NoraAI 1.0.0 &amp; Roblox Sync together.</div>
              </div>
              <div class="tier-spec">Min 1.2 GB / 2 GB RAM<br>Rec 4.0 GB / 4 GB RAM</div>
            </button>
          </div>
        </section>

        <!-- STEP 2 -->
        <section class="step-pane" id="pane-1">
          <h1>Installation folder &amp; system check</h1>
          <p class="lead">Choose where Nora should create configuration and launcher files. We check available RAM and disk space before proceeding.</p>
          <div class="row-flex">
            <input type="text" id="target-dir" style="flex:1;min-width:240px;" oninput="debounceCheckHardware()">
            <button type="button" class="btn" onclick="browseDirectory()">Browse...</button>
            <button type="button" class="btn" onclick="checkHardware()">Re-check</button>
          </div>
          <div class="specs-grid">
            <div class="spec-box" id="hw-ram-box">
              <div style="font-size:0.73rem;color:#8b92a1;">Memory (RAM)</div>
              <div id="hw-ram-val" style="font-size:1rem;font-weight:600;margin:3px 0;">--</div>
              <div id="hw-ram-req" style="font-size:0.74rem;color:#7dd3fc;">--</div>
            </div>
            <div class="spec-box" id="hw-disk-box">
              <div style="font-size:0.73rem;color:#8b92a1;">Free Storage at Target</div>
              <div id="hw-disk-val" style="font-size:1rem;font-weight:600;margin:3px 0;">--</div>
              <div id="hw-disk-req" style="font-size:0.74rem;color:#7dd3fc;">--</div>
            </div>
          </div>
          <div id="hw-blocker-banner" class="blocker-banner"></div>
        </section>

        <!-- STEP 3 -->
        <section class="step-pane" id="pane-2">
          <h1>Select modules</h1>
          <p class="lead">Enable only the features you want written into your configuration.</p>
          <div class="mod-list">
            <label class="mod-item"><input type="checkbox" id="mod-web" checked><div><strong>Web Dashboard</strong><div style="font-size:0.74rem;color:#8b92a1;">Server Manager &amp; Status pages</div></div></label>
            <label class="mod-item"><input type="checkbox" id="mod-bot" checked><div><strong>Discord Bot Core</strong><div style="font-size:0.74rem;color:#8b92a1;">72 slash &amp; mention/prefix commands</div></div></label>
            <label class="mod-item"><input type="checkbox" id="mod-ai" checked><div><strong>NoraAI 1.0.0</strong><div style="font-size:0.74rem;color:#8b92a1;">AI config assistant &amp; image prompts</div></div></label>
            <label class="mod-item"><input type="checkbox" id="mod-automod" checked><div><strong>AutoMod &amp; Anti-Nuke</strong><div style="font-size:0.74rem;color:#8b92a1;">Raid &amp; spam filtering</div></div></label>
            <label class="mod-item"><input type="checkbox" id="mod-leveling" checked><div><strong>Leveling &amp; /mycard</strong><div style="font-size:0.74rem;color:#8b92a1;">Rank cards, XP &amp; titles</div></div></label>
            <label class="mod-item"><input type="checkbox" id="mod-roblox" checked><div><strong>Roblox Open Cloud</strong><div style="font-size:0.74rem;color:#8b92a1;">/verify &amp; group rank sync</div></div></label>
            <label class="mod-item"><input type="checkbox" id="mod-christmas" checked><div><strong>Seasonal Events</strong><div style="font-size:0.74rem;color:#8b92a1;">/christmas events &amp; titles</div></div></label>
            <label class="mod-item"><input type="checkbox" id="mod-pm2" checked><div><strong>PM2 Process File</strong><div style="font-size:0.74rem;color:#8b92a1;">Generates ecosystem.config.js</div></div></label>
            <label class="mod-item"><input type="checkbox" id="mod-docker"><div><strong>Docker Compose File</strong><div style="font-size:0.74rem;color:#8b92a1;">Generates docker-compose.nora.yml</div></div></label>
          </div>
        </section>

        <!-- STEP 4 -->
        <section class="step-pane" id="pane-3">
          <h1>Environment configuration</h1>
          <p class="lead">Enter your Discord and site keys below. Cryptographic <code>ENCRYPTION_KEY</code> &amp; <code>SESSION_SECRET</code> are generated automatically.</p>
          <div class="form-grid">
            <label class="field"><span>Discord Bot Token (Bot / Full)</span><input type="password" id="env-token" placeholder="Bot -> Reset Token"><small>Leave empty for Web Studio Only.</small></label>
            <label class="field"><span>Discord Client ID</span><input type="text" id="env-client-id" placeholder="Application ID"><small>Found in Developer Portal -> OAuth2.</small></label>
            <label class="field"><span>Discord Client Secret</span><input type="password" id="env-client-secret" placeholder="OAuth2 secret"><small>Add redirect: <code id="redir-hint">http://localhost:3000/dashboard</code></small></label>
            <label class="field"><span>Owner Discord User ID</span><input type="text" id="env-owner-id" placeholder="Numeric Discord User ID"><small>Unlocks /owner access.</small></label>
            <label class="field"><span>Admin Recovery Password</span><input type="password" id="env-admin-pw" placeholder="Owner console password"><small>Protects administrative endpoints.</small></label>
            <label class="field"><span>Local Port</span><input type="number" id="env-port" value="3000" min="80" max="65535" oninput="syncPortHint()"><small>Opens http://localhost:<span id="port-span">3000</span></small></label>
            <label class="field"><span>Gemini API Key (Optional)</span><input type="password" id="env-gemini" placeholder="AIza..."><small>Optional cloud fallback for NoraAI.</small></label>
            <label class="field"><span>Roblox Client ID (Optional)</span><input type="text" id="env-roblox-id" placeholder="Roblox OAuth App ID"><small>Optional for /verify linking.</small></label>
          </div>
        </section>

        <!-- STEP 5 -->
        <section class="step-pane" id="pane-4">
          <h1>Review &amp; install</h1>
          <p class="lead">Confirm license terms and write your configured environment files.</p>
          <div class="tos-row">
            <input type="checkbox" id="accept-tos" style="width:16px;height:16px;margin-top:2px;accent-color:#38bdf8;" onchange="updateInstallBtn()">
            <label for="accept-tos" style="font-size:0.83rem;color:#d1d5db;line-height:1.5;cursor:pointer;">
              I accept the Nora Studio Terms of Service, Privacy Policy, and Zero-Tolerance Child Safety Policy (minimum user age 13+).
            </label>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.81rem;color:#9ca3af;margin-bottom:8px;cursor:pointer;">
            <input type="checkbox" id="run-pipeline" checked style="accent-color:#38bdf8;">
            Download repository, install dependencies, train NoraAI, and compile production build automatically
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.81rem;color:#9ca3af;margin-bottom:14px;cursor:pointer;">
            <input type="checkbox" id="auto-launch" checked style="accent-color:#38bdf8;">
            Automatically launch Nora Studio and open my browser once installation finishes
          </label>
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
            <button type="button" id="install-btn" class="btn btn-primary" onclick="runInstall()" disabled>Install &amp; Configure Nora</button>
            <span id="install-status-text" style="font-size:0.8rem;color:#8b92a1;">Accept Terms above to continue.</span>
          </div>
          <div id="install-log" class="log-box"></div>
          <div id="done-panel" style="display:none;margin-top:14px;padding:12px 14px;border-radius:8px;background:rgba(52,211,153,0.09);border:1px solid rgba(52,211,153,0.38);">
            <strong style="color:#6ee7b7;font-size:0.9rem;">Setup finished cleanly</strong>
            <div id="done-details" style="font-size:0.81rem;color:#e5e7eb;margin-top:5px;line-height:1.55;"></div>
          </div>
        </section>
      </div>

      <div class="win-footer">
        <button type="button" id="prev-btn" class="btn" onclick="goStep(activeStep - 1)" style="visibility:hidden;">Back</button>
        <span style="font-size:0.75rem;color:#8b92a1;" id="step-indicator">Step 1 of 5</span>
        <button type="button" id="next-btn" class="btn btn-primary" onclick="goStep(activeStep + 1)">Continue</button>
      </div>
    </div>
  </div>
</div>

<script>
let activeStep = 0;
let selectedMode = 'full';
let currentHwPass = true;
let hwTimer = null;

function goStep(idx) {
  activeStep = Math.max(0, Math.min(4, idx));
  document.querySelectorAll('.step-pane').forEach((p, i) => p.classList.toggle('active', i === activeStep));
  document.querySelectorAll('.rail-step').forEach((b, i) => b.classList.toggle('active', i === activeStep));
  document.getElementById('prev-btn').style.visibility = activeStep === 0 ? 'hidden' : 'visible';
  document.getElementById('next-btn').style.display = activeStep === 4 ? 'none' : 'inline-block';
  document.getElementById('step-indicator').textContent = 'Step ' + (activeStep + 1) + ' of 5';
}

function selectMode(mode) {
  selectedMode = mode;
  document.querySelectorAll('.tier-row').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  document.getElementById('mod-web').checked = mode !== 'bot';
  document.getElementById('mod-bot').checked = mode !== 'site';
  document.getElementById('mod-automod').checked = mode !== 'site';
  checkHardware();
}

function syncPortHint() {
  const p = document.getElementById('env-port').value || '3000';
  document.getElementById('port-span').textContent = p;
  document.getElementById('redir-hint').textContent = 'http://localhost:' + p + '/dashboard';
}

function debounceCheckHardware() {
  clearTimeout(hwTimer);
  hwTimer = setTimeout(checkHardware, 280);
}

function updateInstallBtn() {
  const tos = document.getElementById('accept-tos').checked;
  const btn = document.getElementById('install-btn');
  const status = document.getElementById('install-status-text');
  btn.disabled = !(tos && currentHwPass);
  if (!currentHwPass) {
    status.textContent = 'Blocked: insufficient RAM or storage for selected mode.';
    status.style.color = '#fca5a5';
  } else if (!tos) {
    status.textContent = 'Accept Terms above to enable installation.';
    status.style.color = '#8b92a1';
  } else {
    status.textContent = 'System requirements satisfied. Ready to configure.';
    status.style.color = '#6ee7b7';
  }
}

async function checkHardware() {
  const targetDir = document.getElementById('target-dir').value;
  const simulateLowRam = false;
  const simulateLowStorage = false;
  const res = await fetch('/api/preflight', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: selectedMode, targetDir, simulateLowRam, simulateLowStorage })
  });
  const hw = await res.json();
  currentHwPass = !!hw.canInstall;

  document.getElementById('host-pill').textContent = hw.platform || 'Ready';
  document.getElementById('hw-ram-box').className = 'spec-box ' + (hw.ramOk ? '' : 'fail');
  document.getElementById('hw-ram-val').textContent = hw.totalRamMB + ' MB detected';
  document.getElementById('hw-ram-req').textContent = 'Min ' + hw.spec.minRamMB + ' MB / Rec ' + hw.spec.recRamMB + ' MB';
  document.getElementById('rail-ram-mini').textContent = hw.ramOk ? 'OK' : 'LOW';
  document.getElementById('rail-ram-dot').style.background = hw.ramOk ? '#34d399' : '#ef4444';

  document.getElementById('hw-disk-box').className = 'spec-box ' + (hw.diskOk ? '' : 'fail');
  document.getElementById('hw-disk-val').textContent = hw.freeDiskMB != null ? (hw.freeDiskMB + ' MB free') : 'Drive available';
  document.getElementById('hw-disk-req').textContent = 'Min ' + hw.spec.minDiskMB + ' MB / Rec ' + hw.spec.recDiskMB + ' MB';
  document.getElementById('rail-disk-mini').textContent = hw.diskOk ? 'OK' : 'LOW';
  document.getElementById('rail-disk-dot').style.background = hw.diskOk ? '#34d399' : '#ef4444';

  const banner = document.getElementById('hw-blocker-banner');
  if (!hw.canInstall) {
    banner.style.display = 'block';
    banner.textContent = hw.notice;
  } else {
    banner.style.display = 'none';
  }
  updateInstallBtn();
}

async function browseDirectory() {
  const cur = document.getElementById('target-dir').value;
  const res = await fetch('/api/browse-folder', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initialDir: cur })
  });
  const data = await res.json();
  if (data.selectedPath) {
    document.getElementById('target-dir').value = data.selectedPath;
    checkHardware();
  }
}

async function runInstall() {
  const logEl = document.getElementById('install-log');
  const doneEl = document.getElementById('done-panel');
  doneEl.style.display = 'none';
  logEl.style.display = 'block';
  logEl.textContent = 'Validating requirements and writing configuration...\\n';

  const payload = {
    mode: selectedMode,
    targetDir: document.getElementById('target-dir').value,
    acceptTos: document.getElementById('accept-tos').checked,
    simulateLowRam: false,
    simulateLowStorage: false,
    runPipeline: document.getElementById('run-pipeline').checked,
    autoLaunch: document.getElementById('auto-launch')?.checked !== false,
    modules: {
      webDashboard: document.getElementById('mod-web').checked,
      botCore: document.getElementById('mod-bot').checked,
      noraAI: document.getElementById('mod-ai').checked,
      autoModShield: document.getElementById('mod-automod').checked,
      levelingCards: document.getElementById('mod-leveling').checked,
      robloxSync: document.getElementById('mod-roblox').checked,
      christmasEvents: document.getElementById('mod-christmas').checked,
      pm2AutoStart: document.getElementById('mod-pm2').checked,
      dockerKit: document.getElementById('mod-docker').checked
    },
    env: {
      TOKEN: document.getElementById('env-token').value,
      CLIENT_ID: document.getElementById('env-client-id').value,
      CLIENT_SECRET: document.getElementById('env-client-secret').value,
      OWNER_ID: document.getElementById('env-owner-id').value,
      ADMIN_PASSWORD: document.getElementById('env-admin-pw').value,
      PORT: document.getElementById('env-port').value,
      GEMINI_API_KEY: document.getElementById('env-gemini').value,
      ROBLOX_CLIENT_ID: document.getElementById('env-roblox-id').value
    }
  };

  const res = await fetch('/api/install', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const result = await res.json();
  if (!result.ok) {
    logEl.textContent += '\\nERROR: ' + result.error;
    return;
  }
  logEl.textContent += 'Created inside ' + result.targetDir + ': ' + result.generatedFiles.join(', ') + '\\n';

  if (result.jobId) {
    const poll = setInterval(async () => {
      const jr = await fetch('/api/install/job/' + encodeURIComponent(result.jobId));
      const jd = await jr.json();
      logEl.textContent = jd.logs.join('');
      logEl.scrollTop = logEl.scrollHeight;
      if (jd.done) {
        clearInterval(poll);
        doneEl.style.display = 'block';
        document.getElementById('done-details').innerHTML =
          'Folder: <code>' + result.targetDir + '</code><br>' +
          'Launch: <code>' + result.npmCmd + '</code> (or run <code>START_NORA.bat</code>)<br>' +
          'URL: <code>' + result.dashboardUrl + '/dashboard</code>';
      }
    }, 800);
  } else {
    doneEl.style.display = 'block';
    document.getElementById('done-details').innerHTML =
      'Folder: <code>' + result.targetDir + '</code><br>' +
      'Generated: <code>' + result.generatedFiles.join(', ') + '</code>';
  }
}

const ASSISTANT_I18N = ${JSON.stringify(ASSISTANT_I18N)};

function applyAssistantLang(code) {
  const pack = ASSISTANT_I18N[code] || ASSISTANT_I18N.en;
  const headings = [[0, 'chooseMode', 'chooseModeLead'], [1, 'folderTitle', 'folderLead'], [2, 'modTitle', 'modLead'], [3, 'envTitle', 'envLead'], [4, 'reviewTitle', 'reviewLead']];
  headings.forEach(([idx, hKey, pKey]) => {
    const pane = document.getElementById('pane-' + idx);
    if (pane) {
      const h1 = pane.querySelector('h1'); const p = pane.querySelector('p.lead');
      if (h1 && pack[hKey]) h1.textContent = pack[hKey];
      if (p && pack[pKey]) p.textContent = pack[pKey];
    }
  });
  const tosLbl = document.querySelector('label[for="accept-tos"]');
  if (tosLbl && pack.termsLabel) tosLbl.textContent = pack.termsLabel;
  const inst = document.getElementById('install-btn'); if (inst && pack.installBtn) inst.textContent = pack.installBtn;
  const prev = document.getElementById('prev-btn'); if (prev && pack.back) prev.textContent = pack.back;
  const next = document.getElementById('next-btn'); if (next && pack.next) next.textContent = pack.next;
}

(async function init() {
  const bar = document.querySelector('.win-titlebar');
  if (bar && !document.getElementById('assistant-lang-select')) {
    const sel = document.createElement('select');
    sel.id = 'assistant-lang-select';
    sel.style.cssText = 'background:#14171f;border:1px solid rgba(255,255,255,0.14);color:#f3f4f6;border-radius:7px;padding:4px 8px;font-size:0.75rem;margin-left:auto;margin-right:10px;';
    [['en','English'],['es','Español'],['fr','Français'],['de','Deutsch'],['pt','Português'],['it','Italiano'],['ru','Русский'],['hi','हिन्दी'],['ja','日本語'],['ko','한국어'],['zh','中文']].forEach(([c,n]) => {
      const o = document.createElement('option'); o.value = c; o.textContent = n; sel.appendChild(o);
    });
    const urlLang = new URLSearchParams(window.location.search).get('lang') || (navigator.language || 'en').slice(0, 2).toLowerCase();
    const activeL = ASSISTANT_I18N[urlLang] ? urlLang : 'en';
    sel.value = activeL;
    sel.onchange = () => applyAssistantLang(sel.value);
    bar.insertBefore(sel, document.getElementById('host-pill'));
    if (activeL !== 'en') applyAssistantLang(activeL);
  }
  const res = await fetch('/api/defaults');
  const d = await res.json();
  document.getElementById('target-dir').value = d.defaultTargetDir || '';
  checkHardware();
})();
</script>
</body>
</html>`;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', c => {
      total += c.length;
      if (total > 1024 * 1024) { reject(new Error('Body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function openBrowserUrl(url) {
  try {
    const parsed = new URL(String(url || ''));
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
    const safeHref = parsed.href;
    if (process.platform === 'win32') {
      spawn(
        'powershell',
        ['-NoProfile', '-NonInteractive', '-Command', 'Start-Process -FilePath $env:NORA_OPEN_URL'],
        { detached: true, stdio: 'ignore', env: { ...process.env, NORA_OPEN_URL: safeHref } }
      ).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [safeHref], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [safeHref], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch (_) {}
}

function startAssistantServer(port = 4190, autoOpen = true) {
  const defaultTargetDir = fs.existsSync(path.join(process.cwd(), 'package.json'))
    ? process.cwd()
    : path.join(os.homedir(), 'Desktop', 'Nora-Studio');

  const jobs = new Map();

  function hasBinary(binName) {
    if (typeof binName !== 'string' || !/^[A-Za-z0-9._-]+$/.test(binName)) return false;
    try {
      execFileSync(process.platform === 'win32' ? 'where.exe' : 'which', [binName], { stdio: 'ignore' });
      return true;
    } catch (_) {
      return false;
    }
  }

  function runPipelineJob(targetDir, logs, options = {}) {
    return new Promise((resolve) => {
      const steps = [];
      const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';

      if (!fs.existsSync(path.join(targetDir, 'package.json'))) {
        if (hasBinary('git')) {
          steps.push({ label: 'Cloning Nora Studio repository from GitHub...', cmd: 'git', args: ['clone', '--depth', '1', 'https://github.com/Vaztinix/nora-studio.git', '.'] });
        } else if (process.platform === 'win32') {
          steps.push({
            label: 'Downloading Nora Studio repository archive (no Git required)...',
            cmd: 'powershell',
            args: [
              '-NoProfile', '-Command',
              "$ProgressPreference='SilentlyContinue'; Invoke-WebRequest -Uri 'https://github.com/Vaztinix/nora-studio/archive/refs/heads/main.zip' -OutFile '_nora_src.zip'; Expand-Archive -LiteralPath '_nora_src.zip' -DestinationPath '_nora_tmp' -Force; $sub = Get-ChildItem '_nora_tmp' | Select-Object -First 1; Copy-Item -Path ($sub.FullName + '\\*') -Destination '.' -Recurse -Force; Remove-Item '_nora_src.zip','_nora_tmp' -Recurse -Force"
            ]
          });
        } else {
          steps.push({
            label: 'Downloading Nora Studio repository archive...',
            cmd: 'sh',
            args: ['-c', 'curl -sL "https://github.com/Vaztinix/nora-studio/archive/refs/heads/main.tar.gz" | tar -xz --strip-components=1']
          });
        }
      }
      if (!fs.existsSync(path.join(targetDir, 'node_modules'))) {
        steps.push({ label: 'Installing npm dependencies (may take 30-90s)...', cmd: npmBin, args: ['install', '--no-audit', '--no-fund'], fallbackArgs: ['install', '--no-audit', '--no-fund', '--legacy-peer-deps'] });
      }
      steps.push({ label: 'Indexing NoraAI 1.0.0 vectors...', cmd: npmBin, args: ['run', 'train'] });
      steps.push({ label: 'Compiling web studio dist/ bundle...', cmd: npmBin, args: ['run', 'build'] });

      let idx = 0;
      let triedFallback = false;
      function launchIfRequested() {
        if (!options.autoLaunch) return;
        try {
          const entryScript = options.mode === 'site'
            ? path.join(targetDir, 'packages', 'nora-site', 'index.js')
            : (options.mode === 'bot' ? path.join(targetDir, 'packages', 'nora-bot', 'index.js') : path.join(targetDir, 'packages', 'nora-full', 'index.js'));
          if (fs.existsSync(entryScript)) {
            logs.push(`\n> Starting Nora (${options.packageName}) cleanly...\n`);
            const child = spawn(process.execPath, [entryScript], { cwd: targetDir, detached: true, stdio: 'ignore', windowsHide: false });
            child.unref();
            if (options.openDashboard !== false) {
              setTimeout(() => {
                try { openBrowserUrl(options.dashboardUrl + '/dashboard'); } catch (_) {}
              }, 2200);
            }
            logs.push(`[Launched] Opened ${options.dashboardUrl}/dashboard in your browser.\n`);
          }
        } catch (err) {
          logs.push(`[Notice] Auto-launch note: ${err.message}. You can double-click START_NORA.bat anytime.\n`);
        }
      }

      function next() {
        if (idx >= steps.length) {
          logs.push('\n[SUCCESS] All setup stages completed with 0 errors!\n');
          launchIfRequested();
          return resolve(true);
        }
        const st = steps[idx];
        if (!triedFallback) logs.push(`\n> ${st.label}\n`);
        const runArgs = triedFallback && st.fallbackArgs ? st.fallbackArgs : st.args;
        const child = spawn(st.cmd, runArgs, { cwd: targetDir, shell: process.platform === 'win32' });
        child.stdout.on('data', d => logs.push(d.toString()));
        child.stderr.on('data', d => logs.push(d.toString()));
        child.on('error', err => {
          logs.push(`\n[Notice] Could not run "${st.cmd}" automatically (${err.message}). Configuration files were still created cleanly — double-click START_NORA.bat.\n`);
          resolve(false);
        });
        child.on('close', code => {
          if (code !== 0) {
            if (!triedFallback && st.fallbackArgs) {
              triedFallback = true;
              logs.push('\n[Retry] Retrying dependency install with --legacy-peer-deps...\n');
              return next();
            }
            logs.push(`\n[Notice] Step exited with code ${code}. Configuration files were still saved safely.\n`);
            return resolve(false);
          }
          triedFallback = false;
          idx++;
          next();
        });
      }
      next();
    });
  }

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url, `http://127.0.0.1:${port}`);
    if (req.method === 'GET' && reqUrl.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(getWizardHtml());
    }
    if (req.method === 'GET' && reqUrl.pathname === '/api/defaults') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ defaultTargetDir, specs: HARDWARE_SPECS }));
    }
    if (req.method === 'POST' && reqUrl.pathname === '/api/preflight') {
      const body = await readJsonBody(req).catch(() => ({}));
      const hw = inspectHardware(body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(hw));
    }
    if (req.method === 'POST' && reqUrl.pathname === '/api/browse-folder') {
      const body = await readJsonBody(req).catch(() => ({}));
      const selectedPath = browseFolderDialog(body.initialDir || defaultTargetDir);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ selectedPath }));
    }
    if (req.method === 'POST' && reqUrl.pathname === '/api/install') {
      const body = await readJsonBody(req).catch(() => ({}));
      const result = provisionNoraDirectory(body);
      if (!result.ok) {
        res.writeHead(result.blocked ? 409 : 400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(result));
      }
      let jobId = null;
      if (body.runPipeline) {
        jobId = crypto.randomBytes(6).toString('hex');
        const jobState = {
          done: false,
          logs: [`[Setup] Provisioned ${result.generatedFiles.join(', ')} inside ${result.targetDir}\n`]
        };
        jobs.set(jobId, jobState);
        runPipelineJob(result.targetDir, jobState.logs, {
          autoLaunch: body.autoLaunch !== false,
          mode: body.mode || 'full',
          packageName: result.packageName,
          dashboardUrl: result.dashboardUrl,
          openDashboard: body.mode !== 'bot'
        }).then(() => { jobState.done = true; });
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ...result, jobId }));
    }
    if (req.method === 'GET' && reqUrl.pathname.startsWith('/api/install/job/')) {
      const id = decodeURIComponent(reqUrl.pathname.replace('/api/install/job/', ''));
      const job = jobs.get(id);
      if (!job) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ done: true, logs: ['Job not found.'] }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(job));
    }
    res.writeHead(404);
    res.end('Not found');
  });

  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}`;
    console.log(`\n  Nora Setup Assistant 5.0 GUI is running at: ${url}`);
    console.log('  Press Ctrl+C to close this assistant anytime.\n');
    if (autoOpen) openBrowserUrl(url);
  });
  return server;
}

function parseCliArgs(argv) {
  const out = {};
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq === -1) out[arg.slice(2)] = true;
    else out[arg.slice(2, eq)] = arg.slice(eq + 1);
  }
  return out;
}

function runCliInstaller(args) {
  const lang = getAssistantLocale(args.lang);
  const tPack = ASSISTANT_I18N[lang] || ASSISTANT_I18N.en;
  const mode = args.mode || (args.web ? 'site' : (args.bot ? 'bot' : 'full'));
  const targetDir = args['target-dir'] || process.cwd();
  const payload = {
    mode,
    targetDir,
    acceptTos: Boolean(args['accept-tos'] || args.yes),
    simulateLowRam: Boolean(args['simulate-low-ram']),
    simulateLowStorage: Boolean(args['simulate-low-storage']),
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
  };
  const res = provisionNoraDirectory(payload);
  if (!res.ok) {
    console.error(`\n[BLOCKED: ${res.code}] ${res.error}\n`);
    return 1;
  }
  console.log(`\n[${tPack.cliTitle}] ${tPack.readyText}: ${res.packageName} -> ${res.targetDir}`);
  console.log(`Generated: ${res.generatedFiles.join(', ')}`);
  console.log(`Start command: ${res.npmCmd}\n`);
  return 0;
}

if (require.main === module) {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node nora-setup-assistant.js [--cli --mode=site|bot|full --target-dir=./dir --lang=en --accept-tos]');
    process.exit(0);
  }
  if (args.cli) {
    process.exit(runCliInstaller(args));
  } else {
    startAssistantServer(Number(args.port) || 4190, !args['no-open']);
  }
}

module.exports = {
  HARDWARE_SPECS,
  ASSISTANT_I18N,
  getAssistantLocale,
  inspectHardware,
  validateProvisionRequest,
  provisionNoraDirectory,
  startAssistantServer,
  runCliInstaller
};
