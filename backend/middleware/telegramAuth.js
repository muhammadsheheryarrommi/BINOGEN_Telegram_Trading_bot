const crypto = require('crypto');

/**
 * Verifies Telegram WebApp initData authenticity.
 * Security: Uses HMAC-SHA256 with a derived secret key per Telegram spec.
 * IMPORTANT: Never skip this check — it is the only proof the request
 * originates from a real Telegram client for this bot.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
const verifyTelegramInitData = (initData, botToken) => {
  const urlParams = new URLSearchParams(initData);
  const hash = urlParams.get('hash');

  if (!hash) {
    return { valid: false, data: null };
  }

  urlParams.delete('hash');

  const dataCheckString = Array.from(urlParams.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();

  const expectedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  if (expectedHash !== hash) {
    return { valid: false, data: null };
  }

  // Reject stale or replayed initData (Telegram recommends checking auth_date)
  const authDateRaw = urlParams.get('auth_date');
  if (!authDateRaw) {
    return { valid: false, data: null };
  }
  const authDate = parseInt(authDateRaw, 10);
  if (Number.isNaN(authDate)) {
    return { valid: false, data: null };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const maxAge = parseInt(process.env.TELEGRAM_INIT_MAX_AGE_SEC || '86400', 10);
  if (nowSec - authDate > maxAge || authDate > nowSec + 120) {
    return { valid: false, data: null };
  }

  // Parse user data
  const userStr = urlParams.get('user');
  if (!userStr) {
    return { valid: false, data: null };
  }

  try {
    const user = JSON.parse(userStr);
    return { valid: true, data: user };
  } catch {
    return { valid: false, data: null };
  }
};

const telegramAuthMiddleware = (req, res, next) => {
  const initData = req.headers['x-telegram-init-data'] || req.body?.initData;

  if (!initData) {
    return res.status(401).json({ success: false, error: 'Missing Telegram initData' });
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
    return res.status(401).json({ success: false, error: 'Invalid Telegram initData' });
  }

  req.telegramUser = data;
  next();
};

module.exports = { telegramAuthMiddleware, verifyTelegramInitData };
