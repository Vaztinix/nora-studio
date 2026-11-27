/**
 * Nora Studio - Localhost Web Server (Web Only Mode)
 * Runs the web dashboard and static assets without connecting the Discord bot.
 */
process.env.WEB_ONLY = 'true';
process.env.DISCORD_BOT_DISABLED = 'true';
process.env.NO_TUNNEL = 'true';
process.env.PORT = process.env.PORT || '3000';

require('../src/index.js');
