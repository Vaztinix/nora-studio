const fs = require('fs');
const path = require('path');

module.exports = (client) => {
    const eventsPath = path.join(__dirname, '..', 'events');
    console.log(`[Events] Looking for events in: ${eventsPath}`);
    if (!fs.existsSync(eventsPath)) {
        console.log(`[Events] Directory MISSING! creating one...`);
        fs.mkdirSync(eventsPath);
    }

    const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));
    let registeredCount = 0;

    const testerAccessGuard = require('../utils/testerAccessGuard');

    for (const file of eventFiles) {
        try {
            const filePath = path.join(eventsPath, file);
            const event = require(filePath);
            if (event.once) {
                client.once(event.name, (...args) => {
                    if (!testerAccessGuard.canRunEvent(event.name, args, client)) return;
                    return event.execute(...args, client);
                });
            } else {
                client.on(event.name, async (...args) => {
                    if (!testerAccessGuard.canRunEvent(event.name, args, client)) {
                        if (event.name === 'interactionCreate') {
                            const interaction = args[0];
                            try {
                                if (interaction && typeof interaction.isAutocomplete === 'function' && interaction.isAutocomplete()) {
                                    await interaction.respond([]).catch(() => {});
                                } else if (interaction && typeof interaction.isRepliable === 'function' && interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
                                    await interaction.reply({
                                        content: '🔒 **Nora is temporarily in tester-only hiatus mode** until **January 5, 2027**. Communities, commands, and events are locked to authorized testers only.',
                                        flags: 64
                                    }).catch(() => {});
                                }
                            } catch (_) {}
                        }
                        return;
                    }
                    if (event.name === 'messageCreate') {
                        const message = args[0];
                        if (message && message.guild) {
                            try {
                                const { processMessageEvent } = require('../bot/middleware/gateway');
                                const processed = await processMessageEvent(message);
                                if (!processed) return; // Silent discard
                            } catch (err) {
                                console.error('[Gateway Middleware Error]:', err.message);
                            }
                        }
                    }
                    event.execute(...args, client);
                });
            }
            registeredCount++;
        } catch (e) {
            console.error(`[Events] Failed to load event ${file}:`, e.message);
        }
    }
    console.log(`[Events] Successfully physically registered ${registeredCount} system events.`);
};
