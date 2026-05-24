/**
 * Sends session notifications to users via Telegram Bot API.
 * Professional finance wording — EN/FR.
 */

const { config } = require('../config/env');
const logger = require('../utils/logger');

const MESSAGES = {
  en: {
    sessionStarted: (strategy) => `<b>Session started</b>\nStrategy: ${strategy}\nYour desk is preparing the workflow.`,
    analysisStarted: () => `<b>Market scan</b>\nCross-pair analysis in progress.`,
    signalGenerated: (pair, dir) => `<b>Signal ready</b>\n${pair} — ${dir.toUpperCase()} setup queued.`,
    tradeExecuted: (pair, amount) => `<b>Order submitted</b>\n${pair} · $${amount.toFixed(2)}`,
    tradeWin: (profit) => `<b>Result: Win</b>\nP/L: +$${profit.toFixed(2)}`,
    tradeLoss: (amount) => `<b>Result: Loss</b>\nAmount: -$${Math.abs(amount).toFixed(2)}`,
    martingale: (step, max) => `<b>Recovery step</b>\nProgression ${step}/${max} — next leg scheduled.`,
    sessionCompleted: (summary) =>
      `<b>Session closed</b>\nTrades: ${summary.totalTrades}\nWins: ${summary.wins} · Losses: ${summary.losses}\nNet P/L: ${summary.netProfit >= 0 ? '+' : ''}$${summary.netProfit.toFixed(2)}`,
  },
  fr: {
    sessionStarted: (strategy) => `<b>Session démarrée</b>\nStratégie : ${strategy}\nVotre poste prépare le flux.`,
    analysisStarted: () => `<b>Analyse marché</b>\nCouverture multi-paires en cours.`,
    signalGenerated: (pair, dir) => `<b>Signal prêt</b>\n${pair} — configuration ${dir.toUpperCase()} en file.`,
    tradeExecuted: (pair, amount) => `<b>Ordre envoyé</b>\n${pair} · ${amount.toFixed(2)} $`,
    tradeWin: (profit) => `<b>Résultat : Gain</b>\nP/L : +${profit.toFixed(2)} $`,
    tradeLoss: (amount) => `<b>Résultat : Perte</b>\nMontant : -${Math.abs(amount).toFixed(2)} $`,
    martingale: (step, max) => `<b>Étape de récupération</b>\nProgression ${step}/${max} — prochaine jambe planifiée.`,
    sessionCompleted: (summary) =>
      `<b>Session clôturée</b>\nOpérations : ${summary.totalTrades}\nGains : ${summary.wins} · Pertes : ${summary.losses}\nP/L net : ${summary.netProfit >= 0 ? '+' : ''}${summary.netProfit.toFixed(2)} $`,
  },
};

function langFor(user) {
  return (user?.language || 'en').startsWith('fr') ? 'fr' : 'en';
}

async function sendTelegramMessage(chatId, text) {
  if (!config.notifications.enabled || !config.botToken || !chatId) return;
  const url = `https://api.telegram.org/bot${config.botToken}/sendMessage`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      logger.error('notify', 'Telegram API error', { detail: err.slice(0, 200) });
    }
  } catch (err) {
    logger.error('notify', 'Failed to send notification', { message: err.message });
  }
}

async function notify(user, event, payload = {}) {
  const lang = langFor(user);
  const msg = MESSAGES[lang];
  let text = null;

  switch (event) {
    case 'session_started':
      text = msg.sessionStarted(payload.strategyName || payload.strategyId);
      break;
    case 'analysis_started':
      text = msg.analysisStarted();
      break;
    case 'signal_generated':
      text = msg.signalGenerated(payload.pair || '—', payload.direction || 'call');
      break;
    case 'trade_executed':
      text = msg.tradeExecuted(payload.pair || '—', payload.amount || 0);
      break;
    case 'win':
      text = msg.tradeWin(payload.profit || 0);
      break;
    case 'loss':
      text = msg.tradeLoss(payload.amount || 0);
      break;
    case 'martingale':
      text = msg.martingale(payload.step || 1, payload.maxSteps || 1);
      break;
    case 'session_completed':
      text = msg.sessionCompleted(payload.summary || { totalTrades: 0, wins: 0, losses: 0, netProfit: 0 });
      break;
    default:
      return;
  }

  await sendTelegramMessage(user.telegramId, text);
}

module.exports = { notify, sendTelegramMessage };
