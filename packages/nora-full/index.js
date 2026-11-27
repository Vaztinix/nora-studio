process.env.WEB_ONLY = 'false';
process.env.BOT_ONLY = 'false';
process.env.WEB_DISABLED = 'false';
process.env.DISCORD_BOT_DISABLED = 'false';

console.log('[Package @nora-studio/full] Booting Full Nora Studio Stack (Discord Bot + Web Workspace)...');
require('../../src/index.js');
