const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { handleError, handleSuccess } = require('../../utils/embeds');
const Autoresponder = require('../../database/models/Autoresponder');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('autoresponder')
        .setDescription('Configure autoresponder triggers.')
        .addSubcommand(sub =>
            sub.setName('add')
                .setDescription('Add a new autoresponder trigger.')
                .addStringOption(opt => opt.setName('trigger').setDescription('Word or phrase that triggers the bot').setRequired(true))
                .addStringOption(opt => opt.setName('response').setDescription('What the bot replies with').setRequired(true))
                .addStringOption(opt =>
                    opt.setName('match_type')
                        .setDescription('How the trigger should match (default: contains)')
                        .addChoices(
                            { name: 'Contains', value: 'contains' },
                            { name: 'Exact Match', value: 'exact' },
                            { name: 'Starts With', value: 'startsWith' }
                        )
                        .setRequired(false)
                )
                .addBooleanOption(opt => opt.setName('as_embed').setDescription('Respond using a styled embed message instead of plain text').setRequired(false))
                .addRoleOption(opt => opt.setName('ignored_role').setDescription('Users with this role will never trigger this autoresponder').setRequired(false))
                .addRoleOption(opt => opt.setName('allowed_role').setDescription('Only users with this role will trigger this autoresponder').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('remove')
                .setDescription('Remove an existing autoresponder trigger.')
                .addStringOption(opt => opt.setName('trigger').setDescription('The trigger to delete').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('list')
                .setDescription('List all autoresponders configured for this server.')
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

        if (subcommand === 'add') {
            const trigger = String(interaction.options.getString('trigger') || '').trim();
            const response = interaction.options.getString('response');
            const matchType = interaction.options.getString('match_type') || 'contains';
            const asEmbed = interaction.options.getBoolean('as_embed') || false;
            const ignoredRole = interaction.options.getRole('ignored_role');
            const allowedRole = interaction.options.getRole('allowed_role');

            const ignoredRoles = ignoredRole ? JSON.stringify([ignoredRole.id]) : '[]';
            const allowedRoles = allowedRole ? JSON.stringify([allowedRole.id]) : '[]';

            const { isPremium, getBenefits, getLocalizedStudioProPricing } = require('../../utils/premiumManager');
            const langSource = typeof interaction._getNoraLanguage === 'function' ? interaction._getNoraLanguage() : interaction.noraLang;
            const activeLang = (await Promise.resolve(langSource)) || interaction.locale || 'en-US';
            const premium = Boolean(isPremium(interaction));
            const benefits = getBenefits(premium, activeLang);
            const proPricing = getLocalizedStudioProPricing(activeLang);

            // 1. Role Filter check for Free tier
            if (!premium && (ignoredRole || allowedRole)) {
                return await handleError(
                    interaction,
                    'Studio Pro Exclusive',
                    `🛡️ **Granular Role Ignored/Allowed Filters** are exclusive to **Studio Pro (${proPricing.short})**.\nUpgrade in the Discord App Store to unlock role filters and 200 trigger slots!`
                );
            }

            // 2. Regex Match Type check for Free tier
            if (matchType === 'regex' && !premium) {
                return await handleError(
                    interaction,
                    'Studio Pro Exclusive',
                    `⚡ **Regular Expression (Regex) Matching** is exclusive to **Studio Pro (${proPricing.short})**.\nUpgrade in the Discord App Store to unlock advanced regex pattern matching!`
                );
            }

            try {
                const existingRecord = await Autoresponder.findOne({ where: { guildId, trigger } });
                const currentCount = await Autoresponder.count({ where: { guildId } });

                if (!existingRecord && currentCount >= benefits.autoresponderLimit) {
                    return await handleError(
                        interaction,
                        'Autoresponder Limit Reached',
                        `This server has reached its cap of **${benefits.autoresponderLimit}** autoresponder triggers.\n\n${!premium ? `🚀 **Upgrade to Studio Pro (${proPricing.short})** in the Discord App Store to expand your limit to **200 triggers**, unlock regex matching, and role filters!` : ''}`
                    );
                }

                const [record, created] = await Autoresponder.findOrCreate({
                    where: { guildId, trigger },
                    defaults: { response, matchType, isEmbed: asEmbed, ignoredRoles, allowedRoles }
                });

                if (!created) {
                    await record.update({ response, matchType, isEmbed: asEmbed, ignoredRoles, allowedRoles });
                }

                let roleInfo = '';
                if (ignoredRole) roleInfo += `\n- **Ignored Role**: <@&${ignoredRole.id}>`;
                if (allowedRole) roleInfo += `\n- **Required Role**: <@&${allowedRole.id}>`;

                return await handleSuccess(
                    interaction,
                    'Autoresponder Configured',
                    `Successfully configured trigger!\n- **Trigger**: \`${trigger}\`\n- **Match Type**: \`${matchType}\`\n- **Embed Response**: \`${asEmbed ? 'Yes' : 'No'}\`\n- **Response**: ${response}${roleInfo}\n\n*Server Autoresponders: ${currentCount + (created ? 1 : 0)} / ${benefits.autoresponderLimit} slots used.*`
                );
            } catch (error) {
                console.error('[Autoresponder Add Command Error]:', error);
                return await handleError(interaction, 'System Error', 'Failed to configure autoresponder.');
            }
        }

        if (subcommand === 'remove') {
            const trigger = interaction.options.getString('trigger').trim();
            await interaction.deferReply({ ephemeral: true });

            try {
                const count = await Autoresponder.destroy({
                    where: { guildId, trigger }
                });

                if (count === 0) {
                    return await handleError(interaction, 'Not Found', `No autoresponder found with trigger \`${trigger}\`.`);
                }

                return await handleSuccess(
                    interaction,
                    'Autoresponder Removed',
                    `Successfully deleted autoresponder for trigger \`${trigger}\`.`
                );
            } catch (error) {
                console.error('[Autoresponder Remove Command Error]:', error);
                return await handleError(interaction, 'System Error', 'Failed to remove autoresponder.');
            }
        }

        if (subcommand === 'list') {
            await interaction.deferReply({ ephemeral: true });

            try {
                const list = await Autoresponder.findAll({ where: { guildId } });
                if (list.length === 0) {
                    const embed = new EmbedBuilder()
                        .setTitle('🤖 Server Autoresponders')
                        .setDescription('No autoresponders configured for this server. Use `/autoresponder add` to create one!')
                        .setColor('#4F46E5');
                    return await interaction.editReply({ embeds: [embed] });
                }

                const embed = new EmbedBuilder()
                    .setTitle('🤖 Server Autoresponders')
                    .setColor('#4F46E5')
                    .setDescription(
                        list.map((r, i) => {
                            let roleDetails = '';
                            if (r.ignoredRoles && r.ignoredRoles !== '[]') {
                                try {
                                    const ids = JSON.parse(r.ignoredRoles);
                                    if (ids.length > 0) roleDetails += ` (Ignored: ${ids.map(id => `<@&${id}>`).join(', ')})`;
                                } catch (e) { }
                            }
                            if (r.allowedRoles && r.allowedRoles !== '[]') {
                                try {
                                    const ids = JSON.parse(r.allowedRoles);
                                    if (ids.length > 0) roleDetails += ` (Required: ${ids.map(id => `<@&${id}>`).join(', ')})`;
                                } catch (e) { }
                            }
                            return `**${i + 1}.** Trigger: \`${r.trigger}\` (Match: \`${r.matchType}\`, Embed: \`${r.isEmbed ? 'Yes' : 'No'}\`)${roleDetails}\n   Response: ${r.response.length > 100 ? r.response.slice(0, 97) + '...' : r.response}`;
                        }).join('\n\n')
                    );

                return await interaction.editReply({ embeds: [embed] });
            } catch (error) {
                console.error('[Autoresponder List Command Error]:', error);
                return await handleError(interaction, 'System Error', 'Failed to fetch autoresponder list.');
            }
        }
    }
};
