const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    VoiceConnectionStatus,
    EndBehaviorType,
    NoSubscriberBehavior,
    entersState
} = require('@discordjs/voice');
const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits
} = require('discord.js');
const prism = require('prism-media');
const axios = require('axios');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const geminiKeyManager = require('./geminiKeyManager');
const { getBuiltInResponse } = require('./builtInBrain');
const fs = require('fs');
const path = require('path');
const os = require('os');

// Ensure FFMPEG_PATH is globally configured
try {
    const ffmpegPath = require('ffmpeg-static');
    if (ffmpegPath) process.env.FFMPEG_PATH = ffmpegPath;
} catch (_) {}

// 🎬 Crisp Nora Voice AI Visual Studio HUD Banners (Listening / Thinking / Speaking)
const SITE_PUBLIC_ORIGIN = (process.env.SITE_URL || 'https://vaztinix.dev').replace(/\/$/, '');
const LISTENING_VISUALIZER_URL = `${SITE_PUBLIC_ORIGIN}/media/nora-voice-listening.jpg`;
const THINKING_VISUALIZER_URL = `${SITE_PUBLIC_ORIGIN}/media/nora-voice-thinking.jpg`;
const SPEAKING_VISUALIZER_URL = `${SITE_PUBLIC_ORIGIN}/media/nora-voice-speaking.jpg`;
const STUDIO_VOICE_FOOTER = 'Nora Voice AI • Visual Studio • Zero-Access RAM';

/**
 * Constructs a 44-byte WAV audio buffer header around raw PCM chunks
 */
function createWavBuffer(pcmBuffer, sampleRate = 48000, channels = 2, bitDepth = 16) {
    const header = Buffer.alloc(44);
    const byteRate = sampleRate * channels * (bitDepth / 8);
    const blockAlign = channels * (bitDepth / 8);
    const dataLength = pcmBuffer.length;
    const fileLength = dataLength + 36;

    header.write('RIFF', 0);
    header.writeUInt32LE(fileLength, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20); // PCM
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitDepth, 34);
    header.write('data', 36);
    header.writeUInt32LE(dataLength, 40);

    return Buffer.concat([header, pcmBuffer]);
}

/**
 * Calculates the Root Mean Square (RMS) volume level to distinguish real speech from mic background noise
 */
function calculatePcmRms(pcmBuffer) {
    if (!pcmBuffer || pcmBuffer.length < 2) return 0;
    let sum = 0;
    const samples = Math.floor(pcmBuffer.length / 2);
    const step = samples > 20000 ? 4 : 2;
    let count = 0;
    for (let i = 0; i < pcmBuffer.length - 1; i += step) {
        const val = pcmBuffer.readInt16LE(i);
        sum += val * val;
        count++;
    }
    return count > 0 ? Math.sqrt(sum / count) : 0;
}

/**
 * Splits text into clean conversational chunks for smooth TTS playback and stable voice synthesis
 */
function chunkTextForTTS(text, maxLength = 220) {
    if (!text) return [];
    const clean = text
        .replace(/https?:\/\/[^\s]+/g, '')
        .replace(/[\u{1F600}-\u{1F6FF}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '') // strip all emojis
        .replace(/<a?:\w+:\d+>/g, '') // custom emojis
        .replace(/<@!?\d+>/g, '') // user mentions
        .replace(/<#\d+>/g, '') // channel mentions
        .replace(/<@&\d+>/g, '') // role mentions
        .replace(/[`*~_#|<>]/g, '') // markdown symbols
        .replace(/\b\d{1,2}:\d{2}(:\d{2})?(\s*(am|pm))?\b/gi, '') // timestamps
        .replace(/\[VOICE CHANNEL:[^\]]*\]/gi, '') // strip system leakage tags
        .replace(/\bVC\b/g, 'voice chat')
        .replace(/\bDM\b/g, 'direct message')
        .replace(/\bAI\b/g, 'A I')
        .replace(/&/g, 'and')
        .replace(/%/g, 'percent')
        .replace(/\s+/g, ' ')
        .trim();

    if (clean.length <= maxLength) return clean ? [clean] : [];

    const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
    const chunks = [];
    let current = '';

    for (const s of sentences) {
        const trimmed = s.trim();
        if (!trimmed) continue;
        if ((current + ' ' + trimmed).trim().length <= maxLength) {
            current = (current + ' ' + trimmed).trim();
        } else {
            if (current) chunks.push(current);
            current = trimmed;
        }
    }
    if (current) chunks.push(current);
    return chunks;
}

/**
 * Fetches Studio-Grade Microsoft Neural MP3 audio buffer with fallback
 */
async function fetchTTSAudioBuffer(text) {
    try {
        const tts = new MsEdgeTTS();
        await tts.setMetadata('en-US-JennyNeural', OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(text);

        return await new Promise((resolve, reject) => {
            const chunks = [];
            const timeout = setTimeout(() => reject(new Error('Neural TTS timeout')), 8000);

            audioStream.on('data', chunk => chunks.push(chunk));
            audioStream.on('end', () => {
                clearTimeout(timeout);
                resolve(Buffer.concat(chunks));
            });
            audioStream.on('error', err => {
                clearTimeout(timeout);
                reject(err);
            });
        });
    } catch (neuralErr) {
        console.warn('[NoraVoiceAI] Neural TTS fallback:', neuralErr.message);
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text.slice(0, 200))}&tl=en&client=tw-ob`;
        const response = await axios.get(url, {
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 8000
        });
        return Buffer.from(response.data);
    }
}

class NoraVoiceAIManager {
    constructor() {
        this.sessions = new Map(); // guildId -> VoiceSession
    }

    isGuildAllowed(guildId) {
        return true; // Nora Voice AI is officially open to all servers!
    }

    getBetaRestrictionPayload() {
        const embed = new EmbedBuilder()
            .setTitle('✨ Nora Voice AI (STT & TTS) — Exclusive Beta')
            .setDescription(
                '🎙️ **Speech-to-Text & Real-Time Voice Synthesis** is currently in active beta testing exclusively in the **Milo\'s World** headquarters!\n\n' +
                'Join the official server to test live conversational voice AI, multi-user voice chat, and hands-free voice commands.'
            )
            .setColor(0x5865F2)
            .setImage(ANIMATED_VISUALIZER_URL)
            .setFooter({ text: 'Milo\'s World Voice AI Lab • Beta Testing Only' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('request_nora_ai_beta_invite')
                .setLabel('Request Milo\'s World Invite')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('📨'),
            new ButtonBuilder()
                .setLabel('Direct Server Link')
                .setStyle(ButtonStyle.Link)
                .setURL(BETA_INVITE_URL)
        );

        return { embeds: [embed], components: [row] };
    }

    /**
     * Joins a voice channel and initializes multi-user real-time STT & TTS pipeline
     */
    async joinVoice(voiceChannel, textChannel, initiatorMember) {
        const guildId = voiceChannel.guild.id;

        const permissions = voiceChannel.permissionsFor(voiceChannel.guild.members.me);
        if (!permissions.has(PermissionFlagsBits.Connect) || !permissions.has(PermissionFlagsBits.Speak)) {
            return {
                success: false,
                message: '❌ I lack `Connect` or `Speak` permissions for that voice channel.'
            };
        }

        // Check Community Manager AI Controls (Voice AI enable toggle)
        try {
            const settingsCache = require('./settingsCache');
            const gSettings = await settingsCache.get(guildId);
            if (gSettings && gSettings.noraAiEnabled === false) {
                return { success: false, message: '⚠️ **Nora AI is disabled** in this community\'s settings.' };
            }
            const ext = typeof gSettings?.extendedModulesConfig === 'string'
                ? JSON.parse(gSettings.extendedModulesConfig || '{}')
                : (gSettings?.extendedModulesConfig || {});
            if (ext?.aiControls?.voiceAiEnabled === false) {
                return { success: false, message: '⚠️ **Nora Voice AI is disabled** in Community Manager → Nora AI Studio.' };
            }
        } catch (_) {}

        if (this.sessions.has(guildId)) {
            this.leaveVoice(guildId, false);
        }

        try {
            const connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: guildId,
                adapterCreator: voiceChannel.guild.voiceAdapterCreator,
                selfDeaf: false,
                selfMute: false
            });

            await entersState(connection, VoiceConnectionStatus.Ready, 20_000);

            try {
                const me = voiceChannel.guild.members.me;
                if (me?.voice?.serverDeaf) await me.voice.setDeaf(false).catch(() => {});
                if (me?.voice?.serverMute) await me.voice.setMute(false).catch(() => {});
            } catch (_) {}

            const player = createAudioPlayer({
                behaviors: {
                    noSubscriber: NoSubscriberBehavior.Play,
                    maxMissedFrames: 50
                }
            });

            connection.subscribe(player);

            const session = {
                guildId,
                voiceChannel,
                textChannel,
                initiatorMember,
                connection,
                player,
                isProcessingQueue: false,
                isSpeaking: false,
                speechQueue: [],         // Queue of incoming speaker audio to process
                playbackQueue: [],       // Queue of audio responses to speak
                activeSpeakers: new Set(),
                currentAudioFiles: [],
                lastActivity: Date.now(),
                lastLatencyMs: 0,
                visualizerMessage: null,
                recentDialogue: []       // Array of { speaker, text, reply, time }
            };

            this.sessions.set(guildId, session);

            connection.on(VoiceConnectionStatus.Disconnected, async () => {
                try {
                    await Promise.race([
                        entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
                        entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
                    ]);
                } catch (e) {
                    this.leaveVoice(guildId);
                }
            });

            player.on('error', (err) => {
                console.error('[NoraVoiceAI] Audio Player Error:', err.message);
                session.isSpeaking = false;
                this.playNextInPlaybackQueue(session);
            });

            player.on(AudioPlayerStatus.Idle, () => {
                session.isSpeaking = false;
                this.playNextInPlaybackQueue(session);
            });

            this.attachReceiver(session);
            await this.sendInitialVisualizer(session);

            // Greet the room
            await this.speak(session, `Hello everyone in ${voiceChannel.name}! Nora Voice AI is ready. Anyone can speak anytime!`);

            return { success: true, session };
        } catch (error) {
            console.error('[NoraVoiceAI Join Error]:', error);
            return {
                success: false,
                message: `❌ Failed to join voice channel: ${error.message}`
            };
        }
    }

    /**
     * Attaches audio receiver to capture speech packets from all active participants
     */
    attachReceiver(session) {
        const { connection } = session;
        const receiver = connection.receiver;

        receiver.speaking.on('start', (userId) => {
            if (userId === session.voiceChannel.client.user.id) return;
            const member = session.voiceChannel.guild.members.cache.get(userId);
            if (!member || member.user.bot) return;

            if (session.activeSpeakers.has(userId)) return;
            session.activeSpeakers.add(userId);

            const opusStream = receiver.subscribe(userId, {
                end: {
                    behavior: EndBehaviorType.AfterSilence,
                    duration: 1100 // 1100ms silence gives users a natural moment to pause without getting cut off
                }
            });

            const decoder = new prism.opus.Decoder({ rate: 48000, channels: 2, frameSize: 960 });
            const pcmChunks = [];

            opusStream.pipe(decoder);

            decoder.on('data', (chunk) => {
                pcmChunks.push(chunk);
            });

            decoder.on('end', () => {
                session.activeSpeakers.delete(userId);
                const pcmBuffer = Buffer.concat(pcmChunks);

                // Minimum speech duration: at least ~0.50s of audio (96,000 bytes)
                if (pcmBuffer.length < 48000 * 2 * 2 * 0.50) {
                    return;
                }

                // Volume & energy check: discard background noise / keyboard clicks / mic breathing
                const rms = calculatePcmRms(pcmBuffer);
                if (rms < 350) {
                    return;
                }

                // 🛑 Voice Interruption: Real human speech interrupts Nora immediately
                if (session.isSpeaking || session.playbackQueue.length > 0) {
                    console.log(`[NoraVoiceAI] User ${member.displayName} spoke. Interrupting Nora's playback.`);
                    try {
                        session.player.stop(true);
                    } catch (_) {}
                    session.playbackQueue = [];
                    session.isSpeaking = false;
                    this.cleanupAudioFiles(session);
                }

                // Discard stale backlogged queue to stay completely in real-time
                if (session.speechQueue.length > 2) {
                    session.speechQueue = session.speechQueue.slice(-1);
                }

                // Push to multi-user speech queue
                session.speechQueue.push({
                    member,
                    pcmBuffer,
                    timestamp: Date.now()
                });

                this.processSpeechQueue(session);
            });

            decoder.on('error', () => {
                session.activeSpeakers.delete(userId);
            });
        });
    }

    /**
     * Multi-user speech queue worker: processes utterances in order without dropping speakers
     */
    async processSpeechQueue(session) {
        if (session.isProcessingQueue || session.speechQueue.length === 0) return;

        session.isProcessingQueue = true;

        while (session.speechQueue.length > 0) {
            const item = session.speechQueue.shift();
            session.lastActivity = Date.now();

            await this.handleSingleUtterance(session, item.member, item.pcmBuffer);
        }

        session.isProcessingQueue = false;
        if (!session.isSpeaking && session.playbackQueue.length === 0) {
            await this.updateVisualizer(session, 'idle');
        }
    }

    /**
     * Processes speech from a single speaker with multi-user room context and full role intelligence
     */
    async handleSingleUtterance(session, speakerMember, pcmBuffer) {
        const tStart = Date.now();
        console.log(`[NoraVoiceAI] Processing speech from ${speakerMember.displayName} (${pcmBuffer.length} bytes PCM)...`);

        await this.updateVisualizer(session, 'thinking', {
            speaker: speakerMember,
            statusText: `⚡ Capturing voice from **${speakerMember.displayName}**...`
        });

        try {
            const wavBuffer = createWavBuffer(pcmBuffer, 48000, 2, 16);
            const base64Audio = wavBuffer.toString('base64');

            // 1. Transcribe audio with Gemini
            const transcription = await this.transcribeAudio(base64Audio);
            console.log(`[NoraVoiceAI] Transcription for ${speakerMember.displayName}: "${transcription}"`);

            if (!transcription || transcription.trim() === 'EMPTY_AUDIO' || transcription.trim().length < 2) {
                if (!session.isSpeaking && session.playbackQueue.length === 0) {
                    await this.updateVisualizer(session, 'idle');
                }
                return;
            }

            // Check if user spoke a trigger to leave
            if (/^(leave\s*voice|leave\s*nora\s*ai|disconnect|goodbye\s*nora|bye\s*nora)$/i.test(transcription.trim())) {
                await this.speak(session, `Goodbye ${speakerMember.displayName}! Disconnecting now.`);
                setTimeout(() => this.leaveVoice(session.guildId), 3500);
                return;
            }

            await this.updateVisualizer(session, 'answering', {
                speaker: speakerMember,
                transcription: transcription
            });

            // 2. Build Multi-User Room Context with Live Roles & Group Dynamics
            const now = Date.now();
            session.recentDialogue = (session.recentDialogue || []).filter(d => (now - d.time) < 90000);

            // Collect all members in VC with their roles
            const vcMembersDetails = session.voiceChannel.members
                .filter(m => !m.user.bot)
                .map(m => {
                    const topRole = m.roles.highest?.name !== '@everyone' ? m.roles.highest.name : 'Member';
                    return `${m.displayName} (@${m.user.username}) [Role: ${topRole}]`;
                })
                .join(', ') || 'None';

            const speakerRoles = speakerMember.roles.cache
                .filter(r => r.id !== speakerMember.guild.id)
                .map(r => r.name)
                .join(', ') || 'Member';

            const speakerPerms = speakerMember.permissions.toArray().slice(0, 15).join(', ');

            const guildRoles = speakerMember.guild.roles.cache
                .filter(r => r.id !== speakerMember.guild.id)
                .sort((a, b) => b.position - a.position)
                .map(r => r.name)
                .slice(0, 25)
                .join(', ');

            const botRoles = session.voiceChannel.guild.members.me?.roles.cache
                .filter(r => r.id !== speakerMember.guild.id)
                .map(r => r.name)
                .join(', ') || 'Bot';

            const historyContext = session.recentDialogue.slice(-2).map(d => 
                `[${d.speaker}]: "${d.text}" -> Nora: "${d.reply}"`
            ).join('\n');

            const aiPrompt = transcription;
            const aiResponse = await getBuiltInResponse(aiPrompt, {
                context: `[VOICE CHANNEL: ${session.voiceChannel.name}]
Active Participants in Voice Room (${session.voiceChannel.members.filter(m => !m.user.bot).size} people): ${vcMembersDetails}
Recent Spoken Turns:
${historyContext || 'None'}
Current Speaker: ${speakerMember.displayName} (@${speakerMember.user.username})
Speaker Roles: ${speakerRoles}
DIRECTIVE: You are Nora, the official high-intelligence AI companion speaking live in Discord Voice. You are highly aware of everyone in the room, their roles, permissions, and group conversation dynamics. Speak with crystal-clear articulation, charm, razor-sharp wit, and official intelligence. Acknowledge speaker roles or questions accurately. Keep responses punchy, concise, and crystal clear (1-2 sentences maximum, no markdown/emojis).`,
                authorName: speakerMember.displayName,
                userRoles: speakerRoles,
                botRoles: botRoles,
                userPerms: speakerPerms,
                guildRoles: guildRoles,
                isVoiceMode: true,
                recentHistory: '',
                replyContext: '',
                userMemory: '',
                isPremium: true
            });

            const replyText = typeof aiResponse === 'string' ? aiResponse : (aiResponse.reply || aiResponse.text || 'I hear you!');
            session.lastLatencyMs = Math.max(1, Date.now() - tStart);
            console.log(`[NoraVoiceAI] Generated spoken response for ${speakerMember.displayName} (${session.lastLatencyMs}ms): "${replyText}"`);

            // Save to recent room dialogue memory
            session.recentDialogue.push({
                speaker: speakerMember.displayName,
                text: transcription,
                reply: replyText,
                time: Date.now()
            });
            if (session.recentDialogue.length > 4) session.recentDialogue.shift();

            // 3. Queue Spoken Audio
            await this.updateVisualizer(session, 'speaking', {
                speaker: speakerMember,
                transcription: transcription,
                reply: replyText
            });

            await this.speak(session, replyText, speakerMember);

        } catch (error) {
            console.error('[NoraVoiceAI Utterance Error]:', error);
            if (!session.isSpeaking && session.playbackQueue.length === 0) {
                await this.updateVisualizer(session, 'idle');
            }
        }
    }

    /**
     * Transcribes base64 audio buffer using Gemini API with auto-key cascade and timeout protection
     */
    async transcribeAudio(base64Audio) {
        const availableKeys = geminiKeyManager.getRotatedAvailableKeys();
        if (availableKeys.length === 0) {
            console.warn('[NoraVoiceAI] All Gemini keys currently on quota cooldown.');
            return '';
        }

        const modelsToTry = ['gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];

        for (const key of availableKeys) {
            const genAI = new GoogleGenerativeAI(key);

            for (const modelName of modelsToTry) {
                try {
                    const model = genAI.getGenerativeModel({
                        model: modelName,
                        generationConfig: {
                            temperature: 0.1,
                            maxOutputTokens: 200
                        }
                    });

                    const transcriptionPromise = model.generateContent([
                        {
                            inlineData: {
                                mimeType: 'audio/wav',
                                data: base64Audio
                            }
                        },
                        'Transcribe the exact words spoken by the human voice in this audio. If there is no clear speech, only background noise or silence, output EMPTY_AUDIO. Output ONLY the transcription.'
                    ]);

                    const timeoutPromise = new Promise((_, reject) => 
                        setTimeout(() => reject(new Error('Transcription timeout')), 4000)
                    );

                    const result = await Promise.race([transcriptionPromise, timeoutPromise]);
                    const raw = result.response.text().trim();
                    if (raw && raw.length > 0) {
                        geminiKeyManager.reportSuccess(key);
                        return raw.replace(/^["']|["']$/g, '').trim();
                    }
                } catch (err) {
                    if (err.message && (err.message.includes('429') || err.message.includes('Quota') || err.message.includes('RESOURCE_EXHAUSTED'))) {
                        geminiKeyManager.handleQuotaError(key, err);
                        break;
                    }
                }
            }
        }
        return '';
    }

    /**
     * Queues and synthesizes spoken text in the voice channel
     */
    async speak(session, text, targetMember = null) {
        if (!session || !session.player) return;

        session.playbackQueue.push({ text, targetMember });
        if (!session.isSpeaking) {
            this.playNextInPlaybackQueue(session);
        }
    }

    async playNextInPlaybackQueue(session) {
        if (!session || session.playbackQueue.length === 0) {
            session.isSpeaking = false;
            this.cleanupAudioFiles(session);
            if (!session.isProcessingQueue) {
                this.updateVisualizer(session, 'idle');
            }
            return;
        }

        session.isSpeaking = true;
        const item = session.playbackQueue.shift();

        try {
            const chunks = chunkTextForTTS(item.text, 220);
            if (chunks.length === 0) {
                return this.playNextInPlaybackQueue(session);
            }

            const audioBuffers = [];
            for (const c of chunks) {
                const b = await fetchTTSAudioBuffer(c);
                if (b && b.length > 0) audioBuffers.push(b);
            }

            if (audioBuffers.length === 0) {
                return this.playNextInPlaybackQueue(session);
            }

            const totalBuffer = Buffer.concat(audioBuffers);
            const tmpFile = path.join(os.tmpdir(), `nora_voice_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.mp3`);
            fs.writeFileSync(tmpFile, totalBuffer);
            session.currentAudioFiles.push(tmpFile);

            const resource = createAudioResource(tmpFile);
            session.player.play(resource);

        } catch (error) {
            console.error('[NoraVoiceAI Playback Error]:', error);
            session.isSpeaking = false;
            this.playNextInPlaybackQueue(session);
        }
    }

    cleanupAudioFiles(session) {
        if (session && session.currentAudioFiles && session.currentAudioFiles.length > 0) {
            while (session.currentAudioFiles.length > 0) {
                const f = session.currentAudioFiles.shift();
                try {
                    if (fs.existsSync(f)) fs.unlinkSync(f);
                } catch (_) {}
            }
        }
    }

    /**
     * Sends the persistent multi-user interactive visualizer card in the text channel
     */
    async sendInitialVisualizer(session) {
        if (!session.textChannel) return;

        const membersList = session.voiceChannel.members
            .filter(m => !m.user.bot)
            .map(m => `• <@${m.id}>`)
            .join(' ') || '*No other members*';

        const embed = new EmbedBuilder()
            .setTitle('🎙️ Nora Voice AI — Visual Studio Hub')
            .setDescription(
                `🟢 **Voice Channel:** \`${session.voiceChannel.name}\`\n` +
                `👥 **Participants in VC:** ${membersList}\n` +
                `✨ **Status:** Listening cleanly in volatile RAM\n` +
                `🧠 **Intelligence:** Google Gemini Multimodal + Neural Speech\n\n` +
                `*Anyone in the voice channel can speak naturally to talk with Nora!*`
            )
            .setColor(0x38BDF8)
            .setImage(LISTENING_VISUALIZER_URL)
            .setFooter({ text: STUDIO_VOICE_FOOTER })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('voice_ai_leave')
                .setLabel('Disconnect Nora')
                .setStyle(ButtonStyle.Danger)
                .setEmoji('🛑'),
            new ButtonBuilder()
                .setCustomId('voice_ai_quota')
                .setLabel('Gemini Quota & Plans')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('📊')
        );

        try {
            const msg = await session.textChannel.send({ embeds: [embed], components: [row] });
            session.visualizerMessage = msg;
        } catch (e) {
            console.error('[NoraVoiceAI] Failed to send visualizer message:', e.message);
        }
    }

    /**
     * Updates visualizer card with live animation, multi-user transcriptions, and dialogue history
     */
    async updateVisualizer(session, state = 'idle', data = {}) {
        if (!session.visualizerMessage) return;

        try {
            const membersCount = session.voiceChannel.members.filter(m => !m.user.bot).size;
            const latencyTag = session.lastLatencyMs ? ` • ${session.lastLatencyMs}ms` : '';
            const embed = new EmbedBuilder()
                .setTitle('🎙️ Nora Voice AI — Visual Studio Hub')
                .setColor(state === 'speaking' ? 0x4CB782 : (state === 'thinking' ? 0xF2C94C : (state === 'answering' ? 0x5E6AD2 : 0x38BDF8)))
                .setFooter({ text: `${STUDIO_VOICE_FOOTER} • ${membersCount} Listener(s)${latencyTag}` })
                .setTimestamp();

            // Format recent dialogue history
            let dialogueSection = '';
            if (session.recentDialogue && session.recentDialogue.length > 0) {
                dialogueSection = '\n\n📜 **Live Session Transcript (RAM Only):**\n' + session.recentDialogue.slice(-3).map(d =>
                    `🗣️ **${d.speaker}**: *"${d.text}"*\n✨ **Nora**: "${d.reply}"`
                ).join('\n\n');
            }

            if (state === 'thinking') {
                embed.setDescription(
                    `⚡ **State:** Capturing & Transcribing Voice\n` +
                    `👤 **Speaker:** ${data.speaker ? `<@${data.speaker.id}>` : 'Member'}\n` +
                    `🔄 **Pipeline:** Volatile PCM Buffer → Gemini STT` +
                    dialogueSection
                );
                embed.setImage(THINKING_VISUALIZER_URL);
            } else if (state === 'answering') {
                embed.setDescription(
                    `🧠 **State:** Reasoning with Google Gemini\n` +
                    `👤 **Speaker:** ${data.speaker ? `<@${data.speaker.id}>` : 'Member'}\n` +
                    `📝 **Heard:** *"${data.transcription}"*\n` +
                    `🔊 **Synthesis:** Preparing Neural Audio Stream...` +
                    dialogueSection
                );
                embed.setImage(THINKING_VISUALIZER_URL);
            } else if (state === 'speaking') {
                embed.setDescription(
                    `🔊 **State:** Nora Speaking Live${latencyTag}\n` +
                    `👤 **Reply To:** ${data.speaker ? `<@${data.speaker.id}>` : 'Room'}\n` +
                    `📝 **Heard:** *"${data.transcription || '...'}"*\n` +
                    `🎙️ **Nora Said:** "${data.reply || '...'}"` +
                    dialogueSection
                );
                embed.setImage(SPEAKING_VISUALIZER_URL);
            } else {
                embed.setDescription(
                    `🟢 **Voice Channel:** \`${session.voiceChannel.name}\`\n` +
                    `✨ **State:** Ready & Listening (${membersCount} member(s))\n` +
                    `*Speak naturally anytime — audio frames are discarded immediately after processing.*` +
                    dialogueSection
                );
                embed.setImage(LISTENING_VISUALIZER_URL);
            }

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('voice_ai_leave')
                    .setLabel('Disconnect Nora')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('🛑'),
                new ButtonBuilder()
                    .setCustomId('voice_ai_quota')
                    .setLabel('Gemini Quota & Plans')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('📊')
            );

            await session.visualizerMessage.edit({ embeds: [embed], components: [row] });
        } catch (e) {
            // Ignore edit rate limits or deleted messages
        }
    }

    /**
     * Leaves the voice channel and cleanly tears down audio session
     */
    leaveVoice(guildId, notify = true) {
        const session = this.sessions.get(guildId);
        if (!session) return false;

        try {
            this.cleanupAudioFiles(session);
            if (session.player) {
                session.player.stop(true);
            }
            if (session.connection) {
                session.connection.destroy();
            }
            if (notify && session.textChannel) {
                const leaveEmbed = new EmbedBuilder()
                    .setTitle('👋 Nora Voice AI Disconnected')
                    .setDescription(`Disconnected from \`${session.voiceChannel.name}\`. Ephemeral audio buffers cleared cleanly.`)
                    .setColor(0x5E6AD2);
                session.textChannel.send({ embeds: [leaveEmbed] }).catch(() => {});
            }
        } catch (e) {
            console.error('[NoraVoiceAI Leave Error]:', e.message);
        } finally {
            this.sessions.delete(guildId);
        }
        return true;
    }

    getSession(guildId) {
        return this.sessions.get(guildId);
    }
}

module.exports = new NoraVoiceAIManager();
