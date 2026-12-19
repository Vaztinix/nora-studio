const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { handleError, handleSuccess, buildEmbedV2Container } = require('../../utils/embeds');
const { SIGNATURE_QUOTES } = require('../../utils/commandUX');

module.exports = {
    category: 'moderation',
    data: new SlashCommandBuilder()
        .setName('announce')
        .setDescription('Create a formatted announcement embed in a designated channel.')
        .addChannelOption(option => 
            option.setName('channel')
                .setDescription('The channel to post the announcement to')
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                .setRequired(true))
        .addStringOption(option => 
            option.setName('title')
                .setDescription('The announcement headline')
                .setRequired(true))
        .addStringOption(option => 
            option.setName('message')
                .setDescription('The announcement text. Supports standard Markdown and \\n for newlines.')
                .setRequired(true))
        .addRoleOption(option => 
            option.setName('ping')
                .setDescription('Role to mention with the announcement')
                .setRequired(false))
        .addStringOption(option => 
            option.setName('color')
                .setDescription('Hex color code (e.g. #5865F2, #57F287, #ED4245)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('image')
                .setDescription('Direct image URL to display at the bottom')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('thumbnail')
                .setDescription('Direct image URL for thumbnail')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setDMPermission(false),

    async execute(interaction) {
        const targetChannel = interaction.options.getChannel('channel');
        const title = interaction.options.getString('title');
        const message = interaction.options.getString('message').replace(/\\n/g, '\n');
        const pingRole = interaction.options.getRole('ping');
        const imageUrl = interaction.options.getString('image');
        const thumbnailUrl = interaction.options.getString('thumbnail');
        let colorHex = interaction.options.getString('color') || '#5865F2';

        if (!colorHex.startsWith('#')) {
            colorHex = '#' + colorHex;
        }

        const hexRegex = /^#([0-9A-F]{3}){1,2}$/i;
        if (!hexRegex.test(colorHex)) {
            colorHex = '#5865F2';
        }

        const parsedColor = parseInt(colorHex.replace('#', ''), 16) || 0x2DD4BF;
        const v2Post = buildEmbedV2Container({
            color: parsedColor,
            title,
            description: message,
            thumbnail: (thumbnailUrl && /^https?:\/\//i.test(thumbnailUrl)) ? thumbnailUrl : null,
            image: (imageUrl && /^https?:\/\//i.test(imageUrl)) ? imageUrl : null,
            footer: { text: `${interaction.guild.name} • Announcement by ${interaction.user.tag}` }
        }, [], pingRole ? `<@&${pingRole.id}>` : '');

        try {
            const sentMsg = await targetChannel.send({ components: v2Post.components, flags: v2Post.flags });
            return handleSuccess(
                interaction,
                'Announcement Published',
                `Posted to <#${targetChannel.id}> cleanly. [Jump to Message](${sentMsg.url})\n*"${SIGNATURE_QUOTES.home}"*`
            );
        } catch (error) {
            console.error('[Announce Command] Failed to post message:', error);
            return handleError(
                interaction, 
                'Permission Error', 
                'I do not have the required permissions to send embeds or messages in that channel.'
            );
        }
    },
};
