/**
 * EAM Mirror v2 — Main Express Server
 */

require('dotenv').config();
const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const morgan    = require('morgan');
const rateLimit = require('express-rate-limit');
const http      = require('http');
const WebSocket = require('ws');
const path      = require('path');

// ✅ Routes
const chatRoutes    = require('./chat');
const musicRoutes   = require('./music');
const syncRoutes    = require('./sync');

const app    = express();
const server = http.createServer(app);

/* ─── WebSocket ─── */
const wss = new WebSocket.Server({ server, path: '/ws' });

wss.on('connection', (ws) => {
  console.log('[WS] Client connected. Total:', wss.clients.size);

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString());

      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
        return;
      }

      if (msg.type === 'chat') {
        ws.send(JSON.stringify({
          type: 'message',
          message: 'Chat temporarily disabled'
        }));
      }

    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
    }
  });

  ws.on('close', () => {
    console.log('[WS] Client disconnected. Total:', wss.clients.size);
  });

  ws.send(JSON.stringify({
    type: 'connected',
    message: 'EAM Mirror WebSocket ready ✓'
  }));
});

/* ─── Middleware ─── */
app.set('trust proxy', 1); // Render runs behind one proxy; rate limits are per visitor
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // the Google sign-in window reports back
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }, // YouTube embeds need a referrer
  contentSecurityPolicy: {
    directives: {
      'script-src': ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://www.youtube.com', 'https://www.gstatic.com', 'https://apis.google.com'],
      'script-src-attr': ["'unsafe-inline'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https://i.ytimg.com'],
      'connect-src': ["'self'", 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com',
        'https://www.gstatic.com', 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'],
      'frame-src': ['https://www.youtube.com', 'https://*.firebaseapp.com'],
      'upgrade-insecure-requests': null,
    },
  },
}));

/* ─── Frontend: only the files listed here are public (never .env or backend code) ─── */
const sendRoot = (file) => (req, res) => res.sendFile(path.join(__dirname, file));
app.get(['/', '/index.html'], sendRoot('index.html'));
['styles.css', 'manifest.webmanifest', 'sw.js', 'offline.html'].forEach(f => app.get('/' + f, sendRoot(f)));
app.use('/icons', express.static(path.join(__dirname, 'icons')));
app.use('/js', express.static(path.join(__dirname, 'js')));

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      cb(null, true);
    } else {
      cb(new Error(`CORS blocked: ${origin}`));
    }
  },
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

app.use('/api/sync', express.json({ limit: '4mb' }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

/* ─── Rate Limiting ─── */
app.use(rateLimit({
  windowMs: 60000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false
}));

const chatLimiter = rateLimit({
  windowMs: 60000,
  max: 40,
  message: { error: 'Too many chat requests. Try again in a minute.' }
});

const musicLimiter = rateLimit({
  windowMs: 60000,
  max: 80
});

const syncLimiter = rateLimit({
  windowMs: 60000,
  max: 60
});

/* ─── API Routes (IMPORTANT: BEFORE *) ─── */
app.use('/api/chat', chatLimiter, chatRoutes);
app.use('/api/music', musicLimiter, musicRoutes);
app.use('/api/sync', syncLimiter, syncRoutes);

/* ─── Health Check ─── */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'EAM Mirror API v2',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    env: {
      gemini:  !!process.env.GEMINI_API_KEY,
      youtube: !!process.env.YOUTUBE_API_KEY,
      sync:    syncRoutes.configured(),
    },
  });
});

/* ─── Everything else ─── */
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

/* ─── Error Handler ─── */
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

/* ─── Start ─── */
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🔌 WebSocket running on ws://localhost:${PORT}/ws`);
});

module.exports = { app, wss };
