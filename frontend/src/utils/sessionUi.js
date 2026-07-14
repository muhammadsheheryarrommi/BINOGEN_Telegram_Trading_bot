/**
 * Derive live-session dashboard values from existing session_update payloads.
 * No invented timers or synthetic trade history.
 */

import { STRATEGY_LABELS } from '../context/TradingContext';
import { t } from '../i18n';

export const LIVE_STATES = new Set([
  'starting',
  'preparing',
  'analyzing',
  'signal_generated',
  'executing',
  'waiting_result',
  'win',
  'loss',
  'martingale',
]);

export function isSessionLive(session) {
  return Boolean(session?.state && LIVE_STATES.has(session.state));
}

export function isSessionVisible(session) {
  if (!session?.state || session.state === 'idle') return false;
  if (isSessionDismissed(session)) return false;
  return true;
}

const DISMISS_KEY = 'binogen_dismissed_session';

export function dismissSession(sessionId) {
  if (!sessionId) return;
  try {
    sessionStorage.setItem(DISMISS_KEY, String(sessionId));
  } catch {
    /* ignore */
  }
}

export function clearDismissedSession() {
  try {
    sessionStorage.removeItem(DISMISS_KEY);
  } catch {
    /* ignore */
  }
}

function isSessionDismissed(session) {
  if (!session?.id) return false;
  try {
    return sessionStorage.getItem(DISMISS_KEY) === String(session.id);
  } catch {
    return false;
  }
}

export function strategyDisplayName(strategyId) {
  const labels = STRATEGY_LABELS[strategyId];
  if (labels?.nameKey) return t(labels.nameKey);
  return strategyId || '—';
}

export function stateLabel(state, martingaleLevel) {
  if (!state) return '—';
  if (state === 'martingale' && martingaleLevel != null) {
    return `${t('sessionState_martingale')} ${martingaleLevel}`;
  }
  const key = `sessionState_${state}`;
  const label = t(key);
  return label === key ? state : label;
}

/** call → BUY, put → SELL (display only). */
export function signalLabel(direction) {
  if (direction === 'call') return t('signalBuy');
  if (direction === 'put') return t('signalSell');
  return null;
}

export function signalTone(direction) {
  if (direction === 'call') return 'buy';
  if (direction === 'put') return 'sell';
  return null;
}

export function formatPl(value) {
  const n = Number(value) || 0;
  const sign = n >= 0 ? '+' : '−';
  return `${sign}$${Math.abs(n).toFixed(2)}`;
}

/**
 * Completed trade rounds for progress bar (not state-machine phase %, not time).
 */
export function getCompletedTradeRounds(session) {
  if (!session) return 0;
  const total = Number(session.tradesPerSession) || 0;
  const round = Number(session.currentTradeRound) || 0;
  const fromSummary =
    (Number(session.summary?.wins) || 0) + (Number(session.summary?.losses) || 0);
  const executedTrades = Array.isArray(session.trades) ? session.trades.length : 0;

  if (session.state === 'completed') {
    // Failed before any trade filled — do not treat currentTradeRound as completed.
    if (session.error && executedTrades === 0 && fromSummary === 0) return 0;
    if (fromSummary > 0) return Math.min(total || fromSummary, fromSummary);
    if (total > 0) return Math.min(total, Math.max(round, 0));
    return Math.max(round, fromSummary);
  }
  if (round <= 0) return 0;
  // Round finished with a win; treat as completed before engine advances.
  if (session.state === 'win') return Math.min(total || round, round);
  // Still working the current round (signal → martingale recovery).
  return Math.max(0, Math.min(total || round, round - 1));
}

export function getTradeProgress(session) {
  const total = Number(session?.tradesPerSession) || 0;
  const completed = getCompletedTradeRounds(session);
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return {
    completed,
    total,
    remaining: Math.max(0, total - completed),
    percent: Math.min(100, Math.max(0, pct)),
  };
}

/** Prefer live UI fields; fall back to latest trade leg. */
export function getCurrentSignal(session) {
  if (session?.currentDirection) return session.currentDirection;
  const last = session?.trades?.[session.trades.length - 1];
  if (
    last?.direction &&
    ['signal_generated', 'executing', 'waiting_result'].includes(session?.state)
  ) {
    return last.direction;
  }
  return null;
}

export function getCurrentAmount(session) {
  if (session?.currentAmount != null && Number.isFinite(Number(session.currentAmount))) {
    return Number(session.currentAmount);
  }
  const last = session?.trades?.[session.trades.length - 1];
  if (last?.amount != null && ['executing', 'waiting_result', 'signal_generated'].includes(session?.state)) {
    return Number(last.amount);
  }
  return null;
}

export function getCurrentMartingaleLevel(session) {
  if (session?.currentMartingaleLevel != null) return Number(session.currentMartingaleLevel);
  const last = session?.trades?.[session.trades.length - 1];
  if (last?.martingaleStep != null) {
    // Stored as 1-based on the leg; convert to 0-based level for display.
    return Math.max(0, Number(last.martingaleStep) - 1);
  }
  return 0;
}

export function tradeHistoryLabel(tr) {
  const isWin = tr.result === 'win';
  const isLoss = tr.result === 'loss';
  const mark = isWin ? '✓' : isLoss ? '✗' : '•';
  const result = isWin
    ? t('tradeResultWin')
    : isLoss
      ? t('tradeResultLoss')
      : t('tradePending');
  const isRecovery = Number(tr.martingaleStep) > 1;
  if (isRecovery) {
    return `${mark} ${t('sessionMartingaleLeg')} ${result}`;
  }
  return `${mark} ${t('sessionTradeNumber', { n: tr.tradeRound || tr.step || 1 })} ${result}`;
}
