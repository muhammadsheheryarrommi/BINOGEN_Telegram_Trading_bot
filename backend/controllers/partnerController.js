const User = require('../models/User');
const partnerApi = require('../services/partnerApiService');
const { config } = require('../config/env');
const { isDbConnected, profileFromTelegramUser } = require('../utils/dbState');
const logger = require('../utils/logger');
const { resolveAssetPayout } = require('../utils/payout');

/**
 * Silent onboarding: register + login via Partner API, link referral, no external UI.
 */
const onboardPartner = async (req, res, next) => {
  try {
    const telegramId = String(req.telegramUser.id);
    const username = req.telegramUser.username || null;
    const language = (req.telegramUser.language_code || 'en').startsWith('fr') ? 'fr' : 'en';
    const emailDomain = config.partner.userEmailDomain || 'binogenbot.com';
    // Pocket Option validates email format strictly — avoid fake TLDs and odd prefixes.
    const email = `user${telegramId}@${emailDomain}`;
    logger.info('partner', 'Onboard attempt', { telegramId, email });
    const refId = config.partner.refId;

    if (!isDbConnected()) {
      const login = await partnerApi.loginUser({ telegramId });
      const partnerUserId = login.userId || login.id || `partner_${telegramId}`;
      const fallbackUser = {
        ...profileFromTelegramUser(req.telegramUser),
        partnerLinked: true,
        partnerUserId,
      };
      const bal = await partnerApi.fetchBalances(partnerUserId, fallbackUser.accountMode);
      fallbackUser.demoBalance = bal.balance ?? fallbackUser.demoBalance;
      return res.status(200).json({
        success: true,
        mockMode: partnerApi.isMockMode(),
        user: formatPartnerUser(fallbackUser, bal),
      });
    }

    let user = await User.findOne({ telegramId }).select('+partnerAccessToken +partnerRefreshToken');

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found. Authenticate via Telegram first.' });
    }

    if (user.partnerLinked && user.partnerUserId && user.partnerAccessToken) {
      const bal = await partnerApi.fetchBalances(user.partnerUserId, user.accountMode, user);
      if (bal.realLogin) {
        user.partnerRealLogin = bal.realLogin;
        await user.save();
      }
      return res.status(200).json({
        success: true,
        alreadyLinked: true,
        mockMode: partnerApi.isMockMode(),
        user: formatPartnerUser(user, bal),
      });
    }

    // Re-link users marked partnerLinked but missing tokens (e.g. after mock → live migration)
    if (user.partnerLinked && user.partnerUserId && !user.partnerAccessToken) {
      logger.warn('partner', 'Re-linking user missing partner access token', { telegramId });
      user.partnerLinked = false;
      user.partnerUserId = null;
      await user.save();
    }

    const auth = await partnerApi.ensurePartnerUserSession({ telegramId, email, refId, username });
    partnerApi.applyUserTokens(user, auth);

    user.partnerLinked = true;
    user.partnerRegisteredAt = new Date();
    user.language = language;
    await user.save();

    const bal = await partnerApi.fetchBalances(user.partnerUserId, user.accountMode, user);
    if (bal.realLogin) user.partnerRealLogin = bal.realLogin;
    if (bal.balance != null) {
      user.demoBalance = user.accountMode === 'demo' ? bal.balance : user.demoBalance;
      user.realBalance = user.accountMode === 'real' ? bal.balance : user.realBalance;
      user.lastBalanceSyncAt = new Date();
      await user.save();
    }

    return res.status(200).json({
      success: true,
      mockMode: partnerApi.isMockMode(),
      user: formatPartnerUser(user, bal),
    });
  } catch (err) {
    next(err);
  }
};

const syncBalances = async (req, res, next) => {
  try {
    const telegramId = String(req.telegramUser.id);
    if (!isDbConnected()) {
      const bal = await partnerApi.fetchBalances(`mock_${telegramId}`, req.query.mode || 'demo');
      return res.status(200).json({
        success: true,
        balance: {
          mode: req.query.mode || 'demo',
          amount: bal.balance,
          currency: bal.currency || 'USD',
          demoBalance: bal.balance,
          realBalance: 0,
        },
      });
    }

    const user = await User.findOne({ telegramId }).select('+partnerAccessToken +partnerRefreshToken');
    if (!user || !user.partnerUserId) {
      return res.status(400).json({ success: false, error: 'Partner account not linked' });
    }

    const mode = req.query.mode || user.accountMode || 'demo';
    const bal = await partnerApi.fetchBalances(user.partnerUserId, mode, user);
    if (bal.realLogin) user.partnerRealLogin = bal.realLogin;

    if (mode === 'real') user.realBalance = bal.balance ?? user.realBalance;
    else user.demoBalance = bal.balance ?? user.demoBalance;
    user.lastBalanceSyncAt = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      balance: {
        mode,
        amount: bal.balance,
        currency: bal.currency || 'USD',
        demoBalance: user.demoBalance,
        realBalance: user.realBalance,
      },
    });
  } catch (err) {
    next(err);
  }
};

const setAccountMode = async (req, res, next) => {
  try {
    const { mode } = req.body;
    if (!['demo', 'real'].includes(mode)) {
      return res.status(400).json({ success: false, error: 'mode must be demo or real' });
    }
    if (!isDbConnected()) {
      return res.status(200).json({
        success: true,
        accountMode: mode,
        demoBalance: 10000,
        realBalance: 0,
      });
    }

    const telegramId = String(req.telegramUser.id);
    const user = await User.findOne({ telegramId });
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    user.accountMode = mode;
    await user.save();

    return res.status(200).json({
      success: true,
      accountMode: user.accountMode,
      demoBalance: user.demoBalance,
      realBalance: user.realBalance,
    });
  } catch (err) {
    next(err);
  }
};

const MIN_ASSET_PAYOUT = Math.max(
  0,
  Math.min(100, parseInt(process.env.MIN_ASSET_PAYOUT_PERCENT || '80', 10) || 80)
);

const getAssets = async (req, res, next) => {
  try {
    const telegramId = String(req.telegramUser.id);
    const user = await User.findOne({ telegramId }).select(
      '+partnerAccessToken +partnerRefreshToken +partnerTokenExpiresAt'
    );
    if (!partnerApi.isMockMode() && (!user?.partnerAccessToken || !user?.partnerLinked)) {
      return res.status(400).json({ success: false, error: 'Partner onboarding required for live assets' });
    }
    const data = await partnerApi.fetchAssets(user);
    const raw = Array.isArray(data.assets) ? data.assets : [];
    // Only return available assets meeting the payout threshold (default 80%+).
    const normalized = raw.map((a) => ({ ...a, payout: resolveAssetPayout(a) }));
    const assets = normalized
      .filter((a) => a.payout != null && a.payout >= MIN_ASSET_PAYOUT)
      .sort((a, b) => (b.payout || 0) - (a.payout || 0));

    if (raw.length > 0 && assets.length === 0) {
      const sample = normalized.slice(0, 5).map((a) => ({ id: a.id || a.symbol, payout: a.payout }));
      logger.warn('partner', 'All assets filtered below payout threshold', {
        telegramId,
        scanned: raw.length,
        minPayout: MIN_ASSET_PAYOUT,
        sample,
      });
    }

    return res.status(200).json({
      success: true,
      assets,
      minPayout: MIN_ASSET_PAYOUT,
      scanned: raw.length,
      eligible: assets.length,
      cached: Boolean(data.cached),
      mockMode: partnerApi.isMockMode(),
    });
  } catch (err) {
    logger.error('partner', 'getAssets failed', {
      telegramId: String(req.telegramUser?.id || ''),
      code: err.code,
      message: err.message,
    });
    next(err);
  }
};

function formatPartnerUser(user, bal) {
  return {
    telegramId: user.telegramId,
    partnerLinked: user.partnerLinked,
    partnerUserId: user.partnerUserId,
    accountMode: user.accountMode,
    demoBalance: user.demoBalance,
    realBalance: user.realBalance,
    tokenBalance: user.tokenBalance,
    syncedBalance: bal?.balance ?? null,
    mockMode: partnerApi.isMockMode(),
  };
}

module.exports = { onboardPartner, syncBalances, setAccountMode, getAssets };
