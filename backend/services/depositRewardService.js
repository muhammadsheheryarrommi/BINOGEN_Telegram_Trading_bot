/**
 * Deposit reward architecture — manual/admin approval, future API adapter.
 * Tokens = deposit USD × 2. No fake deposit verification.
 */

const DepositReward = require('../models/DepositReward');
const logger = require('../utils/logger');

const TOKENS_PER_USD = 2;

function calculateDepositTokens(depositUsd) {
  const usd = Number(depositUsd);
  if (!Number.isFinite(usd) || usd <= 0) {
    throw new Error('Invalid deposit amount');
  }
  return Math.floor(usd * TOKENS_PER_USD);
}

async function createDepositRewardRequest({
  telegramId,
  depositUsd,
  source = 'manual',
  externalReference = null,
  notes = '',
}) {
  const tokensAwarded = calculateDepositTokens(depositUsd);
  const record = await DepositReward.create({
    telegramId: String(telegramId),
    depositUsd,
    tokensAwarded,
    status: 'pending',
    source,
    externalReference,
    notes,
  });

  logger.info('deposit', 'Deposit reward request created', {
    id: record._id.toString(),
    telegramId,
    depositUsd,
    tokensAwarded,
  });

  return record;
}

async function approveDepositReward(rewardId, approvedBy = 'admin') {
  const record = await DepositReward.findOneAndUpdate(
    { _id: rewardId, status: 'pending' },
    { status: 'processing', approvedBy, approvedAt: new Date() },
    { new: true }
  );
  if (!record) throw new Error('Deposit reward not found');

  const rewardEngine = require('./rewardProcessingEngine');
  try {
    await rewardEngine.processDepositReward({ ...record.toObject(), status: 'approved' });
    record.status = 'approved';
    await record.save();
  } catch (err) {
    record.status = 'pending';
    await record.save();
    throw err;
  }

  return record;
}

async function rejectDepositReward(rewardId, reason = '') {
  const record = await DepositReward.findByIdAndUpdate(
    rewardId,
    { status: 'rejected', rejectionReason: reason, approvedAt: new Date() },
    { new: true }
  );
  if (!record) throw new Error('Deposit reward not found');
  return record;
}

async function listDepositRewards(telegramId, limit = 20) {
  return DepositReward.find({ telegramId: String(telegramId) })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

async function listPendingDeposits(limit = 50) {
  return DepositReward.find({ status: 'pending' }).sort({ createdAt: 1 }).limit(limit).lean();
}

module.exports = {
  TOKENS_PER_USD,
  calculateDepositTokens,
  createDepositRewardRequest,
  approveDepositReward,
  rejectDepositReward,
  listDepositRewards,
  listPendingDeposits,
};
