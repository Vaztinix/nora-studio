# Security Policy — Nora Studio

## Privacy & Cryptographic Architecture
Nora 5.0 is designed around Zero-Access data minimization:
- Discord message bodies inspected by AutoMod or command parsers stay exclusively in volatile RAM and are never written to disk logs.
- Guild credentials and webhook tokens are encrypted via AES-256-GCM prior to local SQLite WAL persistence.
- Automated pre-build secret scanning (`scripts/safety_filter.js`) blocks distribution builds if credentials appear inside `src/web` or `dist/`.

## Reporting a Vulnerability
Do not file public GitHub issues for security vulnerabilities, credential leaks, permission bypasses, or remote code execution risks.

Submit disclosures privately via:
- Internal Support Hub: `/support` (https://vaztinix.dev/support)
- Maintainership Contact: **Damien Adams (Vaztinix)** — Discord `1214048435632603137`

Please include reproduction steps, affected component (`@nora-studio/bot` or `@nora-studio/site`), and potential impact. We prioritize triage and patch verification before public advisory notes are published.
