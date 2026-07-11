/**
 * Environment configuration and validation for Phase 3.
 * Partner credentials are optional — mock mode activates when they are absent.
 */

function parseBool(val, defaultVal = false) {
  if (val === undefined || val === '') return defaultVal;
  return ['1', 'true', 'yes', 'on'].includes(String(val).toLowerCase());
}

function loadConfig() {
  const partnerConfigured =
    Boolean(process.env.POCKET_EMAIL?.trim()) && Boolean(process.env.POCKET_API_PASSWORD?.trim());

  const forceMock = parseBool(process.env.PARTNER_MOCK_MODE, false);
  const allowMockInProd = parseBool(process.env.ALLOW_PARTNER_MOCK_IN_PRODUCTION, false);
  const nodeEnv = process.env.NODE_ENV || 'development';
  let mockMode = forceMock || !partnerConfigured;

  // Prevent accidental mock mode in production
  if (nodeEnv === 'production' && mockMode && !allowMockInProd && !forceMock) {
    mockMode = false;
  }

  return {
    port: parseInt(process.env.PORT || '5000', 10),
    nodeEnv,
    mongoUri: process.env.MONGO_URI || '',
    botToken: process.env.BOT_TOKEN || '',
    botUsername: (process.env.BOT_USERNAME || '').trim().replace('@', ''),
    webappUrl: process.env.WEBAPP_URL || '',
    adminApiSecret: process.env.ADMIN_API_SECRET || '',
    telegramInitMaxAgeSec: parseInt(process.env.TELEGRAM_INIT_MAX_AGE_SEC || '86400', 10),
    partner: {
      email: process.env.POCKET_EMAIL?.trim() || '',
      apiPassword: process.env.POCKET_API_PASSWORD?.trim() || '',
      refId: process.env.POCKET_REF_ID?.trim() || '',
      apiUrl: (process.env.POCKET_API_URL || 'https://partners-po.com/partner-api').replace(/\/$/, ''),
      wsUrl: process.env.POCKET_WS_URL?.trim() || 'https://ws.partners-po.com',
      requestTimeoutMs: parseInt(process.env.PARTNER_REQUEST_TIMEOUT_MS || '15000', 10),
      maxRetries: Math.min(parseInt(process.env.PARTNER_MAX_RETRIES || '2', 10), 5),
      // Pocket Option rejects fake TLDs like .workspace — use a real domain.
      userEmailDomain: (process.env.PARTNER_USER_EMAIL_DOMAIN || 'binogenbot.com').trim().replace(/^@/, ''),
      mockMode,
      configured: partnerConfigured,
      forceMock,
      allowMockInProd,
    },
    session: {
      mockTradeDelayMs: parseInt(process.env.SESSION_MOCK_TRADE_DELAY_MS || '2500', 10),
      analyzeDelayMs: parseInt(process.env.SESSION_ANALYZE_DELAY_MS || '1500', 10),
      staleRecoveryMinutes: parseInt(process.env.SESSION_STALE_MINUTES || '30', 10),
    },
    ws: {
      path: process.env.WS_PATH || '/ws',
      pingIntervalMs: parseInt(process.env.WS_PING_INTERVAL_MS || '30000', 10),
      authTimeoutMs: parseInt(process.env.WS_AUTH_TIMEOUT_MS || '15000', 10),
    },
    notifications: {
      enabled: parseBool(process.env.TELEGRAM_NOTIFY_ENABLED, true),
    },
    automation: {
      enabled: parseBool(process.env.AUTOMATION_SCHEDULER_ENABLED, true),
      inactiveDays: parseInt(process.env.AUTOMATION_INACTIVE_DAYS || '7', 10),
      noTradeDays: parseInt(process.env.AUTOMATION_NO_TRADE_DAYS || '3', 10),
      lowTokenThreshold: parseInt(process.env.AUTOMATION_LOW_TOKEN_THRESHOLD || '5', 10),
      referralRewardTokens: parseInt(process.env.REFERRAL_REWARD_TOKENS || '80', 10),
      cronInactive: process.env.AUTOMATION_CRON_INACTIVE || '0 10 * * *',
      cronNoTrade: process.env.AUTOMATION_CRON_NO_TRADE || '0 11 * * *',
      cronLowBalance: process.env.AUTOMATION_CRON_LOW_BALANCE || '0 */6 * * *',
      cronRewards: process.env.AUTOMATION_CRON_REWARDS || '*/15 * * * *',
    },
  };
}

const config = loadConfig();

function validateStartup() {
  const required = ['BOT_TOKEN', 'MONGO_URI'];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) {
    return { ok: false, error: `Missing required env vars: ${missing.join(', ')}` };
  }
  if (config.nodeEnv === 'production' && !config.webappUrl) {
    return { ok: false, error: 'WEBAPP_URL is required in production (CORS allowlist)' };
  }
  if (config.nodeEnv === 'production' && !config.partner.configured && !config.partner.allowMockInProd) {
    return {
      ok: false,
      error:
        'Production requires POCKET_EMAIL and POCKET_API_PASSWORD. Set ALLOW_PARTNER_MOCK_IN_PRODUCTION=true only for controlled test deploys.',
    };
  }
  if (config.nodeEnv === 'production' && config.partner.forceMock && !config.partner.allowMockInProd) {
    return {
      ok: false,
      error: 'PARTNER_MOCK_MODE is not allowed in production without ALLOW_PARTNER_MOCK_IN_PRODUCTION=true',
    };
  }
  return { ok: true, mockMode: config.partner.mockMode, allowMockInProd: config.partner.allowMockInProd };
}

function logConfigStatus() {
  const logger = require('../utils/logger');
  if (config.nodeEnv === 'production' && config.partner.mockMode && config.partner.allowMockInProd) {
    logger.warn('config', 'Partner mock mode allowed in production via ALLOW_PARTNER_MOCK_IN_PRODUCTION');
  } else if (config.partner.mockMode) {
    logger.warn('config', 'Partner API mock mode active');
  } else {
    logger.info('config', 'Partner API live mode');
  }
}

module.exports = { config, validateStartup, logConfigStatus, parseBool };
