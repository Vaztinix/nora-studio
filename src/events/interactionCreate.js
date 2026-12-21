const {
    Events,
    ChannelType,
    PermissionFlagsBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    MessageFlags
} = require('discord.js');
const GuildSettings = require('../database/models/GuildSettings');
const UserPrefs = require('../database/models/UserPrefs');
const settingsCache = require('../utils/settingsCache');
const { handleError } = require('../utils/embeds');
const I18n = require('../utils/i18n');

function installGlobalInteractionI18n(interaction) {
    if (!interaction || interaction._noraI18nInstalled) return;
    interaction._noraI18nInstalled = true;

    interaction._noraLangPromise = (async () => {
        try {
            const [userPrefs, guildSettings] = await Promise.all([
                interaction.user?.id ? UserPrefs.findByPk(interaction.user.id).catch(() => null) : null,
                interaction.guildId ? settingsCache.get(interaction.guildId).catch(() => null) : null
            ]);
            return I18n.getLanguage(guildSettings, userPrefs, interaction);
        } catch (_) {
            return I18n.normalizeCode(interaction.locale) || 'en';
        }
    })();

    interaction._getNoraLanguage = async () => {
        if (interaction._forcedNoraLang) return interaction._forcedNoraLang;
        try {
            const fallbackLang = I18n.normalizeCode(interaction.locale) || 'en';
            const lang = await Promise.race([
                interaction._noraLangPromise,
                new Promise(r => setTimeout(() => r(fallbackLang), 150))
            ]);
            interaction._resolvedNoraLang = lang || fallbackLang;
            return interaction._resolvedNoraLang;
        } catch (_) {
            return I18n.normalizeCode(interaction.locale) || 'en';
        }
    };

    for (const method of ['reply', 'editReply', 'followUp', 'update', 'showModal']) {
        const rawFn = interaction[method];
        if (typeof rawFn === 'function') {
            const boundRaw = rawFn.bind(interaction);
            interaction[`_raw_${method}`] = boundRaw;
            interaction[method] = async function (options) {
                let loc = options;
                try {
                    const lang = await interaction._getNoraLanguage();
                    loc = I18n.localizePayload(options, lang);
                } catch (_) { }
                return await boundRaw(loc);
            };
        }
    }
}

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction, client) {
        const testerAccessGuard = require('../utils/testerAccessGuard');
        if (!testerAccessGuard.canExecuteCommandInContext(interaction.guild, interaction.user?.id, client)) {
            try {
                if (typeof interaction.isAutocomplete === 'function' && interaction.isAutocomplete()) {
                    await interaction.respond([]).catch(() => { });
                } else if (typeof interaction.isRepliable === 'function' && interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
                    await interaction.reply({
                        content: '🔒 **Nora is temporarily in tester-only hiatus mode** until **January 5, 2027**. Communities, commands, and events are locked to authorized testers only.',
                        flags: 64
                    }).catch(() => { });
                }
            } catch (_) { }
            return;
        }

        installGlobalInteractionI18n(interaction);
        // Track Easter Egg #10
        if (interaction.isButton()) {
            const { checkAndAwardEgg } = require('../utils/easterEggSystem');
            checkAndAwardEgg(interaction, 10);
        }

        // 💎 Premium Entitlement Sync (Global Badge Recognition)
        if (interaction.user) {
            // Asynchronous background sync so interaction response is NEVER delayed by DB locks
            (async () => {
                try {
                    const { isPremium } = require('../utils/premiumManager');
                    const currentUserIsPremium = isPremium(interaction);
                    const UserLevel = require('../database/models/UserLevel');
                    const userLevels = await UserLevel.findAll({ where: { userId: interaction.user.id } }).catch(() => []);
                    const hasManualPremium = userLevels.some(ul => ul.isManualPremium);

                    if (!hasManualPremium) {
                        await UserLevel.update(
                            { isPremium: currentUserIsPremium },
                            { where: { userId: interaction.user.id } }
                        ).catch(() => { });
                    }
                } catch (e) { }
            })();
        }

        // 💤 Clear AFK Status on any Nora command/interaction in this guild (excluding /afk itself)
        if (interaction.guild && interaction.user) {
            const isAfkCmd = typeof interaction.isChatInputCommand === 'function' && interaction.isChatInputCommand() && interaction.commandName === 'afk';
            if (!isAfkCmd) {
                const afkManager = require('../utils/afkManager');
                const userAfk = afkManager.getAfk(interaction.guild.id, interaction.user.id);
                if (userAfk) {
                    const elapsed = Date.now() - userAfk.timestamp;
                    if (elapsed > 5000) {
                        (async () => {
                            try {
                                await afkManager.clearUserAfk(interaction.guild, interaction.member || interaction.user.id, {
                                    reason: 'User executed a command or interaction on Nora'
                                });
                            } catch (e) { }
                        })();
                    }
                }
            }
        }

        // ⚖️ Suspension Appeal System: User clicks "Submit Appeal" button in DMs
        if (interaction.isButton() && interaction.customId === 'appeal_suspension_btn') {
            const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
            const modal = new ModalBuilder()
                .setCustomId('appeal_suspension_modal')
                .setTitle('Suspension Appeal Form');

            const explanationInput = new TextInputBuilder()
                .setCustomId('appeal_reason')
                .setLabel('Why should this suspension be lifted?')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Explain why this is a mistake. Include any relevant details or links...')
                .setRequired(true)
                .setMaxLength(1000);

            const proofInput = new TextInputBuilder()
                .setCustomId('appeal_proof')
                .setLabel('Date of Birth / Verification Details')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('e.g. Month/Year of birth, ID reference, or ticket number')
                .setRequired(false)
                .setMaxLength(100);

            const linksInput = new TextInputBuilder()
                .setCustomId('appeal_links')
                .setLabel('Proof Images & Links (Imgur, Drive, etc.)')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Paste links to proof images or documents (Imgur, Postimages, Google Drive, etc.)')
                .setRequired(false)
                .setMaxLength(1000);

            modal.addComponents(
                new ActionRowBuilder().addComponents(explanationInput),
                new ActionRowBuilder().addComponents(proofInput),
                new ActionRowBuilder().addComponents(linksInput)
            );

            return interaction.showModal(modal);
        }

        // ⚖️ Suspension Appeal System: User submits the appeal modal
        if (interaction.isModalSubmit() && interaction.customId === 'appeal_suspension_modal') {
            const explanation = interaction.fields.getTextInputValue('appeal_reason');
            const proof = interaction.fields.getTextInputValue('appeal_proof') || 'None provided';
            let links = 'None provided';
            try {
                links = interaction.fields.getTextInputValue('appeal_links') || 'None provided';
            } catch (e) { }
            const dmRelayManager = require('../utils/dmRelayManager');
            return dmRelayManager.forwardModalAppealToDeveloper(interaction, client, { explanation, proof, links });
        }

        // ⚖️ Suspension Appeal System: Administrator actions on forwarded appeals (Vaztinix)
        if (interaction.isButton() && (interaction.customId.startsWith('appeal_lift_') || interaction.customId.startsWith('appeal_deny_'))) {
            const DEVELOPER_ID = '1214048435632603137';
            if (interaction.user.id !== DEVELOPER_ID) {
                return interaction.reply({ content: '❌ You are not authorized to review this appeal.', ephemeral: true });
            }
            const dmRelayManager = require('../utils/dmRelayManager');
            if (interaction.customId.startsWith('appeal_lift_')) {
                const targetUserId = interaction.customId.replace('appeal_lift_', '');
                return dmRelayManager.handleDeveloperLiftAppeal(interaction, client, targetUserId);
            } else if (interaction.customId.startsWith('appeal_deny_')) {
                const targetUserId = interaction.customId.replace('appeal_deny_', '');
                return dmRelayManager.handleDeveloperDenyAppeal(interaction, client, targetUserId);
            }
        }

        // ⚖️ Suspension Appeal System: Administrator submits denial modal
        if (interaction.isModalSubmit() && interaction.customId.startsWith('appeal_deny_modal_')) {
            const targetUserId = interaction.customId.replace('appeal_deny_modal_', '');
            const reason = interaction.fields.getTextInputValue('deny_reason') || 'Appeal denied after staff review.';
            const dmRelayManager = require('../utils/dmRelayManager');
            return dmRelayManager.confirmDeveloperDenyAppeal(interaction, client, targetUserId, reason);
        }

        // 📬 Nora Support DM Relay: User prompt choices (Support vs AI)
        if (interaction.isButton() && (
            interaction.customId.startsWith('dm_forward_support_') ||
            interaction.customId.startsWith('dm_chat_nora_') ||
            interaction.customId.startsWith('dm_cancel_')
        )) {
            const dmRelayManager = require('../utils/dmRelayManager');
            return dmRelayManager.handleUserPromptChoice(interaction, client);
        }

        // 📬 Nora Support DM Relay: Staff buttons (Quick reply, Last 5, Convo, Highlight)
        if (interaction.isButton() && (
            interaction.customId.startsWith('dm_quick_reply_') ||
            interaction.customId.startsWith('dm_last_5_') ||
            interaction.customId.startsWith('dm_create_convo_') ||
            interaction.customId.startsWith('dm_highlight_')
        )) {
            const dmRelayManager = require('../utils/dmRelayManager');
            return dmRelayManager.handleStaffAction(interaction, client);
        }

        // 🧪 Nora Studio Tester Application Accept/Decline in Vaztinix's DMs
        if (interaction.isButton() && (interaction.customId.startsWith('tester_accept_') || interaction.customId.startsWith('tester_decline_'))) {
            const noraTesterManager = require('../utils/noraTesterManager');
            return noraTesterManager.handleButton(interaction, client);
        }

        // 🔄 Player-to-Player Trade Accept / Decline in Discord DMs & Panels
        if (interaction.isButton() && (interaction.customId.startsWith('trade_accept_') || interaction.customId.startsWith('trade_decline_'))) {
            const tradeManager = require('../utils/tradeManager');
            const isAccept = interaction.customId.startsWith('trade_accept_');
            const tradeId = interaction.customId.replace(/^trade_(accept|decline)_/, '');
            await interaction.deferReply({ ephemeral: true });
            try {
                if (isAccept) {
                    const result = await tradeManager.acceptTrade({
                        client,
                        tradeId,
                        actorUserId: interaction.user.id
                    });
                    return interaction.editReply({
                        content: `✅ Trade accepted with **${result.trade.initiatorUsername}**! All offered items and titles have been transferred cleanly.`
                    });
                } else {
                    const result = await tradeManager.declineTrade({
                        client,
                        tradeId,
                        actorUserId: interaction.user.id
                    });
                    return interaction.editReply({
                        content: `❌ Trade ${result.trade.status.toLowerCase()}. Both players have been notified in real time.`
                    });
                }
            } catch (tradeErr) {
                return interaction.editReply({
                    content: `⚠️ Could not process trade: ${tradeErr.message}`
                });
            }
        }

        // 📬 Nora Support DM Relay: Staff quick reply modal submit
        if (interaction.isModalSubmit() && interaction.customId.startsWith('dm_modal_reply_')) {
            const dmRelayManager = require('../utils/dmRelayManager');
            return dmRelayManager.handleStaffModalReply(interaction, client);
        }

        // ---- Application Builder Interaction Handlers ----
        // 1. Handle Application Start button or Select menu selection
        if ((interaction.isButton() && interaction.customId.startsWith('app_start_')) ||
            (interaction.isStringSelectMenu() && interaction.customId === 'app_select')) {
            const Application = require('../database/models/Application');
            const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');

            const appId = interaction.isButton()
                ? interaction.customId.replace('app_start_', '')
                : interaction.values[0];

            const app = await Application.findByPk(appId);
            if (!app || !app.isActive) {
                return interaction.reply({ content: '❌ This application is no longer active or could not be found.', ephemeral: true });
            }

            // Check if user already has a pending submission for this application position
            const ApplicationSubmission = require('../database/models/ApplicationSubmission');
            const existingPending = await ApplicationSubmission.findOne({
                where: {
                    guildId: interaction.guildId,
                    userId: interaction.user.id,
                    appName: app.name,
                    status: 'PENDING'
                }
            }).catch(() => null);

            if (existingPending) {
                return interaction.reply({
                    content: '⚠️ You already have a **PENDING** application submission for this position. Please wait until server staff reviews your submission.',
                    ephemeral: true
                });
            }

            let questions = [];
            try {
                questions = JSON.parse(app.questions || '[]');
            } catch (e) {
                questions = [];
            }

            if (questions.length === 0) {
                return interaction.reply({ content: '❌ This application has no questions configured.', ephemeral: true });
            }

            const modal = new ModalBuilder()
                .setCustomId(`app_submit_${app.id}`)
                .setTitle(`Apply: ${app.name.slice(0, 45)}`);

            // Discord modals only support up to 5 text inputs
            const rows = [];
            questions.slice(0, 5).forEach((q, idx) => {
                let label = '';
                let style = TextInputStyle.Paragraph;
                let required = true;
                let placeholder = '';
                let minLength = null;
                let maxLength = 1000;

                if (q && typeof q === 'object') {
                    label = q.label || `Question ${idx + 1}`;
                    style = q.type === 'short' ? TextInputStyle.Short : TextInputStyle.Paragraph;
                    required = q.required !== false;
                    placeholder = q.placeholder || '';
                    if (q.minLength !== undefined && q.minLength !== null) minLength = parseInt(q.minLength, 10);
                    if (q.maxLength !== undefined && q.maxLength !== null) maxLength = parseInt(q.maxLength, 10);
                } else if (typeof q === 'string') {
                    label = q;
                }

                const textInput = new TextInputBuilder()
                    .setCustomId(`q_${idx}`)
                    .setLabel(label.slice(0, 45))
                    .setStyle(style)
                    .setRequired(required);

                if (placeholder) {
                    textInput.setPlaceholder(placeholder.slice(0, 100));
                }
                if (minLength !== null && !isNaN(minLength)) {
                    textInput.setMinLength(minLength);
                }
                if (maxLength !== null && !isNaN(maxLength) && maxLength > 0) {
                    textInput.setMaxLength(maxLength);
                }

                rows.push(new ActionRowBuilder().addComponents(textInput));
            });

            modal.addComponents(rows);
            await interaction.showModal(modal);
            return;
        }

        // 2. Handle Application Modal Submission
        if (interaction.isModalSubmit() && interaction.customId.startsWith('app_submit_')) {
            const Application = require('../database/models/Application');
            const ApplicationSubmission = require('../database/models/ApplicationSubmission');
            const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');

            const appId = interaction.customId.replace('app_submit_', '');
            const app = await Application.findByPk(appId);
            if (!app) {
                return interaction.reply({ content: '❌ Could not find the associated application configuration.', ephemeral: true });
            }

            let questions = [];
            try {
                questions = JSON.parse(app.questions || '[]');
            } catch (e) {
                questions = [];
            }

            const answers = {};
            questions.slice(0, 5).forEach((q, idx) => {
                const label = (q && typeof q === 'object') ? (q.label || `Question ${idx + 1}`) : q;
                const val = interaction.fields.getTextInputValue(`q_${idx}`);
                answers[label] = val;
            });

            // Save submission to DB
            const submission = await ApplicationSubmission.create({
                guildId: interaction.guildId,
                userId: interaction.user.id,
                username: interaction.user.username,
                appName: app.name,
                answers: JSON.stringify(answers),
                status: 'PENDING'
            });

            // Find review channel
            let reviewChannel = null;
            if (app.reviewChannelId) {
                reviewChannel = interaction.guild.channels.cache.get(app.reviewChannelId) ||
                    await interaction.guild.channels.fetch(app.reviewChannelId).catch(() => null);
            }
            // Fallback to system channel if none specified
            if (!reviewChannel) {
                reviewChannel = interaction.guild.systemChannel;
            }

            if (!reviewChannel) {
                return interaction.reply({
                    content: '✅ Your application has been submitted, but no review channel is configured in this server. Please contact an admin.',
                    ephemeral: true
                });
            }

            // Build submission embed for staff review
            const reviewEmbed = new EmbedBuilder()
                .setTitle(`New Application: ${app.name}`)
                .setDescription(`Submitted by <@${interaction.user.id}> (\`${interaction.user.username}\`, ID: \`${interaction.user.id}\`)`)
                .setColor(0x57acf2)
                .setTimestamp()
                .setFooter({ text: `Submission ID: ${submission.id}` });

            Object.entries(answers).forEach(([q, a]) => {
                reviewEmbed.addFields({ name: q.slice(0, 256), value: a.slice(0, 1024) || '*No answer*', inline: false });
            });

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`app_accept_${submission.id}`)
                    .setLabel('Accept')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`app_deny_${submission.id}`)
                    .setLabel('Deny')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId(`app_ask_${submission.id}`)
                    .setLabel('Ask Questions')
                    .setStyle(ButtonStyle.Primary)
            );

            await reviewChannel.send({ embeds: [reviewEmbed], components: [row] });

            // Send DM confirmation to applicant with copy of application
            try {
                const dmEmbed = new EmbedBuilder()
                    .setTitle(`Application Received: ${app.name}`)
                    .setDescription(`Thank you for applying! Your application has been successfully received by the staff of **${interaction.guild.name}** and is now **PENDING** review. Below is a copy of your submitted answers:`)
                    .setColor(0x57acf2)
                    .setTimestamp();

                Object.entries(answers).forEach(([q, a]) => {
                    dmEmbed.addFields({ name: q.slice(0, 256), value: a.slice(0, 1024) || '*No answer*', inline: false });
                });

                await interaction.user.send({ embeds: [dmEmbed] }).catch(() => null);
            } catch (dmErr) {
                console.warn(`Could not DM user ${interaction.user.id} their submission receipt:`, dmErr);
            }

            return interaction.reply({
                content: '✅ Thank you! Your application has been successfully submitted for review.',
                ephemeral: true
            });
        }

        // 3. Handle Application Decision Buttons (Accept/Deny/Ask)
        if (interaction.isButton() && (interaction.customId.startsWith('app_accept_') || interaction.customId.startsWith('app_deny_') || interaction.customId.startsWith('app_ask_'))) {
            // Check permissions
            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
                !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
                return interaction.reply({ content: '❌ You must have Administrator or Manage Server permissions to review applications.', ephemeral: true });
            }

            const ApplicationSubmission = require('../database/models/ApplicationSubmission');
            const { EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');

            const customId = interaction.customId;

            if (customId.startsWith('app_ask_')) {
                const submissionId = customId.replace('app_ask_', '');
                const modal = new ModalBuilder()
                    .setCustomId(`app_ask_modal_${submissionId}`)
                    .setTitle('Ask Applicant a Question');

                const textInput = new TextInputBuilder()
                    .setCustomId('question_content')
                    .setLabel('Your Question to the Applicant')
                    .setPlaceholder('Type the question or feedback you would like to DM to the applicant...')
                    .setStyle(TextInputStyle.Paragraph)
                    .setRequired(true)
                    .setMaxLength(1500);

                modal.addComponents(new ActionRowBuilder().addComponents(textInput));
                await interaction.showModal(modal);
                return;
            }

            const isAccept = customId.startsWith('app_accept_');
            const submissionId = isAccept
                ? customId.replace('app_accept_', '')
                : customId.replace('app_deny_', '');

            const submission = await ApplicationSubmission.findByPk(submissionId);
            if (!submission) {
                return interaction.reply({ content: '❌ Could not find this application submission.', ephemeral: true });
            }

            if (submission.status !== 'PENDING') {
                return interaction.reply({ content: `❌ This application has already been processed (Status: **${submission.status}**).`, ephemeral: true });
            }

            const status = isAccept ? 'APPROVED' : 'REJECTED';
            await submission.update({ status, reviewerId: interaction.user.id });

            const Application = require('../database/models/Application');
            const app = await Application.findOne({ where: { name: submission.appName, guildId: interaction.guildId } }).catch(() => null);

            if (isAccept && app && app.autoRoleId) {
                const member = await interaction.guild.members.fetch(submission.userId).catch(() => null);
                if (member && interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
                    await member.roles.add(app.autoRoleId).catch(e => console.warn('[App AutoRole Error]:', e.message));
                }
            }

            // DM user notification
            try {
                const applicant = await interaction.client.users.fetch(submission.userId).catch(() => null);
                if (applicant) {
                    const customMsg = isAccept ? (app?.acceptMessage || null) : (app?.denyMessage || null);
                    const statusMsg = customMsg || (isAccept
                        ? `🎉 Congratulations! Your application for **${submission.appName}** in **${interaction.guild.name}** has been **APPROVED**!`
                        : `Thank you for applying. Unfortunately, your application for **${submission.appName}** in **${interaction.guild.name}** has been **REJECTED** at this time.`);
                    await applicant.send({ content: statusMsg }).catch(() => { });
                }
            } catch (dmErr) { }

            // Update review message embed to show decision
            const oldEmbed = interaction.message.embeds[0];
            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setColor(isAccept ? 0x2ec4b6 : 0xe71d36)
                .addFields({
                    name: 'Decision Details',
                    value: `Status: **${status}**\nReviewed by: <@${interaction.user.id}>\nTimestamp: <t:${Math.floor(Date.now() / 1000)}:R>`,
                    inline: false
                });

            await interaction.update({ embeds: [updatedEmbed], components: [] });
            return;
        }

        // 4. Handle Application "Ask Questions" Modal Submit
        if (interaction.isModalSubmit() && interaction.customId.startsWith('app_ask_modal_')) {
            const submissionId = interaction.customId.replace('app_ask_modal_', '');
            const ApplicationSubmission = require('../database/models/ApplicationSubmission');
            const { EmbedBuilder } = require('discord.js');

            const submission = await ApplicationSubmission.findByPk(submissionId);
            if (!submission) {
                return interaction.reply({ content: '❌ Could not find this application submission.', ephemeral: true });
            }

            const question = interaction.fields.getTextInputValue('question_content');

            // Try to DM the user
            try {
                const applicant = await interaction.client.users.fetch(submission.userId).catch(() => null);
                if (!applicant) throw new Error('Could not fetch applicant');

                const askEmbed = new EmbedBuilder()
                    .setTitle(`Question regarding your application: ${submission.appName}`)
                    .setDescription(`The staff of **${interaction.guild.name}** have a follow-up question regarding your application:\n\n**"${question}"**\n\n*Please contact a staff member in the server to answer.*`)
                    .setColor(0x57acf2)
                    .setTimestamp();

                await applicant.send({ embeds: [askEmbed] });
            } catch (e) {
                return interaction.reply({ content: `❌ Failed to send DM to applicant: ${e.message}`, ephemeral: true });
            }

            // Update original review message with a note/embed update
            const originalMessage = interaction.message;
            if (originalMessage) {
                const oldEmbed = originalMessage.embeds[0];
                const updatedEmbed = EmbedBuilder.from(oldEmbed)
                    .addFields({ name: `Question Asked by ${interaction.user.username}`, value: question.slice(0, 1024) });
                await originalMessage.edit({ embeds: [updatedEmbed] }).catch(() => null);
            }

            return interaction.reply({ content: '✅ Your question has been successfully DMed to the applicant.', ephemeral: true });
        }

        // Handle Ticket Close Button Action
        if (interaction.isButton() && (interaction.customId.startsWith('ticket_close_') || interaction.customId.startsWith('ticket_close_btn_'))) {
            const ticketsEngine = require('../bot/engines/tickets');
            const settings = await settingsCache.get(interaction.guildId);
            await ticketsEngine.handleTicketClose(interaction, settings);
            return;
        }

        // Handle Ticket Claim / Unclaim Button Action
        if (interaction.isButton() && interaction.customId === 'ticket_claim_btn') {
            const ticketsEngine = require('../bot/engines/tickets');
            const settings = await settingsCache.get(interaction.guildId);
            await ticketsEngine.handleTicketClaimButton(interaction, settings);
            return;
        }

        if (interaction.isButton() && interaction.customId === 'ticket_unclaim_btn') {
            const ticketsEngine = require('../bot/engines/tickets');
            const settings = await settingsCache.get(interaction.guildId);
            await ticketsEngine.handleTicketUnclaimButton(interaction, settings);
            return;
        }

        // Handle Ticket Topic Select Menu
        if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_topic_select') {
            const ticketsEngine = require('../bot/engines/tickets');
            const settings = await settingsCache.get(interaction.guildId);
            await ticketsEngine.handleTicketSelectMenu(interaction, settings);
            return;
        }

        // Handle Ticket Rating Feedback (1-5 stars)
        if (interaction.isButton() && interaction.customId.startsWith('ticket_rate_')) {
            const ticketsEngine = require('../bot/engines/tickets');
            await ticketsEngine.handleTicketRating(interaction);
            return;
        }

        // Handle Ticket Spawn Panel Button Click (Pop Modals)
        if (interaction.isButton() && interaction.customId.startsWith('ticket_') && !interaction.customId.startsWith('ticket_close')) {
            const ticketsEngine = require('../bot/engines/tickets');
            const settings = await settingsCache.get(interaction.guildId);
            await ticketsEngine.handleTicketButton(interaction, settings);
            return;
        }

        // Handle Verification Buttons (Anti-Bot Modal Upgrade & 1-Click Verification)
        if (interaction.isButton() && interaction.customId === 'verify_button_instant') {
            const verifyEngine = require('../bot/engines/verify');
            const settings = await settingsCache.get(interaction.guildId);
            await verifyEngine.handleInstantButtonClick(interaction, settings);
            return;
        }

        if (interaction.isButton() && interaction.customId === 'verify_system_button') {
            const verifyEngine = require('../bot/engines/verify');
            const settings = await settingsCache.get(interaction.guildId);
            await verifyEngine.handleVerifyButtonClick(interaction, settings);
            return;
        }

        if (interaction.isButton() && interaction.customId === 'roblox_verify_alt') {
            await interaction.reply({
                content: 'To verify in Discord, please run the /verify link command with your Roblox username, paste the verification code into your Roblox profile description, and run /verify check to complete verification.',
                ephemeral: true
            });
            return;
        }

        // Handle In-Site Security Pass Buttons (Milo's World & Nora's Hub)
        if (interaction.isButton() && interaction.customId === 'verify_insite_start') {
            try {
                // Immediately acknowledge interaction to satisfy Discord's strict 3-second limit & prevent Error 10062
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });

                const guildId = interaction.guildId;
                if (guildId !== '1487342521133830174' && guildId !== '1515800329889779954') {
                    return await interaction.editReply({
                        content: '⚠️ In-site verification is exclusively active for Milo\'s World and Nora\'s Hub.'
                    });
                }

                const member = interaction.member || (interaction.guild ? await interaction.guild.members.fetch(interaction.user.id).catch(() => null) : null);
                if (guildId === '1487342521133830174' && member && member.roles.cache.has('1545240828354633819')) {
                    return await interaction.editReply({
                        content: '✅ You are already verified in **Milo\'s World** with the Verified role! No further action is required.'
                    });
                }

                const insiteVerify = require('../api/routes/insiteVerify');
                const ticketId = insiteVerify.createTicket(guildId, interaction.user.id);
                const slug = guildId === '1487342521133830174' ? 'milos-world' : 'noras-hub';
                const portalUrl = `https://vaztinix.dev/verify/security/${slug}?ticket=${ticketId}&server=${slug}&guildId=${guildId}`;

                const ticketEmbed = new EmbedBuilder()
                    .setTitle('🎫 Your One-Time Security Pass is Ready')
                    .setColor(0x5865F2)
                    .setDescription(
                        `Welcome, <@${interaction.user.id}>!\n\n` +
                        `Click the button below to complete your **In-Site Security Pass** for **${interaction.guild?.name || 'this server'}**.\n\n` +
                        `⏱️ **Session Expiry:** This private pass is valid for 15 minutes (expires <t:${Math.floor(Date.now() / 1000) + 900}:t>).\n` +
                        `🔒 **Zero-Trust Pass:** This link is uniquely tied to your Discord session. Do not share this URL with anyone.`
                    )
                    .setFooter({ text: 'Nora In-Site Gatekeeper • Advanced Security' });

                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('Open Verification Portal')
                        .setStyle(ButtonStyle.Link)
                        .setURL(portalUrl)
                        .setEmoji('🛡️')
                );

                const { buildEmbedV2Container } = require('../utils/embeds');
                try {
                    const v2Payload = buildEmbedV2Container(ticketEmbed, [row]);
                    return await interaction.editReply({
                        ...v2Payload,
                        flags: (v2Payload.flags || 32768) | MessageFlags.Ephemeral
                    });
                } catch (err) {
                    return await interaction.editReply({
                        embeds: [ticketEmbed],
                        components: [row]
                    });
                }
            } catch (err) {
                console.error('[Verify InSite Start Error]:', err);
                if (interaction.deferred && !interaction.replied) {
                    return await interaction.editReply({ content: '❌ An error occurred while generating your verification pass. Please try again.' }).catch(() => { });
                } else if (!interaction.replied && !interaction.deferred) {
                    return await interaction.reply({ content: '❌ An error occurred while generating your verification pass. Please try again.', flags: MessageFlags.Ephemeral }).catch(() => { });
                }
            }
        }

        if (interaction.isButton() && interaction.customId === 'verify_insite_help') {
            try {
                // Immediately acknowledge interaction to satisfy Discord's strict 3-second limit & prevent Error 10062
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });

                const settings = await settingsCache.get(interaction.guildId).catch(() => null);
                let helpDescription = settings?.verifyInsiteHelpDesc;
                if (helpDescription) {
                    helpDescription = helpDescription.replace(/\s*\(such as UTTP\)/gi, '').replace(/UTTP/gi, 'malicious raid networks');
                }
                if (!helpDescription) {
                    helpDescription = (
                        `To safeguard **${interaction.guild?.name || 'our community'}** with an advanced way to secure servers across all communities, server access requires completing the **Nora In-Site Security Pass**.\n\n` +
                        `### 🔒 What Nora Verifies:\n` +
                        `• **Network Health:** Inspects proxy tunnels, datacenter ranges, and Tor exit nodes.\n` +
                        `• **Hardware Signature:** Cryptographic canvas & WebGL signatures to prevent coordinated alt evasion.\n\n` +
                        `✨ **Privacy Guarantee:** Telemetry is processed securely in volatile RAM, stored strictly on our encrypted local host database, and never published or shared.\n\n` +
                        `Click **${settings?.verifyBtnLabel || 'Start In-Site Verification'}** on the panel whenever you're ready!`
                    );
                }

                const { buildEmbedV2Container } = require('../utils/embeds');
                const helpEmbed = new EmbedBuilder()
                    .setTitle('🛡️ In-Site Security Pass • Verification System')
                    .setColor(0x5865F2)
                    .setDescription(helpDescription)
                    .setFooter({ text: 'Nora Enterprise Security • Advanced Security' });

                try {
                    const v2Payload = buildEmbedV2Container(helpEmbed);
                    return await interaction.editReply({
                        ...v2Payload,
                        flags: (v2Payload.flags || 32768) | MessageFlags.Ephemeral
                    });
                } catch (err) {
                    return await interaction.editReply({
                        embeds: [helpEmbed]
                    });
                }
            } catch (err) {
                console.error('[Verify InSite Help Error]:', err);
                if (interaction.deferred && !interaction.replied) {
                    return await interaction.editReply({ content: '❌ An error occurred displaying help. Please try again.' }).catch(() => { });
                } else if (!interaction.replied && !interaction.deferred) {
                    return await interaction.reply({ content: '❌ An error occurred displaying help. Please try again.', flags: MessageFlags.Ephemeral }).catch(() => { });
                }
            }
        }

        // Handle Security Alert Quick-Actions (Staff Buttons on Flagged Incident Embeds)
        if (interaction.isButton() && (
            interaction.customId.startsWith('security_ban_') ||
            interaction.customId.startsWith('security_kick_') ||
            interaction.customId.startsWith('security_override_')
        )) {
            const isBan = interaction.customId.startsWith('security_ban_');
            const isKick = interaction.customId.startsWith('security_kick_');
            const isOverride = interaction.customId.startsWith('security_override_');
            const targetUserId = interaction.customId.replace(/security_(?:ban|kick|override)_/, '');

            const reqPerm = isBan ? PermissionFlagsBits.BanMembers : (isKick ? PermissionFlagsBits.KickMembers : PermissionFlagsBits.ManageRoles);
            if (!interaction.member.permissions.has(reqPerm) && interaction.user.id !== '1214048435632603137' && interaction.user.id !== interaction.guild.ownerId) {
                return interaction.reply({
                    content: '❌ **Permission Denied**: You lack permissions to take this moderation action.',
                    ephemeral: true
                });
            }

            const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);

            if (isBan) {
                if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
                    return interaction.reply({ content: '❌ I lack the **Ban Members** permission.', ephemeral: true });
                }
                const banErr = await interaction.guild.members.ban(targetUserId, { reason: `Nora Security Alert: Banned by staff (${interaction.user.tag})` }).catch(e => e);
                if (banErr instanceof Error) {
                    return interaction.reply({ content: `❌ Failed to ban: ${banErr.message}`, ephemeral: true });
                }
                return interaction.reply({ content: `🔨 <@${targetUserId}> has been **permanently banned** by ${interaction.user}.` });
            }

            if (isKick) {
                if (!targetMember) {
                    return interaction.reply({ content: '⚠️ Member is no longer in this server.', ephemeral: true });
                }
                if (!targetMember.kickable) {
                    return interaction.reply({ content: '❌ Cannot kick this member due to role hierarchy.', ephemeral: true });
                }
                const kickErr = await targetMember.kick(`Nora Security Alert: Kicked by staff (${interaction.user.tag})`).catch(e => e);
                if (kickErr instanceof Error) {
                    return interaction.reply({ content: `❌ Failed to kick: ${kickErr.message}`, ephemeral: true });
                }
                return interaction.reply({ content: `👢 <@${targetUserId}> has been **kicked** by ${interaction.user}.` });
            }

            if (isOverride) {
                if (!targetMember) {
                    return interaction.reply({ content: '⚠️ Member is no longer in this server.', ephemeral: true });
                }
                const settings = await settingsCache.get(interaction.guildId);
                const verifyEngine = require('../bot/engines/verify');
                const result = await verifyEngine.grantVerificationRoles(targetMember, settings, { interaction }, 'Staff Manual Override', { overrideSecurity: true });
                if (result.success) {
                    return interaction.reply({ content: `✅ **Manual Override Successful**: <@${targetUserId}> has been verified and granted access by ${interaction.user}.` });
                } else {
                    return interaction.reply({ content: `⚠️ Could not complete override: ${result.message}`, ephemeral: true });
                }
            }
            return;
        }

        // Handle "Enter CAPTCHA Code" button click
        if (interaction.isButton() && interaction.customId.startsWith('verify_enter_code_')) {
            const verifyEngine = require('../bot/engines/verify');
            await verifyEngine.handleEnterCodeButtonClick(interaction);
            return;
        }

        // Handle Verification Modal Submission
        if (interaction.isModalSubmit() && interaction.customId.startsWith('verify_modal_submit_')) {
            const verifyEngine = require('../bot/engines/verify');
            const settings = await settingsCache.get(interaction.guildId);
            await verifyEngine.handleVerifyModalSubmit(interaction, settings);
            return;
        }

        // Handle Ticket Modal Submission
        if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_modal_')) {
            const ticketsEngine = require('../bot/engines/tickets');
            const settings = await settingsCache.get(interaction.guildId);
            await ticketsEngine.handleTicketSubmit(interaction, settings);
            return;
        }

        // Handle Ticket Close Reason Modal Submission
        if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_close_modal_')) {
            const ticketsEngine = require('../bot/engines/tickets');
            const settings = await settingsCache.get(interaction.guildId);
            await ticketsEngine.handleTicketCloseModalSubmit(interaction, settings);
            return;
        }

        // Handle Premium Modal Submission
        if (interaction.isModalSubmit() && interaction.customId.startsWith('modal_premium_')) {
            const action = interaction.customId.replace('modal_premium_', ''); // premium_enable, premium_disable, premium_remove
            const isAdd = action === 'premium_enable';
            const isRemove = action === 'premium_remove';

            const APP_OWNER_IDS = ['1214048435632603137', '1366229304257544213'];
            if (!APP_OWNER_IDS.includes(interaction.user.id)) {
                return handleError(interaction, 'Unauthorized Access', 'This action is strictly restricted to the Bot Owner.');
            }

            const targetUserId = interaction.fields.getTextInputValue('user_id');
            const targetGuildId = interaction.fields.getTextInputValue('guild_id');

            if (!targetUserId && !targetGuildId) {
                return interaction.reply({ content: '❌ You must specify either a User ID or a Guild ID.', ephemeral: true });
            }

            await interaction.deferReply({ ephemeral: true });

            let userResult = '';
            let guildResult = '';

            if (targetUserId) {
                const UserPrefs = require('../database/models/UserPrefs');
                const UserLevel = require('../database/models/UserLevel');
                const [prefs] = await UserPrefs.findOrCreate({
                    where: { userId: targetUserId },
                    defaults: { userId: targetUserId, isPremium: isAdd, isManualPremium: !isRemove }
                });
                await prefs.update({ isPremium: isAdd, isManualPremium: !isRemove });

                const updatedCount = await UserLevel.update(
                    { isPremium: isAdd, isManualPremium: !isRemove },
                    { where: { userId: targetUserId } }
                );

                if (interaction.guildId) {
                    await UserLevel.findOrCreate({
                        where: { userId: targetUserId, guildId: interaction.guildId },
                        defaults: { isPremium: isAdd, isManualPremium: !isRemove }
                    });
                }
                userResult = `User <@${targetUserId}> (ID: ${targetUserId}) Studio Pro status updated to **${isAdd ? 'Permanent Pro' : isRemove ? 'Removed/Reset' : 'Free'}** (updated ${Array.isArray(updatedCount) ? updatedCount[0] : updatedCount} server records).`;
            }

            if (targetGuildId) {
                const GuildSettings = require('../database/models/GuildSettings');
                const [guildSettings] = await GuildSettings.findOrCreate({
                    where: { guildId: targetGuildId }
                });
                await guildSettings.update({ isPremium: isAdd, isManualPremium: !isRemove });
                settingsCache.invalidate(targetGuildId);
                guildResult = `Guild \`${targetGuildId}\` Studio Pro status updated to **${isAdd ? 'Permanent Pro' : isRemove ? 'Removed/Reset' : 'Free'}**.`;
            }

            try {
                const premiumManager = require('../utils/premiumManager');
                if (typeof premiumManager.ensurePremiumCacheWarm === 'function') {
                    await premiumManager.ensurePremiumCacheWarm(true);
                }
            } catch (_) { }

            const { EmbedBuilder } = require('discord.js');
            const embed = new EmbedBuilder()
                .setTitle(`Premium ${isAdd ? 'Enabled' : isRemove ? 'Removed' : 'Disabled'}`)
                .setColor(isAdd ? 0xFFD700 : 0xFF5555)
                .setDescription([userResult, guildResult].filter(Boolean).join('\n'))
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });
            return;
        }

        // Handle Verification Modal Submission
        if (interaction.isModalSubmit() && interaction.customId.startsWith('verify_modal_submit_')) {
            const verifyEngine = require('../bot/engines/verify');
            const settings = await settingsCache.get(interaction.guildId);
            await verifyEngine.handleVerifyModalSubmit(interaction, settings);
            return;
        }

        // Handle Dynamic Self Roles List
        if (interaction.isButton() && interaction.customId.startsWith('selfrole_assign_')) {
            await interaction.deferReply({ ephemeral: true }).catch(() => { });
            const targetRoleId = interaction.customId.replace('selfrole_assign_', '');

            const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
            if (!member) {
                return interaction.editReply({ content: 'Failed to access your member profile.' });
            }

            const { isBotIntegrationRole, getBotRoleJokeNotice } = require('../utils/roleUtils');
            const targetRoleObj = interaction.guild.roles.cache.get(targetRoleId) || await interaction.guild.roles.fetch(targetRoleId).catch(() => null);
            if (isBotIntegrationRole(targetRoleObj)) {
                const { handleCasualNotice } = require('../utils/embeds');
                const joke = getBotRoleJokeNotice(targetRoleObj, interaction.user);
                return handleCasualNotice(interaction, joke.title, joke.description, joke.footer);
            }

            try {
                if (member.roles.cache.has(targetRoleId)) {
                    await member.roles.remove(targetRoleId);
                    return interaction.editReply({ content: `Removed the <@&${targetRoleId}> role.` });
                } else {
                    await member.roles.add(targetRoleId);
                    return interaction.editReply({ content: `Assigned the <@&${targetRoleId}> role to you!` });
                }
            } catch (error) {
                console.error('Dynamic Self Role Error:', error);
                return interaction.editReply({ content: 'I am lacking physical permissions to assign that role, or the role is higher than mine. Please notify an admin.' });
            }
        }

        // Handle Hardcoded Legacy Self Roles (Nora Official Server)
        if (interaction.isButton() && interaction.customId.startsWith('selfrole_') && !interaction.customId.startsWith('selfrole_assign_')) {
            const ROLES = {
                'selfrole_taken': '1482228441054056592',
                'selfrole_single': '1482228323840032878',
                'selfrole_looking': '1488270133414727760',
                'selfrole_notlooking': '1488270025688350870',
                'selfrole_lgbt': '1490957762920710204',
                'selfrole_red': '1485943485553971231',
                'selfrole_grey': '1488269707147481133',
                'selfrole_pink': '1438188894804905984',
                'selfrole_green': '1488269824692977904',
                'selfrole_purple': '1484238158970359828'
            };

            const GROUPS = [
                ['1482228441054056592', '1482228323840032878'],
                ['1488270133414727760', '1488270025688350870'],
                ['1490957762920710204'],
                ['1485943485553971231', '1488269707147481133', '1438188894804905984', '1488269824692977904', '1484238158970359828']
            ];

            const targetRoleId = ROLES[interaction.customId];
            if (!targetRoleId) return;

            const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
            if (!member) {
                return interaction.reply({ content: 'Failed to access your member profile.', ephemeral: true });
            }

            const { isBotIntegrationRole, getBotRoleJokeNotice } = require('../utils/roleUtils');
            const targetRoleObj = interaction.guild.roles.cache.get(targetRoleId) || await interaction.guild.roles.fetch(targetRoleId).catch(() => null);
            if (isBotIntegrationRole(targetRoleObj)) {
                const { handleCasualNotice } = require('../utils/embeds');
                const joke = getBotRoleJokeNotice(targetRoleObj, interaction.user);
                return handleCasualNotice(interaction, joke.title, joke.description, joke.footer);
            }

            // Find which group this role belongs to
            const group = GROUPS.find(g => g.includes(targetRoleId));
            if (!group) return interaction.reply({ content: 'I cannot find the configuration group for this role. Physical setup error.', ephemeral: true });

            try {
                if (member.roles.cache.has(targetRoleId)) {
                    // Already has it, so remove it securely
                    await member.roles.remove(targetRoleId);
                    return interaction.reply({ content: 'Role successfully removed.', ephemeral: true });
                } else {
                    // Doesn't have it. Remove other roles in this group first to strictly enforce single-selection logic!
                    let rolesToRemove = [];
                    for (const gRoleId of group) {
                        if (gRoleId !== targetRoleId && member.roles.cache.has(gRoleId)) {
                            rolesToRemove.push(gRoleId);
                        }
                    }

                    if (rolesToRemove.length > 0) {
                        await member.roles.remove(rolesToRemove);
                    }

                    await member.roles.add(targetRoleId);
                    return interaction.reply({ content: 'Role successfully added!', ephemeral: true });
                }
            } catch (error) {
                console.error('Self Role Error:', error);
                return interaction.reply({ content: 'I am lacking permissions to assign that role. Please notify an admin to fix my Role Hierarchy.', ephemeral: true });
            }
        }

        // 📬 Handle Nora Community Invite Request Button (DM delivery)
        if (interaction.isButton() && interaction.customId === 'request_nora_ai_beta_invite') {
            try {
                const dmMessage = `👋 Hey **${interaction.user.username}**!\n\nHere is your invite to the **Nora Studios Community** to explore Voice AI, Text + GIF AI, and Nora 5.0.\n\n🔗 **Join Nora Studios:** https://discord.gg/m9WPYV287q\n\nSee you there! ✨`;
                await interaction.user.send({ content: dmMessage });
                return interaction.reply({
                    content: `✅ **Invite Sent!** Check your direct messages for the **Nora Studios** community link.`,
                    ephemeral: true
                });
            } catch (err) {
                return interaction.reply({
                    content: `⚠️ **Direct Messages Closed**: Please enable DMs from server members or visit https://vaztinix.dev/support.`,
                    ephemeral: true
                });
            }
        }

        // 🎙️ Nora Voice AI Buttons (Disconnect & Quota)
        if (interaction.isButton() && interaction.customId === 'voice_ai_leave') {
            const noraVoiceAIManager = require('../utils/noraVoiceAIManager');
            const session = noraVoiceAIManager.getSession(interaction.guildId);
            if (!session) {
                return interaction.reply({ content: 'ℹ️ Nora Voice AI is not currently connected to voice.', ephemeral: true });
            }
            noraVoiceAIManager.leaveVoice(interaction.guildId, true);
            return interaction.reply({ content: '🛑 Nora Voice AI disconnected.', ephemeral: true });
        }

        if (interaction.isButton() && interaction.customId === 'voice_ai_quota') {
            const geminiKeyManager = require('../utils/geminiKeyManager');
            const quotaEmbed = geminiKeyManager.getQuotaStatusEmbed();
            return interaction.reply({ embeds: [quotaEmbed], ephemeral: true });
        }

        // 🛡️ Handle Security Background Check Staff Action Buttons (Ban, Kick, Override)
        if (interaction.isButton() && interaction.customId.startsWith('security_')) {
            const parts = interaction.customId.split('_');
            const action = parts[1];
            const targetUserId = parts[2];

            const member = interaction.member;
            const guild = interaction.guild;
            if (!member || !guild) return;

            // Permission Verification (Must have moderation or admin perms)
            const canMod = member.permissions.has(PermissionFlagsBits.Administrator) ||
                member.permissions.has(PermissionFlagsBits.BanMembers) ||
                member.permissions.has(PermissionFlagsBits.KickMembers) ||
                member.id === guild.ownerId ||
                member.id === '1214048435632603137';

            if (!canMod) {
                return interaction.reply({
                    content: '❌ **Access Denied**: You lack moderation authority to action this security alert.',
                    ephemeral: true
                });
            }

            if (action === 'ban') {
                try {
                    await guild.bans.create(targetUserId, {
                        reason: `[Security Background Check] Banned by staff member ${interaction.user.tag}`
                    });
                    return interaction.reply({
                        content: `🔨 <@${targetUserId}> has been **Banned** from the server by <@${interaction.user.id}>.`,
                        allowedMentions: { repliedUser: false }
                    });
                } catch (e) {
                    return interaction.reply({ content: `❌ Could not ban user: ${e.message}`, ephemeral: true });
                }
            }

            if (action === 'kick') {
                try {
                    const targetMember = await guild.members.fetch(targetUserId).catch(() => null);
                    if (targetMember) {
                        await targetMember.kick(`[Security Background Check] Kicked by staff member ${interaction.user.tag}`);
                        return interaction.reply({
                            content: `👢 <@${targetUserId}> has been **Kicked** from the server by <@${interaction.user.id}>.`,
                            allowedMentions: { repliedUser: false }
                        });
                    } else {
                        return interaction.reply({ content: `User is no longer in the server.`, ephemeral: true });
                    }
                } catch (e) {
                    return interaction.reply({ content: `❌ Could not kick user: ${e.message}`, ephemeral: true });
                }
            }

            if (action === 'override') {
                try {
                    const targetMember = await guild.members.fetch(targetUserId).catch(() => null);
                    if (targetMember) {
                        const verifyEngine = require('../bot/engines/verify');
                        const settings = await settingsCache.get(guild.id);
                        const result = await verifyEngine.grantVerificationRoles(
                            targetMember,
                            settings,
                            { interaction },
                            `Staff Override by ${interaction.user.tag}`,
                            { overrideSecurity: true }
                        );
                        return interaction.reply({
                            content: `✅ **Manual Override Applied**: <@${targetUserId}> has been verified by staff member <@${interaction.user.id}>.`,
                            allowedMentions: { repliedUser: false }
                        });
                    } else {
                        return interaction.reply({ content: `User is no longer in the server.`, ephemeral: true });
                    }
                } catch (e) {
                    return interaction.reply({ content: `❌ Override verification failed: ${e.message}`, ephemeral: true });
                }
            }
        }

        // Handle AI Switch Buttons
        if (interaction.isButton() && (interaction.customId === 'switch_ai_builtin' || interaction.customId === 'use_ai_local')) {
            let settings;
            try {
                const [result] = await GuildSettings.findOrCreate({ where: { guildId: interaction.guildId } });
                settings = result;
            } catch (e) {
                settings = await settingsCache.get(interaction.guildId);
            }
            if (!settings) return interaction.reply({ content: 'Could not access server configuration.', ephemeral: true });

            if (interaction.customId === 'switch_ai_builtin') {
                settings.aiPreference = 'BUILT_IN';
                await settings.save();
                settingsCache.invalidate(interaction.guildId);
                return interaction.reply({ content: "Preference updated! I've switched to the **Nora Built-In (Gemini)** engine for future messages in this guild. You can always change this back in `/setup dashboard`.", ephemeral: true });
            }

            if (interaction.customId === 'use_ai_local') {
                settings.aiPreference = 'LOCAL';
                await settings.save();
                settingsCache.invalidate(interaction.guildId);
                return interaction.reply({ content: "Preference updated! I've switched to the **Privacy-First Local** engine for future messages in this guild. This is my most secure mode! You can always change this back in `/setup dashboard`.", ephemeral: true });
            }
        }

        // Equippable Special Title selector on /mycard (Components V2)
        if (interaction.isStringSelectMenu() && interaction.customId.startsWith('mycard_equip_title_')) {
            const targetId = interaction.customId.replace('mycard_equip_title_', '');
            const { buildEmbedV2Container, COLORS } = require('../utils/embeds');
            if (interaction.user.id !== targetId) {
                const denyV2 = buildEmbedV2Container({ title: 'Title Selection Denied', description: 'You can only change titles equipped on your own `/mycard` profile.', color: COLORS.ERROR });
                return await interaction.reply({ ...denyV2, ephemeral: true }).catch(() => { });
            }
            const selectedTitle = interaction.values?.[0] || 'none';
            const { equipTitle } = require('../utils/titlesManager');
            const eqRes = await equipTitle(targetId, selectedTitle);
            if (!eqRes.ok) {
                const errV2 = buildEmbedV2Container({ title: 'Title Not Unlocked', description: eqRes.error || 'Complete seasonal events or discover secrets to unlock this title.', color: COLORS.ERROR });
                return await interaction.reply({ ...errV2, ephemeral: true }).catch(() => { });
            }
            try {
                const { buildMyCardPayload } = require('../commands/community/community');
                const updatedPayload = await buildMyCardPayload({ interaction, targetUser: interaction.user });
                return await interaction.update(updatedPayload);
            } catch (e) {
                const okV2 = buildEmbedV2Container({ title: 'Profile Title Updated', description: eqRes.equipped ? `Equipped **${eqRes.equipped.label}** on your \`/community mycard\`.` : 'Cleared special title back to Standard Member.', color: COLORS.SUCCESS });
                return await interaction.reply({ ...okV2, ephemeral: true }).catch(() => { });
            }
        }

        // Seasonal Event Claim (Components V2)
        if (interaction.isButton() && interaction.customId.startsWith('christmas_claim_event_')) {
            const { unlockTitle } = require('../utils/titlesManager');
            const { buildEmbedV2Container, COLORS } = require('../utils/embeds');
            await unlockTitle(interaction.user.id, 'winter_vanguard', true);
            const v2 = buildEmbedV2Container({
                title: 'Winter Vanguard Title Claimed',
                description: `Unlocked & equipped **\`Winter Vanguard\`** for your account! Run \`/community mycard\` to inspect titles.`,
                color: COLORS.SUCCESS
            });
            return await interaction.reply({ ...v2, ephemeral: true }).catch(() => { });
        }

        if (interaction.isButton() && interaction.customId.startsWith('christmas_secret_egg_')) {
            const { unlockTitle } = require('../utils/titlesManager');
            const { buildEmbedV2Container, COLORS } = require('../utils/embeds');
            const res = await unlockTitle(interaction.user.id, 'frost_champion', true);
            const v2 = buildEmbedV2Container({
                title: 'Frozen Ornament Discovery',
                description: res.newlyUnlocked
                    ? 'You tapped beneath the frosted cedar branch and unlocked the secret **`Frost Champion`** title! It is now equipped on `/mycard`.'
                    : 'Your secret **`Frost Champion`** title is verified and equipped on `/mycard`.',
                color: COLORS.INFO
            });
            return await interaction.reply({ ...v2, ephemeral: true }).catch(() => { });
        }

        // Data erasure moved directly to Settings -> My Data on the web dashboard
        if (interaction.isButton() && interaction.customId.startsWith('confirm_delete_levels')) {
            const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
            const { buildEmbedV2Container, COLORS } = require('../utils/embeds');
            const linkRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel('Manage & Delete Data on Site')
                    .setStyle(ButtonStyle.Link)
                    .setURL('https://vaztinix.dev/dashboard#my-data')
            );
            const redirectV2 = buildEmbedV2Container({
                title: 'Manage Your Data on the Site',
                description: 'Data deletion now happens in **Settings → My Data** on the website so you can inspect grouped records and delete specific data or everything at once.',
                color: COLORS.INFO
            }, [linkRow]);
            return await interaction.reply({ ...redirectV2, ephemeral: true }).catch(() => { });
        }

        // 🔄 Handle /mycard Live Refresh Button
        if (interaction.isButton() && interaction.customId.startsWith('mycard_refresh_')) {
            const targetId = interaction.customId.replace('mycard_refresh_', '');
            try {
                await interaction.deferUpdate().catch(() => { });
                const targetUser = await interaction.client.users.fetch(targetId).catch(() => interaction.user);
                const { buildMyCardPayload } = require('../commands/community/community');
                const payload = await buildMyCardPayload({ interaction, targetUser });
                return await interaction.editReply(payload);
            } catch (e) {
                return await interaction.followUp({ content: 'Failed to refresh card right now. Try `/mycard` again.', ephemeral: true }).catch(() => { });
            }
        }

        if (false) {
            const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

            let targetId = interaction.customId.replace('confirm_delete_levels_', '');
            if (targetId === 'confirm_delete_levels') {
                // Fallback: extract ID from footer or message
                const match = interaction.message.embeds[0]?.footer?.text?.match(/ID:\s*(\d+)/);
                targetId = match ? match[1] : interaction.user.id;
            }

            if (targetId && interaction.user.id !== targetId) {
                return interaction.reply({ content: 'You can only delete your own leveling data.', ephemeral: true });
            }

            const embed = new EmbedBuilder()
                .setTitle('Delete Leveling Data')
                .setDescription('This will permanently delete your leveling progression, rank, and XP in this server.\n\nAre you sure you want to proceed?')
                .setColor(0xEF4444);

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`execute_delete_levels_${interaction.user.id}`)
                    .setLabel('Yes, Delete My Data')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId('cancel_delete_levels')
                    .setLabel('Cancel')
                    .setStyle(ButtonStyle.Secondary)
            );

            return interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
        }

        if (interaction.isButton() && interaction.customId.startsWith('execute_delete_levels_')) {
            const targetId = interaction.customId.replace('execute_delete_levels_', '');

            if (interaction.user.id !== targetId) {
                return interaction.reply({ content: 'Action denied: identity mismatch.', ephemeral: true });
            }

            const UserLevel = require('../database/models/UserLevel');
            await UserLevel.destroy({ where: { userId: interaction.user.id, guildId: interaction.guild.id } });

            const { handleSuccess } = require('../utils/embeds');
            return handleSuccess(interaction, 'Data Deleted', 'Your server leveling progression has been deleted from our database.');
        }

        if (interaction.isButton() && interaction.customId === 'cancel_delete_levels') {
            const { buildEmbedV2Container, COLORS } = require('../utils/embeds');
            const cancelV2 = buildEmbedV2Container({
                title: 'Deletion Cancelled',
                description: 'Your leveling and profile card data remain unchanged.',
                color: COLORS.DEFAULT
            });
            return interaction.reply({ ...cancelV2, ephemeral: true }).catch(() => { });
        }

        // Giveaway Manager Panel Refresh
        if (interaction.isButton() && interaction.customId === 'gw_panel_refresh') {
            try {
                const { buildGiveawayManagerPanel } = require('../commands/community/community');
                const panelData = await buildGiveawayManagerPanel(interaction.guild);
                return await interaction.update(panelData);
            } catch (e) {
                return await interaction.reply({ content: 'Failed to refresh panel.', ephemeral: true }).catch(() => { });
            }
        }

        // Handle Giveaway Entry Button
        if (interaction.isButton() && interaction.customId === 'giveaway_enter') {
            try {
                const Giveaway = require('../database/models/Giveaway');
                const { buildGiveawayComponents } = require('../utils/giveawayManager');

                const g = await Giveaway.findOne({ where: { messageId: interaction.message.id, ended: false } });
                const replySafely = async (content) => {
                    if (interaction.deferred || interaction.replied) return await interaction.editReply({ content });
                    return await interaction.reply({ content, ephemeral: true });
                };

                if (!g) return await replySafely('⚠️ This giveaway has already ended or is no longer valid!');

                const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
                if (g.requiredRoleId && (!member || !member.roles.cache.has(g.requiredRoleId))) {
                    return await replySafely(`❌ You must have the <@&${g.requiredRoleId}> role to enter this giveaway!`);
                }

                let participants = [];
                try {
                    participants = JSON.parse(g.participants || '[]');
                } catch (e) {
                    participants = [];
                }

                const userId = interaction.user.id;
                let isEntering = false;

                if (participants.includes(userId)) {
                    // Remove entry (toggle off)
                    participants = participants.filter(id => id !== userId);
                    isEntering = false;
                } else {
                    // Add entry
                    participants.push(userId);
                    isEntering = true;
                }

                g.participants = JSON.stringify(participants);
                await g.save();

                // Dynamically update the giveaway button label with current entry count
                const updatedComponents = buildGiveawayComponents(false, participants.length);
                await interaction.message.edit({ components: updatedComponents }).catch(() => { });

                if (isEntering) {
                    return await replySafely(`🎉 You have entered the giveaway for **${g.title}**! Good luck! (Total Entries: ${participants.length})`);
                } else {
                    return await replySafely(`🗑️ You have left the giveaway for **${g.title}**. (Total Entries: ${participants.length})`);
                }
            } catch (err) {
                console.error('[Giveaway Handler Error]:', err);
                const msg = '⚠️ Failed to process giveaway entry. Please try again.';
                if (interaction.deferred || interaction.replied) await interaction.editReply({ content: msg }).catch(() => { });
                else await interaction.reply({ content: msg, ephemeral: true }).catch(() => { });
                return;
            }
        }

        // Unified Interactive Component Router (Mod quick actions, AutoMod channel select, Guided Setup, Ticket modals, Embed builder, Privacy 2-step delete)
        if (interaction.isButton() || interaction.isAnySelectMenu?.() || interaction.isModalSubmit()) {
            try {
                const { handleInteractiveComponent } = require('../utils/interactiveCommandRouter');
                const handled = await handleInteractiveComponent(interaction);
                if (handled) return;
            } catch (compErr) {
                console.error('[Interactive Component Router Error]:', compErr);
            }
        }

        // Rebuilt Interactive Module Buttons (AutoMod, Welcome Preview, Self-Assign Roles, Polls, Embeds, Tickets)
        if (interaction.isButton() && interaction.customId.startsWith('automod_toggle_')) {
            const rule = interaction.customId.replace('automod_toggle_', '');
            const fieldMap = { spam: 'automodSpam', links: 'automodLinks', profanity: 'automodProfanity' };
            const field = fieldMap[rule];
            if (field && interaction.guildId && interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
                let s = await settingsCache.get(interaction.guildId);
                if (!s) [s] = await GuildSettings.findOrCreate({ where: { guildId: interaction.guildId } });
                const updated = await settingsCache.update(interaction.guildId, { [field]: !s[field] });
                const controls = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('automod_toggle_spam').setLabel(updated.automodSpam ? 'Spam Guard: ON' : 'Spam Guard: OFF').setStyle(updated.automodSpam ? ButtonStyle.Success : ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('automod_toggle_links').setLabel(updated.automodLinks ? 'Link Guard: ON' : 'Link Guard: OFF').setStyle(updated.automodLinks ? ButtonStyle.Success : ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('automod_toggle_profanity').setLabel(updated.automodProfanity ? 'Profanity: ON' : 'Profanity: OFF').setStyle(updated.automodProfanity ? ButtonStyle.Success : ButtonStyle.Secondary)
                );
                return await interaction.update({ components: [controls] }).catch(() => {});
            }
            return await interaction.reply({ content: 'Manage Server permission required to toggle AutoMod.', ephemeral: true }).catch(() => {});
        }

        if (interaction.isButton() && interaction.customId === 'welcome_test_preview') {
            const s = interaction.guildId ? await settingsCache.get(interaction.guildId).catch(() => null) : null;
            const rawMsg = s?.welcomeMessage || 'Welcome to {server}, {user}!';
            const previewText = rawMsg.replace(/\{user\}/g, `<@${interaction.user.id}>`).replace(/\{server\}/g, interaction.guild?.name || 'Community');
            const { replySmart } = require('../utils/commandUX');
            return await replySmart(interaction, {
                tone: 'info',
                header: 'WELCOMER · TEST PREVIEW',
                title: `Welcome to ${interaction.guild?.name || 'Community'}`,
                summary: previewText,
                quoteKey: 'home',
                ephemeral: true
            });
        }

        if (interaction.isButton() && interaction.customId.startsWith('role_toggle_')) {
            const roleId = interaction.customId.replace('role_toggle_', '');
            const member = interaction.member;
            const role = interaction.guild?.roles?.cache?.get(roleId);
            if (!member || !role) {
                return await interaction.reply({ content: 'Role not found in this server.', ephemeral: true }).catch(() => {});
            }
            try {
                if (member.roles.cache.has(roleId)) {
                    await member.roles.remove(role);
                    return await interaction.reply({ content: `Removed <@&${roleId}>.`, ephemeral: true });
                } else {
                    await member.roles.add(role);
                    return await interaction.reply({ content: `Added <@&${roleId}>.`, ephemeral: true });
                }
            } catch (_) {
                return await interaction.reply({ content: 'Could not update role — ensure the Nora role is positioned above target self-assign roles.', ephemeral: true }).catch(() => {});
            }
        }

        if (interaction.isButton() && interaction.customId.startsWith('nora_poll_vote_')) {
            const idx = Number(interaction.customId.replace('nora_poll_vote_', ''));
            if (!client._noraPollVotes) client._noraPollVotes = new Map();
            let tally = client._noraPollVotes.get(interaction.message.id);
            if (!tally) {
                tally = new Map();
                client._noraPollVotes.set(interaction.message.id, tally);
            }
            tally.set(interaction.user.id, idx);
            const counts = [0, 0, 0, 0];
            for (const v of tally.values()) { if (counts[v] !== undefined) counts[v]++; }

            const existingRows = interaction.message.components || [];
            if (existingRows.length > 0 && existingRows[0].components) {
                const updatedBtns = existingRows[0].components.map((btn, i) => {
                    const cleanLbl = String(btn.label || `Option ${i + 1}`).replace(/\s*\(\d+\)$/, '');
                    return ButtonBuilder.from(btn).setLabel(`${cleanLbl} (${counts[i] || 0})`);
                });
                const nextRow = new ActionRowBuilder().addComponents(updatedBtns);
                return await interaction.update({ components: [nextRow] }).catch(() => {});
            }
            return await interaction.reply({ content: 'Vote recorded.', ephemeral: true }).catch(() => {});
        }

        if (interaction.isButton() && interaction.customId.startsWith('nora_embed_post_')) {
            const chId = interaction.customId.replace('nora_embed_post_', '');
            const targetCh = interaction.guild?.channels?.cache?.get(chId);
            if (!targetCh || !interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
                return await interaction.reply({ content: 'Manage Messages permission and valid target channel required.', ephemeral: true }).catch(() => {});
            }
            const emb = interaction.message.embeds?.[0];
            const payload = emb ? { embeds: [emb] } : { components: interaction.message.components?.slice(0, 1) || [] };
            if (interaction.message.content) payload.content = interaction.message.content;
            await targetCh.send(payload).catch(() => {});
            return await interaction.reply({ content: `Published cleanly to <#${targetCh.id}>.`, ephemeral: true }).catch(() => {});
        }

        if (interaction.isButton() && interaction.customId === 'ticket_close_modal_btn') {
            const modal = new ModalBuilder().setCustomId('ticket_close_submit_1').setTitle('Close Support Ticket');
            const input = new TextInputBuilder().setCustomId('close_reason').setLabel('Closing Reason / Summary').setStyle(TextInputStyle.Paragraph).setRequired(true);
            modal.addComponents(new ActionRowBuilder().addComponents(input));
            return await interaction.showModal(modal);
        }

        if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_close_submit_')) {
            const reason = interaction.fields.getTextInputValue('close_reason') || 'Closed via modal';
            const ActiveTicket = require('../database/models/ActiveTicket');
            await ActiveTicket.destroy({ where: { channelId: interaction.channelId } }).catch(() => {});
            await interaction.reply({ content: `Ticket closing in 3 seconds. Reason: **${reason}**` }).catch(() => {});
            setTimeout(() => interaction.channel?.delete().catch(() => {}), 3000);
            return;
        }

        // 📖 Handle One Word Story End Button
        if (interaction.isButton() && interaction.customId.startsWith('onewordstory_end_btn_')) {
            try {
                const oneWordStoryManager = require('../utils/oneWordStoryManager');
                const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

                const targetChannelId = interaction.customId.replace('onewordstory_end_btn_', '');
                const activeGame = await oneWordStoryManager.getActiveGame(targetChannelId);

                if (!activeGame) {
                    return await interaction.reply({
                        content: '⚠️ There is no active One Word Story game running in this channel.',
                        ephemeral: true
                    });
                }

                const isStaff = interaction.member && interaction.member.permissions ? interaction.member.permissions.has(PermissionFlagsBits.ManageGuild) : false;
                const isCreator = activeGame.startedBy === interaction.user.id;

                if (!isStaff && !isCreator) {
                    return await interaction.reply({
                        content: '⚠️ Only server staff (Manage Server) or the user who started the game can end it.',
                        ephemeral: true
                    });
                }

                const result = await oneWordStoryManager.endGame(interaction.guild.id, targetChannelId, true);
                if (!result.success) {
                    return await interaction.reply({
                        content: `⚠️ Error ending game: ${result.error}`,
                        ephemeral: true
                    });
                }

                const topList = result.topContributors.slice(0, 5).map((c, idx) => `${idx + 1}. **${c.username}**: ${c.count} words`).join('\n') || 'None';

                const endEmbed = new EmbedBuilder()
                    .setTitle('📖 One Word Story Completed!')
                    .setDescription(`**Completed Story:**\n>>> ${result.story}`)
                    .setColor('#00b4d8')
                    .addFields(
                        { name: 'Total Words', value: `${result.wordCount}`, inline: true },
                        { name: 'Contributors', value: `${result.contributorsCount}`, inline: true },
                        { name: 'Top Authors', value: topList, inline: false }
                    )
                    .setFooter({ text: `🛑 Force-ended by ${interaction.user.tag} — auto-restart cancelled` })
                    .setTimestamp();

                // Update original start button to disabled state
                try {
                    const disabledRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId(interaction.customId)
                            .setLabel('Story Completed')
                            .setStyle(ButtonStyle.Secondary)
                            .setDisabled(true)
                    );
                    await interaction.message.edit({ components: [disabledRow] }).catch(() => { });
                } catch (e) { }

                return await interaction.reply({ embeds: [endEmbed] });
            } catch (err) {
                console.error('[One Word Story Button Handler Error]:', err);
                return await interaction.reply({
                    content: '⚠️ An error occurred while ending the story game.',
                    ephemeral: true
                }).catch(() => { });
            }
        }

        // Handle Autocomplete Interactions
        if (interaction.isAutocomplete()) {
            const command = client.commands.get(interaction.commandName);
            if (command && typeof command.autocomplete === 'function') {
                try {
                    await command.autocomplete(interaction);
                } catch (e) {
                    console.error('[Autocomplete Error]:', e.message);
                }
            }
            return;
        }

        // Handle standard Commands
        if (!interaction.isChatInputCommand()) return;

        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        // Monkey-patch reply methods immediately so deferral happens in <10ms
        const originalReply = interaction.reply.bind(interaction);
        const originalDeferReply = interaction.deferReply.bind(interaction);
        const originalEditReply = interaction.editReply.bind(interaction);

        const isEphemeralCmd = command.ephemeral === true ||
            ['moderation', 'setup'].includes(command.category) ||
            ['ask', 'mycard', 'setjoinlink', 'poll-end', 'nora-admin', 'apply', 'verify'].includes(interaction.commandName);

        let activeDeferPromise = null;

        interaction.deferReply = async (options = {}) => {
            if (interaction.deferred || interaction.replied) {
                return;
            }
            if (activeDeferPromise) {
                try {
                    await activeDeferPromise;
                } catch (e) { }
            }
            if (!interaction.deferred && !interaction.replied) {
                try {
                    activeDeferPromise = originalDeferReply(options);
                    return await activeDeferPromise;
                } catch (e) { }
            }
        };

        interaction.editReply = async (options) => {
            if (activeDeferPromise) {
                try {
                    await activeDeferPromise;
                } catch (e) { }
            }
            if (interaction.deferred || interaction.replied) {
                return await originalEditReply(options);
            }
            try {
                return await originalReply(options);
            } catch (err) {
                return await originalEditReply(options);
            }
        };

        interaction.reply = async (options) => {
            if (activeDeferPromise) {
                try {
                    await activeDeferPromise;
                } catch (e) { }
            }
            if (interaction.deferred || interaction.replied) {
                return await originalEditReply(options);
            }
            try {
                return await originalReply(options);
            } catch (err) {
                if (err.code === 40060 || err.message?.includes('acknowledged') || interaction.deferred || interaction.replied) {
                    return await originalEditReply(options);
                }
                throw err;
            }
        };

        // ⚡ INSTANT DEFERRAL (<10ms) to beat Discord's 3-second Gateway interaction timeout
        if (!command.showModal && !command.noAutoDefer && !interaction.deferred && !interaction.replied) {
            const { MessageFlags } = require('discord.js');
            activeDeferPromise = originalDeferReply(isEphemeralCmd ? { flags: MessageFlags.Ephemeral } : {}).catch(() => { });
        }

        // 💎 Early Access Command Check
        if (command.earlyAccess || interaction.commandName === 'ask') {
            let userHasPremium = true;
            let guildIsPremium = true;

            if (!userHasPremium && !guildIsPremium) {
                if (interaction.commandName === 'ask') {
                    try {
                        await interaction.deferReply({ ephemeral: true });
                        await interaction.deleteReply();
                    } catch (e) {
                        console.error('Failed to silently fail /ask command:', e);
                    }
                    return;
                }
                return handleError(interaction, 'Early Access Feature', 'This command is currently in **Early Access** and requires a **Nora Premium** subscription.\n\nSupport Nora\'s development and gain access to premium perks by upgrading today!');
            }
        }


        // 🐰 Easter Egg Unstoppable Interceptor (Awards eggs even if blocked globally/locally)
        const { checkAndAwardEgg } = require('../utils/easterEggSystem');
        const eggMap = {
            'leaderboard': 1,
            'ask': 2,
            'help': 3,
            'guess': 4,
            'invite': 5,
            'info': 6,
            'rank': 9
        };

        if (eggMap[interaction.commandName]) {
            checkAndAwardEgg(interaction, eggMap[interaction.commandName]);
        }

        try {
            const GlobalSettings = require('../database/models/GlobalSettings');
            const globalSettings = await GlobalSettings.findByPk(1);
            const disabledCmds = globalSettings ? JSON.parse(globalSettings.disabledCommands || '[]') : [];
            const disabledCats = globalSettings ? JSON.parse(globalSettings.disabledFeatures || '[]') : [];

            if (globalSettings?.maintenanceMode && interaction.commandName.toLowerCase() !== 'owner') {
                return handleError(interaction, 'Platform Maintenance', globalSettings.maintenanceNote || 'Nora is briefly running scheduled maintenance. Commands will resume momentarily.');
            }

            if (disabledCmds.includes(interaction.commandName.toLowerCase())) {
                return handleError(interaction, 'Global Override Active', `The command \`/${interaction.commandName}\` has been globally disabled by the Nora Development Team.`);
            }

            let settings = null;
            if (interaction.guildId) {
                settings = await settingsCache.get(interaction.guildId);
                if (settings && settings.disabledCommands) {
                    let localDisabled = [];
                    try {
                        localDisabled = JSON.parse(settings.disabledCommands || '[]');
                    } catch (e) { }
                    if (localDisabled.includes(interaction.commandName.toLowerCase())) {
                        return handleError(interaction, 'Command Disabled', `The command \`/${interaction.commandName}\` has been disabled on this server by an administrator.`);
                    }
                }

                // Command Permissions Matrix Enforcement (Per-group Role & Channel Allowlists)
                if (settings && settings.commandPermissions && !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) && interaction.guild.ownerId !== interaction.user.id) {
                    try {
                        const matrix = JSON.parse(settings.commandPermissions || '{}');
                        const rule = matrix[interaction.commandName.toLowerCase()];
                        if (rule) {
                            if (Array.isArray(rule.allowedRoles) && rule.allowedRoles.length > 0) {
                                const hasRole = interaction.member?.roles?.cache && rule.allowedRoles.some(rid => interaction.member.roles.cache.has(rid));
                                if (!hasRole) {
                                    return handleError(interaction, 'Command Matrix Restriction', `\`/${interaction.commandName}\` is restricted to designated server roles in Server Manager.`);
                                }
                            }
                            if (Array.isArray(rule.allowedChannels) && rule.allowedChannels.length > 0 && !rule.allowedChannels.includes(interaction.channelId)) {
                                return handleError(interaction, 'Channel Restriction', `Please run \`/${interaction.commandName}\` inside designated channel(s): ${rule.allowedChannels.map(id => `<#${id}>`).join(', ')}.`);
                            }
                        }
                    } catch (_) {}
                }
            }

            // 🛡️ Global Permission Pre-Flight Checks: Identifies exactly *what* is missing
            if (interaction.guildId) {
                // 1. Check if the User lacks permissions defined natively on the command
                const requiredUserPerms = command.data.default_member_permissions;
                if (requiredUserPerms) {
                    const hasUserPerms = interaction.memberPermissions?.has(BigInt(requiredUserPerms));
                    if (!hasUserPerms) {
                        const { PermissionsBitField } = require('discord.js');
                        const missing = new PermissionsBitField(BigInt(requiredUserPerms)).missing(interaction.memberPermissions || new PermissionsBitField());
                        return handleError(interaction, 'Unauthorized Access', `You lack the physical permissions to run this command.\n\n**Missing:** \`${missing.join(', ')}\``);
                    }
                }

                // 2. Dynamic Bot Permissions Engine based on Command Name/Category
                let requiredBotPerms = [];
                const cmdName = interaction.commandName.toLowerCase();

                // Hardcoded intelligent permission tracking
                if (['ban', 'kick', 'mute', 'purge', 'role'].includes(cmdName)) {
                    if (cmdName === 'ban') requiredBotPerms.push(PermissionFlagsBits.BanMembers);
                    if (cmdName === 'kick') requiredBotPerms.push(PermissionFlagsBits.KickMembers);
                    if (cmdName === 'mute') requiredBotPerms.push(PermissionFlagsBits.ModerateMembers);
                    if (cmdName === 'purge') requiredBotPerms.push(PermissionFlagsBits.ManageMessages);
                    if (cmdName === 'role') requiredBotPerms.push(PermissionFlagsBits.ManageRoles);
                }
                if (cmdName === 'setup') {
                    requiredBotPerms.push(PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageChannels);
                }

                if (command.botPermissions) requiredBotPerms.push(...command.botPermissions);

                if (requiredBotPerms.length > 0) {
                    const botPerms = interaction.guild.members.me.permissions;
                    const missing = [];
                    for (const perm of requiredBotPerms) {
                        if (!botPerms.has(perm)) {
                            // Reverse map BitField to String name safely
                            const { PermissionsBitField } = require('discord.js');
                            const missingStr = new PermissionsBitField(perm).toArray()[0] || `${perm}`;
                            missing.push(missingStr);
                        }
                    }

                    if (missing.length > 0) {
                        return handleError(interaction, 'Nora Access Error', `I cannot physically execute this command. Please update my roles to fix my permissions!\n\n**I am missing:** \`${missing.join(', ')}\``);
                    }
                }
            }

            // 🔓 Social Command Whitelist: Bypass category/toggle blocks for social tools
            const socialWhitelist = ['rank', 'leaderboard', 'mycard'];
            const isSocialCmd = socialWhitelist.includes(interaction.commandName.toLowerCase());

            const category = command.category;
            const restrictedCats = ['setup', 'moderation'];
            const restrictedCmds = ['giveaway-start'];

            // 🛡️ Nora System Security (V10.5 Security Matrix) - Layer 1
            const isStaff = interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ||
                interaction.memberPermissions?.has(PermissionFlagsBits.BanMembers) ||
                interaction.memberPermissions?.has(PermissionFlagsBits.KickMembers) ||
                interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers) ||
                interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages);

            // 🔐 HARDENING: Layer 2 Redundant Permission Check (Double-Verify)
            // Even if Discord allowed the command, Nora re-probes the member locally.
            if ((category === 'setup' || category === 'moderation') && !isSocialCmd) {
                const member = interaction.member || (interaction.guild ? (interaction.guild.members.cache.get(interaction.user.id) || await interaction.guild.members.fetch(interaction.user.id).catch(() => null)) : null);
                if (!member) return handleError(interaction, 'Security Violation', 'Could not verify your identity on this server.');

                const hasStaffPerms = member.permissions.has(PermissionFlagsBits.ManageGuild) ||
                    member.permissions.has(PermissionFlagsBits.BanMembers) ||
                    member.permissions.has(PermissionFlagsBits.KickMembers) ||
                    member.permissions.has(PermissionFlagsBits.ModerateMembers) ||
                    member.permissions.has(PermissionFlagsBits.ManageMessages);

                if (!hasStaffPerms) {
                    console.warn(`[System Security] BLOCKED unauthorized execution attempt for /${interaction.commandName} by ${interaction.user.tag} (${interaction.user.id})`);
                    return handleError(interaction, 'System Security Blocked', 'Identity check failed. You do not have the physical permissions required to trigger this system.');
                }
            }

            // Special Category: Setup & Configure is strictly for Server Management (Admins)
            if (category === 'setup' && !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
                return handleError(interaction, 'Admin Required', 'Configuration access requires the physical **Manage Server** permission to prevent accidental mis-calibration.');
            }

            // General Staff Firewall (Moderation + Specific Cmds)
            if ((category === 'moderation' || restrictedCmds.includes(interaction.commandName)) && !isStaff) {
                return handleError(interaction, 'Unauthorized Access', 'This system is physically locked to **Staff Members**. The event has been logged.');
            }

            if (disabledCats.includes(category)) {
                return handleError(interaction, 'Global Blackout', `The entire **${category}** module has been taken offline globally by the Nora Development Team.`);
            }

            if (settings && !isSocialCmd) {
                if (category === 'moderation' && !settings.moderationEnabled) {
                    return handleError(interaction, 'Feature Disabled', 'Moderation features are currently disabled on this server. An administrator can enable them using `/setup dashboard`.');
                }
                if (category === 'leveling' && !settings.levelingEnabled) {
                    return handleError(interaction, 'Feature Disabled', 'Leveling features are currently disabled on this server. An administrator can enable them using `/setup dashboard`.');
                }
                if (category === 'fun' && !settings.funEnabled) {
                    return handleError(interaction, 'Feature Disabled', 'Fun and minigame features are currently disabled on this server. An administrator can enable them using `/setup dashboard`.');
                }
                if (category === 'utility' && !settings.utilityEnabled) {
                    return handleError(interaction, 'Feature Disabled', 'Utility features are currently disabled on this server. An administrator can enable them using `/setup dashboard`.');
                }
            }

            // [System Command] V10.0 tracking
            let argsStr = '';
            if (interaction.options && interaction.options.data) {
                const mapOptions = (opts) => opts.map(o => {
                    if (o.options) return `${o.name}: { ${mapOptions(o.options)} }`;
                    return `${o.name}: ${o.value}`;
                }).join(', ');
                argsStr = mapOptions(interaction.options.data);
            }
            console.log(`[System Command] ${interaction.user.tag} used /${interaction.commandName} ${argsStr ? `[${argsStr}]` : ''} in ${interaction.guild ? interaction.guild.name : 'Direct Messages'}`);
            if (interaction.guild) {
                const logger = require('../utils/logger');
                logger.logDashboardOrCommandAction(
                    interaction.guild,
                    'Command Used',
                    [
                        { name: 'Command', value: `\`/${interaction.commandName}\``, inline: true },
                        { name: 'User', value: `<@${interaction.user.id}> (${interaction.user.id})`, inline: true },
                        { name: 'Channel', value: `<#${interaction.channelId}>`, inline: true },
                        { name: 'Arguments', value: argsStr ? `\`\`\`${argsStr}\`\`\`` : '*None*' }
                    ],
                    0x57acf2
                ).catch(() => null);
            }

            const activeCmdLang = await interaction._getNoraLanguage();
            // 🚀 Components V2 Auto-Upgrade + Full Bot Response Localization (runs BEFORE V2 container formatting so embed fields/titles match verbatim)
            if (settings?.embedsVersion !== 'v1') {
                const { buildEmbedV2Container } = require('../utils/embeds');
                const wrapPayload = (payload) => {
                    if (!payload || typeof payload !== 'object' || payload.isComponentsV2Converted) return payload;
                    const liveLang = interaction._forcedNoraLang || activeCmdLang;
                    const locPayload = (liveLang && liveLang !== 'en') ? I18n.localizePayload(payload, liveLang) : payload;
                    if (locPayload.embeds && Array.isArray(locPayload.embeds) && locPayload.embeds.length > 0) {
                        try {
                            const v2 = buildEmbedV2Container(locPayload.embeds[0], locPayload.components || [], locPayload.content || '');
                            const result = {
                                ...locPayload,
                                isComponentsV2Converted: true,
                                content: undefined,
                                components: v2.components,
                                flags: (locPayload.flags || 0) | 32768
                            };
                            delete result.embeds;
                            return result;
                        } catch (e) {
                            return locPayload;
                        }
                    }
                    // Upgrade legacy plain-text command replies into structured Components V2 Containers
                    if (
                        typeof locPayload.content === 'string' &&
                        locPayload.content.trim().length > 0 &&
                        (!locPayload.components || locPayload.components.length === 0) &&
                        (!locPayload.files || locPayload.files.length === 0) &&
                        !((locPayload.flags || 0) & 32768)
                    ) {
                        try {
                            const txt = locPayload.content.trim();
                            const isErr = /^[❌🚨⛔⚠️]|\b(error|failed|denied|missing|invalid)\b/i.test(txt);
                            const isOk = /^[✅🎉✨🟢]|\b(success|completed|enabled|saved|cleared)\b/i.test(txt);
                            const color = isErr ? 0xFB7185 : (isOk ? 0x34D399 : 0x38BDF8);
                            const v2 = buildEmbedV2Container({
                                color,
                                title: isErr ? 'Action Needs Attention' : (isOk ? 'Done' : 'Nora Update'),
                                description: txt,
                                footer: { text: 'Nora 5.0 • Built to feel like home, wherever your community gathers' }
                            });
                            return {
                                ...locPayload,
                                isComponentsV2Converted: true,
                                content: undefined,
                                components: v2.components,
                                flags: (locPayload.flags || 0) | 32768
                            };
                        } catch (_) {
                            return locPayload;
                        }
                    }
                    return locPayload;
                };

                const origReply = interaction.reply;
                if (typeof origReply === 'function') {
                    interaction.reply = async function (options) {
                        const v2Options = wrapPayload(options);
                        try {
                            return await origReply.call(this, v2Options);
                        } catch (err) {
                            return await origReply.call(this, options);
                        }
                    };
                }

                const origEditReply = interaction.editReply;
                if (typeof origEditReply === 'function') {
                    interaction.editReply = async function (options) {
                        const v2Options = wrapPayload(options);
                        try {
                            return await origEditReply.call(this, v2Options);
                        } catch (err) {
                            return await origEditReply.call(this, options);
                        }
                    };
                }

                const origFollowUp = interaction.followUp;
                if (typeof origFollowUp === 'function') {
                    interaction.followUp = async function (options) {
                        const v2Options = wrapPayload(options);
                        try {
                            return await origFollowUp.call(this, v2Options);
                        } catch (err) {
                            return await origFollowUp.call(this, options);
                        }
                    };
                }

                const origUpdate = interaction.update;
                if (typeof origUpdate === 'function') {
                    interaction.update = async function (options) {
                        const v2Options = wrapPayload(options);
                        try {
                            return await origUpdate.call(this, v2Options);
                        } catch (err) {
                            return await origUpdate.call(this, options);
                        }
                    };
                }
            }

            // Dynamically reload command module from disk to ensure latest version is always executed
            let activeCommand = command;
            try {
                let cmdPath = command.filePath;
                if (!cmdPath) {
                    const candidate = path.join(__dirname, '..', 'commands', command.category || '', `${interaction.commandName}.js`);
                    if (fs.existsSync(candidate)) cmdPath = candidate;
                }
                if (cmdPath && fs.existsSync(cmdPath)) {
                    delete require.cache[require.resolve(cmdPath)];
                    activeCommand = require(cmdPath);
                    activeCommand.filePath = cmdPath;
                }
            } catch (_) { }

            try {
                await activeCommand.execute(interaction, settings);
            } catch (error) {
                if (error.code === 'UND_ERR_SOCKET' || error.message?.includes('other side closed') || error.code === 'ECONNRESET') {
                    console.warn('[System Network] Retrying command execution after socket reset...');
                    try {
                        await activeCommand.execute(interaction, settings);
                        return;
                    } catch (retryErr) {
                        error = retryErr;
                    }
                }
                const logger = require('../utils/logger');
                await logger.logCommandError(interaction, error);

        // Fallback for native Discord 50013 API faults mid-execution
        const { replySmart } = require('../utils/commandUX');
        if (error.code === 50013 || (error.message && error.message.includes('Missing Permissions'))) {
            try {
                await replySmart(interaction, {
                    tone: 'warning',
                    header: 'Role & Permission Check',
                    title: 'Action Needs Higher Role or Permission',
                    summary: 'Discord blocked this action because Nora lacks the required permission in this channel or her highest role sits below the target.',
                    nextSteps: 'In **Server Settings -> Roles**, drag **Nora** above target roles and confirm the needed permission.',
                    ephemeral: true
                });
            } catch (_) { }
            return;
        }

        try {
            await replySmart(interaction, {
                tone: 'error',
                header: 'Command Recovery',
                title: 'Could Not Complete Action',
                summary: `Something went wrong while running \`/${interaction.commandName}\`. Zero data was harmed and the studio log recorded this diagnostic.`,
                details: [`Detail: \`${String(error.message || error).slice(0, 120)}\``],
                ephemeral: true
            });
        } catch (_) { }
            }
        } catch (error) {
            console.error('[System Fatal] Interaction Engine Fault:', error);
        }
    },
};
