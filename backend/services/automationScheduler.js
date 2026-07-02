/**
 * Scheduled automation tasks — inactive users, low balance, pending rewards.
 */

const cron = require('node-cron');
const User = require('../models/User');
const automationService = require('./automationService');
const rewardProcessingEngine = require('./rewardProcessingEngine');
const { config } = require('../config/env');
const logger = require('../utils/logger');

function daysSince(date) {
  if (!date) return 999;
  return Math.floor((Date.now() - new Date(date).getTime()) / (24 * 60 * 60 * 1000));
}

async function runInactiveUserCheck() {
  const cutoff = new Date(Date.now() - config.automation.inactiveDays * 24 * 60 * 60 * 1000);
  const users = await User.find({ lastActiveAt: { $lt: cutoff } }).limit(100).lean();
  for (const user of users) {
    const days = daysSince(user.lastActiveAt);
    await automationService.send('inactive_user', user.telegramId, { days }, {
      dedupeSuffix: `d${days}`,
    });
  }
}

async function runNoTradeReminder() {
  const cutoff = new Date(Date.now() - config.automation.noTradeDays * 24 * 60 * 60 * 1000);
  const users = await User.find({
    $or: [{ lastTradeAt: null }, { lastTradeAt: { $lt: cutoff } }],
    partnerLinked: true,
  })
    .limit(100)
    .lean();

  for (const user of users) {
    await automationService.send('no_trade_reminder', user.telegramId, {}, {
      dedupeSuffix: new Date().toISOString().slice(0, 10),
    });
  }
}

async function runLowBalanceCheck() {
  const TokenWallet = require('../models/TokenWallet');
  const wallets = await TokenWallet.find({ tokenBalance: { $lte: config.automation.lowTokenThreshold } })
    .limit(200)
    .lean();

  for (const wallet of wallets) {
    if (wallet.tokenBalance === 0) {
      await automationService.send('zero_token_alert', wallet.telegramId, {}, {
        dedupeSuffix: new Date().toISOString().slice(0, 7),
      });
    } else if (wallet.tokenBalance <= config.automation.lowTokenThreshold) {
      await automationService.send('low_token_alert', wallet.telegramId, { balance: wallet.tokenBalance }, {
        dedupeSuffix: new Date().toISOString().slice(0, 7),
      });
    }
  }
}

async function runPendingRewards() {
  await rewardProcessingEngine.processQualifiedReferrals(50);
}

function startAutomationScheduler() {
  if (!config.automation.enabled) {
    logger.info('automation', 'Scheduler disabled');
    return;
  }

  cron.schedule(config.automation.cronInactive, () => {
    runInactiveUserCheck().catch((err) =>
      logger.error('automation', 'Inactive check failed', { err: err.message })
    );
  });

  cron.schedule(config.automation.cronNoTrade, () => {
    runNoTradeReminder().catch((err) =>
      logger.error('automation', 'No-trade reminder failed', { err: err.message })
    );
  });

  cron.schedule(config.automation.cronLowBalance, () => {
    runLowBalanceCheck().catch((err) =>
      logger.error('automation', 'Low balance check failed', { err: err.message })
    );
  });

  cron.schedule(config.automation.cronRewards, () => {
    runPendingRewards().catch((err) =>
      logger.error('automation', 'Pending rewards failed', { err: err.message })
    );
  });

  logger.info('automation', 'Scheduler started');
}

module.exports = {
  startAutomationScheduler,
  runInactiveUserCheck,
  runNoTradeReminder,
  runLowBalanceCheck,
  runPendingRewards,
};
