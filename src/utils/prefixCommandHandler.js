const {
    EmbedBuilder,
    ActionRowBuilder,
    PermissionsBitField,
    ChannelType
} = require('discord.js');
const settingsCache = require('./settingsCache');
const { handleError } = require('./embeds');

// Comprehensive shorthand aliases for quick typing
const COMMAND_ALIASES = {
    'h': 'help',
    'p': 'ping',
    'lb': 'leaderboard',
    'top': 'leaderboard',
    'lvl': 'rank',
    'level': 'rank',
    'card': 'mycard',
    'profile': 'mycard',
    'info': 'info',
    'bot': 'info',
    'botinfo': 'info',
    'av': 'avatar',
    'pfp': 'avatar',
    'w': 'warn',
    'k': 'kick',
    'b': 'ban',
    't': 'mute',
    'to': 'mute',
    'timeout': 'mute',
    'mute': 'mute',
    'unmute': 'unmute',
    'untimeout': 'unmute',
    'un-timeout': 'unmute',
    'clear': 'purge',
    'clean': 'purge',
    'inv': 'invites',
    'invs': 'invites',
    'story': 'onewordstory',
    'count': 'counting',
    'cfg': 'setup',
    'config': 'setup',
    'settings': 'setup',
    'ticket': 'ticket',
    'tickets': 'ticket',
    'star': 'starboard',
    'tr': 'translate',
    'voice': 'voice-ai',
    'vc': 'voice-ai',
    'voiceai': 'voice-ai',
    'aslowmode': 'adaptiveslowmode',
    'adaptiveslow': 'adaptiveslowmode',
    'autoslowmode': 'adaptiveslowmode',
    'agesuspension': 'agesuspension',
    'agesuspend': 'agesuspension',
    'suspension': 'agesuspension',
    'underage': 'agesuspension',
    'tv': 'roku',
    'ivn': 'ivn'
};

/**
 * Parses user mention, ID, or username from string argument
 */
async function resolveUser(guild, input) {
    if (!input) return null;
    const cleanId = input.replace(/[<@!>]/g, '').trim();
    if (/^\d{17,20}$/.test(cleanId)) {
        const cached = guild.client.users.cache.get(cleanId);
        if (cached) return cached;
        return await guild.client.users.fetch(cleanId).catch(() => null);
    }
    const member = guild.members.cache.find(m =>
        m.user.username.toLowerCase() === input.toLowerCase() ||
        m.displayName.toLowerCase() === input.toLowerCase()
    );
    return member ? member.user : null;
}

/**
 * Parses channel mention, ID, or name
 */
async function resolveChannel(guild, input) {
    if (!input) return null;
    const cleanId = input.replace(/[<#>]/g, '').trim();
    if (/^\d{17,20}$/.test(cleanId)) {
        return guild.channels.cache.get(cleanId) || await guild.channels.fetch(cleanId).catch(() => null);
    }
    return guild.channels.cache.find(c => c.name.toLowerCase() === input.toLowerCase().replace(/^#/, '')) || null;
}

/**
 * Parses role mention, ID, or name
 */
async function resolveRole(guild, input) {
    if (!input) return null;
    const cleanId = input.replace(/[<@&>]/g, '').trim();
    if (/^\d{17,20}$/.test(cleanId)) {
        return guild.roles.cache.get(cleanId) || await guild.roles.fetch(cleanId).catch(() => null);
    }
    return guild.roles.cache.find(r => r.name.toLowerCase() === input.toLowerCase()) || null;
}

// Legacy text prefixes (n!, n?, !) sunset after February 25, 2027 due to updated Discord platform policies
// (a mandatory platform requirement affecting Discord bot apps, not chosen by Nora Studios).
const LEGACY_PREFIX_CUTOFF_MS = new Date('2027-02-26T04:59:59.999Z').getTime();

function isLegacyPrefixAllowed(nowMs = Date.now()) {
    return nowMs <= LEGACY_PREFIX_CUTOFF_MS;
}

function buildPrefixDeprecationNoticeText(cmdName = 'help', lang = 'en', retired = false) {
    const safeCmd = String(cmdName || 'help').replace(/[`*]/g, '').trim() || 'help';
    const baseLang = String(lang || 'en').split(/[-_]/)[0].toLowerCase() || 'en';
    const guideUrl = '<https://vaztinix.dev/docs#mention-commands>';
    const discordGuideUrl = '<https://vaztinix.dev/slash-commands>';

    const retiredTemplates = {
        en: `⛔ **Legacy Prefix Commands Retired (Feb 25, 2027 Policy Update):** Standalone prefixes (\`n!\`, \`n?\`, \`!\`) were removed after **February 25, 2027** due to updated Discord platform policy (required across Discord bot apps, not a choice by Nora Studios). Please use **\`/${safeCmd}\`** or mention **@Nora ${safeCmd}** instead. • [How to Use @Nora & / Commands](${guideUrl}) • [Discord Slash Commands Guide](${discordGuideUrl})`,
        es: `⛔ **Comandos de prefijo retirados (actualización del 25 de feb. de 2027):** Los prefijos (\`n!\`, \`n?\`, \`!\`) se eliminaron tras el **25 de febrero de 2027** por la nueva política de Discord (regla obligatoria de Discord, no elegida por Nora Studios). Usa **\`/${safeCmd}\`** o menciona **@Nora ${safeCmd}**. • [Cómo usar @Nora y /](${guideUrl}) • [Guía de Comandos Slash de Discord](${discordGuideUrl})`,
        fr: `⛔ **Commandes préfixées retirées (mise à jour du 25 févr. 2027) :** Les préfixes (\`n!\`, \`n?\`, \`!\`) ont été supprimés après le **25 février 2027** suite à la nouvelle politique de Discord (règle imposée par Discord, et non choisie par Nora Studios). Utilisez **\`/${safeCmd}\`** ou mentionnez **@Nora ${safeCmd}**. • [Utiliser @Nora & /](${guideUrl}) • [Guide des Commandes Slash Discord](${discordGuideUrl})`,
        de: `⛔ **Präfix-Befehle eingestellt (25. Feb. 2027 Richtlinien-Update):** Eigenständige Präfixe (\`n!\`, \`n?\`, \`!\`) wurden nach dem **25. Februar 2027** aufgrund der aktualisierten Discord-Plattformrichtlinie entfernt (von Discord vorgeschrieben, nicht von Nora Studios gewählt). Nutze stattdessen **\`/${safeCmd}\`** oder erwähne **@Nora ${safeCmd}**. • [@Nora & / Befehle nutzen](${guideUrl}) • [Discord Slash-Befehle Leitfaden](${discordGuideUrl})`,
        pt: `⛔ **Comandos de prefixo encerrados (atualização de 25 de fev. de 2027):** Os prefixos (\`n!\`, \`n?\`, \`!\`) foram removidos após **25 de fevereiro de 2027** devido à nova política do Discord (regra exigida pelo Discord, não escolhida pela Nora Studios). Use **\`/${safeCmd}\`** ou mencione **@Nora ${safeCmd}**. • [Como usar @Nora e /](${guideUrl}) • [Guia de Comandos de Barra do Discord](${discordGuideUrl})`,
        it: `⛔ **Comandi con prefisso ritirati (aggiornamento 25 feb 2027):** I prefissi (\`n!\`, \`n?\`, \`!\`) sono stati rimossi dopo il **25 febbraio 2027** per la nuova policy di Discord (regola imposta da Discord, non scelta da Nora Studios). Usa **\`/${safeCmd}\`** o menziona **@Nora ${safeCmd}**. • [Come usare @Nora e /](${guideUrl}) • [Guida ai Comandi Slash Discord](${discordGuideUrl})`,
        ru: `⛔ **Команды с префиксом отключены (обновление от 25 февр. 2027):** Префиксы (\`n!\`, \`n?\`, \`!\`) удалены после **25 февраля 2027** из-за новой политики Discord (требование платформы Discord, а не выбор Nora Studios). Используйте **\`/${safeCmd}\`** или упомяните **@Nora ${safeCmd}**. • [Как использовать @Nora и /](${guideUrl}) • [Руководство по слэш-командам Discord](${discordGuideUrl})`,
        hi: `⛔ **प्रिफिक्स कमांड बंद हो गए हैं (25 फ़र. 2027 नीति अपडेट):** Discord की नई नीति के कारण (\`n!\`, \`n?\`, \`!\`) **25 फ़रवरी 2027** के बाद हटा दिए गए हैं (यह Discord का नियम है, Nora Studios का नहीं)। कृपया **\`/${safeCmd}\`** या **@Nora ${safeCmd}** का उपयोग करें। • [@Nora और / कमांड गाइड](${guideUrl}) • [Discord Slash Commands गाइड](${discordGuideUrl})`,
        ja: `⛔ **プレフィックスコマンド終了 (2027年2月25日ポリシー改定):** Discordプラットフォームのポリシー改定に伴い（Nora Studiosの判断ではなくDiscordの必須規定）、**2027年2月25日**以降 \`n!\` / \`n?\` / \`!\` は廃止されました。代わりに **\`/${safeCmd}\`** または **@Nora ${safeCmd}** をご利用ください。 • [@Nora と / の使い方](${guideUrl}) • [Discord スラッシュコマンドガイド](${discordGuideUrl})`,
        ko: `⛔ **접두사 명령어 지원 종료 (2027년 2월 25일 정책 변경):** Discord 플랫폼 정책 변경(Nora Studios의 선택이 아닌 Discord 필수 규정)으로 인해 **2027년 2월 25일** 이후 \`n!\`, \`n?\`, \`!\` 접두사가 제거되었습니다. 대신 **\`/${safeCmd}\`** 또는 **@Nora ${safeCmd}** 멘션을 사용해 주세요. • [@Nora 및 / 명령어 안내](${guideUrl}) • [Discord 슬래시 명령어 가이드](${discordGuideUrl})`,
        zh: `⛔ **前缀命令已停用（2027年2月25日政策更新）：** 根据 Discord 平台新政策（由 Discord 强制要求，并非 Nora Studios 主动更改），**2027年2月25日**后已移除独立前缀（\`n!\`、\`n?\`、\`!\`）。请改用 **\`/${safeCmd}\`** 或提及 **@Nora ${safeCmd}**。 • [@Nora 与 / 命令使用指南](${guideUrl}) • [Discord 斜杠命令指南](${discordGuideUrl})`
    };

    const noticeTemplates = {
        en: `⚠️ **Prefix Notice (Retires Feb 25, 2027):** Legacy prefixes (\`n!\`, \`n?\`, \`!\`) will stop working after **February 25, 2027** due to updated Discord platform policy (a platform rule required by Discord, not chosen by Nora Studios). Switch to **\`/${safeCmd}\`** or **@Nora ${safeCmd}** • [How to Use @Nora & / Commands](${guideUrl}) • [Discord Slash Commands Guide](${discordGuideUrl})`,
        es: `⚠️ **Aviso de prefijo (se retira el 25 de feb. de 2027):** Los prefijos (\`n!\`, \`n?\`, \`!\`) dejarán de funcionar tras el **25 de febrero de 2027** por política de Discord (regla exigida por Discord, no elegida por Nora Studios). Cambia a **\`/${safeCmd}\`** o **@Nora ${safeCmd}** • [Cómo usar @Nora y /](${guideUrl}) • [Guía de Comandos Slash de Discord](${discordGuideUrl})`,
        fr: `⚠️ **Avis de préfixe (fin le 25 févr. 2027) :** Les préfixes (\`n!\`, \`n?\`, \`!\`) cesseront de fonctionner après le **25 février 2027** suite à la politique de Discord (règle imposée par Discord, non choisie par Nora Studios). Passez à **\`/${safeCmd}\`** ou **@Nora ${safeCmd}** • [Utiliser @Nora & /](${guideUrl}) • [Guide des Commandes Slash Discord](${discordGuideUrl})`,
        de: `⚠️ **Präfix-Hinweis (endet am 25. Feb. 2027):** Präfixe (\`n!\`, \`n?\`, \`!\`) funktionieren nach dem **25. Februar 2027** aufgrund der Discord-Richtlinie nicht mehr (von Discord vorgeschrieben, nicht von Nora Studios gewählt). Wechsle zu **\`/${safeCmd}\`** oder **@Nora ${safeCmd}** • [@Nora & / nutzen](${guideUrl}) • [Discord Slash-Befehle Leitfaden](${discordGuideUrl})`,
        pt: `⚠️ **Aviso de prefixo (encerra em 25 de fev. de 2027):** Os prefixos (\`n!\`, \`n?\`, \`!\`) pararão de funcionar após **25 de fevereiro de 2027** devido à política do Discord (regra exigida pelo Discord, não escolhida pela Nora Studios). Use **\`/${safeCmd}\`** ou **@Nora ${safeCmd}** • [Como usar @Nora e /](${guideUrl}) • [Guia de Comandos de Barra do Discord](${discordGuideUrl})`,
        it: `⚠️ **Avviso prefisso (termina il 25 feb 2027):** I prefissi (\`n!\`, \`n?\`, \`!\`) smetteranno di funzionare dopo il **25 febbraio 2027** per la policy di Discord (regola imposta da Discord, non scelta da Nora Studios). Passa a **\`/${safeCmd}\`** o **@Nora ${safeCmd}** • [Come usare @Nora e /](${guideUrl}) • [Guida ai Comandi Slash Discord](${discordGuideUrl})`,
        ru: `⚠️ **Предупреждение о префиксах (до 25 февр. 2027):** Префиксы (\`n!\`, \`n?\`, \`!\`) перестанут работать после **25 февраля 2027** из-за политики Discord (требование Discord, а не выбор Nora Studios). Переходите на **\`/${safeCmd}\`** или **@Nora ${safeCmd}** • [Как использовать @Nora и /](${guideUrl}) • [Руководство Discord](${discordGuideUrl})`,
        hi: `⚠️ **प्रिफिक्स सूचना (25 फ़र. 2027 को बंद):** Discord प्लेटफॉर्म नीति (Discord का नियम, Nora Studios का निर्णय नहीं) के कारण \`n!\`, \`n?\`, \`!\` **25 फ़रवरी 2027** के बाद बंद हो जाएंगे। **\`/${safeCmd}\`** या **@Nora ${safeCmd}** का उपयोग करें • [@Nora और / गाइड](${guideUrl}) • [Discord Slash गाइड](${discordGuideUrl})`,
        ja: `⚠️ **プレフィックス終了予定 (2027年2月25日):** Discordプラットフォームのポリシー（Nora Studiosの判断ではなくDiscordの必須規定）により、\`n!\` / \`n?\` / \`!\` は **2027年2月25日** 以降使用できなくなります。**\`/${safeCmd}\`** または **@Nora ${safeCmd}** へ移行してください • [@Nora と / の使い方](${guideUrl}) • [Discord ガイド](${discordGuideUrl})`,
        ko: `⚠️ **접두사 지원 종료 예정 (2027년 2월 25일):** Discord 플랫폼 정책(Nora Studios의 결정이 아닌 Discord 필수 규정)에 따라 \`n!\`, \`n?\`, \`!\` 접두사는 **2027년 2월 25일** 이후 중단됩니다. **\`/${safeCmd}\`** 또는 **@Nora ${safeCmd}** 로 전환해 주세요 • [@Nora 및 / 안내](${guideUrl}) • [Discord 슬래시 가이드](${discordGuideUrl})`,
        zh: `⚠️ **前缀停用通知（2027年2月25日）：** 根据 Discord 平台政策（由 Discord 强制要求，并非 Nora Studios 主动决定），\`n!\`、\`n?\`、\`!\` 将于 **2027年2月25日** 后停用。请改用 **\`/${safeCmd}\`** 或 **@Nora ${safeCmd}** • [@Nora 与 / 指南](${guideUrl}) • [Discord 斜杠命令指南](${discordGuideUrl})`
    };

    const pool = retired ? retiredTemplates : noticeTemplates;
    return pool[baseLang] || pool.en;
}

function appendLegacyPrefixNotice(payload, { cmdName = 'help', lang = 'en' } = {}) {
    if (!payload) return payload;
    const noticeText = `-# ${buildPrefixDeprecationNoticeText(cmdName, lang, false)}`;
    if (typeof payload === 'string') {
        return `${payload}\n\n${noticeText}`;
    }
    const out = { ...payload };
    // Append cleanly inside Components V2 Container below content when flags & 32768
    if (((out.flags || 0) & 32768) && Array.isArray(out.components) && out.components[0] && out.components[0].type === 17 && Array.isArray(out.components[0].components)) {
        const clonedRoot = { ...out.components[0], components: [...out.components[0].components] };
        const alreadyHasNotice = clonedRoot.components.some(c => typeof c?.content === 'string' && c.content.includes('docs#mention-commands'));
        if (!alreadyHasNotice) {
            clonedRoot.components.push(
                { type: 14, divider: true, spacing: 1 },
                { type: 10, content: noticeText }
            );
        }
        out.components = [clonedRoot, ...out.components.slice(1)];
        return out;
    }
    const baseContent = typeof out.content === 'string' ? out.content : '';
    const extractFileName = (f) => {
        if (!f) return '';
        const rawPath = typeof f === 'string'
            ? f
            : (f.name || (f.attachment && typeof f.attachment === 'string' ? f.attachment : ''));
        return rawPath ? String(rawPath).split(/[\\/]/).pop() : '';
    };
    const fileNames = Array.isArray(out.files) ? out.files.map(extractFileName).filter(Boolean) : [];
    const allImages = fileNames.length > 0 && fileNames.length === out.files.length && fileNames.every(n => /\.(png|jpe?g|gif|webp)$/i.test(n));
    // Place notice BELOW image card outputs (rank, info, mycard, leaderboard) via Components V2 MediaGallery
    if (allImages && (!out.embeds || out.embeds.length === 0) && !baseContent.includes('docs#mention-commands')) {
        const containerItems = [];
        if (baseContent.trim()) {
            containerItems.push({ type: 10, content: baseContent.trim() });
        }
        containerItems.push({
            type: 12,
            items: fileNames.map(n => ({ media: { url: `attachment://${n}` } }))
        });
        if (Array.isArray(out.components) && out.components.length > 0) {
            out.components.forEach(row => {
                const rowJson = row && typeof row.toJSON === 'function' ? row.toJSON() : row;
                if (rowJson) containerItems.push(rowJson);
            });
        }
        containerItems.push(
            { type: 14, divider: true, spacing: 1 },
            { type: 10, content: noticeText }
        );
        delete out.content;
        out.flags = (out.flags || 0) | 32768;
        out.components = [{ type: 17, accent_color: 0x5E6AD2, components: containerItems }];
        return out;
    }
    if (!baseContent.includes('docs#mention-commands')) {
        out.content = baseContent ? `${baseContent}\n\n${noticeText}` : noticeText;
    }
    return out;
}

/**
 * Splits command arguments respecting quotes
 */

const LONG_TEXT_OPTION_NAMES = new Set([
    'reason', 'message', 'text', 'content', 'description',
    'title', 'status', 'query', 'prompt', 'question', 'story', 'input', 'note'
]);

function parseDurationToMinutes(str) {
    if (!str) return null;
    if (typeof str === 'number') return isNaN(str) ? null : str;
    const match = String(str).trim().match(/^(\d+)\s*([smhdw]?)$/i);
    if (!match) return null;
    const val = parseInt(match[1], 10);
    const unit = (match[2] || 'm').toLowerCase();
    switch (unit) {
        case 's': return Math.max(1, Math.round(val / 60));
        case 'm': return val;
        case 'h': return val * 60;
        case 'd': return val * 1440;
        case 'w': return val * 10080;
        default: return val;
    }
}

function splitArgs(str) {
    const regex = /[^\s"']+|"([^"]*)"|'([^']*)'/g;
    const args = [];
    let match;
    while ((match = regex.exec(str)) !== null) {
        args.push(match[1] || match[2] || match[0]);
    }
    return args;
}

/**
 * Generates formatted syntax string for options
 */
function formatOptionsSyntax(optionDefs) {
    if (!optionDefs || !optionDefs.length) return '';
    return optionDefs.map(opt => {
        const name = opt.name;
        return opt.required ? `<${name}>` : `[${name}]`;
    }).join(' ');
}

/**
 * Builds a compatible mock interaction object for slash commands
 */
function createMockInteraction(message, commandName, subcommand, parsedOptions, legacyPrefixNoticeMeta = null) {
    let repliedMessage = null;
    let isDeferred = false;
    let isReplied = false;

    const interaction = {
        isChatInputCommand: () => true,
        isCommand: () => true,
        isButton: () => false,
        isStringSelectMenu: () => false,
        isModalSubmit: () => false,
        isRepliable: () => true,

        id: message.id,
        commandName,
        guild: message.guild,
        guildId: message.guild.id,
        channel: message.channel,
        channelId: message.channel.id,
        user: message.author,
        member: message.member,
        client: message.client,
        createdAt: message.createdAt,
        createdTimestamp: message.createdTimestamp,

        get deferred() { return isDeferred; },
        get replied() { return isReplied; },

        options: {
            getSubcommand: (required = true) => {
                if (subcommand) return subcommand;
                if (required) throw new Error('No subcommand provided.');
                return null;
            },
            getSubcommandGroup: () => null,
            getString: (name, required = false) => {
                const val = parsedOptions[name.toLowerCase()];
                return val !== undefined && val !== null ? String(val) : null;
            },
            getUser: (name, required = false) => {
                const val = parsedOptions[name.toLowerCase()];
                return (val && val.id) ? val : null;
            },
            getMember: (name, required = false) => {
                const val = parsedOptions[name.toLowerCase()];
                if (val && val.id) {
                    return message.guild.members.cache.get(val.id) || null;
                }
                return null;
            },
            getChannel: (name, required = false) => {
                const val = parsedOptions[name.toLowerCase()];
                return (val && val.id) ? val : null;
            },
            getRole: (name, required = false) => {
                const val = parsedOptions[name.toLowerCase()];
                return (val && val.id) ? val : null;
            },
            getInteger: (name, required = false) => {
                const val = parsedOptions[name.toLowerCase()];
                if (val === undefined || val === null) return null;
                const num = parseInt(val);
                return isNaN(num) ? null : num;
            },
            getNumber: (name, required = false) => {
                const val = parsedOptions[name.toLowerCase()];
                if (val === undefined || val === null) return null;
                const num = parseFloat(val);
                return isNaN(num) ? null : num;
            },
            getBoolean: (name, required = false) => {
                const val = parsedOptions[name.toLowerCase()];
                if (val === undefined || val === null) return null;
                if (typeof val === 'boolean') return val;
                const s = String(val).toLowerCase();
                return ['true', 'yes', '1', 'on', 'enable'].includes(s);
            },
            getAttachment: () => (message.attachments && message.attachments.size > 0) ? message.attachments.first() : null,
            getMentionable: (name, required = false) => {
                return parsedOptions[name.toLowerCase()] || null;
            }
        },

        deferReply: async (opts = {}) => {
            if (isDeferred || isReplied) return;
            isDeferred = true;
            await message.channel.sendTyping().catch(() => { });
            return;
        },

        reply: async (payload) => {
            isReplied = true;
            isDeferred = false;
            let normalized = typeof payload === 'string' ? { content: payload } : { ...payload };
            normalized.allowedMentions = normalized.allowedMentions || { repliedUser: false };

            // Modern Components V2 Auto-formatting
            if (normalized.embeds && Array.isArray(normalized.embeds) && normalized.embeds.length > 0) {
                try {
                    const { buildEmbedV2Container } = require('./embeds');
                    const v2 = buildEmbedV2Container(normalized.embeds[0], normalized.components || [], normalized.content || '');
                    normalized = {
                        ...normalized,
                        embeds: [],
                        content: undefined,
                        components: v2.components,
                        flags: (normalized.flags || 0) | 32768
                    };
                } catch (e) { }
            }

            try {
                repliedMessage = await message.reply(normalized);
                return repliedMessage;
            } catch (err) {
                const classic = typeof payload === 'string' ? { content: payload } : { ...payload };
                classic.allowedMentions = classic.allowedMentions || { repliedUser: false };
                repliedMessage = await message.reply(classic).catch(() => null) || await message.channel.send(classic).catch(() => null);
                return repliedMessage;
            }
        },

        editReply: async (payload) => {
            let normalized = typeof payload === 'string' ? { content: payload } : { ...payload };
            normalized.allowedMentions = normalized.allowedMentions || { repliedUser: false };

            if (normalized.embeds && Array.isArray(normalized.embeds) && normalized.embeds.length > 0) {
                try {
                    const { buildEmbedV2Container } = require('./embeds');
                    const v2 = buildEmbedV2Container(normalized.embeds[0], normalized.components || [], normalized.content || '');
                    normalized = {
                        ...normalized,
                        embeds: [],
                        content: undefined,
                        components: v2.components,
                        flags: (normalized.flags || 0) | 32768
                    };
                } catch (e) { }
            }

            if (repliedMessage) {
                try {
                    return await repliedMessage.edit(normalized);
                } catch (e) {
                    const classic = typeof payload === 'string' ? { content: payload } : { ...payload };
                    classic.allowedMentions = classic.allowedMentions || { repliedUser: false };
                    try { return await repliedMessage.edit(classic); } catch (e2) { }
                }
            }
            isReplied = true;
            isDeferred = false;
            try {
                repliedMessage = await message.reply(normalized);
                return repliedMessage;
            } catch (err) {
                const classic = typeof payload === 'string' ? { content: payload } : { ...payload };
                classic.allowedMentions = classic.allowedMentions || { repliedUser: false };
                repliedMessage = await message.channel.send(classic).catch(() => null);
                return repliedMessage;
            }
        },

        followUp: async (payload) => {
            let normalized = typeof payload === 'string' ? { content: payload } : { ...payload };
            normalized.allowedMentions = normalized.allowedMentions || { repliedUser: false };
            if (normalized.embeds && Array.isArray(normalized.embeds) && normalized.embeds.length > 0) {
                try {
                    const { buildEmbedV2Container } = require('./embeds');
                    const v2 = buildEmbedV2Container(normalized.embeds[0], normalized.components || [], normalized.content || '');
                    normalized = {
                        ...normalized,
                        embeds: [],
                        content: undefined,
                        components: v2.components,
                        flags: (normalized.flags || 0) | 32768
                    };
                } catch (e) { }
            }
            return await message.channel.send(normalized).catch(async () => {
                const classic = typeof payload === 'string' ? { content: payload } : { ...payload };
                classic.allowedMentions = classic.allowedMentions || { repliedUser: false };
                return await message.channel.send(classic).catch(() => null);
            });
        },

        deleteReply: async () => {
            if (repliedMessage && repliedMessage.deletable) {
                await repliedMessage.delete().catch(() => { });
            }
        },

        fetchReply: async () => repliedMessage,
        _getNoraLanguage: async () => interaction.noraLang || 'en'
    };

    const localizeOutgoing = (p) => {
        let out = p;
        try {
            const I18n = require('./i18n');
            const activeLang = interaction.noraLang || 'en';
            if (activeLang && activeLang !== 'en') {
                out = I18n.localizePayload(out, activeLang);
            }
            if (legacyPrefixNoticeMeta && legacyPrefixNoticeMeta.usedLegacyPrefix) {
                out = appendLegacyPrefixNotice(out, {
                    cmdName: legacyPrefixNoticeMeta.cmdName || commandName,
                    lang: activeLang
                });
            }
        } catch (_) { }
        return out;
    };
    for (const method of ['reply', 'editReply', 'followUp']) {
        const origFn = interaction[method];
        interaction[method] = async (payload) => origFn(localizeOutgoing(payload));
    }

    return interaction;
}

const TICKET_BLACKLIST_OPERATOR_ROLES = [
    '1526775737590349854',
    '1530184301398982737',
    '1510711738020921344',
    '1487865300316590130'
];
const TICKET_BLACKLIST_ROLE_ID = '1487865300316590130';

/**
 * Handles Milo's World Ticket Blacklist Prefix Command (n!bl @user / n!unbl @user)
 */
async function handleTicketBlacklistPrefixCommand(message, rawCmdName, tokens, usedLegacyPrefix = false) {
    const replyBl = async (payload) => {
        const finalPayload = usedLegacyPrefix
            ? appendLegacyPrefixNotice(payload, { cmdName: rawCmdName })
            : payload;
        return message.reply(finalPayload).catch(() => { });
    };

    // 1. Permission Verification (Only authorized operator roles or administrators)
    const hasAuthorizedRole = message.member?.roles?.cache?.some(r => TICKET_BLACKLIST_OPERATOR_ROLES.includes(r.id));
    const isAdmin = message.member?.permissions?.has(PermissionsBitField.Flags.Administrator) || message.guild.ownerId === message.author.id;

    if (!hasAuthorizedRole && !isAdmin) {
        const permEmbed = new EmbedBuilder()
            .setTitle('⛔ Permission Denied')
            .setDescription('You lack the required staff permissions to use the ticket blacklist command.')
            .setColor(0xED4245)
            .setFooter({ text: 'Nora Ticket Security' })
            .setTimestamp();

        await replyBl({ embeds: [permEmbed], allowedMentions: { repliedUser: false } });
        return true;
    }

    // 2. Target Resolution
    const targetInput = tokens[1];
    if (!targetInput) {
        const usageEmbed = new EmbedBuilder()
            .setTitle('⚠️ Missing Target User')
            .setDescription('Please mention a user or provide their User ID to blacklist from creating tickets.\n\n**Usage:** `@Nora bl @user`')
            .setColor(0xFEE75C)
            .setFooter({ text: 'Nora Ticket Security' });

        await replyBl({ embeds: [usageEmbed], allowedMentions: { repliedUser: false } });
        return true;
    }

    const targetUser = await resolveUser(message.guild, targetInput);
    if (!targetUser) {
        const notFoundEmbed = new EmbedBuilder()
            .setTitle('⚠️ User Not Found')
            .setDescription(`Could not find a member matching \`${targetInput}\`.\n\nPlease provide a valid **@mention**, **Username**, or **Discord User ID**.`)
            .setColor(0xFEE75C);

        await replyBl({ embeds: [notFoundEmbed], allowedMentions: { repliedUser: false } });
        return true;
    }

    const targetMember = await message.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
        const notInGuildEmbed = new EmbedBuilder()
            .setTitle('⚠️ Member Not Found')
            .setDescription(`**${targetUser.tag}** (\`${targetUser.id}\`) is not currently in this server.`)
            .setColor(0xFEE75C);

        await replyBl({ embeds: [notInGuildEmbed], allowedMentions: { repliedUser: false } });
        return true;
    }

    // 3. Resolve Blacklist Role
    let blacklistRole = message.guild.roles.cache.get(TICKET_BLACKLIST_ROLE_ID);
    if (!blacklistRole) {
        blacklistRole = await message.guild.roles.fetch(TICKET_BLACKLIST_ROLE_ID).catch(() => null);
    }

    if (!blacklistRole) {
        const missingRoleEmbed = new EmbedBuilder()
            .setTitle('⚠️ Role Missing')
            .setDescription(`The Ticket Blacklist role (<@&${TICKET_BLACKLIST_ROLE_ID}> / \`${TICKET_BLACKLIST_ROLE_ID}\`) was not found in this server.`)
            .setColor(0xED4245);

        await replyBl({ embeds: [missingRoleEmbed], allowedMentions: { repliedUser: false } });
        return true;
    }

    const isUnblacklist = ['unbl', 'unblacklist', 'ticketunbl'].includes(rawCmdName) || (tokens[2] && tokens[2].toLowerCase() === 'remove');

    // 4. Unblacklist handling
    if (isUnblacklist) {
        if (!targetMember.roles.cache.has(TICKET_BLACKLIST_ROLE_ID)) {
            const notBlEmbed = new EmbedBuilder()
                .setTitle('Ticket Blacklist')
                .setDescription(`**${targetUser.tag}** (<@${targetUser.id}>) is not blacklisted from creating tickets.`)
                .setColor(0x5865F2);

            await replyBl({ embeds: [notBlEmbed], allowedMentions: { repliedUser: false } });
            return true;
        }

        try {
            await targetMember.roles.remove(blacklistRole, `Ticket Unblacklist by ${message.author.tag} (${message.author.id})`);
            const unblEmbed = new EmbedBuilder()
                .setTitle('🛡️ Ticket Blacklist Removed')
                .setDescription(`**${targetUser.tag}** (<@${targetUser.id}>) has been removed from the ticket blacklist and can now create tickets.`)
                .addFields(
                    { name: 'Target User', value: `${targetUser.tag} (\`${targetUser.id}\`)`, inline: true },
                    { name: 'Staff Moderator', value: `<@${message.author.id}>`, inline: true }
                )
                .setColor(0x57F287)
                .setFooter({ text: 'Nora Ticket Security' })
                .setTimestamp();

            await replyBl({ embeds: [unblEmbed], allowedMentions: { repliedUser: false } });
            return true;
        } catch (err) {
            const errEmbed = new EmbedBuilder()
                .setTitle('⚠️ Action Failed')
                .setDescription(`Failed to remove blacklist role: ${err.message}`)
                .setColor(0xED4245);
            await replyBl({ embeds: [errEmbed], allowedMentions: { repliedUser: false } });
            return true;
        }
    }

    // 5. Blacklist handling
    const MODERATOR_PROTECTED_ROLES = [
        '1526775737590349854',
        '1530184301398982737',
        '1510711738020921344'
    ];

    const isTargetModerator = targetMember.roles?.cache?.some(r => MODERATOR_PROTECTED_ROLES.includes(r.id))
        || targetMember.permissions?.has(PermissionsBitField.Flags.Administrator)
        || message.guild.ownerId === targetUser.id;

    if (isTargetModerator) {
        const modProtectedEmbed = new EmbedBuilder()
            .setTitle('⛔ Action Restricted')
            .setDescription(`**${targetUser.tag}** (<@${targetUser.id}>) is a moderator / staff member and cannot be blacklisted from creating tickets.`)
            .setColor(0xED4245)
            .setFooter({ text: 'Nora Ticket Security' })
            .setTimestamp();

        await replyBl({ embeds: [modProtectedEmbed], allowedMentions: { repliedUser: false } });
        return true;
    }

    if (targetUser.bot) {
        const botProtectedEmbed = new EmbedBuilder()
            .setTitle('⛔ Action Restricted')
            .setDescription('Bots cannot be blacklisted from support tickets.')
            .setColor(0xED4245);

        await replyBl({ embeds: [botProtectedEmbed], allowedMentions: { repliedUser: false } });
        return true;
    }

    if (targetMember.roles.cache.has(TICKET_BLACKLIST_ROLE_ID)) {
        const alreadyBlEmbed = new EmbedBuilder()
            .setTitle('🛡️ Ticket Blacklist')
            .setDescription(`**${targetUser.tag}** (<@${targetUser.id}>) is already blacklisted from creating future tickets.`)
            .setColor(0xFEE75C)
            .setFooter({ text: 'Nora Ticket Security' });

        await replyBl({ embeds: [alreadyBlEmbed], allowedMentions: { repliedUser: false } });
        return true;
    }

    try {
        await targetMember.roles.add(blacklistRole, `Ticket Blacklist by ${message.author.tag} (${message.author.id})`);

        const successEmbed = new EmbedBuilder()
            .setTitle('🛡️ Ticket Blacklist Applied')
            .setDescription(`**${targetUser.tag}** (<@${targetUser.id}>) has been blacklisted from creating future tickets.`)
            .addFields(
                { name: 'Target User', value: `${targetUser.tag} (\`${targetUser.id}\`)`, inline: true },
                { name: 'Staff Moderator', value: `<@${message.author.id}>`, inline: true },
                { name: 'Role Assigned', value: `<@&${TICKET_BLACKLIST_ROLE_ID}>`, inline: true }
            )
            .setColor(0xED4245)
            .setFooter({ text: 'Nora Ticket Security' })
            .setTimestamp();

        await replyBl({ embeds: [successEmbed], allowedMentions: { repliedUser: false } });
        return true;
    } catch (err) {
        const errEmbed = new EmbedBuilder()
            .setTitle('⚠️ Action Failed')
            .setDescription(`Failed to assign blacklist role: ${err.message}\nMake sure Nora's highest role is positioned above the <@&${TICKET_BLACKLIST_ROLE_ID}> role in Server Settings.`)
            .setColor(0xED4245);
        await replyBl({ embeds: [errEmbed], allowedMentions: { repliedUser: false } });
        return true;
    }
}

/**
 * Main prefix command handler called on every messageCreate
 */
async function handlePrefixCommand(message, client) {
    if (!message || !message.content || !message.guild) return false;

    const testerAccessGuard = require('./testerAccessGuard');
    if (!testerAccessGuard.canExecuteCommandInContext(message.guild, message.author?.id, client)) {
        return false;
    }

    const content = message.content.trim();
    const botMentionPrefix = new RegExp(`^<@!?${client.user?.id}>\\s*`, 'i');

    let prefix = null;
    let rawCommandText = '';
    let usedLegacyPrefix = false;

    if (content.toLowerCase().startsWith('n!')) {
        prefix = 'n!';
        usedLegacyPrefix = true;
        rawCommandText = content.slice(2).trim();
    } else if (content.toLowerCase().startsWith('n?')) {
        prefix = 'n?';
        usedLegacyPrefix = true;
        rawCommandText = content.slice(2).trim();
    } else if (content.toLowerCase().startsWith('!bl') || content.toLowerCase().startsWith('!unbl')) {
        prefix = '!';
        usedLegacyPrefix = true;
        rawCommandText = content.slice(1).trim();
    } else if (botMentionPrefix.test(content)) {
        const match = content.match(botMentionPrefix);
        prefix = match[0];
        usedLegacyPrefix = false;
        rawCommandText = content.slice(prefix.length).trim();
    }

    if (!prefix || !rawCommandText) return false;

    const tokens = splitArgs(rawCommandText);
    if (!tokens.length) return false;

    const rawCmdName = tokens[0].toLowerCase();

    // Enforce February 25, 2027 legacy prefix sunset while keeping @Nora mentions active
    const isTicketBlacklistCmd = ['bl', 'blacklist', 'ticketbl', 'ticketblacklist', 'unbl', 'unblacklist', 'ticketunbl'].includes(rawCmdName);
    const resolvedPreCheck = COMMAND_ALIASES[rawCmdName] || rawCmdName;
    const isRecognizedCmd = isTicketBlacklistCmd || Boolean(client.commands.get(resolvedPreCheck));

    if (usedLegacyPrefix && isRecognizedCmd && !isLegacyPrefixAllowed()) {
        let langForNotice = 'en';
        try {
            const I18n = require('./i18n');
            const UserPrefs = require('../database/models/UserPrefs');
            const [uP, gS] = await Promise.all([
                message.author?.id ? UserPrefs.findByPk(message.author.id).catch(() => null) : null,
                message.guild?.id ? settingsCache.get(message.guild.id).catch(() => null) : null
            ]);
            langForNotice = I18n.getLanguage(gS, uP, { locale: message.guild?.preferredLocale }) || 'en';
        } catch (_) { }
        const cmdDisplay = client.commands.get(resolvedPreCheck)?.data?.name || resolvedPreCheck;
        await message.reply({
            content: buildPrefixDeprecationNoticeText(cmdDisplay, langForNotice, true),
            allowedMentions: { repliedUser: false }
        }).catch(() => { });
        return true;
    }

    // 🛡️ Milo's World Ticket Blacklist System (@Nora bl / retired n!bl)
    if (isTicketBlacklistCmd) {
        return await handleTicketBlacklistPrefixCommand(message, rawCmdName, tokens, usedLegacyPrefix);
    }

    const resolvedName = COMMAND_ALIASES[rawCmdName] || rawCmdName;
    const SLASH_REDIRECT_MAP = {
        warn: '/mod warn', warnings: '/mod warnings', mute: '/mod timeout', timeout: '/mod timeout',
        kick: '/mod kick', ban: '/mod ban', purge: '/mod purge', case: '/mod cases', slowmode: '/mod slowmode',
        setup: '/server setup', verify: '/server verify', lock: '/server lock', unlock: '/server lock',
        ticket: '/ticket panel',
        rank: '/community rank', leaderboard: '/community leaderboard', starboard: '/community starboard',
        poll: '/community poll', giveaway: '/community giveaway', remind: '/community remind', mycard: '/community mycard', games: '/community games',
        help: '/utils help', info: '/utils info', ping: '/utils ping', ask: '/utils ask', 'voice-ai': '/utils voice_ai',
        language: '/utils language', afk: '/utils afk', roblox: '/utils roblox', privacy: '/utils privacy'
    };

    const redirectSlash = SLASH_REDIRECT_MAP[resolvedName];
    if (redirectSlash && !usedLegacyPrefix) {
        let langForHint = 'en';
        try {
            const I18n = require('./i18n');
            const UserPrefs = require('../database/models/UserPrefs');
            const [uP, gS] = await Promise.all([
                message.author?.id ? UserPrefs.findByPk(message.author.id).catch(() => null) : null,
                message.guild?.id ? settingsCache.get(message.guild.id).catch(() => null) : null
            ]);
            langForHint = I18n.getLanguage(gS, uP, { locale: message.guild?.preferredLocale }) || 'en';
        } catch (_) {}
        const prefixHint = {
            es: `Usa \`${redirectSlash}\` en su lugar.`,
            fr: `Utilisez \`${redirectSlash}\` a la place.`,
            de: `Verwende stattdessen \`${redirectSlash}\`.`,
            pt: `Use \`${redirectSlash}\` em vez disso.`,
            ja: `代わりに \`${redirectSlash}\` をご使用ください。`,
            ko: `대신 \`${redirectSlash}\` 명령어를 사용하세요.`,
            zh: `请改用 \`${redirectSlash}\`。`,
            ru: `Используйте \`${redirectSlash}\` вместо этого.`,
            it: `Usa \`${redirectSlash}\` invece.`,
            nl: `Gebruik in plaats daarvan \`${redirectSlash}\`.`
        }[String(langForHint).split(/[-_]/)[0].toLowerCase()] || `Use \`${redirectSlash}\` instead.`;
        await message.reply({ content: prefixHint, allowedMentions: { repliedUser: false } }).catch(() => {});
        return true;
    }

    const command = client.commands.get(resolvedName);

    if (!command) {
        // Not a recognized command, do not consume message
        return false;
    }

    const commandName = command.data?.name || resolvedName;
    const args = tokens.slice(1);

    // Permission Verification
    if (command.data?.default_member_permissions) {
        try {
            const requiredPerms = new PermissionsBitField(BigInt(command.data.default_member_permissions));
            if (!message.member.permissions.has(requiredPerms)) {
                const missingPerms = requiredPerms.toArray().join(', ');
                const permEmbed = new EmbedBuilder()
                    .setTitle('⛔ Permission Denied')
                    .setDescription(`You lack the required permissions to execute this command.\n\n**Required:** \`${missingPerms}\``)
                    .setColor(0xED4245)
                    .setFooter({ text: 'Nora Security Protocol' })
                    .setTimestamp();

                const basePermPayload = { embeds: [permEmbed], allowedMentions: { repliedUser: false } };
                await message.reply(usedLegacyPrefix ? appendLegacyPrefixNotice(basePermPayload, { cmdName: commandName }) : basePermPayload).catch(() => { });
                return true;
            }
        } catch (e) { }
    }

    // Inspect command options from SlashCommandBuilder schema
    const rawOptions = (command.data?.options || []).map(opt => (typeof opt.toJSON === 'function' ? opt.toJSON() : opt));
    const subcommands = rawOptions.filter(o => o.type === 1); // 1 = Subcommand

    let chosenSubcommand = null;
    let optionDefs = rawOptions;

    if (subcommands.length > 0) {
        if (args.length > 0 && subcommands.some(s => s.name.toLowerCase() === args[0].toLowerCase())) {
            chosenSubcommand = args.shift().toLowerCase();
            const subDef = subcommands.find(s => s.name.toLowerCase() === chosenSubcommand);
            optionDefs = subDef ? (subDef.options || []) : [];
        } else {
            // Check default subcommands for known commands
            const defaultSubcommandMap = {
                'warn': 'add',
                'setup': 'dashboard',
                'verify': 'link',
                'apply': 'start',
                'giveaway': 'start',
                'roblox': 'profile',
                'onewordstory': 'start',
                'counting': 'stats',
                'count': 'stats',
                'starboard': 'stats',
                'star': 'stats'
            };

            const preferredDefault = defaultSubcommandMap[commandName] || subcommands[0].name;
            const subDef = subcommands.find(s => s.name.toLowerCase() === preferredDefault);

            chosenSubcommand = preferredDefault;
            optionDefs = subDef ? (subDef.options || []) : [];
        }
    }

    // Parse arguments into named options
    const parsedOptions = {};
    const missingRequired = [];

    // Special handling for AFK prefix command: preserve raw text & URLs without quote/markdown mangling
    if (commandName === 'afk') {
        const rawAfkText = rawCommandText.slice(tokens[0].length).trim();
        parsedOptions['status'] = rawAfkText || args.join(' ');
        const mockInteraction = createMockInteraction(message, commandName, chosenSubcommand, parsedOptions);
        try {
            const afkPath = require.resolve('../commands/utility/afk.js');
            delete require.cache[afkPath];
            const freshAfkCmd = require(afkPath);
            await freshAfkCmd.execute(mockInteraction);
        } catch (execErr) {
            console.error('[Prefix Command] Error executing afk:', execErr);
        }
        return true;
    }

    let argIdx = 0;
    for (let i = 0; i < optionDefs.length; i++) {
        const def = optionDefs[i];
        const defName = def.name.toLowerCase();
        const isLastOption = (i === optionDefs.length - 1);

        if (argIdx >= args.length) {
            // Argument was not supplied
            if (def.required) {
                // Special exemption: commands where target user defaults to the author
                if (['rank', 'avatar', 'mycard', 'profile'].includes(commandName) && (defName === 'target' || defName === 'user')) {
                    parsedOptions[defName] = message.author;
                    continue;
                }
                missingRequired.push(def);
            }
            continue;
        }

        const rawArg = args[argIdx];

        if (def.type === 4 || def.type === 10) { // Integer or Number
            let num;
            if (defName.includes('duration') || defName.includes('time')) {
                const parsedDur = parseDurationToMinutes(rawArg);
                num = parsedDur !== null ? parsedDur : parseInt(rawArg, 10);
            } else {
                num = def.type === 4 ? parseInt(rawArg, 10) : parseFloat(rawArg);
            }

            if (isNaN(num)) {
                // If it's a duration option and the user omitted it (e.g. n!mute @user reason),
                // check if subsequent options include a string reason, and default duration to 10 min
                const remainingDefs = optionDefs.slice(i + 1);
                if ((defName.includes('duration') || defName.includes('time')) && remainingDefs.some(d => d.type === 3)) {
                    parsedOptions[defName] = 10;
                    // Do not increment argIdx, so rawArg is passed to the reason!
                    continue;
                }
                if (def.required) {
                    const errEmbed = new EmbedBuilder()
                        .setTitle('⚠️ Invalid Number')
                        .setDescription(`Expected a number for \`<${def.name}>\`, but received \`${rawArg}\`.`)
                        .setColor(0xFEE75C);
                    await message.reply({ embeds: [errEmbed], allowedMentions: { repliedUser: false } }).catch(() => { });
                    return true;
                }
            }
            parsedOptions[defName] = isNaN(num) ? null : num;
            argIdx++;
        } else if (def.type === 3) { // String
            const remainingDefs = optionDefs.slice(i + 1);
            const hasSubsequentRequired = remainingDefs.some(d => d.required);
            const isLongText = LONG_TEXT_OPTION_NAMES.has(defName);

            // Join remaining tokens if it's the last option OR if it's a designated long-text field (like reason) with no subsequent required options
            if (isLastOption || (isLongText && !hasSubsequentRequired)) {
                let remainingTokens = args.slice(argIdx);

                if (remainingDefs.length > 0 && remainingTokens.length > 1) {
                    for (let r = remainingDefs.length - 1; r >= 0; r--) {
                        const nextDef = remainingDefs[r];
                        const nextDefName = nextDef.name.toLowerCase();
                        if (remainingTokens.length <= 1) break;

                        const lastToken = remainingTokens[remainingTokens.length - 1].toLowerCase();

                        if (nextDef.choices && Array.isArray(nextDef.choices) && nextDef.choices.length > 0) {
                            const matchedChoice = nextDef.choices.find(c =>
                                String(c.value).toLowerCase() === lastToken ||
                                String(c.name).toLowerCase() === lastToken
                            );
                            if (matchedChoice) {
                                parsedOptions[nextDefName] = matchedChoice.value;
                                remainingTokens.pop();
                                continue;
                            }
                        }

                        if ((nextDef.type === 4 || nextDef.type === 10) && /^-?\d+$/.test(lastToken)) {
                            parsedOptions[nextDefName] = parseInt(lastToken, 10);
                            remainingTokens.pop();
                            continue;
                        }
                    }
                }

                parsedOptions[defName] = remainingTokens.join(' ');
                argIdx = args.length;
                break;
            } else {
                parsedOptions[defName] = rawArg;
                argIdx++;
            }
        } else if (def.type === 6) { // User
            const user = await resolveUser(message.guild, rawArg);
            if (!user && def.required) {
                const errEmbed = new EmbedBuilder()
                    .setTitle('⚠️ User Not Found')
                    .setDescription(`Could not find a member matching \`${rawArg}\`.

Please provide a valid **@mention**, **Username**, or **18-digit Discord User ID**.`)
                    .setColor(0xFEE75C);
                await message.reply({ embeds: [errEmbed], allowedMentions: { repliedUser: false } }).catch(() => { });
                return true;
            }
            parsedOptions[defName] = user || message.author;
            argIdx++;
        } else if (def.type === 7) { // Channel
            const channel = await resolveChannel(message.guild, rawArg);
            if (!channel && def.required) {
                const errEmbed = new EmbedBuilder()
                    .setTitle('⚠️ Channel Not Found')
                    .setDescription(`Could not find a channel matching \`${rawArg}\`.

Please provide a valid **#channel** mention, channel name, or **Channel ID**.`)
                    .setColor(0xFEE75C);
                await message.reply({ embeds: [errEmbed], allowedMentions: { repliedUser: false } }).catch(() => { });
                return true;
            }
            parsedOptions[defName] = channel || message.channel;
            argIdx++;
        } else if (def.type === 8) { // Role
            const role = await resolveRole(message.guild, rawArg);
            if (!role && def.required) {
                const errEmbed = new EmbedBuilder()
                    .setTitle('⚠️ Role Not Found')
                    .setDescription(`Could not find a role matching \`${rawArg}\`.

Please provide a valid **@role** mention, role name, or **Role ID**.`)
                    .setColor(0xFEE75C);
                await message.reply({ embeds: [errEmbed], allowedMentions: { repliedUser: false } }).catch(() => { });
                return true;
            }
            parsedOptions[defName] = role;
            argIdx++;
        } else if (def.type === 5) { // Boolean
            const s = String(rawArg).toLowerCase();
            parsedOptions[defName] = ['true', 'yes', '1', 'on', 'enable'].includes(s);
            argIdx++;
        } else {
            parsedOptions[defName] = rawArg;
            argIdx++;
        }
    }

    // Default target for self-profile commands if omitted
    if (['rank', 'avatar', 'mycard', 'profile'].includes(commandName) && !parsedOptions['target'] && !parsedOptions['user']) {
        parsedOptions['target'] = message.author;
        parsedOptions['user'] = message.author;
    }

    // Check if missing required options
    if (missingRequired.length > 0) {
        const missingNames = missingRequired.map(m => `\`<${m.name}>\``).join(', ');
        const syntaxStr = `@Nora ${commandName}${chosenSubcommand ? ' ' + chosenSubcommand : ''} ${formatOptionsSyntax(optionDefs)}`.trim();
        const slashSyntaxStr = `/${commandName}${chosenSubcommand ? ' ' + chosenSubcommand : ''} ${formatOptionsSyntax(optionDefs)}`.trim();

        const { buildEmbedV2Container } = require('./embeds');
        const { SIGNATURE_QUOTES } = require('./commandUX');
        const missingEmbed = new EmbedBuilder()
            .setTitle('Quick Parameter Needed')
            .setDescription(
                `To run this cleanly, please include ${missingNames}:\n\n` +
                `**Mention:** \`${syntaxStr}\`\n` +
                `**Slash:** \`${slashSyntaxStr}\`\n\n` +
                missingRequired.map(m => `• **\`<${m.name}>\`** — ${m.description || 'Required input'}`).join('\n')
            )
            .setColor(0xF2C94C)
            .setFooter({ text: `Nora 5.0 • "${SIGNATURE_QUOTES.home}"` });

        const v2Missing = buildEmbedV2Container(missingEmbed);
        const missingPayload = { components: v2Missing.components, flags: v2Missing.flags, allowedMentions: { repliedUser: false } };
        await message.reply(usedLegacyPrefix ? appendLegacyPrefixNotice(missingPayload, { cmdName: commandName }) : missingPayload).catch(() => { });
        return true;
    }

    // Resolve user/guild language cleanly before executing prefix command
    let activeLang = 'en';
    try {
        const I18n = require('./i18n');
        const UserPrefs = require('../database/models/UserPrefs');
        const [userPrefs, guildSettings] = await Promise.all([
            message.author?.id ? UserPrefs.findByPk(message.author.id).catch(() => null) : null,
            message.guild?.id ? settingsCache.get(message.guild.id).catch(() => null) : null
        ]);
        activeLang = I18n.getLanguage(guildSettings, userPrefs, { locale: message.guild?.preferredLocale }) || 'en';
    } catch (_) { }

    // Create mock interaction (attach legacy prefix deprecation notice below response until Feb 25, 2027)
    const mockInteraction = createMockInteraction(
        message,
        commandName,
        chosenSubcommand,
        parsedOptions,
        usedLegacyPrefix ? { usedLegacyPrefix: true, cmdName: commandName } : null
    );
    mockInteraction.noraLang = activeLang;

    try {
        console.log(`[Prefix Command] ${message.author.tag} executed ${prefix}${commandName} in #${message.channel.name}`);
        await command.execute(mockInteraction, client);
        return true;
    } catch (err) {
        console.error(`[Prefix Command Error] Failed executing ${commandName}:`, err);
        if (!mockInteraction.replied && !mockInteraction.deferred) {
            const I18n = require('./i18n');
            const { buildEmbedV2Container } = require('./embeds');
            const v2Err = buildEmbedV2Container({
                color: 0xEB5757,
                title: 'Could Not Complete Command',
                description: `Something unexpected stopped \`${commandName}\`: \`${String(err.message || 'Unknown error').slice(0, 140)}\`\n\nTry \`/help command:${commandName}\` or inspect permissions if needed.`,
                footer: { text: 'Nora 5.0 • Command Recovery' }
            });
            let errPayload = I18n.localizePayload({
                components: v2Err.components,
                flags: v2Err.flags,
                allowedMentions: { repliedUser: false }
            }, activeLang);
            if (usedLegacyPrefix) {
                errPayload = appendLegacyPrefixNotice(errPayload, { cmdName: commandName, lang: activeLang });
            }
            await message.reply(errPayload).catch(() => { });
        }
        return true;
    }
}

module.exports = {
    handlePrefixCommand,
    COMMAND_ALIASES,
    isLegacyPrefixAllowed,
    buildPrefixDeprecationNoticeText,
    appendLegacyPrefixNotice
};
