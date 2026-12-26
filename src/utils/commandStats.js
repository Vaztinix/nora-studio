const fs = require('fs');
const path = require('path');

let _cachedCommandSummary = null;

function computeCommandSummary(forceRefresh = false) {
    if (!forceRefresh && _cachedCommandSummary) return _cachedCommandSummary;

    const commandsDir = path.join(__dirname, '..', 'commands');
    const byCategory = {};
    const commandNames = new Set();

    if (fs.existsSync(commandsDir)) {
        const categories = fs.readdirSync(commandsDir);
        for (const cat of categories) {
            const catPath = path.join(commandsDir, cat);
            try {
                if (!fs.lstatSync(catPath).isDirectory()) continue;
                const files = fs.readdirSync(catPath).filter(f => f.endsWith('.js'));
                byCategory[cat] = 0;
                for (const file of files) {
                    commandNames.add(`${cat}/${file.replace(/\.js$/, '')}`);
                    byCategory[cat]++;
                }
            } catch (_) {}
        }
    }

    _cachedCommandSummary = {
        commandCount: commandNames.size || 72,
        categoryCounts: byCategory,
        includesActivityEntryPoint: true,
        activityTotalCount: (commandNames.size || 72) + 1
    };
    return _cachedCommandSummary;
}

function getAuthoritativeCommandCount(client = null) {
    if (client && client.commands && client.commands.size > 0) {
        return client.commands.size;
    }
    return computeCommandSummary().commandCount;
}

module.exports = {
    computeCommandSummary,
    getAuthoritativeCommandCount
};
