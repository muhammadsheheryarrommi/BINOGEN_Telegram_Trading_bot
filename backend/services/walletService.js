/**
 * Token wallet — atomic balance changes with transaction ledger.
 */

const User = require('../models/User');
const TokenWallet = require('../models/TokenWallet');
const TokenTransaction = require('../models/TokenTransaction');
const wsHub = require('./wsHub');
const logger = require('../utils/logger');

async function ensureWallet(telegramId) {
  let wallet = await TokenWallet.findOne({ telegramId });
  if (wallet) return wallet;

  const user = await User.findOne({ telegramId });
  const balance = user?.tokenBalance ?? 100;
  wallet = await TokenWallet.findOneAndUpdate(
    { telegramId },
    {
      telegramId,
      tokenBalance: balance,
      lifetimeTokensEarned: user?.lifetimeTokensEarned ?? balance,
      lifetimeTokensSpent: user?.lifetimeTokensSpent ?? 0,
      referralTokensEarned: user?.referralTokensEarned ?? 0,
      depositTokensEarned: user?.depositTokensEarned ?? 0,
    },
    { upsert: true, new: true }
  );
  return wallet;
}

async function syncUserBalance(telegramId, wallet) {
  await User.findOneAndUpdate(
    { telegramId },
    {
      tokenBalance: wallet.tokenBalance,
      lifetimeTokensEarned: wallet.lifetimeTokensEarned,
      lifetimeTokensSpent: wallet.lifetimeTokensSpent,
      referralTokensEarned: wallet.referralTokensEarned,
      depositTokensEarned: wallet.depositTokensEarned,
    }
  );
}

async function recordTransaction({ telegramId, type, amount, balanceBefore, balanceAfter, reason, referenceId, metadata }) {
  return TokenTransaction.create({
    telegramId,
    type,
    amount,
    balanceBefore,
    balanceAfter,
    reason,
    referenceId,
    metadata: metadata || {},
  });
}

function broadcastWallet(telegramId, wallet) {
  wsHub.broadcastToken(telegramId, {
    tokenBalance: wallet.tokenBalance,
    lifetimeTokensEarned: wallet.lifetimeTokensEarned,
    lifetimeTokensSpent: wallet.lifetimeTokensSpent,
    referralTokensEarned: wallet.referralTokensEarned,
    depositTokensEarned: wallet.depositTokensEarned,
  });
}

async function getWalletSummary(telegramId) {
  const wallet = await ensureWallet(telegramId);
  return {
    tokenBalance: wallet.tokenBalance,
    lifetimeTokensEarned: wallet.lifetimeTokensEarned,
    lifetimeTokensSpent: wallet.lifetimeTokensSpent,
    referralTokensEarned: wallet.referralTokensEarned,
    depositTokensEarned: wallet.depositTokensEarned,
  };
}

async function deductTokens(telegramId, amount, { reason, referenceId, metadata } = {}) {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Invalid deduction amount');
  }

  const wallet = await ensureWallet(telegramId);
  if (wallet.tokenBalance < amount) {
    const err = new Error('Insufficient tokens');
    err.code = 'INSUFFICIENT_TOKENS';
    throw err;
  }

  const balanceBefore = wallet.tokenBalance;
  const balanceAfter = balanceBefore - amount;

  const updated = await TokenWallet.findOneAndUpdate(
    { telegramId, tokenBalance: { $gte: amount } },
    {
      $inc: { tokenBalance: -amount, lifetimeTokensSpent: amount },
    },
    { new: true }
  );

  if (!updated) {
    const err = new Error('Insufficient tokens');
    err.code = 'INSUFFICIENT_TOKENS';
    throw err;
  }

  await recordTransaction({
    telegramId,
    type: 'session_deduction',
    amount: -amount,
    balanceBefore,
    balanceAfter: updated.tokenBalance,
    reason: reason || 'Session token cost',
    referenceId,
    metadata,
  });

  await syncUserBalance(telegramId, updated);
  broadcastWallet(telegramId, updated);
  logger.info('wallet', 'Tokens deducted', { telegramId, amount, balanceAfter: updated.tokenBalance });
  return updated;
}

async function creditTokens(telegramId, amount, { type, reason, referenceId, metadata, category } = {}) {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Invalid credit amount');
  }

  const wallet = await ensureWallet(telegramId);
  const balanceBefore = wallet.tokenBalance;
  const inc = { tokenBalance: amount, lifetimeTokensEarned: amount };
  if (category === 'referral') inc.referralTokensEarned = amount;
  if (category === 'deposit') inc.depositTokensEarned = amount;

  const updated = await TokenWallet.findOneAndUpdate({ telegramId }, { $inc: inc }, { new: true });

  await recordTransaction({
    telegramId,
    type: type || 'manual_adjustment',
    amount,
    balanceBefore,
    balanceAfter: updated.tokenBalance,
    reason: reason || 'Token credit',
    referenceId,
    metadata,
  });

  await syncUserBalance(telegramId, updated);
  broadcastWallet(telegramId, updated);
  logger.info('wallet', 'Tokens credited', { telegramId, amount, type, balanceAfter: updated.tokenBalance });
  return updated;
}

async function getTransactions(telegramId, limit = 20) {
  return TokenTransaction.find({ telegramId }).sort({ createdAt: -1 }).limit(limit).lean();
}

async function validateSessionTokens(telegramId, requiredAmount) {
  const wallet = await ensureWallet(telegramId);
  const sufficient = wallet.tokenBalance >= requiredAmount;
  return {
    sufficient,
    tokenBalance: wallet.tokenBalance,
    required: requiredAmount,
    requiredAmount,
    balanceAfter: sufficient ? wallet.tokenBalance - requiredAmount : wallet.tokenBalance,
    error: sufficient ? null : 'INSUFFICIENT_TOKENS',
  };
}

module.exports = {
  ensureWallet,
  getWalletSummary,
  deductTokens,
  creditTokens,
  getTransactions,
  validateSessionTokens,
};
