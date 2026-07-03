const User = require('../models/User');
const { verifyTelegramInitData } = require('../middleware/telegramAuth');
const logger = require('../utils/logger');
const { isDbConnected, profileFromTelegramUser } = require('../utils/dbState');
const walletService = require('../services/walletService');
const referralService = require('../services/referralService');
const automationService = require('../services/automationService');

function parseStartParam(initData) {
  try {
    const params = new URLSearchParams(initData);
    return params.get('start_param') || null;
  } catch {
    return null;
  }
}

const authenticateTelegram = async (req, res, next) => {
  try {
    const { initData } = req.body;

    if (!initData) {
      return res.status(400).json({ success: false, error: 'initData is required' });
    }

    if (initData.length > 4096) {
      return res.status(400).json({ success: false, error: 'initData exceeds maximum allowed size' });
    }

    const botToken = (process.env.BOT_TOKEN || '').trim();
    if (!botToken) {
      return res.status(500).json({ success: false, error: 'Server misconfiguration: BOT_TOKEN missing' });
    }
    const { valid, data } = verifyTelegramInitData(initData, botToken);

    if (!valid) {
      return res.status(401).json({ success: false, error: 'Invalid Telegram authentication' });
    }

    const { id, username, first_name, last_name, photo_url, language_code } = data;
    const language = (language_code || 'en').startsWith('fr') ? 'fr' : 'en';
    const startParam = parseStartParam(initData);
    const isProduction = process.env.NODE_ENV === 'production';

    let user;
    let isNewUser = false;

    try {
      if (!isDbConnected()) {
        throw new Error('MongoDB is not connected');
      }

      const existing = await User.findOne({ telegramId: String(id) });
      isNewUser = !existing;

      user = await User.findOneAndUpdate(
        { telegramId: String(id) },
        {
          telegramId: String(id),
          username: username || null,
          firstName: first_name,
          lastName: last_name || null,
          photoUrl: photo_url || null,
          language,
          lastActiveAt: new Date(),
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      await walletService.ensureWallet(String(id));

      if (startParam && isNewUser) {
        await referralService.attachReferralOnSignup(String(id), startParam);
      }

      await referralService.ensureReferralCode(user);

      if (isNewUser && !user.welcomeSentAt) {
        await automationService.send('welcome', String(id), {}, { dedupeSuffix: 'once' });
        await User.findOneAndUpdate({ telegramId: String(id) }, { welcomeSentAt: new Date() });
      }
    } catch (dbErr) {
      logger.error('auth', 'MongoDB error during user upsert', { message: dbErr.message });
      if (isProduction) {
        return res.status(503).json({
          success: false,
          error: 'Service temporarily unavailable. Please try again.',
        });
      }
      user = profileFromTelegramUser(data);
    }

    const wallet = await walletService.getWalletSummary(String(id)).catch(() => null);

    const payload = {
      telegramId: user.telegramId,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      photoUrl: user.photoUrl,
      tokenBalance: wallet?.tokenBalance ?? user.tokenBalance ?? 100,
      lifetimeTokensEarned: wallet?.lifetimeTokensEarned ?? user.lifetimeTokensEarned ?? 100,
      lifetimeTokensSpent: wallet?.lifetimeTokensSpent ?? user.lifetimeTokensSpent ?? 0,
      referralTokensEarned: wallet?.referralTokensEarned ?? user.referralTokensEarned ?? 0,
      depositTokensEarned: wallet?.depositTokensEarned ?? user.depositTokensEarned ?? 0,
      referralCode: user.referralCode ?? null,
      language: user.language ?? 'en',
      partnerLinked: user.partnerLinked ?? false,
      partnerRegisteredAt: user.partnerRegisteredAt ?? null,
      onboardingCompletedAt: user.onboardingCompletedAt ?? null,
      accountMode: user.accountMode ?? 'demo',
      demoBalance: user.demoBalance ?? 10000,
      realBalance: user.realBalance ?? 0,
      createdAt: user.createdAt,
    };

    return res.status(200).json({
      success: true,
      user: payload,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { authenticateTelegram };
