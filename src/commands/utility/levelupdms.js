const { SlashCommandBuilder } = require('discord.js');
const UserPrefs = require('../../database/models/UserPrefs');
const { replySmart } = require('../../utils/commandUX');

module.exports = {
    category: 'utility',
    data: new SlashCommandBuilder()
        .setName('levelupdms')
        .setDescription('Toggle receiving direct message notifications whenever you level up.')
        .addBooleanOption(option => 
            option.setName('enabled')
                .setDescription('Whether you want to receive level-up DMs (True = On, False = Off)')
                .setRequired(true))
        .setContexts(0, 1, 2)
        .setIntegrationTypes(0, 1)
        .setDMPermission(true),

    async execute(interaction) {
        const enabled = interaction.options.getBoolean('enabled');
        const [prefs] = await UserPrefs.findOrCreate({ where: { userId: interaction.user.id } });
        
        prefs.dmNotificationsEnabled = enabled;
        prefs.dmNotifLevels = enabled;
        await prefs.save();

        return replySmart(interaction, {
            tone: enabled ? 'success' : 'info',
            header: 'Notification Preference',
            title: `Level-Up Direct Messages: ${enabled ? 'Enabled' : 'Paused'}`,
            summary: enabled
                ? 'You will receive warm private DMs whenever you level up or unlock new role rewards.'
                : 'Level-up DMs are paused. Server announcements continue as configured.',
            nextSteps: 'Run `/levelupdms` anytime to adjust this preference.',
            quoteKey: 'home',
            ephemeral: true
        });
    }
};
