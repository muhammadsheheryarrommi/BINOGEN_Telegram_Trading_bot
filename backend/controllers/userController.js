const User = require('../models/User');
const { isDbConnected, profileFromTelegramUser } = require('../utils/dbState');

const getProfile = async (req, res, next) => {
  try {
    // Telegram initData user object uses `id`, not `telegramId`
    const telegramId = String(req.telegramUser.id);

    if (!isDbConnected()) {
      return res.status(200).json({
        success: true,
        user: profileFromTelegramUser(req.telegramUser),
      });
    }

    const user = await User.findOne({ telegramId }).select(
      '-__v'
    );

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    return res.status(200).json({
      success: true,
      user: {
        telegramId: user.telegramId,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        photoUrl: user.photoUrl,
        tokenBalance: user.tokenBalance ?? 100,
        lifetimeTokensEarned: user.lifetimeTokensEarned ?? 100,
        lifetimeTokensSpent: user.lifetimeTokensSpent ?? 0,
        referralTokensEarned: user.referralTokensEarned ?? 0,
        depositTokensEarned: user.depositTokensEarned ?? 0,
        referralCode: user.referralCode ?? null,
        language: user.language ?? 'en',
        partnerLinked: user.partnerLinked ?? false,
        partnerRegisteredAt: user.partnerRegisteredAt ?? null,
        onboardingCompletedAt: user.onboardingCompletedAt ?? null,
        accountMode: user.accountMode ?? 'demo',
        demoBalance: user.demoBalance ?? 10000,
        realBalance: user.realBalance ?? 0,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

const completeOnboarding = async (req, res, next) => {
  try {
    const telegramId = String(req.telegramUser.id);

    if (!isDbConnected()) {
      return res.status(200).json({
        success: true,
        user: {
          ...profileFromTelegramUser(req.telegramUser),
          onboardingCompletedAt: new Date().toISOString(),
        },
      });
    }

    const user = await User.findOne({ telegramId });
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    if (!user.onboardingCompletedAt) {
      user.onboardingCompletedAt = new Date();
      await user.save();
    }

    return res.status(200).json({
      success: true,
      user: {
        telegramId: user.telegramId,
        onboardingCompletedAt: user.onboardingCompletedAt,
        partnerLinked: user.partnerLinked ?? false,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getProfile, completeOnboarding };
