const express = require('express');
const cors = require('cors');

const settingsRouter = require('./routes/settings');

const app = express();

// Set up CORS allowing official Nora Studio origins and localhost development
const ALLOWED_ORIGINS = [
    'https://vaztinix.dev',
    'https://vaztinix.github.io',
    'http://localhost:3000',
    'http://127.0.0.1:3000'
];

const corsOptions = {
    origin: (origin, cb) => {
        if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
        return cb(new Error('Origin not allowed by Nora API CORS policy.'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use(express.json()); // Enable JSON body parsing

// Route mounting
// We use mergeParams in the router to capture the guildId
app.use('/api/guilds/:guildId/settings', settingsRouter);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        version: '5.0.0',
        architecture: 'Zero-Access Flux Engine',
        creator: 'Damien Adams (Vaztinix)',
        message: 'Nora API is running.'
    });
});

// Structured Error Handler
app.use((err, req, res, next) => {
    const status = err.status || 500;
    console.error(`[API Error ${status}]`, err.message);
    res.status(status).json({
        error: status >= 500 ? 'Internal Nora API error.' : err.message,
        status
    });
});

// Function to start the API Server
const startApiServer = (port = process.env.API_PORT || 3000) => {
    app.listen(port, () => {
        console.log(`[API] Express Server listening on port ${port}`);
        console.log(`[API] CORS restricted to https://vaztinix.github.io`);
    });
};

module.exports = { startApiServer, app };
