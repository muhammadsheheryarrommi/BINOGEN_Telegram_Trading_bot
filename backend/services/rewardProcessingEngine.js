/**
 * Central reward processing — prevents duplicate grants and race conditions.
 */

const Referral = require('../models/Referral');
const ReferralReward = require('../models/ReferralReward');
const User = require('../models/User');
const walletService = require('./walletService');
const referralService = require('./referralService');
const automationService = require('./automationService');
const wsHub = require('./wsHub');
const logger = require('../utils/logger');

async function processReferralReward(referralId) {
  const referral = await Referral.findById(referralId);
  if (!referral) return null;
  if (referral.status === 'rewarded') return null;
  if (!['qualified', 'rewarding'].includes(referral.status)) {
    const qualified = await referralService.checkReferralQualification(referral.referredTelegramId);
    if (!qualified || qualified.status !== 'qualified') return null;
  }

  const lock = await Referral.findOneAndUpdate(
    { _id: referral._id, status: 'qualified' },
    { status: 'rewarding' },
    { new: true }
  );
  if (!lock) {
    const alreadyDone = await ReferralReward.findOne({ referralId: referral._id });
    if (alreadyDone?.status === 'granted') return alreadyDone;
    return null;
  }

  const existingReward = await ReferralReward.findOne({ referralId: referral._id });
  if (existingReward?.status === 'granted') {
    await Referral.findByIdAndUpdate(referral._id, { status: 'rewarded', rewardedAt: new Date() });
    return existingReward;
  }
  if (existingReward?.status === 'processing') {
    await Referral.findByIdAndUpdate(referral._id, { status: 'qualified' });
    return null;
  }

  const rewardRecord = existingReward
    ? await ReferralReward.findByIdAndUpdate(
        existingReward._id,
        {
          status: 'processing',
          error: null,
          tokens: referral.rewardTokens,
          referrerTelegramId: referral.referrerTelegramId,
          referredTelegramId: referral.referredTelegramId,
        },
        { new: true }
      )
    : await ReferralReward.create({
        referrerTelegramId: referral.referrerTelegramId,
        referredTelegramId: referral.referredTelegramId,
        referralId: referral._id,
        tokens: referral.rewardTokens,
        status: 'processing',
      });

  try {
    await walletService.creditTokens(referral.referrerTelegramId, referral.rewardTokens, {
      type: 'referral_reward',
      reason: `Referral reward for user ${referral.referredTelegramId}`,
      referenceId: referral._id.toString(),
      category: 'referral',
      metadata: { referredTelegramId: referral.referredTelegramId },
    });

    await ReferralReward.findByIdAndUpdate(rewardRecord._id, {
      status: 'granted',
      grantedAt: new Date(),
      error: null,
    });

    await Referral.findByIdAndUpdate(referral._id, {
      status: 'rewarded',
      rewardedAt: new Date(),
    });

    await User.findOneAndUpdate(
      { telegramId: referral.referrerTelegramId },
      { $inc: { referralRewardsEarned: referral.rewardTokens } }
    );

    wsHub.broadcastReward(referral.referrerTelegramId, {
      type: 'referral_reward',
      tokens: referral.rewardTokens,
      referredTelegramId: referral.referredTelegramId,
    });

    await automationService.send('referral_reward_earned', referral.referrerTelegramId, {
      tokens: referral.rewardTokens,
    });

    logger.info('reward', 'Referral reward granted', {
      referrer: referral.referrerTelegramId,
      tokens: referral.rewardTokens,
    });
  } catch (err) {
    await ReferralReward.findByIdAndUpdate(rewardRecord._id, {
      status: 'failed',
      error: err.message,
    });
    await Referral.findByIdAndUpdate(referral._id, { status: 'qualified' });
    logger.error('reward', 'Referral reward failed', { err: err.message });
    throw err;
  }

  return ReferralReward.findById(rewardRecord._id);
}

async function processQualifiedReferrals(limit = 20) {
  const qualified = await Referral.find({ status: 'qualified' }).limit(limit);
  const results = [];
  for (const ref of qualified) {
    try {
      results.push(await processReferralReward(ref._id));
    } catch {
      /* continue */
    }
  }
  return results;
}

async function processDepositReward(depositRecord) {
  if (!depositRecord || depositRecord.status !== 'approved') return null;

  const refKey = `deposit_reward:${depositRecord._id.toString()}`;
  const existing = await require('../models/TokenTransaction').findOne({
    referenceId: refKey,
    type: 'deposit_reward',
  });
  if (existing) return existing;

  await walletService.creditTokens(depositRecord.telegramId, depositRecord.tokensAwarded, {
    type: 'deposit_reward',
    reason: `Deposit reward $${depositRecord.depositUsd}`,
    referenceId: refKey,
    category: 'deposit',
    metadata: { depositUsd: depositRecord.depositUsd, depositRewardId: depositRecord._id.toString() },
  });

  await automationService.send('deposit_reward_earned', depositRecord.telegramId, {
    tokens: depositRecord.tokensAwarded,
    depositUsd: depositRecord.depositUsd,
  });

  wsHub.broadcastReward(depositRecord.telegramId, {
    type: 'deposit_reward',
    tokens: depositRecord.tokensAwarded,
    depositUsd: depositRecord.depositUsd,
  });

  logger.info('reward', 'Deposit reward processed', {
    telegramId: depositRecord.telegramId,
    tokens: depositRecord.tokensAwarded,
  });

  return depositRecord;
}

async function onSessionCompleted(telegramId) {
  await referralService.checkReferralQualification(telegramId);
  const referral = await Referral.findOne({
    referredTelegramId: String(telegramId),
    status: 'qualified',
  });
  if (referral) {
    await processReferralReward(referral._id);
  }
}

module.exports = {
  processReferralReward,
  processQualifiedReferrals,
  processDepositReward,
  onSessionCompleted,
};
