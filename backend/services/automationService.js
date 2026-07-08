/**
 * Centralized Telegram automation — deduplicated, EN/FR.
 * Mini App WebSocket owns live trade / martingale / progress updates.
 * Telegram is limited to session lifecycle, critical errors, and scheduled alerts
 * (low tokens, inactive / offline reminders, referral / deposit rewards).
 */

const NotificationLog = require('../models/NotificationLog');
const User = require('../models/User');
const { config } = require('../config/env');
const logger = require('../utils/logger');
const { sendTelegramMessage } = require('./telegramNotify');

const MESSAGES = {
  en: {
    welcome: () =>
      '<b>Welcome to BINOGEN</b>\nYour trading workspace is ready. Open the Mini App to explore plans and sessions.',
    inactive_user: (days) =>
      `<b>We miss you</b>\nYou have been inactive for ${days} days. Open BINOGEN to review your token balance and strategies.`,
    no_trade_reminder: () =>
      '<b>Ready to trade?</b>\nYou have not started a session recently. Deploy a plan from the Mini App when you are ready.',
    low_token_alert: (balance) =>
      `<b>Low token balance</b>\nYou have ${balance} tokens left. Top up or earn more via referrals before your next session.`,
    zero_token_alert: () =>
      '<b>Zero tokens</b>\nYour token balance is empty. Refer friends or request a deposit reward to continue.',
    referral_reward_earned: (tokens) =>
      `<b>Referral reward</b>\nYou earned <b>${tokens} tokens</b> from a qualified referral.`,
    deposit_reward_earned: (tokens, usd) =>
      `<b>Deposit reward</b>\n<b>${tokens} tokens</b> credited for your $${usd} deposit.`,
    session_started: (plan) => `<b>Session started</b>\nPlan: ${plan}\nTrack live progress in the Mini App.`,
    session_completed: (summary) =>
      `<b>Session closed</b>\nTrades: ${summary.totalTrades}\nWins: ${summary.wins} · Losses: ${summary.losses}\nNet P/L: ${summary.netProfit >= 0 ? '+' : ''}$${Number(summary.netProfit).toFixed(2)}`,
    martingale_triggered: (step, max) =>
      `<b>Recovery step</b>\nMartingale ${step}/${max} — follow live updates in the Mini App.`,
    session_summary: (summary) =>
      `<b>Session summary</b>\n${summary.wins}W / ${summary.losses}L · Net ${summary.netProfit >= 0 ? '+' : ''}$${Number(summary.netProfit).toFixed(2)}`,
    session_error: (msg) => `<b>Session interrupted</b>\n${msg || 'Please start a new session from the Mini App.'}`,
  },
  fr: {
    welcome: () =>
      '<b>Bienvenue sur BINOGEN</b>\nVotre espace de trading est prêt. Ouvrez la Mini App pour explorer les plans.',
    inactive_user: (days) =>
      `<b>Vous nous manquez</b>\nInactif depuis ${days} jours. Ouvrez BINOGEN pour voir votre solde de jetons.`,
    no_trade_reminder: () =>
      '<b>Prêt à trader ?</b>\nAucune session récente. Déployez un plan depuis la Mini App.',
    low_token_alert: (balance) =>
      `<b>Solde de jetons faible</b>\nIl vous reste ${balance} jetons. Rechargez ou parrainez pour continuer.`,
    zero_token_alert: () =>
      '<b>Zéro jeton</b>\nVotre solde est vide. Parrainez ou demandez une récompense de dépôt.',
    referral_reward_earned: (tokens) =>
      `<b>Récompense de parrainage</b>\n<b>${tokens} jetons</b> crédités pour un filleul qualifié.`,
    deposit_reward_earned: (tokens, usd) =>
      `<b>Récompense de dépôt</b>\n<b>${tokens} jetons</b> pour votre dépôt de ${usd} $.`,
    session_started: (plan) =>
      `<b>Session démarrée</b>\nPlan : ${plan}\nSuivez la progression en direct dans la Mini App.`,
    session_completed: (summary) =>
      `<b>Session clôturée</b>\nOpérations : ${summary.totalTrades}\nGains : ${summary.wins} · Pertes : ${summary.losses}\nP/L net : ${summary.netProfit >= 0 ? '+' : ''}${Number(summary.netProfit).toFixed(2)} $`,
    martingale_triggered: (step, max) =>
      `<b>Étape de récupération</b>\nMartingale ${step}/${max} — suivez la Mini App.`,
    session_summary: (summary) =>
      `<b>Résumé de session</b>\n${summary.wins}G / ${summary.losses}P · Net ${summary.netProfit >= 0 ? '+' : ''}${Number(summary.netProfit).toFixed(2)} $`,
    session_error: (msg) =>
      `<b>Session interrompue</b>\n${msg || 'Démarrez une nouvelle session depuis la Mini App.'}`,
  },
};

function langFor(user) {
  return (user?.language || 'en').startsWith('fr') ? 'fr' : 'en';
}

function buildDedupeKey(eventType, telegramId, suffix = '') {
  return `${eventType}:${telegramId}:${suffix}`;
}

async function wasAlreadySent(dedupeKey) {
  const existing = await NotificationLog.findOne({ dedupeKey }).select('_id').lean();
  return Boolean(existing);
}

async function logSent({ telegramId, eventType, dedupeKey, payload }) {
  try {
    await NotificationLog.create({
      telegramId: String(telegramId),
      eventType,
      dedupeKey,
      channel: 'telegram',
      payload: payload || {},
    });
  } catch (err) {
    if (err.code !== 11000) {
      logger.warn('automation', 'Notification log failed', { err: err.message });
    }
  }
}

function formatMessage(eventType, lang, payload) {
  const msg = MESSAGES[lang] || MESSAGES.en;
  switch (eventType) {
    case 'welcome':
      return msg.welcome();
    case 'inactive_user':
      return msg.inactive_user(payload.days || 7);
    case 'no_trade_reminder':
      return msg.no_trade_reminder();
    case 'low_token_alert':
      return msg.low_token_alert(payload.balance ?? 0);
    case 'zero_token_alert':
      return msg.zero_token_alert();
    case 'referral_reward_earned':
      return msg.referral_reward_earned(payload.tokens || 0);
    case 'deposit_reward_earned':
      return msg.deposit_reward_earned(payload.tokens || 0, payload.depositUsd || 0);
    case 'session_started':
      return msg.session_started(payload.plan || '—');
    case 'session_completed':
      return msg.session_completed(
        payload.summary || { totalTrades: 0, wins: 0, losses: 0, netProfit: 0 }
      );
    case 'martingale_triggered':
      return msg.martingale_triggered(payload.step || 1, payload.max || 1);
    case 'session_summary':
      return msg.session_summary(
        payload.summary || { wins: 0, losses: 0, netProfit: 0 }
      );
    case 'session_error':
      return msg.session_error(payload.message);
    default:
      return null;
  }
}

async function send(eventType, telegramId, payload = {}, options = {}) {
  if (!config.notifications.enabled) return false;

  const suffix =
    options.dedupeSuffix ||
    (eventType === 'session_completed' || eventType === 'session_summary'
      ? payload.sessionId || ''
      : eventType === 'martingale_triggered'
        ? `${payload.sessionId || ''}:${payload.step || ''}`
        : '');

  const dedupeKey = buildDedupeKey(eventType, telegramId, suffix);

  if (!options.allowRepeat) {
    const duplicate = await wasAlreadySent(dedupeKey);
    if (duplicate) return false;
  }

  const user = await User.findOne({ telegramId: String(telegramId) });
  if (!user) return false;

  const text = formatMessage(eventType, langFor(user), payload);
  if (!text) return false;

  await sendTelegramMessage(user.telegramId, text);
  await logSent({ telegramId, eventType, dedupeKey, payload });
  logger.info('automation', 'Notification sent', { eventType, telegramId });
  return true;
}

module.exports = {
  send,
  buildDedupeKey,
  MESSAGES,
};
