/**
 * WebSocket hub — broadcasts session and balance events to connected Mini App clients.
 */

const { WebSocketServer } = require('ws');
const { verifyTelegramInitData } = require('../middleware/telegramAuth');
const { config } = require('../config/env');
const logger = require('../utils/logger');

/** @type {Map<string, Set<import('ws').WebSocket>>} */
const clientsByTelegramId = new Map();

let wss = null;

function broadcast(telegramId, event, data) {
  const set = clientsByTelegramId.get(String(telegramId));
  if (!set || set.size === 0) return;
  const payload = JSON.stringify({ event, data, timestamp: Date.now() });
  for (const ws of set) {
    if (ws.readyState === 1) {
      try {
        ws.send(payload);
      } catch {
        /* disconnected */
      }
    }
  }
}

function broadcastSession(telegramId, session) {
  broadcast(telegramId, 'session_update', session);
}

function broadcastBalance(telegramId, balance) {
  broadcast(telegramId, 'balance_update', balance);
}

function broadcastToken(telegramId, wallet) {
  broadcast(telegramId, 'token_update', wallet);
}

function broadcastReward(telegramId, reward) {
  broadcast(telegramId, 'reward_granted', reward);
}

function broadcastReferral(telegramId, referral) {
  broadcast(telegramId, 'referral_added', referral);
}

function detachClient(telegramId, ws) {
  const key = String(telegramId);
  const set = clientsByTelegramId.get(key);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) clientsByTelegramId.delete(key);
}

function attachClient(telegramId, ws) {
  const key = String(telegramId);
  if (!clientsByTelegramId.has(key)) {
    clientsByTelegramId.set(key, new Set());
  }
  const set = clientsByTelegramId.get(key);
  // Keep only latest connection per user to avoid duplicate listeners
  for (const old of [...set]) {
    if (old !== ws && old.readyState === 1) {
      try {
        old.close(4000, 'Replaced by new connection');
      } catch {
        /* ignore */
      }
    }
    set.delete(old);
  }
  set.add(ws);
  ws._nexoTelegramId = key;
  ws._nexoAuthenticated = true;

  ws.on('close', () => detachClient(key, ws));
}

function initWebSocket(server) {
  wss = new WebSocketServer({ server, path: config.ws.path });

  wss.on('connection', (ws) => {
    let authenticated = false;

    const authTimer = setTimeout(() => {
      if (!authenticated) {
        try {
          ws.send(JSON.stringify({ event: 'error', data: { message: 'Authentication timeout' } }));
          ws.close(4001, 'Auth timeout');
        } catch {
          /* ignore */
        }
      }
    }, config.ws.authTimeoutMs);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ping') {
          if (ws.readyState === 1) {
            ws.send(JSON.stringify({ event: 'pong', data: { t: Date.now() } }));
          }
          return;
        }
        if (msg.type === 'auth' && msg.initData) {
          const { valid, data } = verifyTelegramInitData(msg.initData, config.botToken);
          if (!valid || !data?.id) {
            ws.send(JSON.stringify({ event: 'error', data: { message: 'Invalid initData' } }));
            ws.close(4003, 'Invalid auth');
            return;
          }
          authenticated = true;
          clearTimeout(authTimer);
          attachClient(String(data.id), ws);
          ws.send(JSON.stringify({ event: 'connected', data: { telegramId: String(data.id) } }));
          logger.info('ws', 'Client connected', { telegramId: String(data.id) });
        }
      } catch {
        /* ignore malformed */
      }
    });

    ws.on('error', () => {
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    });

    const pingInterval = setInterval(() => {
      if (ws.readyState === 1) {
        ws.ping();
      }
    }, config.ws.pingIntervalMs);

    ws.on('close', () => {
      clearTimeout(authTimer);
      clearInterval(pingInterval);
      if (ws._nexoTelegramId) detachClient(ws._nexoTelegramId, ws);
    });
  });

  logger.info('ws', 'WebSocket server ready', { path: config.ws.path });
  return wss;
}

module.exports = {
  initWebSocket,
  broadcast,
  broadcastSession,
  broadcastBalance,
  broadcastToken,
  broadcastReward,
  broadcastReferral,
};
