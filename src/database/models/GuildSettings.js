const { DataTypes } = require('sequelize');
const sequelize = require('../db');
const { encrypt, decrypt } = require('../../utils/security');

const GuildSettings = sequelize.define('GuildSettings', {
    guildId: {
        type: DataTypes.STRING,
        primaryKey: true
    },
    levelingEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    levelingAiEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    welcomerEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    welcomeChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    welcomeRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    welcomeMessage: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    welcomeDmEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    welcomeType: {
        type: DataTypes.STRING,
        defaultValue: 'image' // 'image' (Liquid Glass Card), 'embed' (Discord Embed), 'text' (Normal Message)
    },
    welcomeCardAccentColor: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    welcomeCardBgUrl: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    serverCardShape: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'rounded-rect'
    },
    // ---- Goodbye / Member Leave Announcement System ----
    goodbyeEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    goodbyeChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    goodbyeMessage: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    goodbyeUseEmbed: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    goodbyeType: {
        type: DataTypes.STRING,
        defaultValue: 'image' // 'image' (Liquid Glass Card), 'embed' (Discord Embed), 'text' (Normal Message)
    },
    goodbyeCardAccentColor: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    goodbyeCardBgUrl: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    goodbyeDmEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    moderationEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    funEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    utilityEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    aiPreference: {
        type: DataTypes.STRING,
        defaultValue: 'LOCAL' // Default to our new Local Nora V10 Engine
    },
    levelUpNotificationsEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    levelUpChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    spamDetectionEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    spamThreshold: {
        type: DataTypes.INTEGER,
        defaultValue: 5 // messages per 5 seconds
    },
    countingChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    countingTopCounterRoleId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    countingFailRoleId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    countingFailThreshold: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },
    roleRewards: {
        type: DataTypes.TEXT, // JSON-formatted string: { "level": "roleId" }
        allowNull: true,
        defaultValue: '{}'
    },
    roleRewardsStack: {
        type: DataTypes.BOOLEAN,
        defaultValue: true // true = keep previous milestone roles; false = remove previous milestone role
    },
    levelingCooldownSec: {
        type: DataTypes.INTEGER,
        defaultValue: 60
    },
    levelingXpRate: {
        type: DataTypes.FLOAT,
        defaultValue: 1.0
    },
    levelingIgnoredChannels: {
        type: DataTypes.TEXT, // JSON array of channel IDs
        defaultValue: '[]'
    },
    levelingIgnoredRoles: {
        type: DataTypes.TEXT, // JSON array of role IDs
        defaultValue: '[]'
    },
    levelingChannelMultipliers: {
        type: DataTypes.TEXT, // JSON object mapping channelId -> multiplier
        defaultValue: '{}'
    },
    levelingRoleMultipliers: {
        type: DataTypes.TEXT, // JSON object mapping roleId -> multiplier
        defaultValue: '{}'
    },
    levelingNotifyDestination: {
        type: DataTypes.STRING,
        defaultValue: 'current' // 'current', 'channel', 'dm', 'disabled'
    },
    // ---- Dynamic Logging Framework ----
    loggingChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    loggingChannels: {
        type: DataTypes.JSON,
        defaultValue: {}
    },
    selectedLogCategory: {
        type: DataTypes.STRING,
        defaultValue: 'default'
    },
    logMessageEdits: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logMessageDeletes: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logMemberLeaves: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logMemberJoins: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logAutomod: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logCommands: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logCommandUsage: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logRoleEvents: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logMemberBoosts: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logChannelCreates: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logChannelEdits: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logChannelDeletes: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logVoiceJoins: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logVoiceLeaves: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logVoiceMoves: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logMessagePurges: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    loggingIgnoredChannels: {
        type: DataTypes.TEXT, // JSON array of channel IDs to ignore for logging
        defaultValue: '[]'
    },
    logDashboardActions: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    isPremium: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    isManualPremium: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    spamInterval: {
        type: DataTypes.INTEGER,
        defaultValue: 5000 // default 5 seconds in ms
    },
    antiRaidEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    antiRaidThreshold: {
        type: DataTypes.INTEGER,
        defaultValue: 10 // 10 joins
    },
    antiRaidWindow: {
        type: DataTypes.INTEGER,
        defaultValue: 10000 // 10 seconds
    },
    antiRaidAction: {
        type: DataTypes.STRING,
        defaultValue: 'notify' // notify, lockdown, kick_new
    },
    lockdownMode: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    voteLogChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    promoterRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    promoterCustomStatus: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'vaztinix.dev'
    },
    promoterMatchMode: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'contains' // contains, exact
    },
    promoterCaseFilter: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'mixed' // mixed, caps, lowercase, exact
    },
    promoterNotifyOptIn: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
    },
    promoterNotifyOptOut: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
    },
    ageVerifiedRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    ticketCategoryId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    ticketChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    ticketSupportRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    ticketFormInputs: {
        type: DataTypes.TEXT, // Stored as a JSON string array of input definitions
        allowNull: true
    },
    ticketPanelTitle: {
        type: DataTypes.STRING,
        allowNull: true
    },
    ticketPanelDesc: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    ticketAutoArchive: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    ticketLastNumber: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    // ---- AutoMod Integration ----
    automodProfanity: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodSexual: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodSlurs: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodSpam: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodMentions: {
        type: DataTypes.INTEGER,
        defaultValue: 0 // 0 = disabled
    },
    automodScam: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodHardcore: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodImmuneRoles: {
        type: DataTypes.TEXT, // JSON array of role IDs
        defaultValue: '[]'
    },
    automodImmuneChannels: {
        type: DataTypes.TEXT, // JSON array of channel IDs
        defaultValue: '[]'
    },
    moderationImmuneChannels: {
        type: DataTypes.TEXT, // JSON array of channel IDs exempt from moderation filters
        defaultValue: '[]'
    },
    threatShieldImmuneChannels: {
        type: DataTypes.TEXT, // JSON array of channel IDs exempt from Threat Shield / Anti-Spam
        defaultValue: '[]'
    },
    automodInvites: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodLinks: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodCaps: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodZalgo: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodSelfPromo: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    automodHateSpeech: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    allowedInvites: {
        type: DataTypes.TEXT, // JSON array of allowed invite codes or vanity codes
        defaultValue: '[]'
    },
    quarantineRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    // ---- Wick-Style Anti-Nuke Staff Quarantine ----
    staffQuarantineEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    staffQuarantineRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    staffQuarantineMaxChannels: {
        type: DataTypes.INTEGER,
        defaultValue: 2
    },
    staffQuarantineMaxRoles: {
        type: DataTypes.INTEGER,
        defaultValue: 2
    },
    staffQuarantineMaxBans: {
        type: DataTypes.INTEGER,
        defaultValue: 4
    },
    staffQuarantineMaxKicks: {
        type: DataTypes.INTEGER,
        defaultValue: 4
    },
    staffQuarantineTrustedRoles: {
        type: DataTypes.TEXT, // JSON array of role IDs
        defaultValue: '[]'
    },
    modLogChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    sendModDms: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    warnEscalationRules: {
        type: DataTypes.TEXT, // JSON object string mapping warning count to action e.g. {"3":"timeout_1h","5":"kick","7":"ban"}
        defaultValue: '{"3":"timeout_1h","5":"kick","7":"ban"}'
    },
    // ---- Adaptive Slowmode System ----
    adaptiveSlowmodeEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    adaptiveSlowmodeChannels: {
        type: DataTypes.TEXT, // JSON array of channel IDs (empty = all text channels)
        defaultValue: '[]'
    },
    adaptiveSlowmodeIgnoredRoles: {
        type: DataTypes.TEXT, // JSON array of role IDs
        defaultValue: '[]'
    },
    adaptiveSlowmodeInactiveSec: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    adaptiveSlowmodeSmallSec: {
        type: DataTypes.INTEGER,
        defaultValue: 3
    },
    adaptiveSlowmodeLargeSec: {
        type: DataTypes.INTEGER,
        defaultValue: 6 // 5-10 seconds during large activity
    },
    adaptiveSlowmodeSurgeSec: {
        type: DataTypes.INTEGER,
        defaultValue: 10 // surge raid speed
    },
    adaptiveSlowmodeSmallThreshold: {
        type: DataTypes.INTEGER,
        defaultValue: 3 // messages per 10s to trigger small tier
    },
    adaptiveSlowmodeLargeThreshold: {
        type: DataTypes.INTEGER,
        defaultValue: 7 // messages per 10s to trigger large tier
    },
    adaptiveSlowmodeSurgeThreshold: {
        type: DataTypes.INTEGER,
        defaultValue: 13 // messages per 10s to trigger surge tier
    },
    adaptiveSlowmodeDecaySec: {
        type: DataTypes.INTEGER,
        defaultValue: 20 // seconds of inactivity before returning down to 0
    },
    adaptiveSlowmodeNotify: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    adaptiveSlowmodeModLog: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    adaptiveSlowmodeAiEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    // ---- Nora AI Intelligence & Studio Settings ----
    noraAiEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    aiAutoRespondChannelId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    aiEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    aiChannelId: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    aiIgnoredRoles: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    aiCommandExecutionEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    aiPersonality: {
        type: DataTypes.TEXT,
        defaultValue: 'dynamic'
    },
    aiNsfwFilterAction: {
        type: DataTypes.TEXT,
        defaultValue: 'delete_mute'
    },
    aiNsfwMuteDurationMinutes: {
        type: DataTypes.INTEGER,
        defaultValue: 15
    },
    aiSelfHarmIntervention: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    aiAutoRespondEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    aiExcludedChannels: {
        type: DataTypes.TEXT,
        defaultValue: ''
    },
    aiAllowedChannels: {
        type: DataTypes.TEXT,
        defaultValue: ''
    },
    aiDedicatedChannels: {
        type: DataTypes.TEXT,
        defaultValue: ''
    },
    aiSystemPrompt: {
        type: DataTypes.TEXT,
        defaultValue: ''
    },
    aiPromptTemplate: {
        type: DataTypes.STRING,
        defaultValue: 'classic'
    },
    aiMemoryEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    aiRoleViewingEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    aiNameViewingEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    aiImageGenerationEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    aiModel: {
        type: DataTypes.STRING,
        defaultValue: 'gemini-3.5-flash-lite'
    },
    aiCreditsRemaining: {
        type: DataTypes.INTEGER,
        defaultValue: 1000
    },
    aiCreditsUsed: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    aiDailyCreditLimit: {
        type: DataTypes.INTEGER,
        defaultValue: 1000
    },
    aiRateLimitPerMinute: {
        type: DataTypes.INTEGER,
        defaultValue: 6
    },
    aiLastCreditReset: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    },
    managedBotId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    managedBotToken: {
        type: DataTypes.TEXT, // AES-256-GCM encrypted
        allowNull: true,
        get() {
            const raw = this.getDataValue('managedBotToken');
            return raw ? decrypt(raw) : raw;
        },
        set(value) {
            this.setDataValue('managedBotToken', value ? encrypt(value) : value);
        }
    },
    // ---- Warning System ----
    warningThreshold: {
        type: DataTypes.INTEGER,
        defaultValue: 3
    },
    warningAction: {
        type: DataTypes.STRING,
        defaultValue: 'none' // none, kick, ban, timeout
    },
    antiSpamMuteDuration: {
        type: DataTypes.INTEGER,
        defaultValue: 60000 // 1 minute in ms
    },
    // ---- Advanced Security ----
    minAccountAge: {
        type: DataTypes.INTEGER,
        defaultValue: 0 // 0 = disabled (in days)
    },
    minAccountAgeAction: {
        type: DataTypes.STRING,
        defaultValue: 'kick' // kick, ban_7, ban_28, ban_90, ban_perm
    },
    requirePFP: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    nicknameRaidFilter: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    // ---- Verification ----
    verifyChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    verifyRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    unverifiedRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    removeUnverifiedRoleOnVerify: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    verificationType: {
        type: DataTypes.STRING,
        defaultValue: 'captcha' // 'button', 'captcha', 'reaction', 'roblox'
    },
    verifyMessageId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    verifyEmoji: {
        type: DataTypes.STRING,
        defaultValue: '✅'
    },
    verifyEmbedTitle: {
        type: DataTypes.STRING,
        defaultValue: 'Server Verification Required'
    },
    verifyEmbedDesc: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: 'Welcome! To gain full access to the server, please verify that you are human by clicking the button below.'
    },
    verifyEmbedColor: {
        type: DataTypes.STRING,
        defaultValue: '#5865F2'
    },
    verifyBtnLabel: {
        type: DataTypes.STRING,
        defaultValue: 'Verify Account'
    },
    verifyBtnEmoji: {
        type: DataTypes.STRING,
        defaultValue: '🔒'
    },
    verifyInsiteShowHelpBtn: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    verifyInsiteHelpLabel: {
        type: DataTypes.STRING,
        defaultValue: 'Why In-Site?'
    },
    verifyInsiteHelpEmoji: {
        type: DataTypes.STRING,
        defaultValue: '❓'
    },
    verifyInsiteHelpDesc: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    insiteVerificationEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    verificationLogChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    verificationSecurityCheck: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    verifyCheckOnlineThreats: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    verifyCheckBanEvasion: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    verifyActionOnFlagged: {
        type: DataTypes.STRING,
        defaultValue: 'deny' // 'deny', 'kick', 'ban'
    },
    // ---- Dynamic Logging Framework Extensions ----
    logChannelCreates: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logChannelEdits: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logChannelDeletes: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logVoiceJoins: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logVoiceLeaves: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logVoiceMoves: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logMemberBoosts: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    logJoinMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    logLeaveMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    logBoostMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    // ---- Voice XP Configuration ----
    voiceXpRate: {
        type: DataTypes.INTEGER,
        defaultValue: 10
    },
    voiceXpInterval: {
        type: DataTypes.INTEGER,
        defaultValue: 60000
    },
    // ---- Level Up Configuration ----
    levelUpDmEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    xpRoleMultipliers: {
        type: DataTypes.TEXT,
        defaultValue: '{}'
    },
    guessGameXpReward: {
        type: DataTypes.INTEGER,
        defaultValue: 50
    },
    countingChannelXpReward: {
        type: DataTypes.INTEGER,
        defaultValue: 15
    },
    // ---- Roblox Integration ----
    robloxLiveActivityEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    robloxVerifyEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    robloxVerifyRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    robloxGroupBindings: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    robloxJoinGameEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    // ---- Top.gg Integration ----
    topggBotId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    topggLegacyOwnerId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    topggWebhookAuth: {
        type: DataTypes.STRING,
        allowNull: true
    },
    topggVoteChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    topggVoteMessage: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    topggVoteContent: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    topggVoteEmbedImage: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    topggVoteEmbedColor: {
        type: DataTypes.STRING,
        defaultValue: '#ffffff'
    },
    topggRewardRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    topggVerifyCode: {
        type: DataTypes.STRING,
        allowNull: true
    },
    topggVerified: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    topggXpBoost: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },
    topggDoubleXp: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    topggReminders: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    topggWebhookName: {
        type: DataTypes.STRING,
        defaultValue: 'Nora Webhook'
    },
    topggWebhookAvatar: {
        type: DataTypes.STRING,
        allowNull: true
    },
    // ---- User preferences / UI States ----
    prefNotifVotes: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    prefNotifLevels: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    prefNotifSafety: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    prefNotifBroadcast: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    prefSecureSession: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    prefAccessLogs: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    notifPosition: {
        type: DataTypes.STRING,
        defaultValue: 'tr'
    },
    boostChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    boostRewardRoleId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    // ---- Games Config ----
    guessGameEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    rpsGameEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    rpsGameXpReward: {
        type: DataTypes.INTEGER,
        defaultValue: 25
    },
    guessGameMin: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },
    guessGameMax: {
        type: DataTypes.INTEGER,
        defaultValue: 100
    },
    guessNumberChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    guessNumberGuessLimit: {
        type: DataTypes.INTEGER,
        defaultValue: 6
    },
    rpsMinBet: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    rpsMaxBet: {
        type: DataTypes.INTEGER,
        defaultValue: 10000
    },
    // ---- Language ----
    language: {
        type: DataTypes.STRING,
        defaultValue: 'en'
    },
    // ---- Premium & Expanded Time Duration Gates ----
    paidExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null
    },
    expandedTimeMs: {
        type: DataTypes.BIGINT,
        defaultValue: 0
    },
    premiumExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null
    },
    levelUpMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    levelUpDisablePing: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    levelingPfpEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    levelingUseImages: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    levelingIgnoredChannels: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    levelingIgnoredRoles: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    levelingMinXp: {
        type: DataTypes.INTEGER,
        defaultValue: 15
    },
    levelingMaxXp: {
        type: DataTypes.INTEGER,
        defaultValue: 25
    },
    levelingCooldownSec: {
        type: DataTypes.INTEGER,
        defaultValue: 15
    },
    levelingMinMsgLength: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },
    levelingAnnounceMode: {
        type: DataTypes.STRING,
        defaultValue: 'channel' // 'channel', 'current', 'dm', 'disabled'
    },
    levelingVoiceRequiresUnmuted: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    levelingVoiceMinMembers: {
        type: DataTypes.INTEGER,
        defaultValue: 2
    },
    rankCardColorPrimary: {
        type: DataTypes.STRING,
        defaultValue: '#23a55a'
    },
    rankCardColorSecondary: {
        type: DataTypes.STRING,
        defaultValue: '#1e1f22'
    },
    logDashboardActions: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    customModResponses: {
        type: DataTypes.TEXT,
        defaultValue: '{}'
    },
    installedAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    },
    autoModActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    useDefaultSafetyRules: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    customBlockedContexts: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    muteDurationMinutes: {
        type: DataTypes.INTEGER,
        defaultValue: 60
    },
    maxWarningsBeforeAction: {
        type: DataTypes.INTEGER,
        defaultValue: 3
    },
    countingWhitelistedRoles: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    countingBlacklistedRoles: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    countingBlacklistedUsers: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    themePrimaryColor: {
        type: DataTypes.STRING,
        defaultValue: '#4F46E5'
    },
    themeComponentRounding: {
        type: DataTypes.STRING,
        defaultValue: '8px'
    },
    themeSidebarState: {
        type: DataTypes.STRING,
        defaultValue: 'Locked'
    },
    themeBackgroundImage: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    ticketChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    ticketPanels: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    robloxVerifyChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    reactionRoleNotifyDm: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    inviteTrackerEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    inviteTrackerChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    inviteRewards: {
        type: DataTypes.JSON,
        defaultValue: []
    },
    inviteXpReward: {
        type: DataTypes.INTEGER,
        defaultValue: 50
    },
    webhookUrl: {
        type: DataTypes.STRING,
        allowNull: true
    },
    botboardWebhookUrl: {
        type: DataTypes.STRING,
        allowNull: true
    },
    botboardApiToken: {
        type: DataTypes.STRING,
        allowNull: true
    },
    webhookEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    webhookLogFilters: {
        type: DataTypes.JSON,
        defaultValue: ['messageDelete', 'messageUpdate', 'memberJoin', 'memberLeave', 'channelCreate', 'channelDelete', 'voiceJoin', 'voiceLeave']
    },
    webhookLogColor: {
        type: DataTypes.STRING,
        defaultValue: '#ff5555'
    },
    ticketEmbedTitle: {
        type: DataTypes.STRING,
        defaultValue: 'Support Center'
    },
    ticketEmbedDesc: {
        type: DataTypes.TEXT,
        defaultValue: 'Need assistance? Please select the category that best matches your issue below to open a private channel with the Staff team.\n\n**Categories:**\n**Support:** General questions or assistance.\n**Reporting:** Report a user breaking the rules or a bug.\n**Appeals:** Request an appeal for an action taken against you.\n**Other:** Anything else.'
    },
    ticketEmbedColor: {
        type: DataTypes.STRING,
        defaultValue: '#ffffff'
    },
    ticketBtnStyleSupport: {
        type: DataTypes.STRING,
        defaultValue: 'Primary'
    },
    ticketBtnStyleReporting: {
        type: DataTypes.STRING,
        defaultValue: 'Danger'
    },
    ticketBtnStyleAppeals: {
        type: DataTypes.STRING,
        defaultValue: 'Secondary'
    },
    ticketBtnStyleOther: {
        type: DataTypes.STRING,
        defaultValue: 'Secondary'
    },
    ticketBtnLabelSupport: {
        type: DataTypes.STRING,
        defaultValue: 'Support'
    },
    ticketBtnLabelReporting: {
        type: DataTypes.STRING,
        defaultValue: 'Reporting'
    },
    ticketBtnLabelAppeals: {
        type: DataTypes.STRING,
        defaultValue: 'Appeals'
    },
    ticketBtnLabelOther: {
        type: DataTypes.STRING,
        defaultValue: 'Other'
    },
    // ---- Starboard Settings ----
    starboardEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    starboardChannelId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    starboardThreshold: {
        type: DataTypes.INTEGER,
        defaultValue: 3
    },
    starboardEmoji: {
        type: DataTypes.STRING,
        defaultValue: '⭐'
    },
    starboardWebhookEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    starboardWebhookName: {
        type: DataTypes.STRING,
        allowNull: true
    },
    starboardWebhookAvatar: {
        type: DataTypes.STRING,
        allowNull: true
    },
    starboardEmbedColor: {
        type: DataTypes.STRING,
        defaultValue: '#ffac33'
    },
    starboardMessageTemplate: {
        type: DataTypes.STRING,
        defaultValue: '{emoji} **{count}** | {channel}'
    },
    starboardSelfStar: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    starboardAuthorRewardXp: {
        type: DataTypes.INTEGER,
        defaultValue: 25
    },
    starboardDynamicColors: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    starboardNotifyAuthor: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    starboardAiEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    levelingCardBgColor: {
        type: DataTypes.STRING,
        defaultValue: '#111217'
    },
    levelingCardAccentColor: {
        type: DataTypes.STRING,
        defaultValue: '#7c3aed'
    },
    levelingCardBorderColor: {
        type: DataTypes.STRING,
        defaultValue: '#23252e'
    },
    levelingCardBackgroundImage: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    starboardIgnoredChannels: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: '[]'
    },
    starboardRoleRewards: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: '[]'
    },


    // ---- Server Custom Shape Presets & Backgrounds ----
    serverRankCardBg: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    serverLevelUpBg: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    serverCardShape: {
        type: DataTypes.STRING,
        defaultValue: 'rounded-rect' // 'rounded-rect', 'capsule', 'hexagon', 'diamond', 'classic'
    },

    // ---- One Word Story Game Settings ----
    oneWordStoryEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    oneWordStoryChannelId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    oneWordStoryAllowConsecutive: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    oneWordStoryMaxWords: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    oneWordStoryMaxSentences: {
        type: DataTypes.INTEGER,
        defaultValue: 10
    },
    oneWordStoryAutoRestart: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    oneWordStoryAutoRestartRounds: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },
    oneWordStoryAlwaysAutoStart: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    wordbombAutoRounds: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },
    triviaAutoRounds: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },

    // ---- AFK System Settings ----
    afkEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    afkAutoNickname: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    afkCleanMessage: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    afkRoleId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },

    // ---- Top.gg Integration Suite ----
    topggVerified: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    topggBotId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    topggWebhookAuth: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    topggApiToken: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    topggVoteChannelId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    topggRewardRoleId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    topggRewardXp: {
        type: DataTypes.INTEGER,
        defaultValue: 150
    },
    topggWeekendMultiplier: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    topggStreakBonusEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    topggMultiBots: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    topggVoteLogs: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    topggLegacyOwnerId: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },

    // ---- Current User Activities & Game Voice Channel Lock Suite ----
    activityVcLockEnabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    activityVcRules: {
        type: DataTypes.TEXT,
        defaultValue: '[]' // Array of { id, gameName, channelId }
    },
    activityVcNotifyUser: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    activityVcStrict: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },

    // ---- Saved Webhook Presets Suite ----
    savedWebhooks: {
        type: DataTypes.TEXT,
        defaultValue: '[]' // Array of saved webhook presets shared across server staff (3 Free / 10 Premium)
    },

    // ---- Embeds V2 Engine Suite (Defaulted to v2 for all servers) ----
    embedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    webhookEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    welcomeEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    ticketEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    verifyEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    rrEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    starboardEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    autoresponderEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    topggEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    levelingEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    loggingEmbedVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    embedsVersion: {
        type: DataTypes.STRING,
        defaultValue: 'v2'
    },
    stickyMessages: {
        type: DataTypes.TEXT,
        defaultValue: '[]'
    },
    // ---- Card Images, Emojis, Quick Setup & Analytics ----
    ticketEmbedImage: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    ticketBtnEmojiSupport: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    ticketBtnEmojiReporting: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    ticketBtnEmojiAppeals: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    ticketBtnEmojiOther: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    verifyEmbedImage: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null
    },
    welcomeEmbedEmoji: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    levelingCardEmoji: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null
    },
    setupPreset: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'custom'
    },
    onboardingChecklist: {
        type: DataTypes.TEXT,
        defaultValue: '{}'
    },
    // Unified Extended Configuration Vault (Security Fortress, TempVC/Sticky/Suggestions/ComponentsV2, Economy/Arcade/Seasonal Events, Utility/Tags/VoiceStats)
    extendedModulesConfig: {
        type: DataTypes.TEXT,
        defaultValue: '{}'
    }
});

module.exports = GuildSettings;

