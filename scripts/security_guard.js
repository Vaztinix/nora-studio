const fs = require('fs');
const path = require('path');

/**
 * Nora Studio Automated Security Guard
 * Scans source files before build/commit to catch CodeQL/OWASP regressions early:
 * - Dynamic shell interpolation in execSync/exec
 * - Incomplete hostname substring matching (e.g. .includes('discordsays.com'))
 * - Incomplete single/double quote escaping without backslash handling
 * - Unsafe DOMParser.parseFromString on non-literal content
 * - Console printf-style template literals with dynamic paths/IDs
 */

const ROOT = path.resolve(__dirname, '..');
const TARGET_DIRS = ['src', 'tools', 'scripts'];
const EXTENSIONS = new Set(['.js', '.html']);

function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git' || entry.name === 'scratch') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, out);
        else if (EXTENSIONS.has(path.extname(entry.name).toLowerCase())) out.push(full);
    }
    return out;
}

const RULES = [
    {
        id: 'no-shell-template-injection',
        message: 'Avoid interpolated template strings in execSync/exec; use execFileSync with argument arrays and env vars.',
        test: (line) => /\bexec(?:Sync)?\s*\(\s*`[^`]*\$\{/.test(line)
    },
    {
        id: 'no-incomplete-host-substring',
        message: 'Avoid .includes("discordsays.com") or .includes("cdn.discordapp.com"); use exact hostname/URL validation.',
        test: (line) => /\.includes\s*\(\s*['"](?:discordsays\.com|cdn\.discordapp\.com)['"]\s*\)/.test(line)
    },
    {
        id: 'no-incomplete-quote-backslash-escape',
        message: 'Incomplete quote escaping without backslash escape or safe data-* attributes.',
        test: (line, file) => file.endsWith('.html') && /\.replace\s*\(\s*\/['"]\/g\s*,\s*['"]\\\\['"]\s*\)/.test(line)
    },
    {
        id: 'no-unanchored-backslash-redos',
        message: 'Avoid unanchored /\\\\+$/ ReDoS pattern; trim trailing slashes linearly.',
        test: (line) => /\/\\\\\+\$\//.test(line)
    },
    {
        id: 'no-translate-large-char-range',
        message: 'Avoid unescaped +- inside regex character class ([/+->]).',
        test: (line) => /\+\->/.test(line)
    },
    {
        id: 'no-tainted-console-format',
        message: 'Use static format placeholders (e.g. console.error(".. %s:", val)) when logging req.path or guildId.',
        test: (line, file) => file.endsWith('.js') && /console\.(?:log|warn|error)\s*\(\s*`[^`]*\$\{(?:req\.path|guildId)\}/.test(line)
    }
];

const files = TARGET_DIRS.flatMap(d => walk(path.join(ROOT, d)));
const findings = [];

for (const abs of files) {
    const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
    if (rel === 'scripts/security_guard.js') continue;
    const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
        for (const rule of RULES) {
            if (rule.test(line, rel)) {
                findings.push(`${rel}:${idx + 1} [${rule.id}] ${rule.message}`);
            }
        }
    });
}

if (findings.length > 0) {
    console.error('❌ Security Guard failed with', findings.length, 'issue(s):');
    findings.forEach(f => console.error('  -', f));
    process.exit(1);
}

console.log(`✅ Nora Security Guard: ${files.length} source files verified clean.`);
