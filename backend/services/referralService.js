/**
 * Referral codes, links, qualification, and reward triggers.
 */

const crypto = require('crypto');
const User = require('../models/User');
const Referral = require('../models/Referral');
const logger = require('../utils/logger');
const { config } = require('../config/env');
const wsHub = require('./wsHub');

const REFERRAL_REWARD_TOKENS = config.automation?.referralRewardTokens || 80;

function generateReferralCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

async function ensureUniqueReferralCode() {
  for (let i = 0; i < 10; i += 1) {
    const code = generateReferralCode();
    const exists = await User.findOne({ referralCode: code }).select('_id').lean();
    if (!exists) return code;
  }
  throw new Error('Failed to generate unique referral code');
}

async function ensureReferralCode(user) {
  if (user.referralCode) return user.referralCode;
  const code = await ensureUniqueReferralCode();
  await User.findOneAndUpdate({ telegramId: user.telegramId }, { referralCode: code });
  user.referralCode = code;
  return code;
}

function buildReferralLink(referralCode) {
  const botUser = config.botUsername || 'BINOGEN_bot';
  return `https://t.me/${botUser}?startapp=${referralCode}`;
}

function buildBotStartLink(referralCode) {
  const botUser = config.botUsername || 'BINOGEN_bot';
  return `https://t.me/${botUser}?start=${referralCode}`;
}

async function attachReferralOnSignup(referredTelegramId, referralCode) {
  if (!referralCode || !referredTelegramId) return null;

  const code = String(referralCode).trim().toUpperCase();
  const referrer = await User.findOne({ referralCode: code });
  if (!referrer) {
    logger.warn('referral', 'Invalid referral code on signup', { referralCode: code, referredTelegramId });
    return null;
  }

  if (referrer.telegramId === String(referredTelegramId)) {
    logger.warn('referral', 'Self-referral blocked', { telegramId: referredTelegramId });
    return null;
  }

  const referred = await User.findOne({ telegramId: String(referredTelegramId) });
  if (referred?.referredBy) {
    return null;
  }

  await User.findOneAndUpdate(
    { telegramId: String(referredTelegramId) },
    { referredBy: referrer.telegramId }
  );

  const existing = await Referral.findOne({ referredTelegramId: String(referredTelegramId) });
  if (existing) return existing;

  const referral = await Referral.create({
    referrerTelegramId: referrer.telegramId,
    referredTelegramId: String(referredTelegramId),
    referralCode: code,
    status: 'pending',
    rewardTokens: REFERRAL_REWARD_TOKENS,
  });

  await User.findOneAndUpdate({ telegramId: referrer.telegramId }, { $inc: { referralCount: 1 } });

  wsHub.broadcastReferral(referrer.telegramId, {
    referredTelegramId: String(referredTelegramId),
    status: 'pending',
  });

  logger.info('referral', 'Referral attached', {
    referrer: referrer.telegramId,
    referred: referredTelegramId,
    code,
  });

  return referral;
}

/**
 * Qualification: referred user completed partner onboarding + first session.
 * Extend when deposit API becomes available.
 */
async function checkReferralQualification(referredTelegramId) {
  const referral = await Referral.findOne({
    referredTelegramId: String(referredTelegramId),
    status: 'pending',
  });
  if (!referral) return null;

  const user = await User.findOne({ telegramId: String(referredTelegramId) });
  if (!user?.partnerLinked) return null;

  const TradingSession = require('../models/TradingSession');
  const completedSession = await TradingSession.findOne({
    telegramId: String(referredTelegramId),
    state: 'completed',
  }).lean();
  if (!completedSession) return null;

  referral.status = 'qualified';
  referral.qualifiedAt = new Date();
  referral.qualificationMeta = {
    partnerLinked: true,
    firstSessionId: completedSession._id?.toString(),
    qualifiedRule: 'partner_linked_and_first_session',
  };
  await referral.save();

  logger.info('referral', 'Referral qualified', {
    referralId: referral._id.toString(),
    referrer: referral.referrerTelegramId,
    referred: referredTelegramId,
  });

  return referral;
}

async function getReferralDashboard(telegramId) {
  const user = await User.findOne({ telegramId });
  if (!user) throw new Error('User not found');

  const code = await ensureReferralCode(user);
  const referrals = await Referral.find({ referrerTelegramId: telegramId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const ReferralReward = require('../models/ReferralReward');
  const rewards = await ReferralReward.find({ referrerTelegramId: telegramId })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  const pending = referrals.filter((r) => r.status === 'pending').length;
  const qualified = referrals.filter((r) => r.status === 'qualified').length;
  const rewarded = referrals.filter((r) => r.status === 'rewarded').length;

  return {
    referralCode: code,
    referralLink: buildReferralLink(code),
    botStartLink: buildBotStartLink(code),
    referralCount: user.referralCount ?? referrals.length,
    referralRewardsEarned: user.referralRewardsEarned ?? 0,
    pendingRewards: pending,
    qualifiedCount: qualified,
    rewardedCount: rewarded,
    recentReferrals: referrals.map((r) => ({
      id: r._id.toString(),
      referredTelegramId: r.referredTelegramId,
      status: r.status,
      rewardTokens: r.rewardTokens,
      createdAt: r.createdAt,
      qualifiedAt: r.qualifiedAt,
      rewardedAt: r.rewardedAt,
    })),
    rewardHistory: rewards.map((r) => ({
      id: r._id.toString(),
      referredTelegramId: r.referredTelegramId,
      tokens: r.tokens,
      status: r.status,
      grantedAt: r.grantedAt,
      createdAt: r.createdAt,
    })),
  };
}

module.exports = {
  REFERRAL_REWARD_TOKENS,
  ensureReferralCode,
  buildReferralLink,
  buildBotStartLink,
  attachReferralOnSignup,
  checkReferralQualification,
  getReferralDashboard,
};
