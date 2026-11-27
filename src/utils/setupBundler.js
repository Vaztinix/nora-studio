/**
 * Pure-Node ZIP Packager for Nora Setup Assistant (Zero external dependencies)
 * Produces a standard PKZIP archive verifiable by Windows Explorer, Expand-Archive, and unzip.
 */
const fs = require('fs');
const path = require('path');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildStoredZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(String(entry.content), 'utf8');
    const sum = crc32(dataBuf);
    const size = dataBuf.length >>> 0;
    const isExec = !!entry.executable;

    // Local file header (30 bytes)
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4); // version needed
    lh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lh.writeUInt16LE(0, 8); // compression: 0 = STORE
    lh.writeUInt16LE(dosTime, 10);
    lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(sum, 14);
    lh.writeUInt32LE(size, 18);
    lh.writeUInt32LE(size, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);

    localParts.push(lh, nameBuf, dataBuf);

    // Central directory header (46 bytes)
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE((3 << 8) | 20, 4); // Unix made-by + v2.0
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(0, 10);
    ch.writeUInt16LE(dosTime, 12);
    ch.writeUInt16LE(dosDate, 14);
    ch.writeUInt32LE(sum, 16);
    ch.writeUInt32LE(size, 20);
    ch.writeUInt32LE(size, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(isExec ? (0o100755 << 16) >>> 0 : (0o100644 << 16) >>> 0, 38);
    ch.writeUInt32LE(offset >>> 0, 42);

    centralParts.push(ch, nameBuf);
    offset += lh.length + nameBuf.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length >>> 0, 12);
  eocd.writeUInt32LE(offset >>> 0, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function getAssistantScriptPath() {
  return path.resolve(__dirname, '../../tools/nora-setup-assistant.js');
}

function getLauncherAssets() {
  const bat = [
    '@echo off',
    'title Nora Setup Assistant 5.0',
    'cd /d "%~dp0"',
    'where node >nul 2>nul',
    'if %errorlevel% neq 0 (',
    '  echo [Nora] Node.js was not found. Attempting automatic installation via winget...',
    '  where winget >nul 2>nul',
    '  if %errorlevel% equ 0 (',
    '    winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements',
    '    set "PATH=%ProgramFiles%\\nodejs;%PATH%"',
    '  )',
    ')',
    'where node >nul 2>nul',
    'if %errorlevel% neq 0 (',
    '  echo.',
    '  echo ==============================================================',
    '  echo   Node.js 20+ LTS is required to run Nora Setup Assistant.',
    '  echo   Opening https://nodejs.org/ in your browser...',
    '  echo   After installing Node.js, double-click this file again.',
    '  echo ==============================================================',
    '  start "" "https://nodejs.org/"',
    '  pause',
    '  exit /b 1',
    ')',
    'echo Starting Nora Setup Assistant GUI...',
    'node "%~dp0nora-setup-assistant.js"',
    'if %errorlevel% neq 0 pause',
    ''
  ].join('\r\n');

  const sh = [
    '#!/usr/bin/env bash',
    'cd "$(dirname "$0")"',
    'if ! command -v node >/dev/null 2>&1; then',
    '  echo "=============================================================="',
    '  echo "  Node.js 20+ LTS is not installed yet!"',
    '  echo "  Install via Homebrew (brew install node), nvm, or https://nodejs.org/"',
    '  echo "=============================================================="',
    '  exit 1',
    'fi',
    'echo "Starting Nora Setup Assistant GUI..."',
    'node "./nora-setup-assistant.js"',
    ''
  ].join('\n');

  const readme = [
    '====================================================================',
    '  NORA SETUP ASSISTANT 5.0 - ZERO-ERROR INSTALLER',
    '  Engineered by Damien Adams (Vaztinix) & Nora Studio',
    '====================================================================',
    '',
    'HOW TO RUN:',
    '  Windows:       Double-click "Start-Nora-Setup-Assistant.bat"',
    '  macOS / Linux: Run "bash Start-Nora-Setup-Assistant.sh"',
    '  Terminal/CLI:  Run "node nora-setup-assistant.js --cli --help"',
    '',
    'WHAT IT DOES:',
    '  1. Opens the desktop installer GUI in your browser (127.0.0.1:4190).',
    '  2. Automatically downloads Nora Studio (via Git or HTTPS archive fallback).',
    '  3. Lets you choose your folder, toggle modules, and paste Discord keys.',
    '  4. Generates cryptographically secure secrets, installs dependencies, trains NoraAI,',
    '     compiles the dashboard, starts Nora, and opens the Web Studio automatically.',
    ''
  ].join('\r\n');

  return { bat, sh, readme };
}

function createSetupAssistantZip() {
  const scriptPath = getAssistantScriptPath();
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');
  const { bat, sh, readme } = getLauncherAssets();

  return buildStoredZip([
    { name: 'Nora-Setup-Assistant/nora-setup-assistant.js', content: scriptSource, executable: true },
    { name: 'Nora-Setup-Assistant/Start-Nora-Setup-Assistant.bat', content: bat, executable: false },
    { name: 'Nora-Setup-Assistant/Start-Nora-Setup-Assistant.sh', content: sh, executable: true },
    { name: 'Nora-Setup-Assistant/README-SETUP.txt', content: readme, executable: false }
  ]);
}

module.exports = {
  buildStoredZip,
  createSetupAssistantZip,
  getAssistantScriptPath,
  getLauncherAssets
};
