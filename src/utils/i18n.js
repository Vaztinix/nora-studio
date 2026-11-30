const translations = {
    en: {
        // Common / General
        database_error: 'Database Error',
        db_init_fail: 'Could not initialize your leveling profile.',
        insufficient_xp: 'Insufficient XP',
        insufficient_xp_desc: 'You do not have enough XP to place this bet. Your current XP is **{xp}**.',
        insufficient_xp_opponent: '<@{opponent}> does not have enough XP (**{xp}**) to match your bet of **{bet}**.',
        challenge_error: 'Challenge Error',
        challenge_self: 'You cannot challenge yourself to Rock, Paper, Scissors!',
        challenge_bot: 'You cannot challenge other bots. Only challenge humans or Nora!',
        expired_title: '🎮 Challenge Expired',
        expired_desc: 'You took too long to make your move! Challenge has ended.',
        cancelled_title: '⚔️ Match Cancelled',
        cancelled_desc: 'One or both players failed to make their choices in time!',
        feature_disabled: 'Feature Disabled',

        // Rock Paper Scissors
        rps_title: 'Nora Arena • Rock Paper Scissors',
        rps_challenge_title: '🎮 Challenge Nora!',
        rps_challenge_desc: 'Choose your move to play against Nora!\n{bet_info}',
        rps_pvp_title: '⚔️ Rock, Paper, Scissors Challenge!',
        rps_pvp_desc: '<@{challenger}> has challenged <@{opponent}> to a match of Rock, Paper, Scissors!\n\nBoth players, please make your choices below!\n{bet_info}',
        rps_bet_info: '**XP Bet:** `{bet} XP` 🪙',
        rps_prize_info: '**XP Prize:** `{reward} XP` 🎁',
        rps_already_chosen: 'You have already made your choice!',
        rps_choice_recorded: 'You chose **{emoji} {choice}**! Waiting for {waiting_for}...',
        rps_choice_recorded_bot: 'You chose **{emoji} {choice}**! Waiting for opponent...',
        rps_draw_title: "🤝 It's a Draw!",
        rps_draw_desc: 'Both players chose **{emoji} {choice}**! No XP was exchanged.',
        rps_draw_desc_bot: "It's a draw! We both chose **{emoji} {choice}**!",
        rps_win_title: '🏆 {winner} Wins!',
        rps_win_desc: '<@{winner_id}>\'s **{win_emoji} {win_choice}** defeated <@{loser_id}>\'s **{lose_emoji} {lose_choice}**!',
        rps_win_desc_bot: '🎉 **You won!** Your **{win_emoji} {win_choice}** beats my **{lose_emoji} {lose_choice}**!\n+{xp} XP rewarded.',
        rps_lose_desc_bot: '😢 **You lost!** My **{win_emoji} {win_choice}** beats your **{lose_emoji} {lose_choice}**!{deduction}',
        rps_xp_deducted: '\n-**{bet} XP** deducted.',
        rps_xp_transferred: '\n\n🪙 **XP Transferred:** **{bet} XP** from <@{loser_id}> to <@{winner_id}>!',
        rps_xp_rewarded: '\n\n🎁 **XP Reward:** **{reward} XP** awarded to <@{winner_id}>!',
        rps_your_move: 'Your Move',
        rps_bot_move: "Nora's Move",
        rps_choice_rock: 'Rock 🪨',
        rps_choice_paper: 'Paper 📄',
        rps_choice_scissors: 'Scissors ✂️',

        // Guess Game
        guess_jackpot: '🎉 JACKPOT! You won!',
        guess_jackpot_desc: 'Incredible luck! The number was exactly **{number}** and you guessed it perfectly. You are amazing!',
        guess_close: '😅 So Close!',
        guess_close_desc: 'You were absolutely burning up! You guessed **{guess}**, but the secret number was **{number}**.',
        guess_warm: '🔍 Getting Warm!',
        guess_warm_desc: 'You guessed **{guess}**, but the secret number was **{number}**. Not too shabby!',
        guess_cold: '🥶 Ice Cold!',
        guess_cold_desc: 'Oof, you were way off! You guessed **{guess}**, but the true number was **{number}**. Better luck next time.',

        // Profile / Card
        profile_title: 'Nora Member Card',
        profile_rank: 'Rank',
        profile_level: 'Level',
        profile_xp: 'XP',
        profile_voice_xp: 'Voice XP',
        profile_votes: 'Total Votes',
        profile_chat_xp: 'Chat XP',
        profile_joined: 'Joined',
        profile_achievements: 'Achievements',
        profile_active_multiplier: 'Active Multiplier',

        card_user_info: 'User Info',
        card_account_created: 'Account Created',
        card_joined_server: 'Joined Server',
        card_permissions: 'Permissions',
        card_leveling: 'Leveling',
        card_top_roles: 'Top Roles',
        card_roblox_connection: 'Roblox Connection',
        card_events: 'Events',
        card_delete_my_data: 'Delete My Personal Leveling Data',
        card_personal_card: '{username}\'s Personal Card',
        card_action_denied: 'Action Denied',
        card_no_card_bot: 'I do not have a profile card; I am your assistant!',
        card_desc: 'Here is the complete profile for <@{id}>.',
        card_roblox_linked: '✅ [Linked Profile](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ Not Linked',
        card_easter_egg_perfect: '🐰 **Easter 2026:** Perfect Completion ✨ (10 Eggs + Golden Egg)',
        card_easter_egg_complete: '🐰 **Easter 2026:** Complete (10 Eggs)',
        card_no_events: '*No events completed.*',
        lang_saved_title: '🌍 Language Preference Saved!',
        lang_saved_desc: 'Your preferred language for interacting with Nora has been set to **English**. This preference is synced with your global profile on the **Nora Studio Dashboard**.',
        action_denied: 'Action Denied',
        cannot_ban_self: 'You cannot ban yourself.',
        cannot_ban_bot: 'You cannot ban me using my own command!',
        cannot_modify_owner: 'You cannot modify the Server Owner.',
        user_not_found: 'User Not Found',
        user_not_found_desc: 'That user is not in this server. They may have already left or the ID is incorrect.',
        missing_perms: 'Missing Permissions',
        cannot_ban_member: 'I cannot ban <@{id}>. Their role might be higher than mine, or they are the server owner.',
        hierarchy_error: 'Hierarchy Error',
        hierarchy_error_desc: 'You cannot ban <@{id}> because their highest role is equal to or higher than yours.',
        bot_perms_error: 'Bot Permission Error',
        bot_perms_error_desc: 'I lack the **Ban Members** permission. Please update my roles.',
        bot_hierarchy_error: 'Bot Hierarchy Error',
        bot_hierarchy_error_desc: 'I cannot ban <@{id}> because their highest role is equal to or higher than my highest role.',
        user_banned: 'User Banned',
        user_banned_desc: '**{tag}** has been banned successfully.\n**Reason:** {reason}',
        execution_error: 'Execution Error',
        execution_error_desc: 'An unexpected error occurred. Please check my permissions and try again.',
        profile_last_message: 'Last Message',
        profile_progression: 'Progression Path',
        profile_server_rank: 'Server Rank',
        profile_card_header: '{username}\'s Rank Profile',
        profile_never: 'Never',
        lb_title: 'Server Leaderboard - {name}',
        lb_your_stats: 'Your Stats',
        lb_user_stats: 'Rank: **#{rank}** | Level: **{level}** | XP: **{xp}**',
        lb_unknown: 'Rank: **Unknown** (Send some messages to earn XP!)',
        lb_footer: 'Page {page} of {pages} | Requested by {tag}',
        lb_empty: 'No one has gained any XP yet. Be the first!',
        lb_empty_title: 'Empty Leaderboard',
        ask_title: 'Nora AI Analysis',
        ask_footer: 'Private & Secure Query',
        ask_no_key: 'The generative AI module is not configured. Server owner needs to add an API key.',
        ask_offline: 'AI Offline',
        ask_rate_limited: 'Rate Limited',
        ask_rate_limited_desc: 'Slow down! Please wait a moment before asking another question.',
        config_main_title: 'Nora Settings',
        config_main_desc: 'Configure how Nora works in your server. Most features are automated for simplicity.',
        config_placeholder: 'Choose a category...',
        config_premium_label: 'Premium Users',
        config_premium_desc: 'View all members and analytics.',
        config_safety_label: 'Safety & Anti-Raid',
        config_safety_desc: 'Stop bot raids and new accounts.',
        config_automod_label: 'Chat Safety (AutoMod)',
        config_automod_desc: 'Filter bad words and scam links automatically.',
        config_spam_label: 'Spam Control',
        config_spam_desc: 'Prevent users from flooding chat.',
        config_logging_label: 'Member Logs',
        config_logging_desc: 'Keep track of joins, leaves, and edits.',
        config_levels_label: 'Leveling & XP',
        config_levels_desc: 'Reward active chatters with ranks.',
        config_warnings_label: 'Strikes & Bans',
        config_warnings_desc: 'Manage how users are punished for bad behavior.',
        config_ticketing_label: 'Support Tickets',
        config_ticketing_desc: 'Help members with a private ticket system.',
        config_verify_label: 'Join Verification',
        config_verify_desc: 'Verify new members before they join.',
        config_selfroles_label: 'Self Roles',
        config_selfroles_desc: 'Create interactive role panels.',
        config_extras_label: 'Fun & Games',
        config_extras_desc: 'Welcomer, Counting game, and more.',
        config_boosts_label: 'Server Boosts',
        config_boosts_desc: 'Track boosts and reward boosters.',
        config_roblox_label: 'Roblox Verification',
        config_roblox_desc: 'Premium: Link Roblox accounts to roles.',
        config_ai_label: 'AI Settings',
        config_ai_desc: 'Change Nora\'s AI engine and personality.',
        config_back_to_menu: 'Back to Menu',

        // Kick Command
        cannot_kick_self: 'You cannot kick yourself.',
        cannot_kick_member: 'I cannot kick <@{id}>. Their roles may be higher or they are the owner.',
        cannot_kick_bot: 'You cannot kick me using my own command!',
        user_kicked: 'User Kicked',
        user_kicked_desc: '**{tag}** has been kicked successfully.\n**Reason:** {reason}',

        // Rank Command
        rank_no_data_title: 'No Rank Data',
        rank_no_data_desc: '**{username}** has not earned any XP in this server yet.',
        rank_nora_title: 'Nora is Supreme',
        rank_nora_desc: 'I do not have a rank profile; I am simply here to assist you!',

        // Help Command
        help_title: 'Nora Directory',
        help_desc: 'Nora is a comprehensive utility and management assistant. Below is the command index and required permissions for server administrators and members.',
        help_section_progression: 'User Profiles & Progression',
        help_section_progression_val: '`/rank` - View personal level data.\n`/leaderboard` - View server rankings.\n`/mycard` - Manage personal profile.\n*(Permissions: Available to all users)*',
        help_section_setup: 'System Configuration',
        help_section_setup_val: '`/setup dashboard` - Open the centralized management dashboard.\n`/info` - View technical telemetry.\n*(Permissions: Manage Server required for /setup)*',
        help_section_moderation: 'Server Moderation',
        help_section_moderation_val: '`/ban` - Ban a member.\n`/kick` - Kick a member.\n`/warn` - Issue a formal warning.\n`/purge` - Bulk delete messages.\n*(Permissions: Ban/Kick Members, Manage Messages required respectively)*',
        help_section_ai: 'Intelligence Engine',
        help_section_ai_val: '`/ask` - Query the Aura Neural Engine.\n*(Permissions: Available to all users)*',
        help_footer: 'Nora Documentation',

        // Info Command
        info_title: 'Core Status Report',
        info_desc: 'Nora has been online for **{uptime}** without interruption.',
        info_tech_specs: 'Technical Specifications',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nPlatform: `{platform}`',
        info_network: 'Network Connectivity',
        info_network_val: 'Servers: `{servers}`\nUsers: `{users}`\nChannels: `{channels}`\nLatency: `{latency}ms`',
        info_data: 'Data & Memory Allocation',
        info_data_val: 'Database: `SQLite3`\nMemory Usage: `{memory} MB` / `{total_memory} GB`\nActive Profiles: `{profiles}`\nProtected Servers: `{protected_servers}`',
        info_ai: 'Aura AI Architecture',
        info_ai_val: 'Engines: `Qwen 1.8B Local`, `Gemini 1.5 Flash`, `GPT-4o-Mini`\nWeb Grounding: `ACTIVE` (Real-Time Search)\nMultimodal Vision: `ONLINE` (1 Image / 6 Hours)\nMemory Injection: `DEEP` (Auto Context Recall)',
        info_modules: 'System Modules',
        info_modules_val: '```diff\n+ Core Mainframe: STABLE\n+ Advanced AutoMod: ONLINE\n+ Dynamic Leveling: HEALTHY\n+ Tri-AI Engine: NOMINAL\n```',
        info_footer: 'Nora V18 Global Status - Enterprise Edition'
    },
    es: {
        // Common / General
        database_error: 'Error de Base de Datos',
        db_init_fail: 'No se pudo inicializar tu perfil de niveles.',
        insufficient_xp: 'XP Insuficiente',
        insufficient_xp_desc: 'No tienes suficiente XP para realizar esta apuesta. Tu XP actual es **{xp}**.',
        insufficient_xp_opponent: '<@{opponent}> no tiene suficiente XP (**{xp}**) para igualar tu apuesta de **{bet}**.',
        challenge_error: 'Error de Desafío',
        challenge_self: '¡No puedes desafiarte a ti mismo a Piedra, Papel o Tijera!',
        challenge_bot: 'No puedes desafiar a otros bots. ¡Solo desafía a humanos o a Nora!',
        expired_title: '🎮 Desafío Expirado',
        expired_desc: '¡Tardaste demasiado en hacer tu movimiento! El desafío ha terminado.',
        cancelled_title: '⚔️ Partida Cancelada',
        cancelled_desc: '¡Uno o ambos jugadores no hicieron su elección a tiempo!',
        feature_disabled: 'Función Desactivada',

        // Rock Paper Scissors
        rps_title: 'Arena Nora • Piedra Papel Tijera',
        rps_challenge_title: '🎮 ¡Desafía a Nora!',
        rps_challenge_desc: '¡Elige tu movimiento para jugar contra Nora!\n{bet_info}',
        rps_pvp_title: '⚔️ ¡Desafío de Piedra, Papel o Tijera!',
        rps_pvp_desc: '¡<@{challenger}> ha desafiado a <@{opponent}> a una partida de Piedra, Papel o Tijera!\n\n¡Ambos jugadores, por favor elijan su movimiento abajo!\n{bet_info}',
        rps_bet_info: '**Apuesta de XP:** `{bet} XP` 🪙',
        rps_prize_info: '**Premio de XP:** `{reward} XP` 🎁',
        rps_already_chosen: '¡Ya has hecho tu elección!',
        rps_choice_recorded: '¡Elegiste **{emoji} {choice}**! Esperando por {waiting_for}...',
        rps_choice_recorded_bot: '¡Elegiste **{emoji} {choice}**! Esperando al oponente...',
        rps_draw_title: '🤝 ¡Es un Empate!',
        rps_draw_desc: '¡Ambos jugadores eligieron **{emoji} {choice}**! No se intercambió XP.',
        rps_draw_desc_bot: '¡Es un empate! ¡Ambos elegimos **{emoji} {choice}**!',
        rps_win_title: '🏆 ¡Ganó {winner}!',
        rps_win_desc: '¡La **{win_emoji} {win_choice}** de <@{winner_id}> derrotó a la **{lose_emoji} {lose_choice}** de <@{loser_id}>!',
        rps_win_desc_bot: '🎉 **¡Ganaste!** ¡Mi **{lose_emoji} {lose_choice}** fue derrotada por tu **{win_emoji} {win_choice}**!\nRecibes +**{xp} XP**.',
        rps_lose_desc_bot: '😢 **¡Perdiste!** ¡Mi **{win_emoji} {win_choice}** vence a tu **{lose_emoji} {lose_choice}**!{deduction}',
        rps_xp_deducted: '\nSe dedujeron -**{bet} XP**.',
        rps_xp_transferred: '\n\n🪙 **XP Transferido:** ¡**{bet} XP** de <@{loser_id}> a <@{winner_id}>!',
        rps_xp_rewarded: '\n\n🎁 **Recompensa de XP:** ¡**{reward} XP** otorgados a <@{winner_id}>!',
        rps_your_move: 'Tu Movimiento',
        rps_bot_move: 'Movimiento de Nora',
        rps_choice_rock: 'Piedra 🪨',
        rps_choice_paper: 'Papel 📄',
        rps_choice_scissors: 'Tijera ✂️',

        // Guess Game
        guess_jackpot: '🎉 ¡PREMIO MAYOR! ¡Ganaste!',
        guess_jackpot_desc: '¡Increíble suerte! El número era exactamente **{number}** y lo adivinaste perfectamente. ¡Eres asombroso!',
        guess_close: '😅 ¡Tan Cerca!',
        guess_close_desc: '¡Estuviste a punto de quemarte! Adivinaste **{guess}**, pero el número secreto era **{number}**.',
        guess_warm: '🔍 ¡Calentando!',
        guess_warm_desc: 'Adivinaste **{guess}**, pero el número secreto era **{number}**. ¡Nada mal!',
        guess_cold: '🥶 ¡Congelado!',
        guess_cold_desc: '¡Uff, estuviste muy lejos! Adivinaste **{guess}**, pero el número real era **{number}**. Más suerte la próxima vez.',

        // Profile / Card
        profile_title: 'Tarjeta de Miembro Nora',
        profile_rank: 'Rango',
        profile_level: 'Nivel',
        profile_xp: 'XP',
        profile_voice_xp: 'XP de Voz',
        profile_votes: 'Votos Totales',
        profile_chat_xp: 'XP de Chat',
        profile_joined: 'Unido',
        profile_achievements: 'Logros',
        profile_active_multiplier: 'Multiplicador Activo',

        card_user_info: 'Información de Usuario',
        card_account_created: 'Cuenta Creada',
        card_joined_server: 'Unido al Servidor',
        card_permissions: 'Permisos',
        card_leveling: 'Nivelación',
        card_top_roles: 'Roles Principales',
        card_roblox_connection: 'Conexión de Roblox',
        card_events: 'Eventos',
        card_delete_my_data: 'Eliminar Mis Datos de Nivel',
        card_personal_card: 'Tarjeta Personal de {username}',
        card_action_denied: 'Acción Denegada',
        card_no_card_bot: 'No tengo una tarjeta de perfil; ¡soy tu asistente!',
        card_desc: 'Aquí está el perfil completo de <@{id}>.',
        card_roblox_linked: '✅ [Perfil Enlazado](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ No Enlazado',
        card_easter_egg_perfect: '🐰 **Pascua 2026:** ¡Completado Perfecto! ✨ (10 Huevos + Huevo Dorado)',
        card_easter_egg_complete: '🐰 **Pascua 2026:** Completado (10 Huevos)',
        card_no_events: '*Ningún evento completado.*',
        lang_saved_title: '🌍 ¡Preferencia de Idioma Guardada!',
        lang_saved_desc: 'Tu idioma preferido para interactuar con Nora ha sido establecido en **Español**. Esta preferencia se ha sincronizado con tu perfil global en el **Panel de Control de Nora Studio**.',
        action_denied: 'Acción Denegada',
        cannot_ban_self: 'No puedes expulsarte a ti mismo.',
        cannot_ban_bot: '¡No puedes expulsarme usando mi propio comando!',
        cannot_modify_owner: 'No puedes modificar al Propietario del Servidor.',
        user_not_found: 'Usuario No Encontrado',
        user_not_found_desc: 'Ese usuario no está en este servidor. Puede que haya salido o el ID sea incorrecto.',
        missing_perms: 'Permisos Faltantes',
        cannot_ban_member: 'No puedo expulsar a <@{id}>. Su rol puede ser mayor que el mío o es el propietario del servidor.',
        hierarchy_error: 'Error de Jerarquía',
        hierarchy_error_desc: 'No puedes expulsar a <@{id}> porque su rol más alto es igual o superior al tuyo.',
        bot_perms_error: 'Error de Permiso del Bot',
        bot_perms_error_desc: 'Me falta el permiso de **Banquear Miembros**. Por favor actualiza mis roles.',
        bot_hierarchy_error: 'Error de Jerarquía del Bot',
        bot_hierarchy_error_desc: 'No puedo expulsar a <@{id}> porque su rol más alto es igual o superior a mi rol más alto.',
        user_banned: 'Usuario Expulsado',
        user_banned_desc: '**{tag}** ha sido expulsado exitosamente.\n**Motivo:** {reason}',
        execution_error: 'Error de Ejecución',
        execution_error_desc: 'Ocurrió un error inesperado. Por favor comprueba mis permisos e inténtalo de nuevo.',
        profile_last_message: 'Último Mensaje',
        profile_progression: 'Progreso de Nivel',
        profile_server_rank: 'Rango del Servidor',
        profile_card_header: 'Perfil de Rango de {username}',
        profile_never: 'Nunca',
        lb_title: 'Tabla de Clasificación del Servidor - {name}',
        lb_your_stats: 'Tus Estadísticas',
        lb_user_stats: 'Rango: **#{rank}** | Nivel: **{level}** | XP: **{xp}**',
        lb_unknown: 'Rango: **Desconocido** (¡Envía mensajes para ganar XP!)',
        lb_footer: 'Página {page} of {pages} | Solicitado por {tag}',
        lb_empty: 'Nadie ha ganado XP todavía. ¡Sé el primero!',
        lb_empty_title: 'Tabla de Clasificación Vacía',
        ask_title: 'Análisis de IA de Nora',
        ask_footer: 'Consulta Privada y Segura',
        ask_no_key: 'El módulo de IA generativa no está configurado. El propietario debe añadir una clave API.',
        ask_offline: 'IA Fuera de Línea',
        ask_rate_limited: 'Límite de Velocidad',
        ask_rate_limited_desc: '¡Desacelera! Por favor espera un momento antes de hacer otra pregunta.',
        config_main_title: 'Ajustes de Nora',
        config_main_desc: 'Configura cómo funciona Nora en tu servidor. La mayoría de las funciones están automatizadas.',
        config_placeholder: 'Elige una categoría...',
        config_premium_label: 'Usuarios Premium',
        config_premium_desc: 'Ver todos los miembros y analíticas.',
        config_safety_label: 'Seguridad y Anti-Raid',
        config_safety_desc: 'Detener ataques de bots y cuentas nuevas.',
        config_automod_label: 'Moderación Automática (AutoMod)',
        config_automod_desc: 'Filtrar palabras malsonantes y enlaces de estafa.',
        config_spam_label: 'Control de Spam',
        config_spam_desc: 'Evitar que los usuarios inunden el chat.',
        config_logging_label: 'Registros de Miembros',
        config_logging_desc: 'Hacer seguimiento de ingresos, salidas y ediciones.',
        config_levels_label: 'Nivelación y XP',
        config_levels_desc: 'Recompensar a los usuarios activos con rangos.',
        config_warnings_label: 'Sanciones y Bans',
        config_warnings_desc: 'Administrar cómo se castiga el comportamiento indebido.',
        config_ticketing_label: 'Tickets de Soporte',
        config_ticketing_desc: 'Ayudar a los miembros con canales privados.',
        config_verify_label: 'Verificación de Entrada',
        config_verify_desc: 'Verificar nuevos miembros antes de que ingresen.',
        config_selfroles_label: 'Auto Roles',
        config_selfroles_desc: 'Crear paneles de roles interactivos.',
        config_extras_label: 'Juegos y Más',
        config_extras_desc: 'Bienvenida, juego de contar y más.',
        config_boosts_label: 'Mejoras de Servidor (Boosts)',
        config_boosts_desc: 'Seguir mejoras y premiar a los usuarios.',
        config_roblox_label: 'Verificación de Roblox',
        config_roblox_desc: 'Premium: Vincular cuentas de Roblox a roles.',
        config_ai_label: 'Ajustes de IA',
        config_ai_desc: 'Cambiar el motor de IA de Nora.',
        config_back_to_menu: 'Volver al Menú',

        // Kick Command
        cannot_kick_self: 'No puedes expulsarte a ti mismo.',
        cannot_kick_member: 'No puedo expulsar a <@{id}>. Su nivel de roles puede ser superior o es el propietario.',
        cannot_kick_bot: '¡No puedes expulsarme a mí usando mi propio comando!',
        user_kicked: 'Usuario Expulsado',
        user_kicked_desc: '**{tag}** ha sido expulsado exitosamente.\n**Motivo:** {reason}',

        // Rank Command
        rank_no_data_title: 'Sin Datos de Rango',
        rank_no_data_desc: '**{username}** aún no ha ganado XP en este servidor.',
        rank_nora_title: 'Nora es Suprema',
        rank_nora_desc: 'No tengo un perfil de rango; ¡estoy aquí para ayudarte!',

        // Help Command
        help_title: 'Directorio de Nora',
        help_desc: 'Nora es una asistente completa de utilidad y gestión. A continuación se muestra el índice de comandos y los permisos necesarios.',
        help_section_progression: 'Perfiles de Usuario y Progresión',
        help_section_progression_val: '`/rank` - Ver datos de nivel personal.\n`/leaderboard` - Ver clasificación del servidor.\n`/mycard` - Gestionar perfil personal.\n*(Permisos: Disponible para todos)*',
        help_section_setup: 'Configuración del Sistema',
        help_section_setup_val: '`/setup dashboard` - Abrir el panel de administración central.\n`/info` - Ver telemetría técnica del sistema.\n*(Permisos: Se requiere Gestionar Servidor para /setup)*',
        help_section_moderation: 'Moderación del Servidor',
        help_section_moderation_val: '`/ban` - Banear a un miembro.\n`/kick` - Expulsar a un miembro.\n`/warn` - Emitir una advertencia formal.\n`/purge` - Eliminar mensajes en masa.\n*(Permisos: Banear/Expulsar Miembros, Gestionar Mensajes requeridos)*',
        help_section_ai: 'Motor de Inteligencia',
        help_section_ai_val: '`/ask` - Consultar al Motor Neural Aura.\n*(Permisos: Disponible para todos)*',
        help_footer: 'Documentación de Nora',

        // Info Command
        info_title: 'Informe de Estado Central',
        info_desc: 'Nora ha estado en línea durante **{uptime}** sin interrupción.',
        info_tech_specs: 'Especificaciones Técnicas',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nPlataforma: `{platform}`',
        info_network: 'Conectividad de Red',
        info_network_val: 'Servidores: `{servers}`\nUsuarios: `{users}`\nCanales: `{channels}`\nLatencia: `{latency}ms`',
        info_data: 'Asignación de Memoria y Datos',
        info_data_val: 'Base de datos: `SQLite3`\nUso de memoria: `{memory} MB` / `{total_memory} GB`\nPerfiles activos: `{profiles}`\nServidores protegidos: `{protected_servers}`',
        info_ai: 'Arquitectura de IA Aura',
        info_ai_val: 'Motores: `Qwen 1.8B Local`, `Gemini 1.5 Flash`, `GPT-4o-Mini`\nBúsqueda Web: `ACTIVA` (Búsqueda en Tiempo Real)\nVisión Multimodal: `ONLINE` (1 Imagen / 6 Horas)\nInyección de Memoria: `DEEP` (Auto Recuperación de Contexto)',
        info_modules: 'Módulos del Sistema',
        info_modules_val: '```diff\n+ Unidad Central: ESTABLE\n+ AutoMod Avanzado: ONLINE\n+ Nivelación Dinámica: SALUDABLE\n+ Motor Tri-IA: NOMINAL\n```',
        info_footer: 'Nora V18 Estado Global - Edición Empresarial'
    },
    fr: {
        database_error: 'Erreur de base de données',
        db_init_fail: 'Impossible d\'initialiser votre profil de niveau.',
        insufficient_xp: 'XP insuffisant',
        insufficient_xp_desc: 'Vous n\'avez pas assez d\'XP pour placer ce pari. Votre XP actuel est de **{xp}**.',
        insufficient_xp_opponent: '<@{opponent}> n\'a pas assez d\'XP (**{xp}**) pour égaler votre pari de **{bet}**.',
        challenge_error: 'Erreur de défi',
        challenge_self: 'Vous ne pouvez pas vous défier vous-même au jeu Pierre, Papier, Ciseaux !',
        challenge_bot: 'Vous ne pouvez pas défier d\'autres bots. Ne défiez que des humains ou Nora !',
        expired_title: '🎮 Défi expiré',
        expired_desc: 'Vous avez mis trop de temps à faire votre choix ! Le défi est terminé.',
        cancelled_title: '⚔️ Match annulé',
        cancelled_desc: 'L\'un des joueurs ou les deux n\'ont pas fait leur choix à temps !',
        feature_disabled: 'Fonctionnalité désactivée',
        rps_title: 'Arène de Nora • Pierre Papier Ciseaux',
        rps_challenge_title: '🎮 Défier Nora !',
        rps_challenge_desc: 'Choisissez votre coup pour jouer contre Nora !\n{bet_info}',
        rps_pvp_title: '⚔️ Défi Pierre, Papier, Ciseaux !',
        rps_pvp_desc: '<@{challenger}> a défié <@{opponent}> dans un match de Pierre, Papier, Ciseaux !\n\nLes deux joueurs, veuillez faire vos choix ci-dessous !\n{bet_info}',
        rps_bet_info: '**Pari XP :** `{bet} XP` 🪙',
        rps_prize_info: '**Prix XP :** `{reward} XP` 🎁',
        rps_already_chosen: 'Vous avez déjà fait votre choix !',
        rps_choice_recorded: 'Vous avez choisi **{emoji} {choice}** ! En attente de {waiting_for}...',
        rps_choice_recorded_bot: 'Vous avez choisi **{emoji} {choice}** ! En attente de l\'adversaire...',
        rps_draw_title: '🤝 C\'est une égalité !',
        rps_draw_desc: 'Les deux joueurs ont choisi **{emoji} {choice}** ! Aucun XP n\'a été échangé.',
        rps_draw_desc_bot: 'Match nul ! Nous avons tous les deux choisi **{emoji} {choice}** !',
        rps_win_title: '🏆 {winner} Gagne !',
        rps_win_desc: 'Le **{win_emoji} {win_choice}** de <@{winner_id}> a battu le **{lose_emoji} {lose_choice}** de <@{loser_id}> !',
        rps_win_desc_bot: '🎉 **Vous avez gagné !** Votre **{win_emoji} {win_choice}** bat mon **{lose_emoji} {lose_choice}** !\n+{xp} XP accordés.',
        rps_lose_desc_bot: '😢 **Vous avez perdu !** Mon **{win_emoji} {win_choice}** bat votre **{lose_emoji} {lose_choice}** !{deduction}',
        rps_xp_deducted: '\n-**{bet} XP** déduits.',
        rps_xp_transferred: '\n\n🪙 **XP transférés :** **{bet} XP** de <@{loser_id}> à <@{winner_id}> !',
        rps_xp_rewarded: '\n\n🎁 **Récompense XP :** **{reward} XP** accordés à <@{winner_id}> !',
        rps_your_move: 'Votre coup',
        rps_bot_move: 'Coup de Nora',
        rps_choice_rock: 'Pierre 🪨',
        rps_choice_paper: 'Papier 📄',
        rps_choice_scissors: 'Ciseaux ✂️',
        guess_jackpot: '🎉 JACKPOT ! Vous avez gagné !',
        guess_jackpot_desc: 'Incroyable chance ! Le nombre était exactement **{number}** et vous l\'avez deviné parfaitement. Vous êtes formidable !',
        guess_close: '😅 Si proche !',
        guess_close_desc: 'C\'était brûlant ! Vous avez deviné **{guess}**, mais le nombre secret était **{number}**.',
        guess_warm: '🔍 Ça chauffe !',
        guess_warm_desc: 'Vous avez deviné **{guess}**, mais le nombre secret était **{number}**. Pas mal !',
        guess_cold: '🥶 Glacial !',
        guess_cold_desc: 'Ouf, vous étiez loin ! Vous avez deviné **{guess}**, mais le vrai nombre était **{number}**. Plus de chance la prochaine fois.',
        profile_title: 'Carte de membre de Nora',
        profile_rank: 'Rang',
        profile_level: 'Niveau',
        profile_xp: 'XP',
        profile_voice_xp: 'XP Vocaux',
        profile_votes: 'Votes Totaux',
        profile_chat_xp: 'XP Écrits',
        profile_joined: 'Rejoint',
        profile_achievements: 'Succès',
        profile_active_multiplier: 'Multiplicateur actif',
        card_user_info: 'Infos utilisateur',
        card_account_created: 'Compte créé',
        card_joined_server: 'Rejoint le serveur',
        card_permissions: 'Permissions',
        card_leveling: 'Niveaux',
        card_top_roles: 'Meilleurs rôles',
        card_roblox_connection: 'Connexion Roblox',
        card_events: 'Événements',
        card_delete_my_data: 'Supprimer mes données de niveau',
        card_personal_card: 'Carte personnelle de {username}',
        card_action_denied: 'Action refusée',
        card_no_card_bot: 'Je n\'ai pas de carte de profil ; je suis votre assistante !',
        card_desc: 'Voici le profil complet de <@{id}>.',
        card_roblox_linked: '✅ [Profil lié](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ Non lié',
        card_easter_egg_perfect: '🐰 **Pâques 2026 :** Complétion parfaite ✨ (10 Œufs + Œuf d\'or)',
        card_easter_egg_complete: '🐰 **Pâques 2026 :** Terminé (10 Œufs)',
        card_no_events: '*Aucun événement complété.*',
        lang_saved_title: '🌍 Préférence de langue enregistrée !',
        lang_saved_desc: 'Votre langue préférée pour interagir avec Nora a été définie sur **Français**. Cette préférence est synchronisée avec votre profil global sur le **Tableau de bord Nora Studio**.',
        config_main_title: 'Paramètres de Nora',
        config_main_desc: 'Configurez le fonctionnement de Nora sur votre serveur. La plupart des fonctionnalités sont automatisées.',
        config_placeholder: 'Choisissez une catégorie...',
        config_premium_label: 'Membres Premium',
        config_premium_desc: 'Afficher les membres et analyses.',
        config_safety_label: 'Sécurité & Anti-Raid',
        config_safety_desc: 'Bloquer les raids de bots et nouveaux comptes.',
        config_automod_label: 'Sécurité du chat (AutoMod)',
        config_automod_desc: 'Filtrer les gros mots et liens de phishing.',
        config_spam_label: 'Contrôle du Spam',
        config_spam_desc: 'Empêcher les utilisateurs de saturer le chat.',
        config_logging_label: 'Journaux des membres',
        config_logging_desc: 'Suivre les arrivées, départs et modifications.',
        config_levels_label: 'Niveaux & XP',
        config_levels_desc: 'Récompenser les bavards actifs avec des rangs.',
        config_warnings_label: 'Avertissements & Bans',
        config_warnings_desc: 'Gérer les sanctions des mauvais comportements.',
        config_ticketing_label: 'Tickets de Support',
        config_ticketing_desc: 'Aider les membres via un système de tickets privés.',
        config_verify_label: 'Vérification d\'entrée',
        config_verify_desc: 'Vérifier les membres avant leur adhésion.',
        config_selfroles_label: 'Rôles autonomes',
        config_selfroles_desc: 'Créer des panneaux de rôles interactifs.',
        config_extras_label: 'Jeux & Divertissements',
        config_extras_desc: 'Message de bienvenue, jeu de comptage, etc.',
        config_boosts_label: 'Boosts de Serveur',
        config_boosts_desc: 'Suivre les boosts et récompenser les membres.',
        config_roblox_label: 'Vérification Roblox',
        config_roblox_desc: 'Premium : Lier les comptes Roblox aux rôles.',
        config_ai_label: 'Paramètres IA',
        config_ai_desc: 'Changer le moteur d\'IA de Nora.',
        config_back_to_menu: 'Retour au menu'
    },
    de: {
        database_error: 'Datenbankfehler',
        db_init_fail: 'Ihr Level-Profil konnte nicht initialisiert werden.',
        insufficient_xp: 'Ungenügend XP',
        insufficient_xp_desc: 'Sie haben nicht genug XP, um diesen Einsatz zu platzieren. Ihre aktuellen XP sind **{xp}**.',
        insufficient_xp_opponent: '<@{opponent}> hat nicht genug XP (**{xp}**), um Ihren Einsatz von **{bet}** auszugleichen.',
        challenge_error: 'Herausforderungsfehler',
        challenge_self: 'Sie können sich nicht selbst zu Schere, Stein, Papier herausfordern!',
        challenge_bot: 'Sie können keine anderen Bots herausfordern. Fordern Sie nur Menschen oder Nora heraus!',
        expired_title: '🎮 Herausforderung abgelaufen',
        expired_desc: 'Sie haben zu lange gebraucht, um Ihren Zug zu machen! Die Herausforderung ist beendet.',
        cancelled_title: '⚔️ Spiel abgebrochen',
        cancelled_desc: 'Einer oder beide Spieler haben ihre Auswahl nicht rechtzeitig getroffen!',
        feature_disabled: 'Funktion deaktiviert',
        rps_title: 'Nora Arena • Schere Stein Papier',
        rps_challenge_title: '🎮 Nora herausfordern!',
        rps_challenge_desc: 'Wählen Sie Ihren Zug, um gegen Nora zu spielen!\n{bet_info}',
        rps_pvp_title: '⚔️ Schere, Stein, Papier Herausforderung!',
        rps_pvp_desc: '<@{challenger}> hat <@{opponent}> zu einem Match Schere, Stein, Papier herausgefordert!\n\nBeide Spieler treffen bitte unten ihre Wahl!\n{bet_info}',
        rps_bet_info: '**XP Einsatz:** `{bet} XP` 🪙',
        rps_prize_info: '**XP Gewinn:** `{reward} XP` 🎁',
        rps_already_chosen: 'Sie haben Ihre Wahl bereits getroffen!',
        rps_choice_recorded: 'Sie haben **{emoji} {choice}** gewählt! Warten auf {waiting_for}...',
        rps_choice_recorded_bot: 'Sie haben **{emoji} {choice}** gewählt! Warten auf Gegner...',
        rps_draw_title: '🤝 Unentschieden!',
        rps_draw_desc: 'Beide Spieler haben **{emoji} {choice}** gewählt! Es wurden keine XP ausgetauscht.',
        rps_draw_desc_bot: 'Unentschieden! Wir haben beide **{emoji} {choice}** gewählt!',
        rps_win_title: '🏆 {winner} gewinnt!',
        rps_win_desc: '<@{winner_id}>s **{win_emoji} {win_choice}** schlägt <@{loser_id}>s **{lose_emoji} {lose_choice}**!',
        rps_win_desc_bot: '🎉 **Sie haben gewonnen!** Ihr **{win_emoji} {win_choice}** schlägt mein **{lose_emoji} {lose_choice}**!\n+{xp} XP erhalten.',
        rps_lose_desc_bot: '😢 **Sie haben verloren!** Mein **{win_emoji} {win_choice}** schlägt Ihr **{lose_emoji} {lose_choice}**!{deduction}',
        rps_xp_deducted: '\n-**{bet} XP** abgezogen.',
        rps_xp_transferred: '\n\n🪙 **XP Übertragen:** **{bet} XP** von <@{loser_id}> an <@{winner_id}>!',
        rps_xp_rewarded: '\n\n🎁 **XP Belohnung:** **{reward} XP** an <@{winner_id}> verliehen!',
        rps_your_move: 'Ihr Zug',
        rps_bot_move: 'Noras Zug',
        rps_choice_rock: 'Stein 🪨',
        rps_choice_paper: 'Papier 📄',
        rps_choice_scissors: 'Schere ✂️',
        guess_jackpot: '🎉 JACKPOT! Sie haben gewonnen!',
        guess_jackpot_desc: 'Unglaubliches Glück! Die Zahl war genau **{number}** und Sie haben sie perfekt erraten. Sie sind fantastisch!',
        guess_close: '😅 So nah dran!',
        guess_close_desc: 'Sie waren absolut heiß! Sie haben **{guess}** getippt, aber die Geheimzahl war **{number}**.',
        guess_warm: '🔍 Es wird warm!',
        guess_warm_desc: 'Sie haben **{guess}** getippt, aber die Geheimzahl war **{number}**. Nicht übel!',
        guess_cold: '🥶 Eiskalt!',
        guess_cold_desc: 'Uff, Sie lagen völlig daneben! Sie haben **{guess}** getippt, aber die wahre Zahl war **{number}**. Viel Glück beim nächsten Mal.',
        profile_title: 'Nora Mitgliedskarte',
        profile_rank: 'Rang',
        profile_level: 'Level',
        profile_xp: 'XP',
        profile_voice_xp: 'Sprach XP',
        profile_votes: 'Stimmen Gesamt',
        profile_chat_xp: 'Chat XP',
        profile_joined: 'Beigetreten',
        profile_achievements: 'Erfolge',
        profile_active_multiplier: 'Aktiver Multiplikator',
        card_user_info: 'Benutzerinfo',
        card_account_created: 'Konto erstellt',
        card_joined_server: 'Server beigetreten',
        card_permissions: 'Berechtigungen',
        card_leveling: 'Leveling',
        card_top_roles: 'Beste Rollen',
        card_roblox_connection: 'Roblox Verbindung',
        card_events: 'Events',
        card_delete_my_data: 'Meine Leveling-Daten löschen',
        card_personal_card: '{username}s persönliche Karte',
        card_action_denied: 'Aktion verweigert',
        card_no_card_bot: 'Ich habe keine Profilkarte; ich bin Ihre Assistentin!',
        card_desc: 'Hier ist das vollständige Profil für <@{id}>.',
        card_roblox_linked: '✅ [Verknüpftes Profil](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ Nicht verknüpft',
        card_easter_egg_perfect: '🐰 **Ostern 2026:** Perfekter Abschluss ✨ (10 Eier + Goldenes Ei)',
        card_easter_egg_complete: '🐰 **Ostern 2026:** Abgeschlossen (10 Eier)',
        card_no_events: '*Keine Events abgeschlossen.*',
        lang_saved_title: '🌍 Sprachpräferenz gespeichert!',
        lang_saved_desc: 'Ihre bevorzugte Sprache für die Interaktion mit Nora wurde auf **Deutsch** festgelegt. Diese Einstellung wird mit Ihrem globalen Profil im **Nora Studio Dashboard** synchronisiert.',
        config_main_title: 'Nora-Einstellungen',
        config_main_desc: 'Konfigurieren Sie Nora für Ihren Server. Die meisten Funktionen sind automatisiert.',
        config_placeholder: 'Kategorie wählen...',
        config_premium_label: 'Premium-Mitglieder',
        config_premium_desc: 'Mitglieder und Analysen anzeigen.',
        config_safety_label: 'Sicherheit & Anti-Raid',
        config_safety_desc: 'Bot-Raids und neue Konten blockieren.',
        config_automod_label: 'Chat-Schutz (AutoMod)',
        config_automod_desc: 'Schimpfwörter und Betrugslinks filtern.',
        config_spam_label: 'Spam-Schutz',
        config_spam_desc: 'Spammen im Chat verhindern.',
        config_logging_label: 'Mitglieder-Logs',
        config_logging_desc: 'Beitritte, Austritte und Bearbeitungen verfolgen.',
        config_levels_label: 'Leveling & XP',
        config_levels_desc: 'Aktive Chatter mit Rängen belohnen.',
        config_warnings_label: 'Verwarnungen & Bans',
        config_warnings_desc: 'Umgang mit Fehlverhalten konfigurieren.',
        config_ticketing_label: 'Support-Tickets',
        config_ticketing_desc: 'Mitgliedern mit einem privaten Ticket-System helfen.',
        config_verify_label: 'Verifizierung',
        config_verify_desc: 'Neue Mitglieder vor dem Beitritt verifizieren.',
        config_selfroles_label: 'Selbst-Rollen',
        config_selfroles_desc: 'Interaktive Rollen-Panels erstellen.',
        config_extras_label: 'Spaß & Spiele',
        config_extras_desc: 'Welcomer, Zählspiel und mehr.',
        config_boosts_label: 'Server-Boosts',
        config_boosts_desc: 'Boosts verfolgen und Booster belohnen.',
        config_roblox_label: 'Roblox-Verifizierung',
        config_roblox_desc: 'Premium: Roblox-Konten mit Rollen verknüpfen.',
        config_ai_label: 'KI-Einstellungen',
        config_ai_desc: 'Noras KI-Gehirn konfigurieren.',
        config_back_to_menu: 'Zurück zum Menü'
    },
    pt: {
        database_error: 'Erro de Banco de Dados',
        db_init_fail: 'Não foi possível inicializar seu perfil de nível.',
        insufficient_xp: 'XP Insuficiente',
        insufficient_xp_desc: 'Você não tem XP suficiente para fazer esta aposta. Seu XP atual é **{xp}**.',
        insufficient_xp_opponent: '<@{opponent}> não tem XP suficiente (**{xp}**) para cobrir sua aposta de **{bet}**.',
        challenge_error: 'Erro de Desafio',
        challenge_self: 'Você não pode desafiar a si mesmo no Pedra, Papel ou Tesoura!',
        challenge_bot: 'Você não pode desafiar outros bots. Desafie apenas humanos ou a Nora!',
        expired_title: '🎮 Desafio Expirado',
        expired_desc: 'Você demorou muito para jogar! O desafio terminou.',
        cancelled_title: '⚔️ Partida Cancelada',
        cancelled_desc: 'Um ou ambos os jogadores não fizeram sua escolha a tempo!',
        feature_disabled: 'Recurso Desativado',
        rps_title: 'Arena Nora • Pedra Papel Tesoura',
        rps_challenge_title: '🎮 Desafiar a Nora!',
        rps_challenge_desc: 'Escolha sua jogada para jogar contra a Nora!\n{bet_info}',
        rps_pvp_title: '⚔️ Desafio de Pedra, Papel ou Tesoura!',
        rps_pvp_desc: '<@{challenger}> desafiou <@{opponent}> para uma partida de Pedra, Papel ou Tesoura!\n\nAmbos os jogadores, escolham sua jogada abaixo!\n{bet_info}',
        rps_bet_info: '**Aposta de XP:** `{bet} XP` 🪙',
        rps_prize_info: '**Prêmio de XP:** `{reward} XP` 🎁',
        rps_already_chosen: 'Você já fez sua escolha!',
        rps_choice_recorded: 'Você escolheu **{emoji} {choice}**! Aguardando {waiting_for}...',
        rps_choice_recorded_bot: 'Você escolheu **{emoji} {choice}**! Aguardando oponente...',
        rps_draw_title: '🤝 É um Empate!',
        rps_draw_desc: 'Ambos os jogadores escolheram **{emoji} {choice}**! Nenhum XP foi trocado.',
        rps_draw_desc_bot: 'Empate! Nós dois escolhemos **{emoji} {choice}**!',
        rps_win_title: '🏆 {winner} Venceu!',
        rps_win_desc: 'O **{win_emoji} {win_choice}** de <@{winner_id}> derrotou o **{lose_emoji} {lose_choice}** de <@{loser_id}>!',
        rps_win_desc_bot: '🎉 **Você venceu!** Sua jogada **{win_emoji} {win_choice}** vence o meu **{lose_emoji} {lose_choice}**!\n+{xp} XP concedidos.',
        rps_lose_desc_bot: '😢 **Você perdeu!** Minha jogada **{win_emoji} {win_choice}** vence o seu **{lose_emoji} {lose_choice}**!{deduction}',
        rps_xp_deducted: '\n-**{bet} XP** deduzidos.',
        rps_xp_transferred: '\n\n🪙 **XP Transferido:** **{bet} XP** de <@{loser_id}> para <@{winner_id}>!',
        rps_xp_rewarded: '\n\n🎁 **Recompensa de XP:** **{reward} XP** concedidos a <@{winner_id}>!',
        rps_your_move: 'Sua Jogada',
        rps_bot_move: 'Jogada da Nora',
        rps_choice_rock: 'Pedra 🪨',
        rps_choice_paper: 'Papel 📄',
        rps_choice_scissors: 'Tesoura ✂️',
        guess_jackpot: '🎉 ACERTOU EM CHEIO! Você ganhou!',
        guess_jackpot_desc: 'Sorte incrível! O número era exatamente **{number}** e você adivinhou perfeitamente. Você é fantástico!',
        guess_close: '😅 Quase lá!',
        guess_close_desc: 'Você estava pegando fogo! Você chutou **{guess}**, mas o número secreto era **{number}**.',
        guess_warm: '🔍 Está esquentando!',
        guess_warm_desc: 'Você chutou **{guess}**, mas o número secreto era **{number}**. Nada mal!',
        guess_cold: '🥶 Congelante!',
        guess_cold_desc: 'Opa, você passou longe! Você chutou **{guess}**, mas o verdadeiro número era **{number}**. Mais sorte na próxima vez.',
        profile_title: 'Cartão de Membro Nora',
        profile_rank: 'Classificação',
        profile_level: 'Nível',
        profile_xp: 'XP',
        profile_voice_xp: 'XP de Voz',
        profile_votes: 'Total de Votos',
        profile_chat_xp: 'XP de Chat',
        profile_joined: 'Entrou',
        profile_achievements: 'Conquistas',
        profile_active_multiplier: 'Multiplicador Ativo',
        card_user_info: 'Informações do Usuário',
        card_account_created: 'Conta Criada',
        card_joined_server: 'Entrou no Servidor',
        card_permissions: 'Permissões',
        card_leveling: 'Nível',
        card_top_roles: 'Principais Cargos',
        card_roblox_connection: 'Conexão Roblox',
        card_events: 'Eventos',
        card_delete_my_data: 'Excluir Meus Dados de Nível',
        card_personal_card: 'Cartão Pessoal de {username}',
        card_action_denied: 'Ação Negada',
        card_no_card_bot: 'Eu não tenho um cartão de perfil; sou apenas sua assistente!',
        card_desc: 'Aqui está o perfil completo de <@{id}>.',
        card_roblox_linked: '✅ [Perfil Vinculado](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ Não Vinculado',
        card_easter_egg_perfect: '🐰 **Páscoa 2026:** Conclusão Perfeita ✨ (10 Ovos + Ovo de Ouro)',
        card_easter_egg_complete: '🐰 **Pâscoa 2026:** Concluído (10 Ovos)',
        card_no_events: '*Nenhum evento concluído.*',
        lang_saved_title: '🌍 Preferência de Idioma Salva!',
        lang_saved_desc: 'Seu idioma preferido para interagir com a Nora foi definido como **Português**. Essa preferência foi sincronizada com seu perfil global no **Painel do Nora Studio**.',
        config_main_title: 'Configurações da Nora',
        config_main_desc: 'Configure o funcionamento da Nora no seu servidor. A maioria dos recursos é automatizada.',
        config_placeholder: 'Escolha uma categoria...',
        config_premium_label: 'Membros Premium',
        config_premium_desc: 'Ver membros e dados analíticos.',
        config_safety_label: 'Segurança e Anti-Raid',
        config_safety_desc: 'Bloquear ataques de bots e novas contas.',
        config_automod_label: 'Moderação Automática (AutoMod)',
        config_automod_desc: 'Filtrar palavrões e links maliciosos.',
        config_spam_label: 'Controle de Spam',
        config_spam_desc: 'Evitar mensagens em massa.',
        config_logging_label: 'Registros de Membros',
        config_logging_desc: 'Rastrear entradas, saídas e edições.',
        config_levels_label: 'Níveis e XP',
        config_levels_desc: 'Recompensar membros ativos com cargos.',
        config_warnings_label: 'Punições e Banimentos',
        config_warnings_desc: 'Gerenciar punições por mau comportamento.',
        config_ticketing_label: 'Tickets de Suporte',
        config_ticketing_desc: 'Ajudar membros com canais privados de suporte.',
        config_verify_label: 'Verificação de Entrada',
        config_verify_desc: 'Verificar novos membros antes de liberar acesso.',
        config_selfroles_label: 'Auto Cargos',
        config_selfroles_desc: 'Criar painéis interativos de cargos.',
        config_extras_label: 'Jogos e Extras',
        config_extras_desc: 'Mensagem de boas-vindas, jogo de contar e mais.',
        config_boosts_label: 'Boosts de Servidor',
        config_boosts_desc: 'Rastrear impulsos e premiar boosters.',
        config_roblox_label: 'Verificação do Roblox',
        config_roblox_desc: 'Premium: Vincular contas do Roblox a cargos.',
        config_ai_label: 'Ajustes de IA',
        config_ai_desc: 'Alterar o cérebro de IA da Nora.',
        config_back_to_menu: 'Voltar ao Menu'
    },
    it: {
        database_error: 'Errore Database',
        db_init_fail: 'Impossibile inizializzare il profilo dei livelli.',
        insufficient_xp: 'XP Insufficienti',
        insufficient_xp_desc: 'Non hai abbastanza XP per piazzare questa scommessa. I tuoi XP attuali sono **{xp}**.',
        insufficient_xp_opponent: '<@{opponent}> non ha abbastanza XP (**{xp}**) per coprire la tua scommessa di **{bet}**.',
        challenge_error: 'Errore Sfida',
        challenge_self: 'Non puoi sfidare te stesso a Carta, Forbici, Sasso!',
        challenge_bot: 'Non puoi sfidare altri bot. Sfida solo esseri umani o Nora!',
        expired_title: '🎮 Sfida Scaduta',
        expired_desc: 'Hai impiegato troppo tempo per fare la tua mossa! La sfida è terminata.',
        cancelled_title: '⚔️ Incontro Annullato',
        cancelled_desc: 'Uno o entrambi i giocatori non hanno effettuato la scelta in tempo!',
        feature_disabled: 'Funzionalità Disattivata',
        rps_title: 'Arena Nora • Carta Forbici Sasso',
        rps_challenge_title: '🎮 Sfida Nora!',
        rps_challenge_desc: 'Scegli la tua mossa per giocare contro Nora!\n{bet_info}',
        rps_pvp_title: '⚔️ Sfida di Carta, Forbici, Sasso!',
        rps_pvp_desc: '<@{challenger}> ha sfidato <@{opponent}> a una partita di Carta, Forbici, Sasso!\n\nEntrambi i giocatori, scegliete la vostra mossa qui sotto!\n{bet_info}',
        rps_bet_info: '**Scommessa XP:** `{bet} XP` 🪙',
        rps_prize_info: '**Premio XP:** `{reward} XP` 🎁',
        rps_already_chosen: 'Hai già effettuato la tua scelta!',
        rps_choice_recorded: 'Hai scelto **{emoji} {choice}**! In attesa di {waiting_for}...',
        rps_choice_recorded_bot: 'Hai scelto **{emoji} {choice}**! In attesa dell\'avversario...',
        rps_draw_title: '🤝 Pareggio!',
        rps_draw_desc: 'Entrambi i giocatori hanno scelto **{emoji} {choice}**! Nessun XP è stato scambiato.',
        rps_draw_desc_bot: 'Pareggio! Abbiamo entrambi scelto **{emoji} {choice}**!',
        rps_win_title: '🏆 {winner} Vince!',
        rps_win_desc: 'La **{win_emoji} {win_choice}** di <@{winner_id}> ha battuto la **{lose_emoji} {lose_choice}** di <@{loser_id}>!',
        rps_win_desc_bot: '🎉 **Hai vinto!** La tua mossa **{win_emoji} {win_choice}** batte la mia **{lose_emoji} {lose_choice}**!\n+{xp} XP assegnati.',
        rps_lose_desc_bot: '😢 **Hai perso!** La mia mossa **{win_emoji} {win_choice}** batte la tua **{lose_emoji} {lose_choice}**!{deduction}',
        rps_xp_deducted: '\n-**{bet} XP** detratti.',
        rps_xp_transferred: '\n\n🪙 **XP Trasferiti:** **{bet} XP** da <@{loser_id}> a <@{winner_id}>!',
        rps_xp_rewarded: '\n\n🎁 **Premio XP:** **{reward} XP** assegnati a <@{winner_id}>!',
        rps_your_move: 'La tua mossa',
        rps_bot_move: 'Mossa di Nora',
        rps_choice_rock: 'Sasso 🪨',
        rps_choice_paper: 'Carta 📄',
        rps_choice_scissors: 'Forbici ✂️',
        guess_jackpot: '🎉 JACKPOT! Hai vinto!',
        guess_jackpot_desc: 'Incredibile fortuna! Il numero era esattamente **{number}** e lo hai indovinato perfettamente. Sei fantastico!',
        guess_close: '😅 Così vicino!',
        guess_close_desc: 'Ci sei andato vicinissimo! Hai ipotizzato **{guess}**, ma il numero segreto era **{number}**.',
        guess_warm: '🔍 Ti stai scaldando!',
        guess_warm_desc: 'Hai ipotizzato **{guess}**, ma il numero segreto era **{number}**. Non male!',
        guess_cold: '🥶 Gelo!',
        guess_cold_desc: 'Uff, eri lontanissimo! Hai ipotizzato **{guess}**, ma il numero reale era **{number}**. Più fortuna la prossima volta.',
        profile_title: 'Tessera Membro Nora',
        profile_rank: 'Posizione',
        profile_level: 'Livello',
        profile_xp: 'XP',
        profile_voice_xp: 'XP Vocale',
        profile_votes: 'Voti Totali',
        profile_chat_xp: 'Chat XP',
        profile_joined: 'Entrato',
        profile_achievements: 'Traguardi',
        profile_active_multiplier: 'Moltiplicatore Attivo',
        card_user_info: 'Info Utente',
        card_account_created: 'Account Creato',
        card_joined_server: 'Entrato nel Server',
        card_permissions: 'Permessi',
        card_leveling: 'Livelli',
        card_top_roles: 'Ruoli Principali',
        card_roblox_connection: 'Conessore Roblox',
        card_events: 'Eventi',
        card_delete_my_data: 'Elimina i Miei Dati Livello',
        card_personal_card: 'Tessera di {username}',
        card_action_denied: 'Azione Negata',
        card_no_card_bot: 'Non possiedo una tessera profilo; sono la tua assistente!',
        card_desc: 'Ecco il profilo completo per <@{id}>.',
        card_roblox_linked: '✅ [Profilo Collegato](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ Non Collegato',
        card_easter_egg_perfect: '🐰 **Pasqua 2026:** Completamento Perfetto ✨ (10 Uova + Uovo d\'oro)',
        card_easter_egg_complete: '🐰 **Pasqua 2026:** Completato (10 Uova)',
        card_no_events: '*Nessun evento completato.*',
        lang_saved_title: '🌍 Preferenza della Lingua Salvata!',
        lang_saved_desc: 'La tua lingua preferita per interagire con Nora è stata impostata su **Italiano**. Questa preferenza è sincronizzata con il tuo profilo globale nella **Dashboard di Nora Studio**.',
        config_main_title: 'Impostazioni Nora',
        config_main_desc: 'Configura il funzionamento di Nora nel tuo server. Quasi tutto è automatizzato.',
        config_placeholder: 'Scegli una categoria...',
        config_premium_label: 'Membri Premium',
        config_premium_desc: 'Visualizza membri e analisi del server.',
        config_safety_label: 'Sicurezza e Anti-Raid',
        config_safety_desc: 'Ferma i bot raid e i nuovi account sospetti.',
        config_automod_label: 'Sicurezza Chat (AutoMod)',
        config_automod_desc: 'Filtra parole offensive e link truffa.',
        config_spam_label: 'Controllo Spam',
        config_spam_desc: 'Impedisci agli utenti di inondare la chat.',
        config_logging_label: 'Log del Server',
        config_logging_desc: 'Registra ingressi, uscite e messaggi modificati.',
        config_levels_label: 'Livelli ed XP',
        config_levels_desc: 'Premia gli utenti attivi con dei ruoli.',
        config_warnings_label: 'Richiami e Ban',
        config_warnings_desc: 'Gestisci le sanzioni per cattiva condotta.',
        config_ticketing_label: 'Ticket di Supporto',
        config_ticketing_desc: 'Aiuta i membri con canali di supporto privati.',
        config_verify_label: 'Verifica Nuovi Utenti',
        config_verify_desc: 'Verifica gli utenti prima del loro ingresso.',
        config_selfroles_label: 'Auto-Ruoli',
        config_selfroles_desc: 'Crea pannelli interattivi per i ruoli.',
        config_extras_label: 'Giochi e Svago',
        config_extras_desc: 'Messaggi di benvenuto, gioco del conteggio, ecc.',
        config_boosts_label: 'Boost del Server',
        config_boosts_desc: 'Registra i boost e premia i sostenitori.',
        config_roblox_label: 'Verifica Roblox',
        config_roblox_desc: 'Premium: Collega account Roblox a ruoli Discord.',
        config_ai_label: 'Impostazioni IA',
        config_ai_desc: 'Configura il cervello IA di Nora.',
        config_back_to_menu: 'Torna al Menu'
    },
    ru: {
        database_error: 'Ошибка базы данных',
        db_init_fail: 'Не удалось инициализировать ваш профиль уровней.',
        insufficient_xp: 'Недостаточно XP',
        insufficient_xp_desc: 'У вас недостаточно XP для этой ставки. Ваши текущие XP: **{xp}**.',
        insufficient_xp_opponent: 'У <@{opponent}> недостаточно XP (**{xp}**), чтобы сравняться с вашей ставкой в **{bet}**.',
        challenge_error: 'Ошибка вызова',
        challenge_self: 'Вы не можете вызвать самого себя на дуэль в Камень, Ножницы, Бумага!',
        challenge_bot: 'Вы не можете вызывать других ботов. Вызывайте только людей или Нору!',
        expired_title: '🎮 Вызов истек',
        expired_desc: 'Вы слишком долго делали свой ход! Вызов завершен.',
        cancelled_title: '⚔️ Матч отменен',
        cancelled_desc: 'Один или оба игрока не сделали свой выбор вовремя!',
        feature_disabled: 'Функция отключена',
        rps_title: 'Арена Норы • Камень Ножницы Бумага',
        rps_challenge_title: '🎮 Вызов Норе!',
        rps_challenge_desc: 'Выберите ход, чтобы сыграть против Норы!\n{bet_info}',
        rps_pvp_title: '⚔️ Вызов Камень, Ножницы, Бумага!',
        rps_pvp_desc: '<@{challenger}> вызвал <@{opponent}> на дуэль Камень, Ножницы, Бумага!\n\nОба игрока, пожалуйста, сделайте свой выбор ниже!\n{bet_info}',
        rps_bet_info: '**Ставка XP:** `{bet} XP` 🪙',
        rps_prize_info: '**Приз XP:** `{reward} XP` 🎁',
        rps_already_chosen: 'Вы уже сделали свой выбор!',
        rps_choice_recorded: 'Вы выбрали **{emoji} {choice}**! Ожидание {waiting_for}...',
        rps_choice_recorded_bot: 'Вы выбрали **{emoji} {choice}**! Ожидание противника...',
        rps_draw_title: '🤝 Ничья!',
        rps_draw_desc: 'Оба игрока выбрали **{emoji} {choice}**! Обмена XP не произошло.',
        rps_draw_desc_bot: 'Ничья! Мы оба выбрали **{emoji} {choice}**!',
        rps_win_title: '🏆 {winner} побеждает!',
        rps_win_desc: '**{win_emoji} {win_choice}** игрока <@{winner_id}> побеждает **{lose_emoji} {lose_choice}** игрока <@{loser_id}>!',
        rps_win_desc_bot: '🎉 **Вы выиграли!** Ваш **{win_emoji} {win_choice}** побеждает мой **{lose_emoji} {lose_choice}**!\nПолучено +{xp} XP.',
        rps_lose_desc_bot: '😢 **Вы проиграли!** Мой **{win_emoji} {win_choice}** побеждает ваш **{lose_emoji} {lose_choice}**!{deduction}',
        rps_xp_deducted: '\nВычтено -**{bet} XP**.',
        rps_xp_transferred: '\n\n🪙 **Передача XP:** **{bet} XP** от <@{loser_id}> к <@{winner_id}>!',
        rps_xp_rewarded: '\n\n🎁 **Награда XP:** **{reward} XP** присуждено <@{winner_id}>!',
        rps_your_move: 'Ваш ход',
        rps_bot_move: 'Ход Норы',
        rps_choice_rock: 'Камень 🪨',
        rps_choice_paper: 'Бумага 📄',
        rps_choice_scissors: 'Ножницы ✂️',
        guess_jackpot: '🎉 ДЖЕКПОТ! Вы выиграли!',
        guess_jackpot_desc: 'Невероятная удача! Число было ровно **{number}**, и вы угадали его идеально. Вы супер!',
        guess_close: '😅 Так близко!',
        guess_close_desc: 'Вы были очень близки! Вы загадали **{guess}**, но секретным числом было **{number}**.',
        guess_warm: '🔍 Становится теплее!',
        guess_warm_desc: 'Вы загадали **{guess}**, но секретным числом было **{number}**. Неплохо!',
        guess_cold: '🥶 Ледяной холод!',
        guess_cold_desc: 'Ой, вы совсем не угадали! Вы загадали **{guess}**, но настоящим числом было **{number}**. Повезет в следующий раз.',
        profile_title: 'Карта участника Nora',
        profile_rank: 'Ранг',
        profile_level: 'Уровень',
        profile_xp: 'XP',
        profile_voice_xp: 'XP за голос',
        profile_votes: 'Всего голосов',
        profile_chat_xp: 'XP за чат',
        profile_joined: 'Присоединился',
        profile_achievements: 'Достижения',
        profile_active_multiplier: 'Активный множитель',
        card_user_info: 'Информация о пользователе',
        card_account_created: 'Аккаунт создан',
        card_joined_server: 'Присоединился к серверу',
        card_permissions: 'Разрешения',
        card_leveling: 'Уровни',
        card_top_roles: 'Высшие роли',
        card_roblox_connection: 'Связь с Roblox',
        card_events: 'События',
        card_delete_my_data: 'Удалить мои данные уровней',
        card_personal_card: 'Персональная карта {username}',
        card_action_denied: 'Действие отклонено',
        card_no_card_bot: 'У меня нет карты профиля; я ваш помощник!',
        card_desc: 'Вот полный профиль для <@{id}>.',
        card_roblox_linked: '✅ [Связанный профиль](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ Не связан',
        card_easter_egg_perfect: '🐰 **Пасха 2026:** Идеальное прохождение ✨ (10 яиц + Золотое яйцо)',
        card_easter_egg_complete: '🐰 **Пасха 2026:** Завершено (10 яиц)',
        card_no_events: '*Нет завершенных событий.*',
        lang_saved_title: '🌍 Языковые настройки сохранены!',
        lang_saved_desc: 'Ваш предпочтительный язык для взаимодействия с Норой был изменен на **Русский**. Эти настройки синхронизированы с вашим глобальным профилем в **Панели управления Nora Studio**.',
        config_main_title: 'Настройки Норы',
        config_main_desc: 'Настройте работу Норы на вашем сервере. Большинство функций автоматизированы.',
        config_placeholder: 'Выберите категорию...',
        config_premium_label: 'Премиум-пользователи',
        config_premium_desc: 'Просмотр списка участников и аналитики.',
        config_safety_label: 'Безопасность и Анти-Рейд',
        config_safety_desc: 'Защита от рейдов ботов и новых аккаунтов.',
        config_automod_label: 'Фильтрация чата (AutoMod)',
        config_automod_desc: 'Автоматическое удаление мата и скам-ссылок.',
        config_spam_label: 'Защита от спама',
        config_spam_desc: 'Предотвращение флуда в каналах.',
        config_logging_label: 'Логирование действий',
        config_logging_desc: 'Отслеживание заходов, выходов и изменений сообщений.',
        config_levels_label: 'Уровни и XP',
        config_levels_desc: 'Награда активных участников ролями за общение.',
        config_warnings_label: 'Предупреждения и баны',
        config_warnings_desc: 'Управление наказаниями за нарушения правил.',
        config_ticketing_label: 'Тикеты поддержки',
        config_ticketing_desc: 'Помощь участникам через закрытые каналы.',
        config_verify_label: 'Верификация при входе',
        config_verify_desc: 'Проверка новых участников перед допуском на сервер.',
        config_selfroles_label: 'Выбор ролей',
        config_selfroles_desc: 'Создание интерактивных панелей выбора ролей.',
        config_extras_label: 'Развлечения и игры',
        config_extras_desc: 'Приветствия, игра в счет и многое другое.',
        config_boosts_label: 'Бусты сервера',
        config_boosts_desc: 'Отслеживание бустов сервера и выдача наград.',
        config_roblox_label: 'Интеграция с Roblox',
        config_roblox_desc: 'Премиум: Выдача ролей за привязанный аккаунт Roblox.',
        config_ai_label: 'Настройки ИИ',
        config_ai_desc: 'Выбор модели ИИ для общения.',
        config_back_to_menu: 'Назад в меню'
    },
    hi: {
        database_error: 'डेटाबेस त्रुटि',
        db_init_fail: 'आपकी लेवलिंग प्रोफ़ाइल प्रारंभ नहीं की जा सकी।',
        insufficient_xp: 'अपर्याप्त XP',
        insufficient_xp_desc: 'इस दांव को लगाने के लिए आपके पास पर्याप्त XP नहीं है। आपका वर्तमान XP **{xp}** है।',
        insufficient_xp_opponent: '<@{opponent}> के पास आपके **{bet}** के दांव की बराबरी करने के लिए पर्याप्त XP (**{xp}**) नहीं है।',
        challenge_error: 'चुनौती त्रुटि',
        challenge_self: 'आप खुद को रॉक, पेपर, सिज़र्स की चुनौती नहीं दे सकते!',
        challenge_bot: 'आप अन्य बॉट्स को चुनौती नहीं दे सकते। केवल इंसानों या नोरा को चुनौती दें!',
        expired_title: '🎮 चुनौती समाप्त',
        expired_desc: 'आपने अपनी चाल चलने में बहुत समय लगा दिया! चुनौती समाप्त हो गई है।',
        cancelled_title: '⚔️ मैच रद्द',
        cancelled_desc: 'एक या दोनों खिलाड़ी समय पर अपनी पसंद बनाने में विफल रहे!',
        feature_disabled: 'सुविधा अक्षम है',
        rps_title: 'नोरा एरिना • रॉक पेपर सिज़र्स',
        rps_challenge_title: '🎮 नोरा को चुनौती दें!',
        rps_challenge_desc: 'नोरा के खिलाफ खेलने के लिए अपनी चाल चुनें!\n{bet_info}',
        rps_pvp_title: '⚔️ रॉक, पेपर, सिज़र्स चुनौती!',
        rps_pvp_desc: '<@{challenger}> ने <@{opponent}> को रॉक, paper, सिज़र्स मैच के लिए चुनौती दी है!\n\nदोनों खिलाड़ी, कृपया नीचे अपनी पसंद चुनें!\n{bet_info}',
        rps_bet_info: '**XP दांव:** `{bet} XP` 🪙',
        rps_prize_info: '**XP पुरस्कार:** `{reward} XP` 🎁',
        rps_already_chosen: 'आप अपनी पसंद पहले ही बना चुके हैं!',
        rps_choice_recorded: 'आपने **{emoji} {choice}** चुना! {waiting_for} का इंतज़ार है...',
        rps_choice_recorded_bot: 'आपने **{emoji} {choice}** चुना! प्रतिद्वंद्वी का इंतज़ार है...',
        guess_warm: '🔍 थोड़ा गर्म!',
        rps_draw_title: '🤝 ड्रॉ हो गया!',
        rps_draw_desc: 'दोनों खिलाड़ियों ने **{emoji} {choice}** चुना! कोई XP स्थानांतरित नहीं हुआ।',
        rps_draw_desc_bot: 'यह ड्रॉ है! हम दोनों ने **{emoji} {choice}** चुना!',
        rps_win_title: '🏆 {winner} जीत गया!',
        rps_win_desc: '<@{winner_id}> का **{win_emoji} {win_choice}** ने <@{loser_id}> के **{lose_emoji} {lose_choice}** को हरा दिया!',
        rps_win_desc_bot: '🎉 **आप जीत गए!** आपका **{win_emoji} {win_choice}** मेरे **{lose_emoji} {lose_choice}** को हराता है!\n+{xp} XP दिया गया।',
        rps_lose_desc_bot: '😢 **आप हार गए!** मेरा **{win_emoji} {win_choice}** आपके **{lose_emoji} {lose_choice}** को हराता है!{deduction}',
        rps_xp_deducted: '\n-**{bet} XP** घटाया गया।',
        rps_xp_transferred: '\n\n🪙 **XP ट्रांसफर:** **{bet} XP** <@{loser_id}> से <@{winner_id}> को ट्रांसफर किया गया!',
        rps_xp_rewarded: '\n\n🎁 **XP पुरस्कार:** **{reward} XP** <@{winner_id}> को दिया गया!',
        rps_your_move: 'आपकी चाल',
        rps_bot_move: 'नोरा की चाल',
        rps_choice_rock: 'रॉक 🪨',
        rps_choice_paper: 'पेपर 📄',
        rps_choice_scissors: 'सिज़र्स ✂️',
        guess_jackpot: '🎉 जैकपॉट! आप जीत गए!',
        guess_jackpot_desc: 'अद्भुत भाग्य! संख्या बिल्कुल **{number}** थी और आपने बिल्कुल सही अनुमान लगाया। आप कमाल हैं!',
        guess_close: '😅 बहुत पास!',
        guess_close_desc: 'आप बिल्कुल करीब थे! आपने **{guess}** का अनुमान लगाया, लेकिन गुप्त संख्या **{number}** थी।',
        guess_warm_desc: 'आपने **{guess}** का अनुमान लगाया, लेकिन गुप्त संख्या **{number}** थी। बुरा नहीं है!',
        guess_cold: '🥶 बिल्कुल ठंडा!',
        guess_cold_desc: 'उफ़, आप बहुत दूर थे! आपने **{guess}** का अनुमान लगाया, लेकिन असली संख्या **{number}** थी। अगली बार बेहतर भाग्य।',
        profile_title: 'नोरा सदस्य कार्ड',
        profile_rank: 'रैंक',
        profile_level: 'लेवल',
        profile_xp: 'XP',
        profile_voice_xp: 'वॉइस XP',
        profile_votes: 'कुल वोट',
        profile_chat_xp: 'चैट XP',
        profile_joined: 'शामिल हुए',
        profile_achievements: 'उपलब्धियां',
        profile_active_multiplier: 'सक्रिय गुणक',
        card_user_info: 'उपयोगकर्ता जानकारी',
        card_account_created: 'खाता बनाया गया',
        card_joined_server: 'सर्वर में शामिल हुए',
        card_permissions: 'अनुमतियां',
        card_leveling: 'लेवलिंग',
        card_top_roles: 'शीर्ष भूमिकाएं',
        card_roblox_connection: 'रॉबलॉक्स कनेक्शन',
        card_events: 'आयोजन',
        card_delete_my_data: 'मेरा व्यक्तिगत लेवलिंग डेटा हटाएं',
        card_personal_card: '{username} का व्यक्तिगत कार्ड',
        card_action_denied: 'कार्रवाई अस्वीकृत',
        card_no_card_bot: 'मेरे पास प्रोफ़ाइल कार्ड नहीं है; मैं आपकी सहायक हूँ!',
        card_desc: '<@{id}> के लिए पूरी प्रोफ़ाइल यहाँ है।',
        card_roblox_linked: '✅ [लिंक्ด प्रोफ़ाइल](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ लिंक्ड नहीं है',
        card_easter_egg_perfect: '🐰 **ईस्टर 2026:** पूर्ण पूर्णता ✨ (10 अंडे + सुनहरा अंडा)',
        card_easter_egg_complete: '🐰 **ईस्टर 2026:** पूर्ण (10 अंडे)',
        card_no_events: '*कोई आयोजन पूर्ण नहीं हुआ।*',
        lang_saved_title: '🌍 भाषा प्राथमिकता सहेज ली गई!',
        lang_saved_desc: 'नोरा के साथ बातचीत करने के लिए आपकी पसंदीदा भाषा **हिन्दी** पर सेट कर दी गई है। यह प्राथमिकता **नोरा स्टूडियो डैशबोर्ड** पर आपके वैश्विक प्रोफाइल के साथ सिंक हो गई है।',
        config_main_title: 'नोरा सेटिंग्स',
        config_main_desc: 'अपने सर्वर में नोरा के काम करने का तरीका कॉन्फ़िगर करें।',
        config_placeholder: 'एक श्रेणी चुनें...',
        config_premium_label: 'प्रीमियम उपयोगकर्ता',
        config_premium_desc: 'सभी सदस्य और विश्लेषण देखें.',
        config_safety_label: 'सुरक्षा और एंटी-रेड',
        config_safety_desc: 'बॉट हमलों और नए खातों को रोकें।',
        config_automod_label: 'चैट सुरक्षा (ऑटोमॉड)',
        config_automod_desc: 'खराब शब्दों और घोटाले के लिंक को स्वचालित रूप से फ़िल्टर करें।',
        config_spam_label: 'स्पैम नियंत्रण',
        config_spam_desc: 'उपयोगकर्ताओं को चैट में स्पैम करने से रोकें।',
        config_logging_label: 'सदस्य लॉग',
        config_logging_desc: 'शामिल होने, छोड़ने और संपादन पर नज़र रखें।',
        config_levels_label: 'लेवलिंग और XP',
        config_levels_desc: 'सक्रिय चैटरों को रैंकों से पुरस्कृत करें।',
        config_warnings_label: 'स्ट्राइक और बैन',
        config_warnings_desc: 'खराब व्यवहार के लिए उपयोगकर्ताओं को मिलने वाली सजा प्रबंधित करें।',
        config_ticketing_label: 'समर्थन टिकट',
        config_ticketing_desc: 'निजी टिकट प्रणाली के साथ सदस्यों की सहायता करें।',
        config_verify_label: 'प्रवेश सत्यापन',
        config_verify_desc: 'शामिल होने से पहले नए सदस्यों का सत्यापन करें।',
        config_selfroles_label: 'स्वयं की भूमिकाएं',
        config_selfroles_desc: 'इंटरैक्टिव भूमिका पैनल बनाएं।',
        config_extras_label: 'खेल और मनोरंजन',
        config_extras_desc: 'स्वागत संदेश, गिनती का खेल और बहुत कुछ।',
        config_boosts_label: 'सर्वर बूस्ट',
        config_boosts_desc: 'बूस्ट को ट्रैक करें और बूस्टर्स को पुरस्कृत करें।',
        config_roblox_label: 'रोब्लॉक्स सत्यापन',
        config_roblox_desc: 'प्रीमियम: रोब्लॉक्स खातों को भूमिकाओं से लिंक करें।',
        config_ai_label: 'AI सेटिंग्स',
        config_ai_desc: 'नोरा के AI इंजन को बदलें।',
        config_back_to_menu: 'मेन्यू में वापस जाएं'
    },
    ja: {
        database_error: 'データベースエラー',
        db_init_fail: 'レベルプロフィールを初期化できませんでした。',
        insufficient_xp: 'XP不足',
        insufficient_xp_desc: 'この賭けを行うのに十分なXPがありません。現在のXPは **{xp}** です。',
        insufficient_xp_opponent: '<@{opponent}> はあなたの賭け金 **{bet}** に対抗する十分なXP (**{xp}**) を持っていません。',
        challenge_error: 'チャレンジエラー',
        challenge_self: '自分自身にじゃんけんを挑むことはできません！',
        challenge_bot: '他のBotにチャレンジすることはできません。人間かNoraにのみ挑戦してください！',
        expired_title: '🎮 チャレンジ期限切れ',
        expired_desc: '手の選択に時間がかかりすぎました！チャレンジは終了しました。',
        cancelled_title: '⚔️ 対戦キャンセル',
        cancelled_desc: '一方または両方のプレイヤーが時間内に選択を行いませんでした！',
        feature_disabled: '機能が無効化されています',
        rps_title: 'Noraアリーナ • じゃんけん',
        rps_challenge_title: '🎮 Noraに挑戦！',
        rps_challenge_desc: '対戦する手を選んでNoraと勝负！\n{bet_info}',
        rps_pvp_title: '⚔️ じゃんけんチャレンジ！',
        rps_pvp_desc: '<@{challenger}> が <@{opponent}> にじゃんけんの勝负を挑みました！\n\n両者とも以下から手を選択してください！\n{bet_info}',
        rps_bet_info: '**XP賭け金:** `{bet} XP` 🪙',
        rps_prize_info: '**XP賞品:** `{reward} XP` 🎁',
        rps_already_chosen: 'すでに選択済みです！',
        rps_choice_recorded: '**{emoji} {choice}** を選びました！{waiting_for} の選択を待っています...',
        rps_choice_recorded_bot: '**{emoji} {choice}** を選びました！相手の選択を待っています...',
        rps_draw_title: '🤝 引き分け！',
        rps_draw_desc: '両者とも **{emoji} {choice}** を選びました！XPの移動はありませんでした。',
        rps_draw_desc_bot: '引き分けです！二人とも **{emoji} {choice}** を選びました！',
        rps_win_title: '🏆 {winner} の勝ち！',
        rps_win_desc: '<@{winner_id}> の **{win_emoji} {win_choice}** が <@{loser_id}> の **{lose_emoji} {lose_choice}** に勝ちました！',
        rps_win_desc_bot: '🎉 **あなたの勝ちです！** あなたの **{win_emoji} {win_choice}** が私の **{lose_emoji} {lose_choice}** に勝ちました！\n+{xp} XP 獲得。',
        rps_lose_desc_bot: '😢 **あなたの負けです！** 私の **{win_emoji} {win_choice}** があなたの **{lose_emoji} {lose_choice}** に勝ちました！{deduction}',
        rps_xp_deducted: '\n-**{bet} XP** が差し引かれました。',
        rps_xp_transferred: '\n\n🪙 **XP移動:** <@{loser_id}> から <@{winner_id}> へ **{bet} XP** 移動しました！',
        rps_xp_rewarded: '\n\n🎁 **XP報酬:** <@{winner_id}> に **{reward} XP** が授与されました！',
        rps_your_move: 'あなたの手',
        rps_bot_move: 'Noraの手',
        rps_choice_rock: 'グー 🪨',
        rps_choice_paper: 'パー 📄',
        rps_choice_scissors: 'チョキ ✂️',
        guess_jackpot: '🎉 ジャックポット！おめでとうございます！',
        guess_jackpot_desc: '信じられない強運！数字はまさに **{number}** で、完全的中です。素晴らしい！',
        guess_close: '😅 おしい！',
        guess_close_desc: '本当に惜しかった！あなたは **{guess}** と予想しましたが、正解は **{number}** でした。',
        guess_warm: '🔍 近づいています！',
        guess_warm_desc: 'あなたは **{guess}** と予想しましたが、正解は **{number}** でした。悪くないですね！',
        guess_cold: '🥶 かすりもしません！',
        guess_cold_desc: 'うーん、遠すぎます！あなたは **{guess}** と予想しましたが、正解は **{number}** でした。次は頑張りましょう。',
        profile_title: 'Noraメンバーカード',
        profile_rank: 'ランク',
        profile_level: 'レベル',
        profile_xp: 'XP',
        profile_voice_xp: 'ボイスXP',
        profile_votes: '総投票数',
        profile_chat_xp: 'チャットXP',
        profile_joined: '参加日',
        profile_achievements: '実績',
        profile_active_multiplier: 'アクティブ倍率',
        card_user_info: 'ユーザー情報',
        card_account_created: 'アカウント作成日',
        card_joined_server: 'サーバー参加日',
        card_permissions: '権限',
        card_leveling: 'レベル',
        card_top_roles: '主なロール',
        card_roblox_connection: 'Roblox連携',
        card_events: 'イベント',
        card_delete_my_data: 'レベルデータを削除する',
        card_personal_card: '{username} のメンバーカード',
        card_action_denied: 'アクション拒否',
        card_no_card_bot: '私はプロフィールカードを持っていません。あなたのアシスタントです！',
        card_desc: '<@{id}> の全プロフィール情報です。',
        card_roblox_linked: '✅ [プロフィールを開く](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ 未連携',
        card_easter_egg_perfect: '🐰 **イースター 2026:** 完全クリア ✨ (卵10個 + ゴールデンエッグ)',
        card_easter_egg_complete: '🐰 **イースター 2026:** クリア (卵10個)',
        card_no_events: '*完了したイベントはありません。*',
        lang_saved_title: '🌍 言語設定が保存されました！',
        lang_saved_desc: 'Nora의言語設定が **日本語** に設定されました。\n\n🔄 **同期:** この設定は **Nora Studio ダッシュボード** のグローバルプロフィールと同期されました。',
        config_main_title: 'Nora 設定',
        config_main_desc: 'サーバーでのNoraの動作を設定します。ほとんどの機能は自動化されています。',
        config_placeholder: 'カテゴリを選択...',
        config_premium_label: 'プレミアムユーザー',
        config_premium_desc: 'メンバーの一覧と統計を表示します。',
        config_safety_label: '安全とアン치レイド',
        config_safety_desc: 'Botによる荒らし行為や新規アカウントの侵入を防ぎます。',
        config_automod_label: 'チャットの安全性 (AutoMod)',
        config_automod_desc: '不適切な言葉や詐欺リンクを自動的に検知してブロックします。',
        config_spam_label: 'スパム制限',
        config_spam_desc: '同一メンバーによるチャットの連続投稿を防止します。',
        config_logging_label: 'メンバーログ',
        config_logging_desc: 'メンバーの入退室やメッセージ変更履歴を記録します。',
        config_levels_label: 'レベルとXP',
        config_levels_desc: 'チャットと通話の活動に応じてXPを付与し、レベルアップ報酬を与えます。',
        config_warnings_label: '警告とBAN',
        config_warnings_desc: '荒らしを行ったメンバーの警告数や自動処罰を設定します。',
        config_ticketing_label: 'サポートチケット',
        config_ticketing_desc: '非公開のチャンネルを作成して、ユーザーの質問を個別に受け付けます。',
        config_verify_label: '入室時の認証',
        config_verify_desc: '入室後すぐに認証パネルを完了させることで、安全性を高めます。',
        config_selfroles_label: '自己付与ロール',
        config_selfroles_desc: 'ボタンやメニューから好きなロールを自身で付与できるパネルです。',
        config_extras_label: 'エンタメ機能',
        config_extras_desc: '入室メッセージ、カウンティングゲームなどの拡張モジュール。',
        config_boosts_label: 'サーバーブースト',
        config_boosts_desc: 'サーバーをブーストしたメンバーへの特別な自動特典を設定します。',
        config_roblox_label: 'Roblox連携',
        config_roblox_desc: 'プレミアム: 認証済みのRobloxアカウントに応じてロールを同期します。',
        config_ai_label: 'AI設定',
        config_ai_desc: 'NoraのAIエンジンやキャラクター設定を変更します。',
        config_back_to_menu: 'メニューに戻る'
    },
    ko: {
        database_error: '데이터베이스 오류',
        db_init_fail: '레벨 프로필을 초기화할 수 없습니다.',
        insufficient_xp: 'XP 부족',
        insufficient_xp_desc: '이 베팅을 진행하기에 XP가 부족합니다. 현재 XP: **{xp}**.',
        insufficient_xp_opponent: '<@{opponent}>의 XP가 **{bet}** 베팅에 응하기에 부족합니다 (현재 XP: **{xp}**).',
        challenge_error: '대결 오류',
        challenge_self: '자신에게 가위바위보 대결을 신청할 수 없습니다!',
        challenge_bot: '다른 봇에게 대결을 신청할 수 없습니다. 유저 또는 Nora에게만 신청하세요!',
        expired_title: '🎮 대결 만료',
        expired_desc: '제한 시간 내에 선택을 완료하지 않았습니다! 대결이 종료되었습니다.',
        cancelled_title: '⚔️ 매치 취소',
        cancelled_desc: '한 명 또는 두 플레이어 모두가 시간 내에 선택을 하지 않았습니다!',
        feature_disabled: '기능이 비활성화되었습니다',
        rps_title: 'Nora 아레나 • 가위바위보',
        rps_challenge_title: '🎮 Nora에게 도전!',
        rps_challenge_desc: 'Nora와 대결할 선택지를 고르세요!\n{bet_info}',
        rps_pvp_title: '⚔️ 가위바위보 대결 신청!',
        rps_pvp_desc: '<@{challenger}>님이 <@{opponent}>님에게 가위바위보 대결을 신청했습니다!\n\n두 플레이어 모두 아래에서 선택해 주세요!\n{bet_info}',
        rps_bet_info: '**XP 베팅:** `{bet} XP` 🪙',
        rps_prize_info: '**XP 보상:** `{reward} XP` 🎁',
        rps_already_chosen: '이미 선택을 완료하셨습니다!',
        rps_choice_recorded: '**{emoji} {choice}** 선택 완료! {waiting_for}의 선택을 기다리는 중...',
        rps_choice_recorded_bot: '**{emoji} {choice}** 선택 완료! 상대방의 선택을 기다리는 중...',
        rps_draw_title: '🤝 무승부!',
        rps_draw_desc: '두 플레이어 모두 **{emoji} {choice}**을(를) 선택해 비겼습니다! XP가 변동되지 않았습니다.',
        rps_draw_desc_bot: '비겼습니다! 우리 둘 다 **{emoji} {choice}**을(를) 냈네요!',
        rps_win_title: '🏆 {winner} 승리!',
        rps_win_desc: '<@{winner_id}>님의 **{win_emoji} {win_choice}**이(가) <@{loser_id}>님의 **{lose_emoji} {lose_choice}**을(를) 이겼습니다!',
        rps_win_desc_bot: '🎉 **이겼습니다!** 당신의 **{win_emoji} {win_choice}**이(가) 저의 **{lose_emoji} {lose_choice}**을(를) 이겼습니다!\n+{xp} XP 지급.',
        rps_lose_desc_bot: '😢 **졌습니다!** 저의 **{win_emoji} {win_choice}**이(가) 당신의 **{lose_emoji} {lose_choice}**을(를) 이겼습니다!{deduction}',
        rps_xp_deducted: '\n-**{bet} XP**가 차감되었습니다.',
        rps_xp_transferred: '\n\n🪙 **XP 이동:** <@{loser_id}>님에게서 <@{winner_id}>님에게로 **{bet} XP**가 이동되었습니다!',
        rps_xp_rewarded: '\n\n🎁 **XP 보상:** <@{winner_id}>님에게 **{reward} XP**가 지급되었습니다!',
        rps_your_move: '나의 선택',
        rps_bot_move: 'Nora의 선택',
        rps_choice_rock: '바위 🪨',
        rps_choice_paper: '보 📄',
        rps_choice_scissors: '가위 ✂️',
        guess_jackpot: '🎉 잭팟! 당첨되었습니다!',
        guess_jackpot_desc: '엄청난 행운! 숫자는 정확히 **{number}**였으며 완벽하게 맞추셨습니다. 정말 대단해요!',
        guess_close: '😅 아쉽네요!',
        guess_close_desc: '정말 아깝습니다! 당신은 **{guess}**을(를) 예상했으나, 정답은 **{number}**였습니다.',
        guess_warm: '🔍 따뜻해지는 중!',
        guess_warm_desc: '당신은 **{guess}**을(를) 예상했으나, 정답은 **{number}**였습니다. 나쁘지 않네요!',
        guess_cold: '🥶 꽁꽁 얼어붙음!',
        guess_cold_desc: '아, 정답과 거리가 멉니다! 당신은 **{guess}**을(를) 예상했으나, 실제 정답은 **{number}**였습니다. 다음 기회에!',
        profile_title: 'Nora 멤버 카드',
        profile_rank: '순위',
        profile_level: '레벨',
        profile_xp: 'XP',
        profile_voice_xp: '음성 XP',
        profile_votes: '총 투표수',
        profile_chat_xp: '채팅 XP',
        profile_joined: '가입일',
        profile_achievements: '업적',
        profile_active_multiplier: '활성화된 배율',
        card_user_info: '유저 정보',
        card_account_created: '계정 생성일',
        card_joined_server: '서버 가입일',
        card_permissions: '권한',
        card_leveling: '레벨링',
        card_top_roles: '주요 역할',
        card_roblox_connection: 'Roblox 연동',
        card_events: '이벤트',
        card_delete_my_data: '내 레벨 데이터 삭제',
        card_personal_card: '{username}님의 멤버 카드',
        card_action_denied: '작업 거부됨',
        card_no_card_bot: '저는 프로필 카드가 없습니다. 당신의 도우미입니다!',
        card_desc: '<@{id}>님의 프로필 정보입니다.',
        card_roblox_linked: '✅ [연동된 프로필](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ 미연동',
        card_easter_egg_perfect: '🐰 **부활절 2026:** 완벽한 클리어 ✨ (달걀 10개 + 황금 달걀)',
        card_easter_egg_complete: '🐰 **부활절 2026:** 클리어 (달걀 10개)',
        card_no_events: '*완료한 이벤트가 없습니다.*',
        lang_saved_title: '🌍 언어 설정이 저장되었습니다!',
        lang_saved_desc: 'Nora의 대화 언어가 **한국어**로 설정되었습니다.\n\n🔄 **동기화:** 이 설정은 **Nora Studio 대시보드**의 글로벌 프로필과 실시간 연동되었습니다.',
        config_main_title: 'Nora 설정',
        config_main_desc: '서버에서 Nora가 동작하는 방식을 설정합니다. 대부분의 기능은 자동화되어 있습니다.',
        config_placeholder: '카테고리 선택...',
        config_premium_label: '프리미엄 유저',
        config_premium_desc: '모든 멤버 및 분석 데이터를 확인합니다.',
        config_safety_label: '안전 및 안치레이드',
        config_safety_desc: '봇의 무단 대량 접속(레이드) 및 새로운 계정을 차단합니다.',
        config_automod_label: '채팅 필터링 (AutoMod)',
        config_automod_desc: '비속어와 피싱/사기 링크를 자동으로 감지하여 지웁니다.',
        config_spam_label: '도배 제한',
        config_spam_desc: '유저들이 너무 빠른 속도로 채팅창을 도배하지 못하게 제한합니다.',
        config_logging_label: '멤버 로그',
        config_logging_desc: '서버 가입, 탈퇴 및 메시지 수정 내역을 기록합니다.',
        config_levels_label: '레벨링 및 XP',
        config_levels_desc: '활발하게 소통하는 유저에게 레벨과 등급 역할을 부여합니다.',
        config_warnings_label: '경고 및 제한',
        config_warnings_desc: '불량 유저의 경고 횟수 누적에 따른 자동 조치를 관리합니다.',
        config_ticketing_label: '지원 티켓',
        config_ticketing_desc: '개별 지원 채널을 개설하여 멤버들의 문의를 비공개로 돕습니다.',
        config_verify_label: '입장 인증',
        config_verify_desc: '신규 유저가 서버에 입장한 후 본인 인증 과정을 거치도록 강제합니다.',
        config_selfroles_label: '자가 역할 부여',
        config_selfroles_desc: '스스로 역할을 고를 수 있는 상호작용 패널을 설치합니다.',
        config_extras_label: '오락 및 추가 기능',
        config_extras_desc: '입장 환영 메시지, 숫자 세기 게임 등의 확장 기능입니다.',
        config_boosts_label: '서버 부스트',
        config_boosts_desc: '서버 부스터를 추적하고 그에 따른 특별 혜택을 부여합니다.',
        config_roblox_label: 'Roblox 연동',
        config_roblox_desc: '프리미엄: Roblox 계정이 확인된 멤버에게 맞춤 역할을 줍니다.',
        config_ai_label: 'AI 설정',
        config_ai_desc: 'Nora의 대화 지능 엔진과 대화 성향을 바꿉니다.',
        config_back_to_menu: '메뉴로 돌아가기'
    },
    zh: {
        database_error: '数据库错误',
        db_init_fail: '无法初始化您的等级个人资料。',
        insufficient_xp: '经验值(XP)不足',
        insufficient_xp_desc: '您的经验值不足以进行本次下注。您当前拥有的XP为 **{xp}**。',
        insufficient_xp_opponent: '<@{opponent}> 没有足够的经验值 (**{xp}**) 来匹配您 **{bet}** 的下注。',
        challenge_error: '挑战错误',
        challenge_self: '您不能挑战自己玩猜拳游戏！',
        challenge_bot: '您不能挑战其他机器人。只能挑战人类或Nora！',
        expired_title: '🎮 挑战已过期',
        expired_desc: '您未能在规定时间内做出选择！挑战已结束。',
        cancelled_title: '⚔️ 比赛已取消',
        cancelled_desc: '其中一名或双方玩家未能在规定时间内做出选择！',
        feature_disabled: '该功能已被禁用',
        rps_title: 'Nora竞技场 • 猜拳',
        rps_challenge_title: '🎮 挑战Nora！',
        rps_challenge_desc: '选择您的手势与Nora进行猜拳对决！\n{bet_info}',
        rps_pvp_title: '⚔️ 猜拳大挑战！',
        rps_pvp_desc: '<@{challenger}> 挑战了 <@{opponent}> 玩猜拳游戏！\n\n请双方在下方做出您的选择！\n{bet_info}',
        rps_bet_info: '**XP下注:** `{bet} XP` 🪙',
        rps_prize_info: '**XP奖品:** `{reward} XP` 🎁',
        rps_already_chosen: '您已经做出了选择！',
        rps_choice_recorded: '您选择了 **{emoji} {choice}**！正在等待 {waiting_for} 做出选择...',
        rps_choice_recorded_bot: '您选择了 **{emoji} {choice}**！正在等待对手做出选择...',
        rps_draw_title: '🤝 平局！',
        rps_draw_desc: '双方均选择了 **{emoji} {choice}**！没有经验值被扣除或增加。',
        rps_draw_desc_bot: '平局！我们两个都选择了 **{emoji} {choice}**！',
        rps_win_title: '🏆 {winner} 获胜！',
        rps_win_desc: '<@{winner_id}> 的 **{win_emoji} {win_choice}** 击败了 <@{loser_id}> 的 **{lose_emoji} {lose_choice}**！',
        rps_win_desc_bot: '🎉 **您赢了！** 您的 **{win_emoji} {win_choice}** 击败了我的 **{lose_emoji} {lose_choice}**！\n奖励 +{xp} 经验值。',
        rps_lose_desc_bot: '😢 **您输了！** 我的 **{win_emoji} {win_choice}** 击败了您的 **{lose_emoji} {lose_choice}**！{deduction}',
        rps_xp_deducted: '\n扣除 -**{bet} XP**。',
        rps_xp_transferred: '\n\n🪙 **经验值转移:** 从 <@{loser_id}> 转移了 **{bet} XP** 给 <@{winner_id}>！',
        rps_xp_rewarded: '\n\n🎁 **经验值奖励:** 授予了 <@{winner_id}> **{reward} XP**！',
        rps_your_move: '您的出招',
        rps_bot_move: 'Nora的出招',
        rps_choice_rock: '石头 🪨',
        rps_choice_paper: '布 📄',
        rps_choice_scissors: '剪刀 ✂️',
        guess_jackpot: '🎉 头奖！您赢了！',
        guess_jackpot_desc: '难以置信的运气！数字正好是 **{number}** 并且您完美猜中了。太不可思议了！',
        guess_close: '😅 太接近了！',
        guess_close_desc: '您猜的数字非常接近！您猜的是 **{guess}**，但秘密数字是 **{number}**。',
        guess_warm: '🔍 逐渐温热！',
        guess_warm_desc: '您猜的是 **{guess}**，但秘密数字是 **{number}**。还不错！',
        guess_cold: '🥶 冰冷！',
        guess_cold_desc: '噢，相差得太远了！您猜的是 **{guess}**，但真实的数字是 **{number}**。下次好运！',
        profile_title: 'Nora成员卡',
        profile_rank: '排名',
        profile_level: '等级',
        profile_xp: '经验值(XP)',
        profile_voice_xp: '语音经验值',
        profile_votes: '总投票数',
        profile_chat_xp: '聊天经验值',
        profile_joined: '加入时间',
        profile_achievements: '成就',
        profile_active_multiplier: '激活的倍率',
        card_user_info: '用户信息',
        card_account_created: '账户创建于',
        card_joined_server: '加入服务器于',
        card_permissions: '权限',
        card_leveling: '等级系统',
        card_top_roles: '主要身份',
        card_roblox_connection: 'Roblox关联',
        card_events: '活动事件',
        card_delete_my_data: '删除我的等级数据',
        card_personal_card: '{username} 的成员卡',
        card_action_denied: '操作被拒',
        card_no_card_bot: '我没有成员卡；我是您的助手！',
        card_desc: '这是关于 <@{id}> 的完整个人资料。',
        card_roblox_linked: '✅ [已关联的 Roblox Profile](https://www.roblox.com/users/{id}/profile)',
        card_roblox_not_linked: '❌ 未关联',
        card_easter_egg_perfect: '🐰 **复活节 2026:** 完美达成 ✨ (10个彩蛋 + 黄金彩蛋)',
        card_easter_egg_complete: '🐰 **复活节 2026:** 达成 (10个彩蛋)',
        card_no_events: '*没有完成的活动事件。*',
        lang_saved_title: '🌍 语言偏好设置已保存！',
        lang_saved_desc: '您与Nora互动的首选语言已设定为 **中文**。\n\n🔄 **同步:** 此设置已与您的 **Nora Studio 仪表盘** 个人资料同步。',
        config_main_title: 'Nora 设置',
        config_main_desc: '配置 Nora 在您服务器中的工作方式。大多数功能均已自动配置。',
        config_placeholder: '选择一个分类...',
        config_premium_label: 'Premium 专属用户',
        config_premium_desc: '查看所有成员的活跃分析及数据看板。',
        config_safety_label: '安全与防雷德(Raid)',
        config_safety_desc: '拦截机器人恶意侵入，并限制垃圾小号进群。',
        config_automod_label: '聊天内容过滤 (AutoMod)',
        config_automod_desc: '自动拦截屏蔽脏话、违禁词及各类诈骗钓鱼链接。',
        config_spam_label: '防刷屏限制',
        config_spam_desc: '防止成员短时间内发送海量垃圾消息。',
        config_logging_label: '成员事件日志',
        config_logging_desc: '追踪记录成员加入、退出及消息修改等动作。',
        config_levels_label: '等级系统与经验值(XP)',
        config_levels_desc: '对活跃发言和语音通话的成员奖励经验并授予等级角色。',
        config_warnings_label: '警告与封禁',
        config_warnings_desc: '管理违规处罚判定，配置达到最大警告数后的处置方式。',
        config_ticketing_label: '在线工单系统',
        config_ticketing_desc: '创建专属的私密咨询通道，快速解决成员疑问。',
        config_verify_label: '入群身份核验',
        config_verify_desc: '新成员进入服务器时，强制其完成验证才能解锁频道。',
        config_selfroles_label: '自助领取身份组',
        config_selfroles_desc: '放置一个互动面板，供群友自助获取兴趣角色。',
        config_extras_label: '趣味互动与小游戏',
        config_extras_desc: '入群迎新信息、数数接龙等丰富的趣味功能。',
        config_boosts_label: '服务器助力追踪(Boost)',
        config_boosts_desc: '实时监控谁助力了服务器，并赋予其独特的会员福利。',
        config_roblox_label: 'Roblox 联动核验',
        config_roblox_desc: 'Premium: 核验绑定的 Roblox 账户并同步发放游戏对应身份。',
        config_ai_label: 'AI 智能体大脑设置',
        config_ai_desc: '调整 Nora 交互回复所使用的 AI 架构核心。',
        config_back_to_menu: '返回主菜单'
    }
};

const COMPLETE_BOT_EXTRA_PACKS = {
    en: {
        christmas_event_title: 'Christmas 2026 Event',
        christmas_winter_vanguard: 'Winter Vanguard Title Unlocked on /mycard!',
        privacy_zero_access: 'Zero-Access RAM architecture active. Use /mycard anytime to inspect or erase your personal data.'
    },
    es: {
        christmas_event_title: 'Evento de Navidad 2026',
        christmas_winter_vanguard: '¡Título Winter Vanguard desbloqueado en /mycard!',
        privacy_zero_access: 'Arquitectura Zero-Access en memoria RAM activa. Usa /mycard para ver o borrar tus datos.'
    },
    fr: {
        action_denied: 'Action refusée',
        cannot_ban_self: 'Vous ne pouvez pas vous bannir vous-même.',
        cannot_ban_bot: 'Vous ne pouvez pas me bannir avec ma propre commande !',
        cannot_modify_owner: 'Vous ne pouvez pas modifier le propriétaire du serveur.',
        user_not_found: 'Utilisateur introuvable',
        user_not_found_desc: 'Cet utilisateur n\'est pas sur ce serveur ou l\'ID est incorrect.',
        missing_perms: 'Permissions manquantes',
        cannot_ban_member: 'Impossible de bannir <@{id}>. Son rôle est peut-être supérieur ou égal au mien.',
        hierarchy_error: 'Erreur de hiérarchie',
        hierarchy_error_desc: 'Vous ne pouvez pas bannir <@{id}> car son rôle le plus élevé est supérieur ou égal au vôtre.',
        bot_perms_error: 'Erreur de permission du bot',
        bot_perms_error_desc: 'Il me manque la permission **Bannir des membres**.',
        bot_hierarchy_error: 'Erreur de hiérarchie du bot',
        bot_hierarchy_error_desc: 'Impossible de bannir <@{id}> car son rôle dépasse mon rôle le plus élevé.',
        user_banned: 'Utilisateur banni',
        user_banned_desc: '**{tag}** a été banni avec succès.\n**Raison :** {reason}',
        execution_error: 'Erreur d\'exécution',
        execution_error_desc: 'Une erreur inattendue est survenue. Vérifiez mes permissions.',
        profile_last_message: 'Dernier message',
        profile_progression: 'Progression',
        profile_server_rank: 'Rang sur le serveur',
        profile_card_header: 'Profil de rang de {username}',
        profile_never: 'Jamais',
        lb_title: 'Classement du serveur - {name}',
        lb_your_stats: 'Vos statistiques',
        lb_user_stats: 'Rang : **#{rank}** | Niveau : **{level}** | XP : **{xp}**',
        lb_unknown: 'Rang : **Inconnu** (Envoyez des messages pour gagner de l\'XP !)',
        lb_footer: 'Page {page} sur {pages} | Demandé par {tag}',
        lb_empty: 'Personne n\'a encore gagné d\'XP. Soyez le premier !',
        lb_empty_title: 'Classement vide',
        ask_title: 'Analyse Nora AI',
        ask_footer: 'Requête privée et sécurisée',
        ask_no_key: 'Le module IA générative n\'est pas configuré.',
        ask_offline: 'IA hors ligne',
        ask_rate_limited: 'Limite de débit atteinte',
        ask_rate_limited_desc: 'Ralentissez ! Veuillez patienter avant de poser une autre question.',
        cannot_kick_self: 'Vous ne pouvez pas vous expulser vous-même.',
        cannot_kick_member: 'Impossible d\'expulser <@{id}>. Son rôle est supérieur ou il est propriétaire.',
        cannot_kick_bot: 'Vous ne pouvez pas m\'expulser avec ma propre commande !',
        user_kicked: 'Utilisateur expulsé',
        user_kicked_desc: '**{tag}** a été expulsé avec succès.\n**Raison :** {reason}',
        rank_no_data_title: 'Aucune donnée de rang',
        rank_no_data_desc: '**{username}** n\'a pas encore gagné d\'XP sur ce serveur.',
        rank_nora_title: 'Nora est Suprême',
        rank_nora_desc: 'Je n\'ai pas de profil de rang ; je suis là pour vous aider !',
        help_title: 'Répertoire de Nora',
        help_desc: 'Nora est une assistante complète d\'utilité et de gestion. Voici l\'index des commandes.',
        help_section_progression: 'Profils & Progression',
        help_section_progression_val: '`/rank` - Voir votre niveau.\n`/leaderboard` - Voir le classement.\n`/mycard` - Gérer votre profil.',
        help_section_setup: 'Configuration Système',
        help_section_setup_val: '`/setup dashboard` - Ouvrir le panneau central.\n`/info` - Voir la télémétrie technique.',
        help_section_moderation: 'Modération du Serveur',
        help_section_moderation_val: '`/ban` - Bannir.\n`/kick` - Expulser.\n`/warn` - Avertir.\n`/purge` - Nettoyer le chat.',
        help_section_ai: 'Moteur d\'Intelligence',
        help_section_ai_val: '`/ask` - Interroger NoraAI.',
        help_footer: 'Documentation Nora',
        info_title: 'Rapport d\'État Central',
        info_desc: 'Nora est en ligne depuis **{uptime}** sans interruption.',
        info_tech_specs: 'Spécifications Techniques',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nPlateforme: `{platform}`',
        info_network: 'Connectivité Réseau',
        info_network_val: 'Serveurs: `{servers}`\nUtilisateurs: `{users}`\nCanaux: `{channels}`\nLatence: `{latency}ms`',
        info_data: 'Données & Mémoire',
        info_data_val: 'Base de données: `SQLite3`\nMémoire: `{memory} MB` / `{total_memory} GB`\nProfils: `{profiles}`\nServeurs protégés: `{protected_servers}`',
        info_ai: 'Architecture NoraAI 1.0.0',
        info_ai_val: 'Moteurs: `NoraAI 1.0.0`, `Google Gemini`\nVision Multimodale: `EN LIGNE`',
        info_modules: 'Modules Système',
        info_modules_val: '```diff\n+ Noyau: STABLE\n+ AutoMod: EN LIGNE\n+ Niveaux: SAIN\n+ NoraAI: NOMINAL\n```',
        info_footer: 'Nora Studio 5.0 - Édition Zero-Access',
        christmas_event_title: 'Événement de Noël 2026',
        christmas_winter_vanguard: 'Titre Winter Vanguard débloqué sur /mycard !',
        privacy_zero_access: 'Architecture Zero-Access RAM active. Utilisez /mycard pour inspecter ou effacer vos données.'
    },
    de: {
        action_denied: 'Aktion verweigert',
        cannot_ban_self: 'Du kannst dich nicht selbst bannen.',
        cannot_ban_bot: 'Du kannst mich nicht mit meinem eigenen Befehl bannen!',
        cannot_modify_owner: 'Du kannst den Server-Eigentümer nicht bearbeiten.',
        user_not_found: 'Benutzer nicht gefunden',
        user_not_found_desc: 'Dieser Benutzer befindet sich nicht auf diesem Server.',
        missing_perms: 'Fehlende Berechtigungen',
        cannot_ban_member: 'Ich kann <@{id}> nicht bannen. Die Rolle ist höher als meine.',
        hierarchy_error: 'Hierarchiefehler',
        hierarchy_error_desc: 'Du kannst <@{id}> nicht bannen, da dessen Rolle gleich oder höher ist.',
        bot_perms_error: 'Bot-Berechtigungsfehler',
        bot_perms_error_desc: 'Mir fehlt die Berechtigung **Mitglieder bannen**.',
        bot_hierarchy_error: 'Bot-Hierarchiefehler',
        bot_hierarchy_error_desc: 'Ich kann <@{id}> wegen höherer Rollen nicht bannen.',
        user_banned: 'Benutzer gebannt',
        user_banned_desc: '**{tag}** wurde erfolgreich gebannt.\n**Grund:** {reason}',
        execution_error: 'Ausführungsfehler',
        execution_error_desc: 'Unerwarteter Fehler. Bitte überprüfe meine Berechtigungen.',
        profile_last_message: 'Letzte Nachricht',
        profile_progression: 'Fortschritt',
        profile_server_rank: 'Server-Rang',
        profile_card_header: 'Rangprofil von {username}',
        profile_never: 'Nie',
        lb_title: 'Server-Bestenliste - {name}',
        lb_your_stats: 'Deine Statistiken',
        lb_user_stats: 'Rang: **#{rank}** | Level: **{level}** | XP: **{xp}**',
        lb_unknown: 'Rang: **Unbekannt** (Schreibe Nachrichten für XP!)',
        lb_footer: 'Seite {page} von {pages} | Angefragt von {tag}',
        lb_empty: 'Noch keine XP gesammelt.',
        lb_empty_title: 'Leere Bestenliste',
        ask_title: 'Nora AI Analyse',
        ask_footer: 'Private & sichere Anfrage',
        ask_no_key: 'Das KI-Modul ist nicht konfiguriert.',
        ask_offline: 'KI Offline',
        ask_rate_limited: 'Ratenlimit erreicht',
        ask_rate_limited_desc: 'Bitte warte kurz vor der nächsten Frage.',
        cannot_kick_self: 'Du kannst dich nicht selbst kicken.',
        cannot_kick_member: 'Ich kann <@{id}> nicht kicken.',
        cannot_kick_bot: 'Du kannst mich nicht mit meinem eigenen Befehl kicken!',
        user_kicked: 'Benutzer gekickt',
        user_kicked_desc: '**{tag}** wurde erfolgreich gekickt.\n**Grund:** {reason}',
        rank_no_data_title: 'Keine Rangdaten',
        rank_no_data_desc: '**{username}** hat hier noch keine XP gesammelt.',
        rank_nora_title: 'Nora ist Bereit',
        rank_nora_desc: 'Ich habe kein Rangprofil – ich helfe dir!',
        help_title: 'Nora Verzeichnis',
        help_desc: 'Vollständige Befehlsübersicht für Administratoren und Mitglieder.',
        help_section_progression: 'Profile & Fortschritt',
        help_section_progression_val: '`/rank`, `/leaderboard`, `/mycard`',
        help_section_setup: 'Systemkonfiguration',
        help_section_setup_val: '`/setup dashboard`, `/info`',
        help_section_moderation: 'Moderation',
        help_section_moderation_val: '`/ban`, `/kick`, `/warn`, `/purge`',
        help_section_ai: 'KI-Engine',
        help_section_ai_val: '`/ask`',
        help_footer: 'Nora Dokumentation',
        info_title: 'Zentraler Statusbericht',
        info_desc: 'Nora ist seit **{uptime}** online.',
        info_tech_specs: 'Technische Daten',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nPlattform: `{platform}`',
        info_network: 'Netzwerk',
        info_network_val: 'Server: `{servers}`\nNutzer: `{users}`\nKanäle: `{channels}`\nLatenz: `{latency}ms`',
        info_data: 'Daten & Speicher',
        info_data_val: 'DB: `SQLite3`\nSpeicher: `{memory} MB` / `{total_memory} GB`\nProfile: `{profiles}`\nGeschützt: `{protected_servers}`',
        info_ai: 'NoraAI 1.0.0 Architektur',
        info_ai_val: 'Engines: `NoraAI 1.0.0`, `Google Gemini`',
        info_modules: 'Systemmodule',
        info_modules_val: '```diff\n+ Core: STABIL\n+ AutoMod: ONLINE\n+ Leveling: GESUND\n```',
        info_footer: 'Nora Studio 5.0',
        christmas_event_title: 'Weihnachts-Event 2026',
        christmas_winter_vanguard: 'Titel Winter Vanguard auf /mycard freigeschaltet!',
        privacy_zero_access: 'Zero-Access RAM-Architektur aktiv. Daten jederzeit per /mycard löschbar.'
    },
    pt: {
        action_denied: 'Ação Negada',
        cannot_ban_self: 'Você não pode banir a si mesmo.',
        cannot_ban_bot: 'Você não pode me banir usando meu próprio comando!',
        cannot_modify_owner: 'Você não pode modificar o dono do servidor.',
        user_not_found: 'Usuário não encontrado',
        user_not_found_desc: 'Esse usuário não está no servidor ou o ID está incorreto.',
        missing_perms: 'Permissões ausentes',
        cannot_ban_member: 'Não consigo banir <@{id}> devido à hierarquia de cargos.',
        hierarchy_error: 'Erro de Hierarquia',
        hierarchy_error_desc: 'Seu cargo mais alto é menor ou igual ao de <@{id}>.',
        bot_perms_error: 'Erro de Permissão do Bot',
        bot_perms_error_desc: 'Falta a permissão **Banir Membros**.',
        bot_hierarchy_error: 'Erro de Hierarquia do Bot',
        bot_hierarchy_error_desc: 'O cargo de <@{id}> é igual ou superior ao meu.',
        user_banned: 'Usuário Banido',
        user_banned_desc: '**{tag}** foi banido.\n**Motivo:** {reason}',
        execution_error: 'Erro de Execução',
        execution_error_desc: 'Ocorreu um erro inesperado. Verifique as permissões.',
        profile_last_message: 'Última Mensagem',
        profile_progression: 'Progressão',
        profile_server_rank: 'Posição no Servidor',
        profile_card_header: 'Perfil de {username}',
        profile_never: 'Nunca',
        lb_title: 'Placar do Servidor - {name}',
        lb_your_stats: 'Suas Estatísticas',
        lb_user_stats: 'Posição: **#{rank}** | Nível: **{level}** | XP: **{xp}**',
        lb_unknown: 'Posição: **Desconhecida** (Envie mensagens para ganhar XP!)',
        lb_footer: 'Página {page} de {pages} | Solicitado por {tag}',
        lb_empty: 'Ninguém ganhou XP ainda.',
        lb_empty_title: 'Placar Vazio',
        ask_title: 'Análise Nora AI',
        ask_footer: 'Consulta Privada e Segura',
        ask_no_key: 'Módulo de IA não configurado.',
        ask_offline: 'IA Offline',
        ask_rate_limited: 'Limite de Taxa',
        ask_rate_limited_desc: 'Aguarde um momento antes de perguntar novamente.',
        cannot_kick_self: 'Você não pode expulsar a si mesmo.',
        cannot_kick_member: 'Não posso expulsar <@{id}>.',
        cannot_kick_bot: 'Não posso me expulsar!',
        user_kicked: 'Usuário Expulso',
        user_kicked_desc: '**{tag}** foi expulso.\n**Motivo:** {reason}',
        rank_no_data_title: 'Sem Dados de Nível',
        rank_no_data_desc: '**{username}** ainda não ganhou XP.',
        rank_nora_title: 'Nora',
        rank_nora_desc: 'Estou aqui para ajudar seu servidor!',
        help_title: 'Diretório da Nora',
        help_desc: 'Índice de comandos e permissões do servidor.',
        help_section_progression: 'Perfis e Níveis',
        help_section_progression_val: '`/rank`, `/leaderboard`, `/mycard`',
        help_section_setup: 'Configuração',
        help_section_setup_val: '`/setup dashboard`, `/info`',
        help_section_moderation: 'Moderação',
        help_section_moderation_val: '`/ban`, `/kick`, `/warn`, `/purge`',
        help_section_ai: 'Motor de IA',
        help_section_ai_val: '`/ask`',
        help_footer: 'Documentação Nora',
        info_title: 'Relatório de Status',
        info_desc: 'Nora está online há **{uptime}**.',
        info_tech_specs: 'Especificações',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nSistema: `{platform}`',
        info_network: 'Rede',
        info_network_val: 'Servidores: `{servers}`\nUsuários: `{users}`\nCanais: `{channels}`\nLatência: `{latency}ms`',
        info_data: 'Dados e Memória',
        info_data_val: 'BD: `SQLite3`\nMemória: `{memory} MB` / `{total_memory} GB`\nPerfis: `{profiles}`\nProtegidos: `{protected_servers}`',
        info_ai: 'NoraAI 1.0.0',
        info_ai_val: 'Motores: `NoraAI 1.0.0`, `Google Gemini`',
        info_modules: 'Módulos',
        info_modules_val: '```diff\n+ Core: ESTÁVEL\n+ AutoMod: ONLINE\n+ Níveis: SAUDÁVEL\n```',
        info_footer: 'Nora Studio 5.0',
        christmas_event_title: 'Evento de Natal 2026',
        christmas_winter_vanguard: 'Título Winter Vanguard desbloqueado em /mycard!',
        privacy_zero_access: 'Arquitetura Zero-Access em RAM ativa. Use /mycard para apagar seus dados.'
    },
    it: {
        action_denied: 'Azione Negata',
        cannot_ban_self: 'Non puoi bannare te stesso.',
        cannot_ban_bot: 'Non puoi bannarmi con il mio stesso comando!',
        cannot_modify_owner: 'Non puoi modificare il proprietario del server.',
        user_not_found: 'Utente non trovato',
        user_not_found_desc: 'Utente assente dal server o ID errato.',
        missing_perms: 'Permessi mancanti',
        cannot_ban_member: 'Impossibile bannare <@{id}> per gerarchia ruoli.',
        hierarchy_error: 'Errore di gerarchia',
        hierarchy_error_desc: 'Il ruolo più alto di <@{id}> è pari o superiore al tuo.',
        bot_perms_error: 'Permessi Bot mancanti',
        bot_perms_error_desc: 'Manca il permesso **Banna membri**.',
        bot_hierarchy_error: 'Errore gerarchia Bot',
        bot_hierarchy_error_desc: 'Il ruolo di <@{id}> è pari o superiore al mio.',
        user_banned: 'Utente Bannato',
        user_banned_desc: '**{tag}** bannato.\n**Motivo:** {reason}',
        execution_error: 'Errore di esecuzione',
        execution_error_desc: 'Errore imprevisto. Controlla i permessi.',
        profile_last_message: 'Ultimo messaggio',
        profile_progression: 'Progressione',
        profile_server_rank: 'Posizione Server',
        profile_card_header: 'Profilo di {username}',
        profile_never: 'Mai',
        lb_title: 'Classifica Server - {name}',
        lb_your_stats: 'Le tue statistiche',
        lb_user_stats: 'Posizione: **#{rank}** | Livello: **{level}** | XP: **{xp}**',
        lb_unknown: 'Posizione: **Sconosciuta** (Scrivi in chat per ottenere XP!)',
        lb_footer: 'Pagina {page} di {pages} | Richiesto da {tag}',
        lb_empty: 'Nessuno ha ancora XP.',
        lb_empty_title: 'Classifica Vuota',
        ask_title: 'Analisi Nora AI',
        ask_footer: 'Richiesta Privata',
        ask_no_key: 'Modulo IA non configurato.',
        ask_offline: 'IA Offline',
        ask_rate_limited: 'Limite richieste',
        ask_rate_limited_desc: 'Attendi un attimo prima di chiedere di nuovo.',
        cannot_kick_self: 'Non puoi espellere te stesso.',
        cannot_kick_member: 'Impossibile espellere <@{id}>.',
        cannot_kick_bot: 'Non puoi espellermi!',
        user_kicked: 'Utente Espulso',
        user_kicked_desc: '**{tag}** espulso.\n**Motivo:** {reason}',
        rank_no_data_title: 'Nessun dato XP',
        rank_no_data_desc: '**{username}** non ha ancora XP.',
        rank_nora_title: 'Nora',
        rank_nora_desc: 'Sono qui per assistere il tuo server!',
        help_title: 'Indice Comandi Nora',
        help_desc: 'Comandi principali e permessi necessari.',
        help_section_progression: 'Profili & Livelli',
        help_section_progression_val: '`/rank`, `/leaderboard`, `/mycard`',
        help_section_setup: 'Configurazione',
        help_section_setup_val: '`/setup dashboard`, `/info`',
        help_section_moderation: 'Moderazione',
        help_section_moderation_val: '`/ban`, `/kick`, `/warn`, `/purge`',
        help_section_ai: 'Motore IA',
        help_section_ai_val: '`/ask`',
        help_footer: 'Documentazione Nora',
        info_title: 'Stato Centrale',
        info_desc: 'Nora è online da **{uptime}**.',
        info_tech_specs: 'Specifiche Tecniche',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nPiattaforma: `{platform}`',
        info_network: 'Rete',
        info_network_val: 'Server: `{servers}`\nUtenti: `{users}`\nCanali: `{channels}`\nLatenza: `{latency}ms`',
        info_data: 'Dati & Memoria',
        info_data_val: 'DB: `SQLite3`\nRAM: `{memory} MB` / `{total_memory} GB`\nProfili: `{profiles}`\nProtetti: `{protected_servers}`',
        info_ai: 'NoraAI 1.0.0',
        info_ai_val: 'Motori: `NoraAI 1.0.0`, `Google Gemini`',
        info_modules: 'Moduli',
        info_modules_val: '```diff\n+ Core: STABILE\n+ AutoMod: ONLINE\n+ Livelli: ATTIVO\n```',
        info_footer: 'Nora Studio 5.0',
        christmas_event_title: 'Evento di Natale 2026',
        christmas_winter_vanguard: 'Titolo Winter Vanguard sbloccato su /mycard!',
        privacy_zero_access: 'Architettura Zero-Access in RAM attiva. Usa /mycard per cancellare i dati.'
    },
    ru: {
        action_denied: 'Действие отклонено',
        cannot_ban_self: 'Нельзя заблокировать самого себя.',
        cannot_ban_bot: 'Нельзя заблокировать меня моей же командой!',
        cannot_modify_owner: 'Нельзя изменить права владельца сервера.',
        user_not_found: 'Пользователь не найден',
        user_not_found_desc: 'Пользователь отсутствует на сервере или ID неверен.',
        missing_perms: 'Недостаточно прав',
        cannot_ban_member: 'Невозможно заблокировать <@{id}> — роль выше моей.',
        hierarchy_error: 'Ошибка иерархии',
        hierarchy_error_desc: 'Вы не можете заблокировать <@{id}> из-за равной или более высокой роли.',
        bot_perms_error: 'Недостаточно прав бота',
        bot_perms_error_desc: 'Мне требуется право **Банить участников**.',
        bot_hierarchy_error: 'Иерархия бота',
        bot_hierarchy_error_desc: 'Роль <@{id}> выше или равна моей.',
        user_banned: 'Пользователь заблокирован',
        user_banned_desc: '**{tag}** заблокирован.\n**Причина:** {reason}',
        execution_error: 'Ошибка выполнения',
        execution_error_desc: 'Неожиданная ошибка. Проверьте права бота.',
        profile_last_message: 'Последнее сообщение',
        profile_progression: 'Прогресс',
        profile_server_rank: 'Место на сервере',
        profile_card_header: 'Профиль {username}',
        profile_never: 'Никогда',
        lb_title: 'Таблица лидеров - {name}',
        lb_your_stats: 'Ваша статистика',
        lb_user_stats: 'Место: **#{rank}** | Уровень: **{level}** | Опыт: **{xp}**',
        lb_unknown: 'Место: **Неизвестно** (Отправьте сообщения, чтобы получить XP!)',
        lb_footer: 'Страница {page} из {pages} | Запрос: {tag}',
        lb_empty: 'Пока никто не получил опыт.',
        lb_empty_title: 'Пустая таблица лидеров',
        ask_title: 'Ответ Nora AI',
        ask_footer: 'Конфиденциальный запрос',
        ask_no_key: 'Генеративный ИИ не настроен.',
        ask_offline: 'ИИ не в сети',
        ask_rate_limited: 'Слишком много запросов',
        ask_rate_limited_desc: 'Подождите немного перед следующим вопросом.',
        cannot_kick_self: 'Нельзя исключить самого себя.',
        cannot_kick_member: 'Нельзя исключить <@{id}>.',
        cannot_kick_bot: 'Нельзя исключить меня!',
        user_kicked: 'Пользователь исключён',
        user_kicked_desc: '**{tag}** исключён.\n**Причина:** {reason}',
        rank_no_data_title: 'Нет данных об опыте',
        rank_no_data_desc: '**{username}** ещё не получил опыт.',
        rank_nora_title: 'Nora',
        rank_nora_desc: 'Я ваш ИИ-помощник, а не участник рейтинга!',
        help_title: 'Справочник Nora',
        help_desc: 'Основные команды и необходимые права.',
        help_section_progression: 'Профили и опыт',
        help_section_progression_val: '`/rank`, `/leaderboard`, `/mycard`',
        help_section_setup: 'Настройка',
        help_section_setup_val: '`/setup dashboard`, `/info`',
        help_section_moderation: 'Модерация',
        help_section_moderation_val: '`/ban`, `/kick`, `/warn`, `/purge`',
        help_section_ai: 'Движок ИИ',
        help_section_ai_val: '`/ask`',
        help_footer: 'Документация Nora',
        info_title: 'Системный отчёт',
        info_desc: 'Nora в сети уже **{uptime}**.',
        info_tech_specs: 'Характеристики',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nОС: `{platform}`',
        info_network: 'Сеть',
        info_network_val: 'Серверы: `{servers}`\nПользователи: `{users}`\nКаналы: `{channels}`\nПинг: `{latency}ms`',
        info_data: 'Память и БД',
        info_data_val: 'БД: `SQLite3`\nRAM: `{memory} MB` / `{total_memory} GB`\nПрофили: `{profiles}`\nЗащита: `{protected_servers}`',
        info_ai: 'NoraAI 1.0.0',
        info_ai_val: 'Модули: `NoraAI 1.0.0`, `Google Gemini`',
        info_modules: 'Модули',
        info_modules_val: '```diff\n+ Ядро: СТАБИЛЬНО\n+ AutoMod: В СЕТИ\n+ Опыт: ОК\n```',
        info_footer: 'Nora Studio 5.0',
        christmas_event_title: 'Рождественское событие 2026',
        christmas_winter_vanguard: 'Титул Winter Vanguard открыт в /mycard!',
        privacy_zero_access: 'Zero-Access обработка в RAM активна. Удалите данные через /mycard.'
    },
    hi: {
        action_denied: 'कार्रवाई अस्वीकृत',
        cannot_ban_self: 'आप स्वयं को बैन नहीं कर सकते।',
        cannot_ban_bot: 'आप मुझे मेरे ही कमांड से बैन नहीं कर सकते!',
        cannot_modify_owner: 'आप सर्वर के मालिक को संशोधित नहीं कर सकते।',
        user_not_found: 'उपयोगकर्ता नहीं मिला',
        user_not_found_desc: 'यह उपयोगकर्ता इस सर्वर में नहीं है।',
        missing_perms: 'अनुमतियाँ नहीं हैं',
        cannot_ban_member: '<@{id}> को बैन नहीं किया जा सकता क्योंकि उनकी भूमिका ऊँची है।',
        hierarchy_error: 'पदानुक्रम त्रुटि',
        hierarchy_error_desc: '<@{id}> की सर्वोच्च भूमिका आपसे ऊपर या बराबर है।',
        bot_perms_error: 'बॉट अनुमति त्रुटि',
        bot_perms_error_desc: 'मेरे पास **Ban Members** अनुमति नहीं है।',
        bot_hierarchy_error: 'बॉट पदानुक्रम त्रुटि',
        bot_hierarchy_error_desc: '<@{id}> की भूमिका मुझसे ऊपर है।',
        user_banned: 'उपयोगकर्ता बैन',
        user_banned_desc: '**{tag}** को बैन किया गया।\n**कारण:** {reason}',
        execution_error: 'निष्पादन त्रुटि',
        execution_error_desc: 'त्रुटि हुई। कृपया अनुमतियाँ जाँचें।',
        profile_last_message: 'अंतिम संदेश',
        profile_progression: 'प्रगति',
        profile_server_rank: 'सर्वर रैंक',
        profile_card_header: '{username} की रैंक प्रोफ़ाइल',
        profile_never: 'कभी नहीं',
        lb_title: 'सर्वर लीडरबोर्ड - {name}',
        lb_your_stats: 'आपके आँकड़े',
        lb_user_stats: 'रैंक: **#{rank}** | स्तर: **{level}** | XP: **{xp}**',
        lb_unknown: 'रैंक: **अज्ञात** (XP पाने के लिए संदेश भेजें!)',
        lb_footer: 'पृष्ठ {page}/{pages} | {tag}',
        lb_empty: 'अभी तक किसी ने XP नहीं कमाया।',
        lb_empty_title: 'खाली लीडरबोर्ड',
        ask_title: 'Nora AI विश्लेषण',
        ask_footer: 'निजी और सुरक्षित प्रश्न',
        ask_no_key: 'AI मॉड्यूल कॉन्फ़िगर नहीं है।',
        ask_offline: 'AI ऑफ़लाइन',
        ask_rate_limited: 'सीमा पार',
        ask_rate_limited_desc: 'कृपया अगला प्रश्न पूछने से पहले थोड़ी प्रतीक्षा करें।',
        cannot_kick_self: 'स्वयं को किक नहीं कर सकते।',
        cannot_kick_member: '<@{id}> को किक नहीं किया जा सकता।',
        cannot_kick_bot: 'आप मुझे किक नहीं कर सकते!',
        user_kicked: 'उपयोगकर्ता किक',
        user_kicked_desc: '**{tag}** को किक किया गया।\n**कारण:** {reason}',
        rank_no_data_title: 'कोई रैंक डेटा नहीं',
        rank_no_data_desc: '**{username}** के पास अभी XP नहीं है।',
        rank_nora_title: 'Nora',
        rank_nora_desc: 'मैं आपकी सहायक हूँ!',
        help_title: 'Nora निर्देशिका',
        help_desc: 'प्रमुख कमांड और अनुमतियाँ।',
        help_section_progression: 'प्रोफ़ाइल और स्तर',
        help_section_progression_val: '`/rank`, `/leaderboard`, `/mycard`',
        help_section_setup: 'सिस्टम सेटअप',
        help_section_setup_val: '`/setup dashboard`, `/info`',
        help_section_moderation: 'मॉडरेशन',
        help_section_moderation_val: '`/ban`, `/kick`, `/warn`, `/purge`',
        help_section_ai: 'AI इंजन',
        help_section_ai_val: '`/ask`',
        help_footer: 'Nora दस्तावेज़',
        info_title: 'मुख्य स्थिति रिपोर्ट',
        info_desc: 'Nora **{uptime}** से ऑनलाइन है।',
        info_tech_specs: 'तकनीकी विवरण',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nसिस्टम: `{platform}`',
        info_network: 'नेटवर्क',
        info_network_val: 'सर्वर: `{servers}`\nउपयोगकर्ता: `{users}`\nचैनल: `{channels}`\nपिंग: `{latency}ms`',
        info_data: 'डेटा और मेमोरी',
        info_data_val: 'DB: `SQLite3`\nमेमोरी: `{memory} MB` / `{total_memory} GB`\nप्रोफ़ाइल: `{profiles}`\nसुरक्षित: `{protected_servers}`',
        info_ai: 'NoraAI 1.0.0',
        info_ai_val: 'इंजन: `NoraAI 1.0.0`, `Google Gemini`',
        info_modules: 'सिस्टम मॉड्यूल',
        info_modules_val: '```diff\n+ Core: STABLE\n+ AutoMod: ONLINE\n+ Leveling: HEALTHY\n```',
        info_footer: 'Nora Studio 5.0',
        christmas_event_title: 'क्रिसमस 2026 इवेंट',
        christmas_winter_vanguard: '/mycard पर Winter Vanguard टाइटल अनलॉक!',
        privacy_zero_access: 'Zero-Access RAM आर्किटेक्चर सक्रिय है। डेटा हटाने के लिए /mycard चलाएँ।'
    },
    ja: {
        action_denied: '操作が拒否されました',
        cannot_ban_self: '自分自身をBANすることはできません。',
        cannot_ban_bot: '私自身のコマンドで私をBANすることはできません！',
        cannot_modify_owner: 'サーバーオーナーは変更できません。',
        user_not_found: 'ユーザーが見つかりません',
        user_not_found_desc: '対象ユーザーはサーバー内にいません。',
        missing_perms: '権限不足',
        cannot_ban_member: 'ロール順位のため <@{id}> をBANできません。',
        hierarchy_error: '権限階層エラー',
        hierarchy_error_desc: '<@{id}> の最上位ロールがあなた以上です。',
        bot_perms_error: 'ボット権限エラー',
        bot_perms_error_desc: '**メンバーをBAN** 権限がありません。',
        bot_hierarchy_error: 'ボット階層エラー',
        bot_hierarchy_error_desc: '<@{id}> のロールが私より上位です。',
        user_banned: 'BAN完了',
        user_banned_desc: '**{tag}** をBANしました。\n**理由:** {reason}',
        execution_error: '実行エラー',
        execution_error_desc: 'エラーが発生しました。権限をご確認ください。',
        profile_last_message: '最後のメッセージ',
        profile_progression: '成長状況',
        profile_server_rank: 'サーバー順位',
        profile_card_header: '{username} のランクカード',
        profile_never: 'なし',
        lb_title: 'サーバーランキング - {name}',
        lb_your_stats: 'あなたの戦績',
        lb_user_stats: '順位: **#{rank}** | レベル: **{level}** | XP: **{xp}**',
        lb_unknown: '順位: **不明** (発言してXPを獲得しよう！)',
        lb_footer: '{page}/{pages} ページ | {tag}',
        lb_empty: 'まだ誰もXPを獲得していません。',
        lb_empty_title: '空のランキング',
        ask_title: 'Nora AI 分析',
        ask_footer: '安全・プライベートクエリ',
        ask_no_key: '生成AIモジュールが未設定です。',
        ask_offline: 'AI オフライン',
        ask_rate_limited: 'レート制限',
        ask_rate_limited_desc: '少し待ってから再度お試しください。',
        cannot_kick_self: '自分自身をキックできません。',
        cannot_kick_member: '<@{id}> をキックできません。',
        cannot_kick_bot: '私をキックすることはできません！',
        user_kicked: 'キック完了',
        user_kicked_desc: '**{tag}** をキックしました。\n**理由:** {reason}',
        rank_no_data_title: 'ランクデータなし',
        rank_no_data_desc: '**{username}** はまだXPを獲得していません。',
        rank_nora_title: 'Nora',
        rank_nora_desc: '私はサーバーアシスタントです！',
        help_title: 'Nora コマンド一覧',
        help_desc: '主要コマンドと必要権限の一覧です。',
        help_section_progression: 'プロフィール',
        help_section_progression_val: '`/rank`, `/leaderboard`, `/mycard`',
        help_section_setup: '設定',
        help_section_setup_val: '`/setup dashboard`, `/info`',
        help_section_moderation: 'モデレーション',
        help_section_moderation_val: '`/ban`, `/kick`, `/warn`, `/purge`',
        help_section_ai: 'AIエンジン',
        help_section_ai_val: '`/ask`',
        help_footer: 'Nora ドキュメント',
        info_title: 'コアステータス',
        info_desc: '稼働時間: **{uptime}**',
        info_tech_specs: '技術仕様',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nOS: `{platform}`',
        info_network: 'ネットワーク',
        info_network_val: 'サーバー: `{servers}`\nユーザー: `{users}`\nチャンネル: `{channels}`\nPing: `{latency}ms`',
        info_data: 'データとメモリ',
        info_data_val: 'DB: `SQLite3`\nRAM: `{memory} MB` / `{total_memory} GB`\nカード: `{profiles}`\n保護中: `{protected_servers}`',
        info_ai: 'NoraAI 1.0.0',
        info_ai_val: 'エンジン: `NoraAI 1.0.0`, `Google Gemini`',
        info_modules: 'システムモジュール',
        info_modules_val: '```diff\n+ Core: STABLE\n+ AutoMod: ONLINE\n+ Leveling: HEALTHY\n```',
        info_footer: 'Nora Studio 5.0',
        christmas_event_title: 'クリスマス 2026 イベント',
        christmas_winter_vanguard: '/mycard に Winter Vanguard 称号を解除しました！',
        privacy_zero_access: 'Zero-Access メモリ処理が有効です。/mycard で個人データを削除できます。'
    },
    ko: {
        action_denied: '작업 거부됨',
        cannot_ban_self: '자기 자신을 차단할 수 없습니다.',
        cannot_ban_bot: '제 명령어로 저를 차단할 수 없습니다!',
        cannot_modify_owner: '서버 소유자는 수정할 수 없습니다.',
        user_not_found: '사용자를 찾을 수 없음',
        user_not_found_desc: '해당 사용자가 서버에 없습니다.',
        missing_perms: '권한 부족',
        cannot_ban_member: '<@{id}> 님의 역할이 더 높아 차단할 수 없습니다.',
        hierarchy_error: '역할 계층 오류',
        hierarchy_error_desc: '<@{id}> 님의 최고 역할이 귀하보다 높거나 같습니다.',
        bot_perms_error: '봇 권한 오류',
        bot_perms_error_desc: '**멤버 차단** 권한이 필요합니다.',
        bot_hierarchy_error: '봇 계층 오류',
        bot_hierarchy_error_desc: '<@{id}> 님의 역할이 제 역할보다 높습니다.',
        user_banned: '사용자 차단됨',
        user_banned_desc: '**{tag}** 님이 차단되었습니다.\n**사유:** {reason}',
        execution_error: '실행 오류',
        execution_error_desc: '예상치 못한 오류가 발생했습니다. 권한을 확인하세요.',
        profile_last_message: '마지막 메시지',
        profile_progression: '성장 진행도',
        profile_server_rank: '서버 순위',
        profile_card_header: '{username} 님의 랭크 프로필',
        profile_never: '없음',
        lb_title: '서버 순위표 - {name}',
        lb_your_stats: '내 통계',
        lb_user_stats: '순위: **#{rank}** | 레벨: **{level}** | XP: **{xp}**',
        lb_unknown: '순위: **없음** (채팅을 보내 XP를 얻어보세요!)',
        lb_footer: '{page}/{pages} 페이지 | 요청자: {tag}',
        lb_empty: '아직 XP를 획득한 유저가 없습니다.',
        lb_empty_title: '빈 순위표',
        ask_title: 'Nora AI 분석',
        ask_footer: '비공개 보안 질의',
        ask_no_key: '생성형 AI 모듈이 구성되지 않았습니다.',
        ask_offline: 'AI 오프라인',
        ask_rate_limited: '요청 제한',
        ask_rate_limited_desc: '잠시 후 다시 질문해 주세요.',
        cannot_kick_self: '자기 자신을 추방할 수 없습니다.',
        cannot_kick_member: '<@{id}> 님을 추방할 수 없습니다.',
        cannot_kick_bot: '저를 추방할 수 없습니다!',
        user_kicked: '사용자 추방됨',
        user_kicked_desc: '**{tag}** 님이 추방되었습니다.\n**사유:** {reason}',
        rank_no_data_title: '랭크 데이터 없음',
        rank_no_data_desc: '**{username}** 님은 아직 XP가 없습니다.',
        rank_nora_title: 'Nora',
        rank_nora_desc: '저는 여러분의 서버 어시스턴트입니다!',
        help_title: 'Nora 명령어 목록',
        help_desc: '주요 명령어와 필요한 권한 안내입니다.',
        help_section_progression: '프로필 및 레벨',
        help_section_progression_val: '`/rank`, `/leaderboard`, `/mycard`',
        help_section_setup: '시스템 설정',
        help_section_setup_val: '`/setup dashboard`, `/info`',
        help_section_moderation: '관리 및 보안',
        help_section_moderation_val: '`/ban`, `/kick`, `/warn`, `/purge`',
        help_section_ai: 'AI 엔진',
        help_section_ai_val: '`/ask`',
        help_footer: 'Nora 문서',
        info_title: '핵심 상태 보고서',
        info_desc: 'Nora 가동 시간: **{uptime}**',
        info_tech_specs: '기술 사양',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\nOS: `{platform}`',
        info_network: '네트워크',
        info_network_val: '서버: `{servers}`\n사용자: `{users}`\n채널: `{channels}`\n지연: `{latency}ms`',
        info_data: '데이터 및 메모리',
        info_data_val: 'DB: `SQLite3`\nRAM: `{memory} MB` / `{total_memory} GB`\n프로필: `{profiles}`\n보호 서버: `{protected_servers}`',
        info_ai: 'NoraAI 1.0.0',
        info_ai_val: '엔진: `NoraAI 1.0.0`, `Google Gemini`',
        info_modules: '시스템 모듈',
        info_modules_val: '```diff\n+ Core: STABLE\n+ AutoMod: ONLINE\n+ Leveling: HEALTHY\n```',
        info_footer: 'Nora Studio 5.0',
        christmas_event_title: '크리스마스 2026 이벤트',
        christmas_winter_vanguard: '/mycard 에서 Winter Vanguard 칭호가 해금되었습니다!',
        privacy_zero_access: 'Zero-Access RAM 아키텍처 활성. /mycard 로 내 데이터를 삭제할 수 있습니다.'
    },
    zh: {
        action_denied: '操作被拒绝',
        cannot_ban_self: '您不能封禁自己。',
        cannot_ban_bot: '您不能使用我的命令封禁我！',
        cannot_modify_owner: '无法修改服务器拥有者。',
        user_not_found: '未找到用户',
        user_not_found_desc: '该用户不在此服务器中或 ID 错误。',
        missing_perms: '权限不足',
        cannot_ban_member: '无法封禁 <@{id}>，对方身份组权限高于或等于我。',
        hierarchy_error: '权限层级错误',
        hierarchy_error_desc: '<@{id}> 的最高身份组高于或等于您的最高身份组。',
        bot_perms_error: '机器人权限不足',
        bot_perms_error_desc: '缺少 **封禁成员** 权限。',
        bot_hierarchy_error: '机器人层级错误',
        bot_hierarchy_error_desc: '<@{id}> 的身份组权限高于或等于我。',
        user_banned: '已封禁用户',
        user_banned_desc: '已封禁 **{tag}**。\n**原因：** {reason}',
        execution_error: '执行错误',
        execution_error_desc: '发生意外错误，请检查机器人权限。',
        profile_last_message: '最后发言',
        profile_progression: '等级进度',
        profile_server_rank: '服务器排名',
        profile_card_header: '{username} 的等级名片',
        profile_never: '从未',
        lb_title: '服务器排行榜 - {name}',
        lb_your_stats: '您的统计数据',
        lb_user_stats: '排名：**#{rank}** | 等级：**{level}** | XP：**{xp}**',
        lb_unknown: '排名：**暂无**（发送消息获取经验值！）',
        lb_footer: '第 {page}/{pages} 页 | 请求者：{tag}',
        lb_empty: '暂无成员获得经验值。',
        lb_empty_title: '排行榜为空',
        ask_title: 'Nora AI 分析',
        ask_footer: '隐私安全问答',
        ask_no_key: '尚未配置 AI 密钥。',
        ask_offline: 'AI 离线',
        ask_rate_limited: '请求过于频繁',
        ask_rate_limited_desc: '请稍后再试。',
        cannot_kick_self: '不能踢出自己。',
        cannot_kick_member: '无法踢出 <@{id}>。',
        cannot_kick_bot: '不能踢出我！',
        user_kicked: '已踢出用户',
        user_kicked_desc: '已踢出 **{tag}**。\n**原因：** {reason}',
        rank_no_data_title: '暂无等级数据',
        rank_no_data_desc: '**{username}** 尚未获得经验值。',
        rank_nora_title: 'Nora',
        rank_nora_desc: '我是您的服务器助手！',
        help_title: 'Nora 命令目录',
        help_desc: '常用命令索引与所需权限说明。',
        help_section_progression: '个人名片与等级',
        help_section_progression_val: '`/rank`, `/leaderboard`, `/mycard`',
        help_section_setup: '系统设置',
        help_section_setup_val: '`/setup dashboard`, `/info`',
        help_section_moderation: '安全审核',
        help_section_moderation_val: '`/ban`, `/kick`, `/warn`, `/purge`',
        help_section_ai: 'AI 引擎',
        help_section_ai_val: '`/ask`',
        help_footer: 'Nora 官方文档',
        info_title: '核心运行报告',
        info_desc: 'Nora 已连续运行 **{uptime}**。',
        info_tech_specs: '技术规格',
        info_tech_specs_val: 'Node.js: `{node}`\nDiscord.js: `v{djs}`\n平台: `{platform}`',
        info_network: '网络状态',
        info_network_val: '服务器: `{servers}`\n用户: `{users}`\n频道: `{channels}`\n延迟: `{latency}ms`',
        info_data: '存储与内存',
        info_data_val: '数据库: `SQLite3`\n内存: `{memory} MB` / `{total_memory} GB`\n名片数: `{profiles}`\n受保护: `{protected_servers}`',
        info_ai: 'NoraAI 1.0.0 架构',
        info_ai_val: '核心引擎：`NoraAI 1.0.0`, `Google Gemini`',
        info_modules: '系统模块',
        info_modules_val: '```diff\n+ Core: STABLE\n+ AutoMod: ONLINE\n+ Leveling: HEALTHY\n```',
        info_footer: 'Nora Studio 5.0',
        christmas_event_title: '2026 圣诞节活动',
        christmas_winter_vanguard: '已在 /mycard 解锁 Winter Vanguard 限定称号！',
        privacy_zero_access: 'Zero-Access 纯内存架构已启用，随时运行 /mycard 一键清除个人数据。'
    }
};
Object.keys(COMPLETE_BOT_EXTRA_PACKS).forEach(lang => {
    if (translations[lang]) Object.assign(translations[lang], COMPLETE_BOT_EXTRA_PACKS[lang]);
});

const fs = require('fs');
const path = require('path');

const DISCORD_LOCALE_MAP = {
    es: ['es-ES', 'es-419'],
    fr: ['fr'],
    de: ['de'],
    pt: ['pt-BR'],
    it: ['it'],
    ru: ['ru'],
    hi: ['hi'],
    ja: ['ja'],
    ko: ['ko'],
    zh: ['zh-CN', 'zh-TW']
};

const SUPPORTED_I18N_CODES = new Set(['en', ...Object.keys(DISCORD_LOCALE_MAP)]);
let _botBundleCache = { mtimeMs: 0, data: { commands: {}, strings: {} } };
const _webPackCache = new Map();

function loadBotBundle() {
    try {
        const p = path.join(__dirname, 'i18n_bot_bundle.json');
        if (!fs.existsSync(p)) return _botBundleCache.data;
        const mtimeMs = fs.statSync(p).mtimeMs;
        if (mtimeMs !== _botBundleCache.mtimeMs) {
            const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
            if (parsed && typeof parsed === 'object') {
                _botBundleCache = { mtimeMs, data: parsed };
            }
        }
    } catch (_) {}
    return _botBundleCache.data;
}

function loadWebPack(lang) {
    if (!lang || lang === 'en' || !SUPPORTED_I18N_CODES.has(lang)) return {};
    try {
        const p = path.join(__dirname, '..', 'web', 'i18n', `${lang}.json`);
        if (!fs.existsSync(p)) return {};
        const mtimeMs = fs.statSync(p).mtimeMs;
        const cached = _webPackCache.get(lang);
        if (cached && cached.mtimeMs === mtimeMs) return cached.data;
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (parsed && typeof parsed === 'object') {
            _webPackCache.set(lang, { mtimeMs, data: parsed });
            return parsed;
        }
    } catch (_) {}
    return {};
}

// Build reverse English string -> translation key map so literals matching i18n keys also translate cleanly
const _enLiteralToKey = new Map();
if (translations.en) {
    for (const [k, v] of Object.entries(translations.en)) {
        if (typeof v === 'string' && v.trim() && !v.includes('{')) {
            _enLiteralToKey.set(v.replace(/\s+/g, ' ').trim(), k);
        }
    }
}

function clampDiscordText(str, maxLen) {
    if (!str || typeof str !== 'string') return str;
    if (!maxLen || str.length <= maxLen) return str;
    return maxLen > 3 ? str.slice(0, maxLen - 3) + '...' : str.slice(0, maxLen);
}

class I18n {
    static normalizeCode(raw) {
        if (!raw || raw === 'auto') return null;
        const clean = String(raw).trim().toLowerCase();
        if (SUPPORTED_I18N_CODES.has(clean) || translations[clean]) return clean;
        const short = clean.split(/[-_]/)[0];
        return (SUPPORTED_I18N_CODES.has(short) || translations[short]) ? short : null;
    }

    static parseInAppLanguage(userPrefs) {
        if (!userPrefs) return null;
        try {
            let ds = userPrefs.dashboardSettings;
            if (typeof ds === 'string' && ds.trim()) ds = JSON.parse(ds);
            if (ds && typeof ds === 'object' && ds.inAppLanguage) {
                return String(ds.inAppLanguage).trim().toLowerCase();
            }
        } catch (_) {}
        return null;
    }

    static getLanguage(guildSettings, userPrefs, interaction = null) {
        // Dedicated per-user Discord In-App Language prevents mismatches from another browser/device
        const inAppPref = I18n.parseInAppLanguage(userPrefs);
        if (inAppPref === 'discord' || inAppPref === 'auto') {
            if (interaction && interaction.locale) {
                const loc = I18n.normalizeCode(interaction.locale);
                if (loc) return loc;
            }
            const guildLang = I18n.normalizeCode(guildSettings && guildSettings.language);
            if (guildLang) return guildLang;
            return 'en';
        } else if (inAppPref) {
            const normInApp = I18n.normalizeCode(inAppPref);
            if (normInApp) return normInApp;
        }

        const userLang = I18n.normalizeCode(userPrefs && userPrefs.language);
        if (userLang) return userLang;

        if (interaction && interaction.locale) {
            const loc = I18n.normalizeCode(interaction.locale);
            if (loc) return loc;
        }
        const guildLang = I18n.normalizeCode(guildSettings && guildSettings.language);
        if (guildLang) return guildLang;
        return 'en';
    }

    static getSvgFontFamily() {
        return "'Segoe UI', 'Noto Sans', 'Noto Sans CJK SC', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans Devanagari', Inter, Arial, sans-serif";
    }

    static tImage(lang, key, vars = {}) {
        const norm = I18n.normalizeCode(lang) || 'en';
        const TABLE = {
            img_bot_stats_subtitle: {
                en: 'Bot Stats & Live Status', es: 'Estadísticas y Estado en Vivo', fr: 'Statistiques & Statut en Direct',
                de: 'Bot-Statistiken & Live-Status', pt: 'Estatísticas & Status ao Vivo', it: 'Statistiche & Stato Live',
                ru: 'Статистика и живой статус', hi: 'बॉट आँकड़े और लाइव स्थिति', ja: 'ボット統計・ライブステータス',
                ko: '봇 통계 및 실시간 상태', zh: '机器人统计与实时状态'
            },
            img_online: {
                en: 'Online', es: 'En línea', fr: 'En ligne', de: 'Online', pt: 'Online', it: 'Online',
                ru: 'В сети', hi: 'ऑनलाइन', ja: 'オンライン', ko: '온라인', zh: '在线'
            },
            img_outage: {
                en: 'Outage', es: 'Interrupción', fr: 'Panne', de: 'Ausfall', pt: 'Queda', it: 'Interruzione',
                ru: 'Сбой', hi: 'आउटेज', ja: '障害', ko: '장애', zh: '故障'
            },
            img_degraded: {
                en: 'Degraded', es: 'Degradado', fr: 'Dégradé', de: 'Beeinträchtigt', pt: 'Degradado', it: 'Degradato',
                ru: 'Замедление', hi: 'धीमा', ja: '低下', ko: '저하', zh: '降级'
            },
            img_maintenance: {
                en: 'Maintenance', es: 'Mantenimiento', fr: 'Maintenance', de: 'Wartung', pt: 'Manutenção', it: 'Manutenzione',
                ru: 'Обслуживание', hi: 'रखरखाव', ja: 'メンテナンス', ko: '점검', zh: '维护'
            },
            img_servers: {
                en: 'SERVERS', es: 'SERVIDORES', fr: 'SERVEURS', de: 'SERVER', pt: 'SERVIDORES', it: 'SERVER',
                ru: 'СЕРВЕРЫ', hi: 'सर्वर', ja: 'サーバー', ko: '서버', zh: '服务器'
            },
            img_members: {
                en: 'MEMBERS', es: 'MIEMBROS', fr: 'MEMBRES', de: 'MITGLIEDER', pt: 'MEMBROS', it: 'MEMBRI',
                ru: 'УЧАСТНИКИ', hi: 'सदस्य', ja: 'メンバー', ko: '멤버', zh: '成员'
            },
            img_ping: {
                en: 'PING', es: 'LATENCIA', fr: 'PING', de: 'PING', pt: 'LATÊNCIA', it: 'PING',
                ru: 'ПИНГ', hi: 'पिंग', ja: 'ピング', ko: '핑', zh: '延迟'
            },
            img_uptime: {
                en: 'UPTIME', es: 'ACTIVIDAD', fr: 'DISPONIBILITÉ', de: 'LAUFZEIT', pt: 'ATIVIDADE', it: 'ATTIVITÀ',
                ru: 'АПТАЙМ', hi: 'अपटाइम', ja: '稼働時間', ko: '가동 시간', zh: '运行时间'
            },
            img_shards: {
                en: 'SHARDS', es: 'FRAGMENTOS', fr: 'SHARDS', de: 'SHARDS', pt: 'SHARDS', it: 'SHARD',
                ru: 'ШАРДЫ', hi: 'शार्ड्स', ja: 'シャード', ko: '샤드', zh: '分片'
            },
            img_memory: {
                en: 'MEMORY', es: 'MEMORIA', fr: 'MÉMOIRE', de: 'SPEICHER', pt: 'MEMÓRIA', it: 'MEMORIA',
                ru: 'ПАМЯТЬ', hi: 'मेमोरी', ja: 'メモリ', ko: '메모리', zh: '内存'
            },
            img_shard_label: {
                en: 'Shard {n} / {c}', es: 'Fragmento {n} / {c}', fr: 'Shard {n} / {c}', de: 'Shard {n} / {c}',
                pt: 'Shard {n} / {c}', it: 'Shard {n} / {c}', ru: 'Шард {n} / {c}', hi: 'शार्ड {n} / {c}',
                ja: 'シャード {n} / {c}', ko: '샤드 {n} / {c}', zh: '分片 {n} / {c}'
            },
            img_rank_pill: {
                en: 'RANK #{rank}', es: 'PUESTO #{rank}', fr: 'RANG #{rank}', de: 'RANG #{rank}',
                pt: 'RANK #{rank}', it: 'RANGO #{rank}', ru: 'РАНГ #{rank}', hi: 'रैंक #{rank}',
                ja: 'ランク #{rank}', ko: '순위 #{rank}', zh: '排名 #{rank}'
            },
            img_level_pill: {
                en: 'LEVEL {level}', es: 'NIVEL {level}', fr: 'NIVEAU {level}', de: 'LEVEL {level}',
                pt: 'NÍVEL {level}', it: 'LIVELLO {level}', ru: 'УР. {level}', hi: 'स्तर {level}',
                ja: 'レベル {level}', ko: '레벨 {level}', zh: '等级 {level}'
            },
            img_lvl_short: {
                en: 'LVL {level}', es: 'NVL {level}', fr: 'NIV {level}', de: 'LVL {level}',
                pt: 'NVL {level}', it: 'LIV {level}', ru: 'УР. {level}', hi: 'स्तर {level}',
                ja: 'LV {level}', ko: 'LV {level}', zh: '等级 {level}'
            },
            img_rank_footer: {
                en: 'NORA PROGRESSION • BREAKING BARRIERS', es: 'PROGRESIÓN NORA • ROMPIENDO BARRERAS',
                fr: 'PROGRESSION NORA • SANS FRONTIÈRES', de: 'NORA FORTSCHRITT • BARRIEREN BRECHEN',
                pt: 'PROGRESSÃO NORA • QUEBRANDO BARREIRAS', it: 'PROGRESSIONE NORA • OLTRE I CONFINI',
                ru: 'ПРОГРЕСС NORA • БЕЗ БАРЬЕРОВ', hi: 'NORA प्रगति • भाषा की सीमाएं तोड़ते हुए',
                ja: 'NORA プログレス • 言葉の壁を越えて', ko: 'NORA 레벨 • 언어의 장벽을 넘어',
                zh: 'NORA 等级进度 • 打破语言障碍'
            },
            img_id_header: {
                en: 'MEMBER IDENTIFICATION', es: 'IDENTIFICACIÓN DE MIEMBRO', fr: 'IDENTIFICATION MEMBRE',
                de: 'MITGLIEDSAUSWEIS', pt: 'IDENTIFICAÇÃO DE MEMBRO', it: 'IDENTIFICAZIONE MEMBRO',
                ru: 'КАРТА УЧАСТНИКА', hi: 'सदस्य पहचान पत्र', ja: 'メンバーIDカード',
                ko: '멤버 신분증', zh: '成员身份卡'
            },
            img_verified_pass: {
                en: 'VERIFIED PASS', es: 'PASE VERIFICADO', fr: 'PASS VÉRIFIÉ', de: 'VERIFIZIERTER PASS',
                pt: 'PASSE VERIFICADO', it: 'PASS VERIFICATO', ru: 'ПОДТВЕРЖДЕНО', hi: 'सत्यापित पास',
                ja: '認証済みパス', ko: '인증된 패스', zh: '已验证通行证'
            },
            img_joined_server: {
                en: 'JOINED SERVER', es: 'SE UNIÓ AL SERVIDOR', fr: 'REJOINT LE SERVEUR', de: 'BEIGETRETEN',
                pt: 'ENTROU NO SERVIDOR', it: 'ENTRATO NEL SERVER', ru: 'ВСТУПИЛ НА СЕРВЕР', hi: 'सर्वर में शामिल',
                ja: 'サーバー参加日', ko: '서버 가입일', zh: '加入服务器'
            },
            img_account_created: {
                en: 'ACCOUNT CREATED', es: 'CUENTA CREADA', fr: 'COMPTE CRÉÉ', de: 'KONTO ERSTELLT',
                pt: 'CONTA CRIADA', it: 'ACCOUNT CREATO', ru: 'АККАУНТ СОЗДАН', hi: 'खाता बनाया गया',
                ja: 'アカウント作成日', ko: '계정 생성일', zh: '账号创建于'
            },
            img_dates: {
                en: 'DATES', es: 'FECHAS', fr: 'DATES', de: 'DATEN', pt: 'DATAS', it: 'DATE',
                ru: 'ДАТЫ', hi: 'तिथियाँ', ja: '日付', ko: '날짜', zh: '日期'
            },
            img_hidden_profile: {
                en: 'Hidden in Profile', es: 'Oculto en el perfil', fr: 'Masqué dans le profil', de: 'Im Profil verborgen',
                pt: 'Oculto no perfil', it: 'Nascosto nel profilo', ru: 'Скрыто в профиле', hi: 'प्रोफ़ाइल में छिपा हुआ',
                ja: 'プロフィールで非表示', ko: '프로필에서 숨김', zh: '已在资料中隐藏'
            },
            img_not_verified: {
                en: 'Not Verified', es: 'No verificado', fr: 'Non vérifié', de: 'Nicht verifiziert',
                pt: 'Não verificado', it: 'Non verificato', ru: 'Не подтверждено', hi: 'सत्यापित नहीं',
                ja: '未認証', ko: '미인증', zh: '未验证'
            },
            img_std_member: {
                en: 'STANDARD MEMBER', es: 'MIEMBRO ESTÁNDAR', fr: 'MEMBRE STANDARD', de: 'STANDARDMITGLIED',
                pt: 'MEMBRO PADRÃO', it: 'MEMBRO STANDARD', ru: 'ОБЫЧНЫЙ УЧАСТНИК', hi: 'मानक सदस्य',
                ja: '一般メンバー', ko: '일반 멤버', zh: '普通成员'
            },
            img_level: {
                en: 'LEVEL', es: 'NIVEL', fr: 'NIVEAU', de: 'LEVEL', pt: 'NÍVEL', it: 'LIVELLO',
                ru: 'УРОВЕНЬ', hi: 'स्तर', ja: 'レベル', ko: '레벨', zh: '等级'
            },
            img_server_rank: {
                en: 'SERVER RANK', es: 'RANGO SERVIDOR', fr: 'RANG SERVEUR', de: 'SERVER-RANG',
                pt: 'RANK DO SERVIDOR', it: 'RANGO SERVER', ru: 'РАНГ СЕРВЕРА', hi: 'सर्वर रैंक',
                ja: 'サーバー順位', ko: '서버 순위', zh: '服务器排名'
            },
            img_progression: {
                en: 'PROGRESSION ({pct}%)', es: 'PROGRESO ({pct}%)', fr: 'PROGRESSION ({pct}%)',
                de: 'FORTSCHRITT ({pct}%)', pt: 'PROGRESSÃO ({pct}%)', it: 'PROGRESSO ({pct}%)',
                ru: 'ПРОГРЕСС ({pct}%)', hi: 'प्रगति ({pct}%)', ja: '進行度 ({pct}%)',
                ko: '진행도 ({pct}%)', zh: '升级进度 ({pct}%)'
            },
            img_total: {
                en: 'Total', es: 'Total', fr: 'Total', de: 'Gesamt', pt: 'Total', it: 'Totale',
                ru: 'Всего', hi: 'कुल', ja: '合計', ko: '총합', zh: '总计'
            },
            img_stats_hidden: {
                en: 'Level & XP Progression Hidden via Profile Settings',
                es: 'Nivel y XP ocultos en la configuración del perfil',
                fr: 'Niveau et XP masqués via les paramètres du profil',
                de: 'Level & XP über Profileinstellungen verborgen',
                pt: 'Nível e XP ocultos nas configurações do perfil',
                it: 'Livello e XP nascosti nelle impostazioni profilo',
                ru: 'Уровень и XP скрыты в настройках профиля',
                hi: 'प्रोफ़ाइल सेटिंग्स द्वारा स्तर और XP छिपाए गए हैं',
                ja: 'プロフィール設定によりレベルとXPは非表示です',
                ko: '프로필 설정에 의해 레벨과 XP가 숨겨졌습니다',
                zh: '已在个人资料设置中隐藏等级与经验值'
            },
            img_roblox_identity: {
                en: 'ROBLOX IDENTITY', es: 'IDENTIDAD ROBLOX', fr: 'IDENTITÉ ROBLOX', de: 'ROBLOX-IDENTITÄT',
                pt: 'IDENTIDADE ROBLOX', it: 'IDENTITÀ ROBLOX', ru: 'ПРОФИЛЬ ROBLOX', hi: 'ROBLOX पहचान',
                ja: 'ROBLOX アカウント', ko: 'ROBLOX 계정', zh: 'ROBLOX 身份'
            },
            img_current_guild: {
                en: 'CURRENT SERVER', es: 'SERVIDOR ACTUAL', fr: 'SERVEUR ACTUEL', de: 'AKTUELLER SERVER',
                pt: 'SERVIDOR ATUAL', it: 'SERVER ATTUALE', ru: 'ТЕКУЩИЙ СЕРВЕР', hi: 'वर्तमान सर्वर',
                ja: '現在のサーバー', ko: '현재 서버', zh: '当前服务器'
            },
            img_user_id: {
                en: 'USER ID', es: 'ID DE USUARIO', fr: 'ID UTILISATEUR', de: 'BENUTZER-ID',
                pt: 'ID DO USUÁRIO', it: 'ID UTENTE', ru: 'ID ПОЛЬЗОВАТЕЛЯ', hi: 'उपयोगकर्ता आईडी',
                ja: 'ユーザーID', ko: '사용자 ID', zh: '用户 ID'
            },
            img_profile_pass: {
                en: 'NORA PROFILE PASS', es: 'PASE DE PERFIL NORA', fr: 'PASSE PROFIL NORA', de: 'NORA PROFIL-PASS',
                pt: 'PASSE DE PERFIL NORA', it: 'PASS PROFILO NORA', ru: 'ПАСПОРТ ПРОФИЛЯ NORA',
                hi: 'NORA प्रोफ़ाइल पास', ja: 'NORA プロフィールパス', ko: 'NORA 프로필 패스', zh: 'NORA 个人通行证'
            },
            img_bio_placeholder: {
                en: 'Customize your bio in Profile on vaztinix.dev',
                es: 'Personaliza tu biografía en Perfil en vaztinix.dev',
                fr: 'Personnalisez votre bio dans Profil sur vaztinix.dev',
                de: 'Passe deine Bio im Profil auf vaztinix.dev an',
                pt: 'Personalize sua bio no Perfil em vaztinix.dev',
                it: 'Personalizza la tua bio nel Profilo su vaztinix.dev',
                ru: 'Настройте био в Профиле на vaztinix.dev',
                hi: 'vaztinix.dev पर प्रोफ़ाइल में अपना बायो कस्टमाइज़ करें',
                ja: 'vaztinix.dev のプロフィールで自己紹介を設定',
                ko: 'vaztinix.dev 프로필에서 소개를 꾸며보세요',
                zh: '在 vaztinix.dev 个人资料中自定义简介'
            },
            img_lb_title: {
                en: 'SERVER LEADERBOARD', es: 'CLASIFICACIÓN DEL SERVIDOR', fr: 'CLASSEMENT DU SERVEUR',
                de: 'SERVER-RANGLISTE', pt: 'RANKING DO SERVIDOR', it: 'CLASSIFICA DEL SERVER',
                ru: 'ТАБЛИЦА ЛИДЕРОВ', hi: 'सर्वर लीडरबोर्ड', ja: 'サーバーランキング',
                ko: '서버 리더보드', zh: '服务器排行榜'
            },
            img_lb_page: {
                en: 'PAGE {p} OF {t}', es: 'PÁG. {p} DE {t}', fr: 'PAGE {p} SUR {t}', de: 'SEITE {p} VON {t}',
                pt: 'PÁG. {p} DE {t}', it: 'PAG. {p} DI {t}', ru: 'СТР. {p} ИЗ {t}', hi: 'पृष्ठ {p} / {t}',
                ja: 'ページ {p} / {t}', ko: '페이지 {p} / {t}', zh: '第 {p} / {t} 页'
            },
            img_lb_podium: {
                en: 'SERVER PODIUM (TOP 3)', es: 'PODIO DEL SERVIDOR (TOP 3)', fr: 'PODIUM DU SERVEUR (TOP 3)',
                de: 'SERVER-PODIUM (TOP 3)', pt: 'PÓDIO DO SERVIDOR (TOP 3)', it: 'PODIO DEL SERVER (TOP 3)',
                ru: 'ПОДИУМ СЕРВЕРА (ТОП 3)', hi: 'सर्वर पोडियम (शीर्ष 3)', ja: 'トップ3 表彰台',
                ko: '서버 포디움 (TOP 3)', zh: '前三名领奖台'
            },
            img_lb_gold: {
                en: '#1 GOLD', es: '#1 ORO', fr: '#1 OR', de: '#1 GOLD', pt: '#1 OURO', it: '#1 ORO',
                ru: '#1 ЗОЛОТО', hi: '#1 स्वर्ण', ja: '#1 金メダル', ko: '#1 금상', zh: '#1 金牌'
            },
            img_lb_silver: {
                en: '#2 SILVER', es: '#2 PLATA', fr: '#2 ARGENT', de: '#2 SILBER', pt: '#2 PRATA', it: '#2 ARGENTO',
                ru: '#2 СЕРЕБРО', hi: '#2 रजत', ja: '#2 銀メダル', ko: '#2 은상', zh: '#2 银牌'
            },
            img_lb_bronze: {
                en: '#3 BRONZE', es: '#3 BRONCE', fr: '#3 BRONZE', de: '#3 BRONZE', pt: '#3 BRONZE', it: '#3 BRONZO',
                ru: '#3 БРОНЗА', hi: '#3 कांस्य', ja: '#3 銅メダル', ko: '#3 동상', zh: '铜牌 #3'
            },
            img_lb_contenders: {
                en: 'CONTENDERS', es: 'ASPIRANTES', fr: 'COMPÉTITEURS', de: 'HERAUSFORDERER',
                pt: 'DESAFIANTES', it: 'CONTENDENTI', ru: 'ПРЕТЕНДЕНТЫ', hi: 'प्रतियोगी',
                ja: 'ランキング一覧', ko: '도전자', zh: '排行榜成员'
            },
            img_lb_footer: {
                en: 'NORA STUDIOS LEADERBOARD • BREAKING BARRIERS', es: 'CLASIFICACIÓN NORA STUDIOS • ROMPIENDO BARRERAS',
                fr: 'CLASSEMENT NORA STUDIOS • SANS FRONTIÈRES', de: 'NORA STUDIOS RANGLISTE • BARRIEREN BRECHEN',
                pt: 'RANKING NORA STUDIOS • QUEBRANDO BARREIRAS', it: 'CLASSIFICA NORA STUDIOS • OLTRE I CONFINI',
                ru: 'ЛИДЕРБОРД NORA STUDIOS • БЕЗ БАРЬЕРОВ', hi: 'NORA STUDIOS लीडरबोर्ड • भाषा बाधा मुक्त',
                ja: 'NORA STUDIOS ランキング • 言葉の壁を越えて', ko: 'NORA STUDIOS 순위표 • 언어의 장벽을 넘어',
                zh: 'NORA STUDIOS 排行榜 • 打破语言障碍'
            },
            img_welcome_badge: {
                en: 'NEW MEMBER', es: 'NUEVO MIEMBRO', fr: 'NOUVEAU MEMBRE', de: 'NEUES MITGLIED',
                pt: 'NOVO MEMBRO', it: 'NUOVO MEMBRO', ru: 'НОВЫЙ УЧАСТНИК', hi: 'नया सदस्य',
                ja: '新規メンバー', ko: '신규 멤버', zh: '新成员'
            },
            img_departure_badge: {
                en: 'DEPARTURE', es: 'SALIDA', fr: 'DÉPART', de: 'ABSCHIED', pt: 'SAÍDA', it: 'USCITA',
                ru: 'УХОД', hi: 'विदाई', ja: '退出', ko: '퇴장', zh: '离开'
            },
            img_welcome_banner: {
                en: 'WELCOME TO {guild} • MEMBER #{count}',
                es: 'BIENVENIDO A {guild} • MIEMBRO #{count}',
                fr: 'BIENVENUE SUR {guild} • MEMBRE #{count}',
                de: 'WILLKOMMEN BEI {guild} • MITGLIED #{count}',
                pt: 'BEM-VINDO AO {guild} • MEMBRO #{count}',
                it: 'BENVENUTO SU {guild} • MEMBRO #{count}',
                ru: 'ДОБРО ПОЖАЛОВАТЬ В {guild} • #{count}',
                hi: '{guild} में स्वागत है • सदस्य #{count}',
                ja: '{guild} へようこそ • メンバー #{count}',
                ko: '{guild}에 오신 것을 환영합니다 • 멤버 #{count}',
                zh: '欢迎加入 {guild} • 第 {count} 位成员'
            },
            img_farewell_banner: {
                en: 'FAREWELL FROM {guild} • {count} MEMBERS',
                es: 'HASTA LUEGO DE {guild} • {count} MIEMBROS',
                fr: 'AU REVOIR DE {guild} • {count} MEMBRES',
                de: 'ABSCHIED VON {guild} • {count} MITGLIEDER',
                pt: 'ATÉ LOGO DE {guild} • {count} MEMBROS',
                it: 'ARRIVEDERCI DA {guild} • {count} MEMBRI',
                ru: 'ПРОЩАНИЕ С {guild} • УЧАСТНИКОВ: {count}',
                hi: '{guild} से विदाई • {count} सदस्य',
                ja: '{guild} からさようなら • メンバー {count} 人',
                ko: '{guild}에서 작별 • 멤버 {count}명',
                zh: '告别 {guild} • 当前 {count} 位成员'
            },
            img_welcome_sub: {
                en: 'We are delighted to have you in our community!',
                es: '¡Nos alegra mucho tenerte en nuestra comunidad!',
                fr: 'Nous sommes ravis de vous accueillir dans notre communauté !',
                de: 'Wir freuen uns sehr, dich in unserer Community zu haben!',
                pt: 'Estamos felizes em ter você em nossa comunidade!',
                it: 'Siamo felici di averti nella nostra community!',
                ru: 'Мы очень рады видеть вас в нашем сообществе!',
                hi: 'हमारे समुदाय में आपका हार्दिक स्वागत है!',
                ja: 'コミュニティへようこそ！ご参加ありがとうございます！',
                ko: '커뮤니티에 오신 것을 진심으로 환영합니다!',
                zh: '很高兴你加入我们的社区！'
            },
            img_farewell_sub: {
                en: 'We will miss you! Safe travels.',
                es: '¡Te extrañaremos! ¡Buen viaje!',
                fr: 'Vous allez nous manquer ! Bonne route.',
                de: 'Wir werden dich vermissen! Gute Reise.',
                pt: 'Sentiremos sua falta! Boa viagem.',
                it: 'Ci mancherai! Buon viaggio.',
                ru: 'Мы будем скучать! Счастливого пути.',
                hi: 'हम आपको याद करेंगे! शुभ यात्रा।',
                ja: 'またいつかお会いしましょう！お元気で。',
                ko: '그리울 거예요! 항상 행복하세요.',
                zh: '我们会想念你的！一路顺风。'
            }
        };
        const entry = TABLE[key];
        let str = (entry && (entry[norm] || entry.en)) || key;
        Object.keys(vars).forEach(k => {
            str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(vars[k] ?? ''));
        });
        return str;
    }

    static t(lang, key, replacements = {}) {
        const normLang = I18n.normalizeCode(lang) || 'en';
        const langPack = translations[normLang] || translations['en'];
        let template = (langPack && langPack[key]) || translations['en'][key];
        if (!template && normLang !== 'en') {
            const tr = I18n.translateDynamicText(key, normLang);
            template = tr || key;
        } else if (!template) {
            template = key;
        }

        Object.keys(replacements).forEach(k => {
            template = template.replace(new RegExp(`{${k}}`, 'g'), replacements[k]);
        });

        return template;
    }

    static lookupRaw(normText, lang) {
        if (!normText || !lang || lang === 'en') return null;
        const bundle = loadBotBundle();
        const botStrings = bundle.strings && bundle.strings[lang];
        if (botStrings && botStrings[normText] && botStrings[normText] !== normText) {
            return botStrings[normText];
        }
        const webPack = loadWebPack(lang);
        if (webPack && webPack[normText] && webPack[normText] !== normText) {
            return webPack[normText];
        }
        const directKey = _enLiteralToKey.get(normText);
        if (directKey && translations[lang] && translations[lang][directKey]) {
            return translations[lang][directKey];
        }
        return null;
    }

    static translateDynamicText(text, lang) {
        const normLang = I18n.normalizeCode(lang) || 'en';
        if (!text || typeof text !== 'string' || normLang === 'en') return text;

        const normFull = text.replace(/\s+/g, ' ').trim();
        if (!normFull) return text;
        if (/^(?:https?:\/\/|wss?:\/\/|<[@#!&a-zA-Z0-9:_]+>|\d{15,22})$/.test(normFull)) return text;

        const direct = I18n.lookupRaw(normFull, normLang) || I18n.lookupRaw(text.trim(), normLang);
        if (direct) return direct;

        // Line-by-line & emoji/bold-prefix fallback while keeping fenced code blocks untouched
        const lines = text.split('\n');
        let inCodeFence = false;
        let changed = false;

        const outLines = lines.map(line => {
            const trimmed = line.trim();
            if (trimmed.startsWith('```')) {
                inCodeFence = !inCodeFence;
                return line;
            }
            if (inCodeFence || !trimmed) return line;

            const lineHit = I18n.lookupRaw(trimmed, normLang);
            if (lineHit) {
                changed = true;
                return line.replace(trimmed, lineHit);
            }

            // Preserve leading emoji/bullet marker if the rest of the text matches
            const prefixMatch = trimmed.match(/^([\p{Extended_Pictographic}\uFE0F\u20E3\u2600-\u27BF•\-*>]+\s+)(.+)$/u);
            if (prefixMatch) {
                const bodyHit = I18n.lookupRaw(prefixMatch[2].trim(), normLang);
                if (bodyHit) {
                    changed = true;
                    return line.replace(trimmed, prefixMatch[1] + bodyHit);
                }
            }

            // Preserve "**Label:** rest"
            const boldMatch = trimmed.match(/^\*\*([^*]+?):\*\*\s*(.+)$/);
            if (boldMatch) {
                const labelHit = I18n.lookupRaw(boldMatch[1].trim(), normLang) || boldMatch[1].trim();
                const valHit = I18n.lookupRaw(boldMatch[2].trim(), normLang) || boldMatch[2].trim();
                if (labelHit !== boldMatch[1].trim() || valHit !== boldMatch[2].trim()) {
                    changed = true;
                    return line.replace(trimmed, `**${labelHit}:** ${valHit}`);
                }
            }

            // Trailing colon
            if (trimmed.endsWith(':') && trimmed.length > 2) {
                const baseHit = I18n.lookupRaw(trimmed.slice(0, -1).trim(), normLang);
                if (baseHit) {
                    changed = true;
                    return line.replace(trimmed, baseHit + ':');
                }
            }

            return line;
        });

        return changed ? outLines.join('\n') : text;
    }

    static _localizeOptionArray(options, langMapLocales) {
        if (!Array.isArray(options)) return options;
        return options.map(opt => {
            const copy = { ...opt };
            if (typeof copy.description === 'string' && copy.description.trim()) {
                const descLocs = { ...(copy.description_localizations || {}) };
                for (const [lang, discordLocales] of Object.entries(DISCORD_LOCALE_MAP)) {
                    const tr = I18n.lookupRaw(copy.description.trim(), lang) || I18n.translateDynamicText(copy.description, lang);
                    if (tr && tr !== copy.description) {
                        const clamped = clampDiscordText(tr, 100);
                        discordLocales.forEach(loc => { descLocs[loc] = clamped; });
                    }
                }
                if (Object.keys(descLocs).length > 0) copy.description_localizations = descLocs;
            }
            if (Array.isArray(copy.choices)) {
                copy.choices = copy.choices.map(ch => {
                    const chCopy = { ...ch };
                    if (typeof chCopy.name === 'string' && chCopy.name.trim()) {
                        const nameLocs = { ...(chCopy.name_localizations || {}) };
                        for (const [lang, discordLocales] of Object.entries(DISCORD_LOCALE_MAP)) {
                            const tr = I18n.lookupRaw(chCopy.name.trim(), lang);
                            if (tr && tr !== chCopy.name) {
                                const clamped = clampDiscordText(tr, 100);
                                discordLocales.forEach(loc => { nameLocs[loc] = clamped; });
                            }
                        }
                        if (Object.keys(nameLocs).length > 0) chCopy.name_localizations = nameLocs;
                    }
                    return chCopy;
                });
            }
            if (Array.isArray(copy.options)) {
                copy.options = I18n._localizeOptionArray(copy.options, langMapLocales);
            }
            return copy;
        });
    }

    static localizeCommandDefinition(cmdJson) {
        if (!cmdJson || typeof cmdJson !== 'object') return cmdJson;
        const bundle = loadBotBundle();
        const copy = { ...cmdJson };

        if (typeof copy.description === 'string' && copy.description.trim()) {
            const descLocs = { ...(copy.description_localizations || {}) };
            for (const [lang, discordLocales] of Object.entries(DISCORD_LOCALE_MAP)) {
                const fromCmdMap = bundle.commands && bundle.commands[lang] && bundle.commands[lang][copy.name];
                const tr = (fromCmdMap && fromCmdMap !== copy.description)
                    ? fromCmdMap
                    : I18n.lookupRaw(copy.description.trim(), lang);
                if (tr && tr !== copy.description) {
                    const clamped = clampDiscordText(tr, 100);
                    discordLocales.forEach(loc => { descLocs[loc] = clamped; });
                }
            }
            if (Object.keys(descLocs).length > 0) copy.description_localizations = descLocs;
        }

        if (Array.isArray(copy.options)) {
            copy.options = I18n._localizeOptionArray(copy.options, DISCORD_LOCALE_MAP);
        }
        return copy;
    }

    static _localizeComponent(comp, lang) {
        if (!comp) return comp;
        const json = typeof comp.toJSON === 'function' ? comp.toJSON() : { ...comp };

        if (typeof json.label === 'string' && json.label.trim()) {
            const max = json.type === 4 ? 45 : 80;
            json.label = clampDiscordText(I18n.translateDynamicText(json.label, lang), max);
        }
        if (typeof json.placeholder === 'string' && json.placeholder.trim()) {
            const max = json.type === 4 ? 100 : 150;
            json.placeholder = clampDiscordText(I18n.translateDynamicText(json.placeholder, lang), max);
        }
        if (typeof json.content === 'string' && json.content.trim()) {
            // Components V2 TextDisplay (type 10)
            json.content = clampDiscordText(I18n.translateDynamicText(json.content, lang), 4000);
        }
        if (Array.isArray(json.options)) {
            json.options = json.options.map(o => ({
                ...o,
                label: typeof o.label === 'string' ? clampDiscordText(I18n.translateDynamicText(o.label, lang), 100) : o.label,
                description: typeof o.description === 'string' ? clampDiscordText(I18n.translateDynamicText(o.description, lang), 100) : o.description
            }));
        }
        if (Array.isArray(json.items)) {
            json.items = json.items.map(it => ({
                ...it,
                description: typeof it.description === 'string' ? clampDiscordText(I18n.translateDynamicText(it.description, lang), 1024) : it.description
            }));
        }
        if (json.accessory) {
            json.accessory = I18n._localizeComponent(json.accessory, lang);
        }
        if (Array.isArray(json.components)) {
            json.components = json.components.map(c => I18n._localizeComponent(c, lang));
        }
        return json;
    }

    static _localizeEmbed(embed, lang) {
        if (!embed) return embed;
        const e = typeof embed.toJSON === 'function' ? embed.toJSON() : { ...embed };
        if (typeof e.title === 'string' && e.title.trim()) {
            e.title = clampDiscordText(I18n.translateDynamicText(e.title, lang), 256);
        }
        if (typeof e.description === 'string' && e.description.trim()) {
            e.description = clampDiscordText(I18n.translateDynamicText(e.description, lang), 4096);
        }
        if (Array.isArray(e.fields)) {
            e.fields = e.fields.map(f => ({
                ...f,
                name: typeof f.name === 'string' ? clampDiscordText(I18n.translateDynamicText(f.name, lang), 256) : f.name,
                value: typeof f.value === 'string' ? clampDiscordText(I18n.translateDynamicText(f.value, lang), 1024) : f.value
            }));
        }
        if (e.footer && typeof e.footer.text === 'string' && e.footer.text.trim()) {
            e.footer = { ...e.footer, text: clampDiscordText(I18n.translateDynamicText(e.footer.text, lang), 2048) };
        }
        if (e.author && typeof e.author.name === 'string' && e.author.name.trim()) {
            e.author = { ...e.author, name: clampDiscordText(I18n.translateDynamicText(e.author.name, lang), 256) };
        }
        return e;
    }

    static localizePayload(payload, lang) {
        const normLang = I18n.normalizeCode(lang) || 'en';
        if (!payload || normLang === 'en') return payload;
        try {
            if (typeof payload === 'string') {
                return clampDiscordText(I18n.translateDynamicText(payload, normLang), 2000);
            }
            if (typeof payload.toJSON === 'function') {
                // ModalBuilder passed directly to interaction.showModal(modal)
                const modalJson = payload.toJSON();
                if (typeof modalJson.title === 'string' && modalJson.title.trim()) {
                    modalJson.title = clampDiscordText(I18n.translateDynamicText(modalJson.title, normLang), 45);
                }
                if (Array.isArray(modalJson.components)) {
                    modalJson.components = modalJson.components.map(c => I18n._localizeComponent(c, normLang));
                }
                return modalJson;
            }
            if (typeof payload !== 'object') return payload;
            const out = { ...payload };
            if (typeof out.title === 'string' && out.title.trim()) {
                out.title = clampDiscordText(I18n.translateDynamicText(out.title, normLang), 45);
            }
            if (typeof out.content === 'string' && out.content.trim()) {
                out.content = clampDiscordText(I18n.translateDynamicText(out.content, normLang), 2000);
            }
            if (Array.isArray(out.embeds)) {
                out.embeds = out.embeds.map(e => I18n._localizeEmbed(e, normLang));
            }
            if (Array.isArray(out.components)) {
                out.components = out.components.map(c => I18n._localizeComponent(c, normLang));
            }
            return out;
        } catch (_) {
            return payload;
        }
    }
}

I18n.DISCORD_LOCALE_MAP = DISCORD_LOCALE_MAP;

module.exports = I18n;
