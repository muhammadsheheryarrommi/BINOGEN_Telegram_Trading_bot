/**
 * WebSocket client for live session and balance updates.
 * Reconnect with exponential backoff; client ping; no duplicate handlers.
 */

function wsBaseUrl() {
  const explicit = import.meta.env.VITE_WS_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, '');

  const apiBase = import.meta.env.VITE_API_BASE_URL?.trim();
  if (apiBase && /^https?:\/\//i.test(apiBase)) {
    const u = new URL(apiBase);
    u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
    u.pathname = '/ws';
    u.search = '';
    return u.toString().replace(/\/$/, '');
  }

  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

const MAX_RECONNECT_ATTEMPTS = 20;
const BASE_RECONNECT_MS = 2000;
const MAX_RECONNECT_MS = 30000;
const CLIENT_PING_MS = 25000;

export function createTradingSocket({ onEvent, onConnected, onError }) {
  let ws = null;
  let closed = false;
  let reconnectAttempts = 0;
  let pingTimer = null;
  let reconnectTimer = null;

  const cleanup = () => {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const scheduleReconnect = () => {
    if (closed || reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      onError?.({ fatal: reconnectAttempts >= MAX_RECONNECT_ATTEMPTS });
      return;
    }
    const delay = Math.min(BASE_RECONNECT_MS * 2 ** reconnectAttempts, MAX_RECONNECT_MS);
    reconnectAttempts += 1;
    reconnectTimer = setTimeout(connect, delay);
  };

  const connect = () => {
    if (closed) return;
    cleanup();

    try {
      ws = new WebSocket(wsBaseUrl());
    } catch {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      reconnectAttempts = 0;
      const initData = window.Telegram?.WebApp?.initData;
      if (initData) {
        ws.send(JSON.stringify({ type: 'auth', initData }));
      }
      pingTimer = setInterval(() => {
        if (ws?.readyState === 1) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, CLIENT_PING_MS);
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.event === 'connected') {
          onConnected?.(msg.data);
        } else if (msg.event === 'error') {
          onError?.(msg.data);
        } else if (msg.event !== 'pong') {
          onEvent?.(msg.event, msg.data);
        }
      } catch {
        /* ignore */
      }
    };

    ws.onerror = () => onError?.({ transient: true });

    ws.onclose = () => {
      cleanup();
      if (!closed) scheduleReconnect();
    };
  };

  connect();

  return {
    close: () => {
      closed = true;
      cleanup();
      try {
        ws?.close();
      } catch {
        /* ignore */
      }
    },
  };
}
