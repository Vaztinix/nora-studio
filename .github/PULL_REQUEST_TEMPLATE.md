## Summary
Describe the changes made in this pull request and reference any related issues.

## Affected Packages
- [ ] `@nora-studio/bot` (Discord Bot Core)
- [ ] `@nora-studio/site` (Web Dashboard & Telemetry Site)
- [ ] `@nora-studio/full` (Full Stack / Shared Modules)
- [ ] Documentation / Setup Assistant

## Verification Checklist
- [ ] Verified syntax cleanly with `node -c` on modified backend modules
- [ ] Executed `npm run build` and confirmed zero secret leaks via `scripts/safety_filter.js`
- [ ] Zero legacy V1 Discord embeds introduced (Components V2 `flags: 32768` maintained)
- [ ] Zero message transcript persistence or unencrypted credential writes added
