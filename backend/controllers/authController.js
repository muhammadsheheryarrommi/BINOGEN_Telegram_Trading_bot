const User = require('../models/User');
const { verifyTelegramInitData } = require('../middleware/telegramAuth');
const logger = require('../utils/logger');
const { isDbConnected, profileFromTelegramUser } = require('../utils/dbState');

const authenticateTelegram = async (req, res, next) => {
  try {
    const { initData } = req.body;

    if (!initData) {
      return res.status(400).json({ success: false, error: 'initData is required' });
    }

    // Security: reject oversized payloads before HMAC processing
    if (initData.length > 4096) {
      return res.status(400).json({ success: false, error: 'initData exceeds maximum allowed size' });
    }

    const botToken = process.env.BOT_TOKEN;
    const { valid, data } = verifyTelegramInitData(initData, botToken);

    if (!valid) {
      return res.status(401).json({ success: false, error: 'Invalid Telegram authentication' });
    }

    const { id, username, first_name, last_name, photo_url, language_code } = data;
    const language = (language_code || 'en').startsWith('fr') ? 'fr' : 'en';

    const isProduction = process.env.NODE_ENV === 'production';

    let user;
    try {
      if (!isDbConnected()) {
        throw new Error('MongoDB is not connected');
      }
      user = await User.findOneAndUpdate(
        { telegramId: String(id) },
        {
          telegramId: String(id),
          username: username || null,
          firstName: first_name,
          lastName: last_name || null,
          photoUrl: photo_url || null,
          language,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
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

    const payload = {
      telegramId: user.telegramId,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      photoUrl: user.photoUrl,
      tokenBalance: user.tokenBalance ?? 100,
      language: user.language ?? 'en',
      partnerLinked: user.partnerLinked ?? false,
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
