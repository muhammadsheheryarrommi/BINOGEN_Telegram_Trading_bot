/**
 * Pocket Option Partners API — Socket.IO (trades, assets).
 * @see partners-api-docs.md
 */

const { io } = require('socket.io-client');
const { config } = require('../config/env');
const logger = require('../utils/logger');
const { resolveAssetPayout } = require('../utils/payout');
const { PartnerApiError } = require('./partnerErrors');

const DEFAULT_WS_ORIGIN = 'https://ws.partners-po.com';

/** Shared assets cache — common.assets_list is the same for all users. */
let assetsCache = { at: 0, payload: null };
const ASSETS_CACHE_TTL_MS = 60_000;

function decodePayload(payload) {
  if (payload == null) return null;
  if (Buffer.isBuffer(payload)) {
    const text = payload.toString('utf8');
    return text ? JSON.parse(text) : null;
  }
  if (typeof payload === 'string') {
    return JSON.parse(payload);
  }
  if (Array.isArray(payload) && payload.length === 1) {
    return decodePayload(payload[0]);
  }
  if (typeof payload === 'object') {
    return payload;
  }
  return null;
}

function extractAssetsArray(decoded) {
  if (!decoded) return [];
  if (Array.isArray(decoded)) return decoded;
  if (Array.isArray(decoded.assets)) return decoded.assets;
  if (Array.isArray(decoded.data)) return decoded.data;
  if (Array.isArray(decoded.list)) return decoded.list;
  return [];
}

function isAssetAvailable(item) {
  const until = Number(item?.scheduled_until ?? 0);
  if (!Number.isFinite(until) || until <= 0) return true;
  // scheduled_until = planned disconnect time — available until then
  const nowSec = Math.floor(Date.now() / 1000);
  return until > nowSec;
}

function wsOrigin() {
  const raw = (config.partner.wsUrl || DEFAULT_WS_ORIGIN).replace(/\/$/, '');
  return raw.replace(/\/socket\.io\/?$/i, '');
}

function getCachedAssets() {
  if (assetsCache.payload && Date.now() - assetsCache.at < ASSETS_CACHE_TTL_MS) {
    return assetsCache.payload;
  }
  return null;
}

function setCachedAssets(payload) {
  assetsCache = { at: Date.now(), payload };
}

function parseAssetsPayload(payload) {
  const decoded = decodePayload(payload);
  const list = extractAssetsArray(decoded);
  const assets = list.filter(isAssetAvailable).map(mapAsset);
  if (!assets.length) {
    logger.warn('partner-ws', 'Assets list empty or unparseable', {
      decodedType: decoded == null ? 'null' : Array.isArray(decoded) ? 'array' : typeof decoded,
      rawCount: list.length,
    });
  }
  return { success: true, assets, scanned: list.length };
}

/**
 * Authenticate then run handler. Used for trades (emit after auth.success).
 */
function withUserSocket({ uid, accessToken }, handler, timeoutMs = config.partner.requestTimeoutMs) {
  return new Promise((resolve, reject) => {
    const socket = io(wsOrigin(), {
      transports: ['websocket'],
      path: '/socket.io',
      reconnection: false,
      timeout: Math.min(timeoutMs, 20000),
    });

    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.removeAllListeners();
        socket.close();
      } catch {
        /* ignore */
      }
      fn(value);
    };

    const timer = setTimeout(() => {
      finish(reject, new PartnerApiError('Partner WebSocket timed out', 504, 'WS_TIMEOUT'));
    }, timeoutMs);

    socket.on('connect_error', (err) => {
      logger.error('partner-ws', 'Connect error', { message: err.message });
      finish(reject, new PartnerApiError('Partner WebSocket connection failed', 503, 'WS_CONNECT'));
    });

    socket.on('user.auth.error', (payload) => {
      const data = decodePayload(payload);
      finish(
        reject,
        new PartnerApiError(data?.message || 'Partner WebSocket auth failed', 403, 'WS_AUTH')
      );
    });

    socket.on('user.disconnect_token_expired', () => {
      finish(reject, new PartnerApiError('Partner token expired', 401, 'WS_TOKEN_EXPIRED'));
    });

    socket.on('connect', () => {
      const numericUid = Number(uid);
      if (!Number.isFinite(numericUid)) {
        finish(reject, new PartnerApiError('Invalid partner user id', 400, 'WS_UID'));
        return;
      }
      socket.emit('user.auth', {
        uid: numericUid,
        token: accessToken,
      });
    });

    socket.on('user.auth.success', async () => {
      try {
        const result = await handler(socket);
        finish(resolve, result);
      } catch (err) {
        finish(reject, err instanceof PartnerApiError ? err : new PartnerApiError(err.message, 503));
      }
    });
  });
}

function mapAsset(item) {
  const symbol = item.symbol || '';
  const pair = (item.label || symbol).replace(/\s+OTC$/i, ' OTC');
  return {
    id: symbol || String(item.id),
    symbol,
    pair,
    payout: resolveAssetPayout(item),
    otc: /_otc$/i.test(symbol),
    category: item.type === 'currency' ? 'forex' : item.type || 'other',
    digits: item.digits,
    minTimeframe: item.min_timeframe,
    maxTimeframe: item.max_timeframe,
    available: isAssetAvailable(item),
  };
}

/**
 * Fetch assets over WS. Registers `common.assets_list` BEFORE auth so we do
 * not miss the push that often arrives immediately after login.
 */
async function fetchAssetsList(credentials, { skipCache = false } = {}) {
  if (!skipCache) {
    const cached = getCachedAssets();
    if (cached) return { ...cached, cached: true };
  }

  const timeoutMs = Math.max(config.partner.requestTimeoutMs || 15000, 25000);

  return new Promise((resolve, reject) => {
    const socket = io(wsOrigin(), {
      transports: ['websocket'],
      path: '/socket.io',
      reconnection: false,
      timeout: Math.min(timeoutMs, 25000),
    });

    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.removeAllListeners();
        socket.close();
      } catch {
        /* ignore */
      }
      fn(value);
    };

    const timer = setTimeout(() => {
      const cached = getCachedAssets();
      if (cached) {
        logger.warn('partner-ws', 'Assets timed out — serving cache');
        finish(resolve, { ...cached, cached: true, stale: true });
        return;
      }
      finish(reject, new PartnerApiError('Partner assets list timed out', 504, 'WS_ASSETS'));
    }, timeoutMs);

    // CRITICAL: listen before auth — server may push assets right after auth.success
    socket.on('common.assets_list', (payload) => {
      try {
        const result = parseAssetsPayload(payload);
        setCachedAssets(result);
        finish(resolve, result);
      } catch {
        finish(reject, new PartnerApiError('Failed to parse assets list', 502));
      }
    });

    socket.on('connect_error', (err) => {
      logger.error('partner-ws', 'Assets connect error', { message: err.message });
      const cached = getCachedAssets();
      if (cached) {
        finish(resolve, { ...cached, cached: true, stale: true });
        return;
      }
      finish(reject, new PartnerApiError('Partner WebSocket connection failed', 503, 'WS_CONNECT'));
    });

    socket.on('user.auth.error', (payload) => {
      const data = decodePayload(payload);
      finish(
        reject,
        new PartnerApiError(data?.message || 'Partner WebSocket auth failed', 403, 'WS_AUTH')
      );
    });

    socket.on('user.disconnect_token_expired', () => {
      finish(reject, new PartnerApiError('Partner token expired', 401, 'WS_TOKEN_EXPIRED'));
    });

    socket.on('connect', () => {
      const numericUid = Number(credentials.uid);
      if (!Number.isFinite(numericUid)) {
        finish(reject, new PartnerApiError('Invalid partner user id', 400, 'WS_UID'));
        return;
      }
      socket.emit('user.auth', {
        uid: numericUid,
        token: credentials.accessToken,
      });
    });
  });
}

async function executeTradeOnSocket(credentials, params) {
  const mode = params.mode === 'real' ? 'real' : 'demo';
  const prefix = mode === 'real' ? 'user.real' : 'user.demo';
  const asset = params.assetSymbol || params.assetId;
  const timeMin = Math.max(1, Math.round((params.durationSec || 60) / 60));
  const waitMs = Math.min(
    (timeMin * 60 + 15) * 1000,
    Math.max(config.partner.requestTimeoutMs, 90000)
  );

  return withUserSocket(
    credentials,
    (socket) =>
      new Promise((resolve, reject) => {
        const onFail = (payload) => {
          const data = decodePayload(payload);
          reject(new PartnerApiError(data?.message || 'Trade open failed', 400, 'TRADE_FAIL'));
        };

        socket.once(`${prefix}.open_trade.fail`, onFail);

        socket.once(`${prefix}.close_trade.success`, (payload) => {
          try {
            const data = decodePayload(payload);
            const trade = data?.trades?.[0];
            if (!trade) {
              reject(new PartnerApiError('Trade closed without result', 502));
              return;
            }
            const profit = Number(trade.profit ?? 0);
            const win = profit > 0;
            resolve({
              success: true,
              tradeId: trade.id,
              userId: String(credentials.uid),
              assetId: trade.asset || asset,
              assetPair: trade.asset || asset,
              direction: trade.action || params.direction,
              amount: params.amount,
              mode,
              result: win ? 'win' : 'loss',
              profit: parseFloat(profit.toFixed(2)),
              executedAt: new Date().toISOString(),
            });
          } catch (err) {
            reject(new PartnerApiError(err.message || 'Invalid trade close payload', 502));
          }
        });

        const openPayload = {
          asset,
          amount: params.amount,
          action: params.direction === 'put' ? 'put' : 'call',
          time: timeMin,
        };
        if (mode === 'real') {
          if (!params.realLogin) {
            reject(new PartnerApiError('Real account login missing — sync balances first', 400));
            return;
          }
          openPayload.login = String(params.realLogin);
        }

        socket.emit(`${prefix}.open_trade`, openPayload);

        setTimeout(() => {
          reject(new PartnerApiError('Trade result timed out', 504, 'TRADE_TIMEOUT'));
        }, waitMs);
      }),
    waitMs + 5000
  );
}

module.exports = {
  decodePayload,
  fetchAssetsList,
  executeTradeOnSocket,
  getCachedAssets,
};
