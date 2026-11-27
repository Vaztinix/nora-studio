const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const PlayerTrade = sequelize.define('PlayerTrade', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    initiatorId: {
        type: DataTypes.STRING,
        allowNull: false
    },
    initiatorUsername: {
        type: DataTypes.STRING,
        allowNull: true
    },
    initiatorAvatar: {
        type: DataTypes.STRING,
        allowNull: true
    },
    recipientId: {
        type: DataTypes.STRING,
        allowNull: false
    },
    recipientUsername: {
        type: DataTypes.STRING,
        allowNull: true
    },
    recipientAvatar: {
        type: DataTypes.STRING,
        allowNull: true
    },
    // JSON arrays of snapshot descriptors: [{ id, name, itemType, quantity, metadata }]
    initiatorItems: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    recipientItems: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    // JSON arrays of title descriptors: [{ id, label, category }]
    initiatorTitles: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    recipientTitles: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    note: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    status: {
        type: DataTypes.STRING,
        defaultValue: 'PENDING' // PENDING, ACCEPTED, DECLINED, CANCELLED
    },
    notificationId: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    dmChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    dmMessageId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    resolvedByUserId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    resolvedAt: {
        type: DataTypes.DATE,
        allowNull: true
    }
});

module.exports = PlayerTrade;
