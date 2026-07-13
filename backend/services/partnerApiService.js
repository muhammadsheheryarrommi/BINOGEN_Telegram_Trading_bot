/**
 * Pocket Option Partners API — HTTP layer (auth, register, balances).
 * Trades & assets use Socket.IO — see partnerWsService.js
 * @see partners-api-docs.md
 */

const crypto = require('crypto');
const { config } = require('../config/env');
const mock = require('./partnerApiMock');
const partnerWs = require('./partnerWsService');
const { PartnerApiError } = require('./partnerErrors');
const logger = require('../utils/logger');

const DEFAULT_API_BASE = 'https://partners-po.com/partner-api';

let cachedPartnerToken = null;
let partnerTokenExpiry = 0;
let cachedPartnerRefresh = null;

function apiBase() {
  return (config.partner.apiUrl || DEFAULT_API_BASE).replace(/\/$/, '');
}

function deriveUserPassword(telegramId) {
  const secret =
    process.env.PARTNER_USER_SECRET?.trim() || config.botToken || 'binogen_partner_user';
  return crypto.createHash('sha256').update(`${secret}:${telegramId}`).digest('hex').slice(0, 24);
}

function parseErrorMessage(data, fallback) {
  if (!data) return fallback;
  if (typeof data.error === 'string') return data.error;
  if (data.error?.message) return data.error.message;
  if (data.message) return data.message;
  return fallback;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = config.partner.requestTimeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new PartnerApiError('Partner API request timed out', 504, 'TIMEOUT');
    }
    throw new PartnerApiError('Partner API network error', 503, 'PARTNER_ERROR');
  }
}

async function request(method, url, body = null, headers = {}) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
  };
  if (body && method !== 'GET') opts.body = JSON.stringify(body);

  let lastErr;
  const maxAttempts = config.partner.maxRetries + 1;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetchWithTimeout(url, opts);
      const text = await res.text();
      let data;
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        const msg = parseErrorMessage(data, `Partner API HTTP ${res.status}`);
        logger.warn('partner', 'Partner API error response', {
          url,
          status: res.status,
          message: msg,
          email: body?.email || null,
        });
        throw new PartnerApiError(msg, res.status >= 500 ? 503 : res.status);
      }
      return data;
    } catch (err) {
      lastErr = err instanceof PartnerApiError ? err : new PartnerApiError(err.message);
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  logger.error('partner', 'Request failed after retries', { url, code: lastErr?.code });
  throw lastErr;
}

async function refreshPartnerToken() {
  if (!cachedPartnerRefresh) {
    throw new PartnerApiError('Partner refresh token missing', 401);
  }
  const data = await request('POST', `${apiBase()}/partner-auth/refresh`, {
    refresh_token: cachedPartnerRefresh,
  });
  cachedPartnerToken = data.access_token;
  cachedPartnerRefresh = data.refresh_token || cachedPartnerRefresh;
  partnerTokenExpiry = Date.now() + (data.expires_in || 3600) * 1000 - 60000;
  return cachedPartnerToken;
}

async function ensurePartnerAuth() {
  if (cachedPartnerToken && Date.now() < partnerTokenExpiry) {
    return cachedPartnerToken;
  }
  if (cachedPartnerRefresh && Date.now() >= partnerTokenExpiry) {
    try {
      return await refreshPartnerToken();
    } catch {
      cachedPartnerRefresh = null;
    }
  }
  const data = await request('POST', `${apiBase()}/partner-auth/login`, {
    email: config.partner.email,
    password: config.partner.apiPassword,
  });
  cachedPartnerToken = data.access_token;
  cachedPartnerRefresh = data.refresh_token || null;
  partnerTokenExpiry = Date.now() + (data.expires_in || 3600) * 1000 - 60000;
  return cachedPartnerToken;
}

function partnerHeaders(token) {
  return { Authorization: `Bearer ${token}` };
}

function userHeaders(accessToken) {
  return { Authorization: `Bearer ${accessToken}` };
}

function normalizeUserAuthResponse(data) {
  const user = data.user || {};
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_in: data.expires_in || 3600,
    userId: String(user.user_id ?? user.id ?? ''),
    user,
    requires_2fa: Boolean(data.requires_2fa),
  };
}

function credentialsFromUser(user) {
  if (!user?.partnerAccessToken || !user?.partnerUserId) {
    throw new PartnerApiError('Partner user session not linked', 400, 'NO_USER_TOKEN');
  }
  return {
    uid: user.partnerUserId,
    accessToken: user.partnerAccessToken,
    refreshToken: user.partnerRefreshToken,
    realLogin: user.partnerRealLogin,
  };
}

async function refreshUserAccessToken(refreshToken) {
  if (!refreshToken) {
    throw new PartnerApiError('User refresh token missing', 401, 'NO_REFRESH');
  }
  // user-auth /refresh only needs the refresh_token body (see partners-api-docs.md)
  const data = await request('POST', `${apiBase()}/user-auth/refresh`, {
    refresh_token: refreshToken,
  });
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token || refreshToken,
    expires_in: data.expires_in || 3600,
    userId: data.user?.user_id != null ? String(data.user.user_id) : undefined,
    user: data.user,
  };
}

/**
 * Ensure the user's partner access token is usable for WS/HTTP.
 * Refreshes or re-logins when expired / near expiry. Persists tokens on user doc.
 */
async function ensureFreshUserSession(userRecord, { force = false } = {}) {
  if (!userRecord) {
    throw new PartnerApiError('Partner user session not linked', 400, 'NO_USER_TOKEN');
  }

  const expiresAt = userRecord.partnerTokenExpiresAt
    ? new Date(userRecord.partnerTokenExpiresAt).getTime()
    : 0;
  // If expiry is unknown, keep the existing token and only refresh on explicit force / WS auth fail.
  const stillFresh =
    Boolean(userRecord.partnerAccessToken && userRecord.partnerUserId) &&
    (!expiresAt || expiresAt > Date.now() + 60_000);

  if (!force && stillFresh) {
    return credentialsFromUser(userRecord);
  }

  const emailDomain = config.partner.userEmailDomain || 'binogenbot.com';
  const telegramId = String(userRecord.telegramId || '');
  const email = `user${telegramId}@${emailDomain}`;

  try {
    if (userRecord.partnerRefreshToken) {
      const refreshed = await refreshUserAccessToken(userRecord.partnerRefreshToken);
      applyUserTokens(userRecord, refreshed);
      if (typeof userRecord.save === 'function') await userRecord.save();
      logger.info('partner', 'Refreshed user partner token', { telegramId });
      return credentialsFromUser(userRecord);
    }
  } catch (err) {
    logger.warn('partner', 'User token refresh failed, will re-login', {
      telegramId,
      message: err.message,
    });
  }

  if (!telegramId) {
    throw new PartnerApiError('Partner user session not linked', 400, 'NO_USER_TOKEN');
  }

  const auth = await loginUser({ telegramId, email });
  applyUserTokens(userRecord, auth);
  if (auth.userId) userRecord.partnerUserId = String(auth.userId);
  userRecord.partnerLinked = true;
  if (typeof userRecord.save === 'function') await userRecord.save();
  logger.info('partner', 'Re-logged partner user session', { telegramId });
  return credentialsFromUser(userRecord);
}

function isMockMode() {
  return config.partner.mockMode;
}

function safeWrap(fn) {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof PartnerApiError) throw err;
      logger.error('partner', 'Unexpected partner error', { err: err.message });
      throw new PartnerApiError('Partner service unavailable', 503);
    }
  };
}

const authenticate = safeWrap(async () => {
  if (isMockMode()) return mock.authenticate();
  const token = await ensurePartnerAuth();
  return { success: true, token, expiresIn: 3600 };
});

const registerUser = safeWrap(async (payload) => {
  if (isMockMode()) return mock.registerUser(payload);
  const partnerToken = await ensurePartnerAuth();
  const password = deriveUserPassword(payload.telegramId);
  const body = {
    email: payload.email,
    password,
    utm_source: 'affiliate',
    utm_medium: 'sr',
  };
  if (config.partner.refId || payload.refId) {
    body.utm_campaign = config.partner.refId || payload.refId;
  }
  const data = await request(
    'POST',
    `${apiBase()}/user-auth/register`,
    body,
    partnerHeaders(partnerToken)
  );
  logger.info('partner', 'User registered', { email: payload.email, telegramId: payload.telegramId });
  return normalizeUserAuthResponse(data);
});

const loginUser = safeWrap(async (payload) => {
  if (isMockMode()) return mock.loginUser(payload);
  const partnerToken = await ensurePartnerAuth();
  const password = deriveUserPassword(payload.telegramId);
  const data = await request(
    'POST',
    `${apiBase()}/user-auth/login`,
    { email: payload.email, password },
    partnerHeaders(partnerToken)
  );
  const normalized = normalizeUserAuthResponse(data);
  if (normalized.requires_2fa) {
    throw new PartnerApiError('Partner account requires 2FA — not supported in Mini App flow', 400, '2FA');
  }
  return normalized;
});

const fetchBalances = safeWrap(async (partnerUserId, mode = 'demo', userRecord = null) => {
  if (isMockMode()) return mock.fetchBalances(partnerUserId, mode);

  let accessToken = userRecord?.partnerAccessToken;
  if (!accessToken) {
    throw new PartnerApiError('Partner user access token required for balances', 400);
  }

  const data = await request(
    'GET',
    `${apiBase()}/user/balances`,
    null,
    userHeaders(accessToken)
  );

  const demo = data.balances?.demo || {};
  const real = data.balances?.real || {};

  return {
    success: true,
    mode,
    balance: mode === 'real' ? real.balance ?? 0 : demo.balance ?? 0,
    currency: demo.currency || real.currency || 'USD',
    demoBalance: demo.balance ?? 0,
    realBalance: real.balance ?? 0,
    realLogin: real.login != null ? String(real.login) : null,
    userId: partnerUserId,
  };
});

const fetchAssets = safeWrap(async (userRecord = null, { skipCache = false, forceRefreshSession = false } = {}) => {
  if (isMockMode()) return mock.fetchAssets();
  const creds = await ensureFreshUserSession(userRecord, { force: forceRefreshSession });
  try {
    return await partnerWs.fetchAssetsList(
      { uid: creds.uid, accessToken: creds.accessToken },
      { skipCache }
    );
  } catch (err) {
    const authFail = ['WS_AUTH', 'WS_TOKEN_EXPIRED'].includes(err?.code) || err?.statusCode === 401 || err?.statusCode === 403;
    if (!authFail || forceRefreshSession) throw err;
    logger.warn('partner', 'Assets WS auth failed — forcing session refresh', {
      code: err.code,
      message: err.message,
    });
    const retryCreds = await ensureFreshUserSession(userRecord, { force: true });
    return partnerWs.fetchAssetsList(
      { uid: retryCreds.uid, accessToken: retryCreds.accessToken },
      { skipCache: true }
    );
  }
});

async function executeTrade(params) {
  if (isMockMode()) {
    try {
      return await mock.executeTrade(params);
    } catch (err) {
      throw new PartnerApiError(err.message || 'Mock trade failed', 500);
    }
  }

  const user = params.user;
  const creds = credentialsFromUser(user);

  return partnerWs.executeTradeOnSocket(
    { uid: creds.uid, accessToken: creds.accessToken },
    {
      mode: params.mode || 'demo',
      assetId: params.assetId,
      assetSymbol: params.assetSymbol || params.assetId,
      direction: params.direction,
      amount: params.amount,
      durationSec: params.durationSec || 60,
      realLogin: params.realLogin || user?.partnerRealLogin || creds.realLogin,
    }
  );
}

const executeDemoTrade = safeWrap((params) => executeTrade({ ...params, mode: 'demo' }));
const executeRealTrade = safeWrap((params) => executeTrade({ ...params, mode: 'real' }));

function getWsUrl() {
  if (isMockMode()) return null;
  return config.partner.wsUrl || 'https://ws.partners-po.com';
}

function applyUserTokens(user, authPayload) {
  if (!user || !authPayload) return user;
  user.partnerUserId = String(authPayload.userId || authPayload.user?.user_id || user.partnerUserId);
  user.partnerAccessToken = authPayload.access_token || authPayload.accessToken;
  user.partnerRefreshToken = authPayload.refresh_token || authPayload.refreshToken;
  const expiresIn = authPayload.expires_in || 3600;
  user.partnerTokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
  if (authPayload.user?.restrictions && authPayload.user.restrictions.can_trade === false) {
    logger.warn('partner', 'User trading restricted by partner', { telegramId: user.telegramId });
  }
  return user;
}

async function ensurePartnerUserSession(payload) {
  const email = payload.email;
  try {
    return await loginUser(payload);
  } catch (err) {
    if (err.statusCode === 401 || err.statusCode === 404) {
      await registerUser(payload);
      return await loginUser(payload);
    }
    throw err;
  }
}

module.exports = {
  PartnerApiError,
  isMockMode,
  authenticate,
  registerUser,
  loginUser,
  ensurePartnerUserSession,
  ensureFreshUserSession,
  fetchBalances,
  fetchAssets,
  executeDemoTrade,
  executeRealTrade,
  executeTrade: safeWrap(executeTrade),
  getWsUrl,
  applyUserTokens,
  deriveUserPassword,
};
