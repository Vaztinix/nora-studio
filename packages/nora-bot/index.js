process.env.BOT_ONLY = 'true';
process.env.WEB_DISABLED = 'true';
process.env.WEB_ONLY = 'false';
process.env.DISCORD_BOT_DISABLED = 'false';

console.log('[Package @nora-studio/bot] Booting Nora Discord Bot Core (Web Workspace Disabled)...');
require('../../src/index.js');
