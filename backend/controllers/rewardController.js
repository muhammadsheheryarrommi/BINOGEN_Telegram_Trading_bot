const depositRewardService = require('../services/depositRewardService');
const rewardProcessingEngine = require('../services/rewardProcessingEngine');

async function getDepositRewards(req, res, next) {
  try {
    const telegramId = String(req.telegramUser.id);
    const rewards = await depositRewardService.listDepositRewards(telegramId);
    res.json({ success: true, rewards });
  } catch (err) {
    next(err);
  }
}

async function requestDepositReward(req, res, next) {
  try {
    const telegramId = String(req.telegramUser.id);
    const { depositUsd, notes } = req.body;
    const record = await depositRewardService.createDepositRewardRequest({
      telegramId,
      depositUsd,
      source: 'manual',
      notes: notes || '',
    });
    res.status(201).json({
      success: true,
      reward: record,
      message: 'Deposit reward request submitted for review',
    });
  } catch (err) {
    next(err);
  }
}

async function approveDeposit(req, res, next) {
  try {
    const { rewardId } = req.params;
    const record = await depositRewardService.approveDepositReward(rewardId, 'admin');
    res.json({ success: true, reward: record });
  } catch (err) {
    next(err);
  }
}

async function rejectDeposit(req, res, next) {
  try {
    const { rewardId } = req.params;
    const { reason } = req.body;
    const record = await depositRewardService.rejectDepositReward(rewardId, reason || '');
    res.json({ success: true, reward: record });
  } catch (err) {
    next(err);
  }
}

async function processReferralRewards(req, res, next) {
  try {
    const results = await rewardProcessingEngine.processQualifiedReferrals(50);
    res.json({ success: true, processed: results.filter(Boolean).length });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDepositRewards,
  requestDepositReward,
  approveDeposit,
  rejectDeposit,
  processReferralRewards,
};
