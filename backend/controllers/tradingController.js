const partnerApi = require('../services/partnerApiService');
const User = require('../models/User');
const executeManualTrade = async (req, res, next) => {
  try {
    const telegramId = String(req.telegramUser.id);
    const user = await User.findOne({ telegramId }).select('+partnerAccessToken +partnerRealLogin');

    if (!user?.partnerLinked) {
      return res.status(400).json({ success: false, error: 'Partner onboarding required' });
    }

    const { assetId, direction, amount, accountMode } = req.body;
    const parsedAmount = parseFloat(amount);
    if (!assetId || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ success: false, error: 'Valid assetId and amount are required' });
    }
    const mode = accountMode || user.accountMode || 'demo';

    const tradeParams = {
      user,
      userId: user.partnerUserId,
      assetId,
      assetSymbol: assetId,
      direction: direction || 'call',
      amount: parsedAmount,
      durationSec: 60,
    };
    const result =
      mode === 'real'
        ? await partnerApi.executeRealTrade(tradeParams)
        : await partnerApi.executeDemoTrade(tradeParams);

    return res.status(200).json({ success: true, trade: result, mockMode: partnerApi.isMockMode() });
  } catch (err) {
    next(err);
  }
};

const getTradingStatus = async (req, res) => {
  res.status(200).json({
    success: true,
    mockMode: partnerApi.isMockMode(),
    partnerConfigured: !partnerApi.isMockMode(),
  });
};

module.exports = { executeManualTrade, getTradingStatus };
