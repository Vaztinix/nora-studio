const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const Reminder = sequelize.define('Reminder', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    userId: {
        type: DataTypes.STRING,
        allowNull: false
    },
    message: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    triggerTime: {
        type: DataTypes.BIGINT,
        allowNull: false
    },
    isTriggered: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    taskType: {
        type: DataTypes.STRING,
        defaultValue: 'reminder'
    },
    guildId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    actionType: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    actionPayload: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    }
});

module.exports = Reminder;
