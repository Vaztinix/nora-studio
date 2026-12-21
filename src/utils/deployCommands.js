/**
 * Nora 5.0 Gated Command Payload Builder & Validator
 * Validates all 6 command groups, subcommand groups, and subcommands locally.
 * Only pushes live to Discord REST API when NORA_DEPLOY_COMMANDS_LIVE=true.
 */
const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');
const I18n = require('./i18n');

function countSubcommands(options = []) {
    let n = 0;
    for (const o of options) {
        if (o.type === 1) n++;
        else if (o.type === 2 && Array.isArray(o.options)) n += o.options.filter(s => s.type === 1).length;
    }
    return n;
}

function validateOptionsTree(cmdName, options = [], errors = []) {
    let sawOptional = false;
    for (const opt of options) {
        if (opt.description && opt.description.length > 100) {
            errors.push(`Option description > 100 chars in /${cmdName} -> ${opt.name}`);
        }
        if (opt.type !== 1 && opt.type !== 2) {
            if (opt.required && sawOptional) {
                errors.push(`Required option "${opt.name}" placed after optional option in /${cmdName}`);
            }
            if (!opt.required) sawOptional = true;
        }
        if (Array.isArray(opt.options)) {
            validateOptionsTree(`${cmdName} ${opt.name}`, opt.options, errors);
        }
    }
}

function collectCommandDefinitions() {
    const commandsDir = path.join(__dirname, '..', 'commands');
    const folders = fs.readdirSync(commandsDir).filter(f => {
        try { return fs.lstatSync(path.join(commandsDir, f)).isDirectory(); } catch (_) { return false; }
    });

    const loaded = [];
    const errors = [];

    for (const folder of folders) {
        const folderPath = path.join(commandsDir, folder);
        const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.js'));
        for (const file of files) {
            const fullPath = path.join(folderPath, file);
            delete require.cache[require.resolve(fullPath)];
            const mod = require(fullPath);
            if (!mod?.data || typeof mod.execute !== 'function') {
                errors.push(`Missing data/execute in ${folder}/${file}`);
                continue;
            }
            const raw = mod.data.toJSON();
            const localized = I18n.localizeCommandDefinition(raw);

            if (!localized.name || !/^[a-z0-9_-]{1,32}$/.test(localized.name)) {
                errors.push(`Invalid command name: ${localized.name}`);
            }
            if (!localized.description || localized.description.length > 100) {
                errors.push(`Description > 100 chars in /${localized.name}`);
            }
            validateOptionsTree(localized.name, localized.options || [], errors);

            loaded.push({ folder, file, payload: localized });
        }
    }

    return {
        ok: errors.length === 0,
        errors,
        commands: loaded.map(x => x.payload),
        subcommandTotal: loaded.reduce((acc, x) => acc + countSubcommands(x.payload.options || []), 0)
    };
}

async function deployCommandsIfAuthorized() {
    const built = collectCommandDefinitions();
    if (!built.ok) {
        throw new Error(`Command validation failed:\n${built.errors.join('\n')}`);
    }

    if (process.env.NORA_DEPLOY_COMMANDS_LIVE !== 'true') {
        console.log(`[Deploy Validator] Verified ${built.commands.length} command groups (${built.subcommandTotal} subcommands) locally. Live push skipped (NORA_DEPLOY_COMMANDS_LIVE !== 'true').`);
        return { ...built, pushedLive: false };
    }

    const token = process.env.DISCORD_TOKEN;
    const clientId = process.env.CLIENT_ID || process.env.DISCORD_CLIENT_ID;
    if (!token || !clientId) {
        throw new Error('DISCORD_TOKEN and CLIENT_ID are required for live command deployment.');
    }

    const rest = new REST().setToken(token);
    const existing = await rest.get(Routes.applicationCommands(clientId)).catch(() => []);
    const body = [...built.commands];
    const entryPoint = Array.isArray(existing) ? existing.find(c => c.type === 4 || c.handler === 2) : null;
    if (entryPoint && !body.some(c => c.name === entryPoint.name || c.type === 4)) {
        body.push({
            name: entryPoint.name,
            description: entryPoint.description || 'Launch Nora Activity',
            type: entryPoint.type,
            handler: entryPoint.handler
        });
    }

    const res = await rest.put(Routes.applicationCommands(clientId), { body });
    console.log(`[Deploy Live] Registered ${Array.isArray(res) ? res.length : body.length} global commands to Discord REST.`);
    return { ...built, pushedLive: true };
}

if (require.main === module) {
    deployCommandsIfAuthorized()
        .then(r => {
            console.log(`JSON Validated OK: groups=${r.commands.length}, subcommands=${r.subcommandTotal}, pushedLive=${r.pushedLive}`);
            process.exit(0);
        })
        .catch(err => {
            console.error(err.message || err);
            process.exit(1);
        });
}

module.exports = {
    collectCommandDefinitions,
    deployCommandsIfAuthorized
};
