process.env.WEB_ONLY = 'true';
process.env.DISCORD_BOT_DISABLED = 'true';
process.env.NO_TUNNEL = 'true';
process.env.LOCAL_DEV = 'true';
process.env.WEB_DISABLED = 'false';

console.log('[Package @nora-studio/site] Booting Nora Studio Web Server on localhost (Discord Bot Disabled)...');
require('../../src/index.js');
