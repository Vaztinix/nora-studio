# Contributing to Nora Studio

Thank you for helping improve Nora 5.0.

## Architectural Standards
1. **Zero-Access Privacy**: Never persist raw guild chat transcripts to SQLite, JSON files, or external telemetry endpoints.
2. **Discord Components V2**: Command interfaces must compile Type 17 Containers (`flags: 32768`) rather than legacy V1 embeds.
3. **Attribution Integrity**: Retain official maintainer credit to **Damien Adams (Vaztinix)** and Nora Studio contributors across core files and documentation.
4. **No Secret Exposure**: Run `npm run build` before committing to ensure `scripts/safety_filter.js` passes cleanly.

## Local Workflow
```bash
# Quick setup (choose site, bot, or full profile in under 1 minute)
npm run setup

# Train local vector search corpus after adding commands or docs
npm run train

# Build web assets & run safety scan
npm run build
```
