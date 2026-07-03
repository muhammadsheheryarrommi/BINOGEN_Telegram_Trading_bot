require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

const { config, validateStartup, logConfigStatus } = require('./config/env');
const connectDB = require('./config/db');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const partnerRoutes = require('./routes/partner');
const sessionRoutes = require('./routes/session');
const tradingRoutes = require('./routes/trading');
const errorHandler = require('./middleware/errorHandler');
const { initWebSocket } = require('./services/wsHub');
const logger = require('./utils/logger');
const partnerApi = require('./services/partnerApiService');
const sessionEngine = require('./services/sessionEngine');
const walletRoutes = require('./routes/wallet');
const referralRoutes = require('./routes/referrals');
const rewardRoutes = require('./routes/rewards');
const dashboardRoutes = require('./routes/dashboard');
const configRoutes = require('./routes/config');
const { startAutomationScheduler } = require('./services/automationScheduler');

const startup = validateStartup();
if (!startup.ok) {
  logger.error('startup', 'Validation failed', { error: startup.error });
  process.exit(1);
}
logConfigStatus();

const maxAgeRaw = process.env.TELEGRAM_INIT_MAX_AGE_SEC;
if (maxAgeRaw !== undefined && maxAgeRaw !== '') {
  const n = parseInt(maxAgeRaw, 10);
  if (Number.isNaN(n) || n < 60) {
    logger.error('startup', 'TELEGRAM_INIT_MAX_AGE_SEC must be a number ≥ 60 when set');
    process.exit(1);
  }
}

const app = express();
const server = http.createServer(app);

// Vite/nginx proxy requests include X-Forwarded-For; trust the local proxy only.
app.set('trust proxy', 'loopback');

connectDB();

mongoose.connection.once('connected', async () => {
  try {
    const n = await sessionEngine.recoverStaleSessions();
    if (n > 0) logger.warn('session', `Recovered ${n} stale session(s) on startup`);
  } catch (err) {
    logger.error('session', 'Stale session recovery failed', { err: err.message });
  }
});

app.use(helmet());

const corsOrigin =
  config.nodeEnv === 'production'
    ? [
        config.webappUrl,
        ...(process.env.CORS_EXTRA_ORIGINS || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ].filter(Boolean)
    : config.webappUrl
      ? [
          config.webappUrl,
          'http://localhost:3000',
          'http://127.0.0.1:3000',
          ...(process.env.CORS_EXTRA_ORIGINS || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        ]
      : true;

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);
app.use(morgan('dev'));

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    phase: 4,
    partnerMockMode: partnerApi.isMockMode(),
    timestamp: new Date().toISOString(),
  });
});

const DB_STATE = ['disconnected', 'connected', 'connecting', 'disconnecting'];

app.get('/health/db', (req, res) => {
  const ready = mongoose.connection.readyState;
  res.status(200).json({
    success: true,
    timestamp: new Date().toISOString(),
    database: {
      connected: ready === 1,
      state: DB_STATE[ready] ?? 'unknown',
    },
  });
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests, please try again later.' },
});
app.use(limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, error: 'Too many auth attempts, please try again later.' },
});

const sessionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, error: 'Too many session requests, please try again later.' },
});

app.use(express.json({ limit: '32kb' }));

app.use('/config', configRoutes);
app.use('/auth', authLimiter, authRoutes);
app.use('/user', userRoutes);
app.use('/partner', partnerRoutes);
app.use('/session', sessionLimiter, sessionRoutes);
app.use('/trading', tradingRoutes);
app.use('/wallet', walletRoutes);
app.use('/referrals', referralRoutes);
app.use('/rewards', rewardRoutes);
app.use('/dashboard', dashboardRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

app.use(errorHandler);

initWebSocket(server);
startAutomationScheduler();

const PORT = config.port;
server.listen(PORT, () => {
  logger.info('startup', 'BINOGEN backend (Phase 4) listening', {
    port: PORT,
    wsPath: config.ws.path,
    partnerMockMode: partnerApi.isMockMode(),
  });
});
