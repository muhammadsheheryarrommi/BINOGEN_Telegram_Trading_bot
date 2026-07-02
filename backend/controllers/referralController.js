const referralService = require('../services/referralService');

async function getReferrals(req, res, next) {
  try {
    const telegramId = String(req.telegramUser.id);
    const dashboard = await referralService.getReferralDashboard(telegramId);
    res.json({ success: true, ...dashboard });
  } catch (err) {
    next(err);
  }
}

async function validateReferral(req, res, next) {
  try {
    const { referralCode } = req.body;
    if (!referralCode) {
      return res.status(400).json({ success: false, error: 'referralCode is required', code: 'INVALID_REFERRAL' });
    }
    const User = require('../models/User');
    const referrer = await User.findOne({ referralCode: String(referralCode).trim().toUpperCase() });
    if (!referrer) {
      return res.status(404).json({ success: false, error: 'Invalid referral code', code: 'INVALID_REFERRAL' });
    }
    if (referrer.telegramId === String(req.telegramUser.id)) {
      return res.status(400).json({ success: false, error: 'Cannot use your own referral code', code: 'INVALID_REFERRAL' });
    }
    res.json({ success: true, valid: true, referrerTelegramId: referrer.telegramId });
  } catch (err) {
    next(err);
  }
}

module.exports = { getReferrals, validateReferral };
