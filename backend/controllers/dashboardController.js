const walletService = require('../services/walletService');
const referralService = require('../services/referralService');
const { listStrategies } = require('../config/strategies');
const depositRewardService = require('../services/depositRewardService');

async function getDashboardSummary(req, res, next) {
  try {
    const telegramId = String(req.telegramUser.id);
    const [wallet, referral, depositRewards] = await Promise.all([
      walletService.getWalletSummary(telegramId),
      referralService.getReferralDashboard(telegramId),
      depositRewardService.listDepositRewards(telegramId, 5),
    ]);

    res.json({
      success: true,
      wallet,
      referral: {
        referralCode: referral.referralCode,
        referralLink: referral.referralLink,
        referralCount: referral.referralCount,
        referralRewardsEarned: referral.referralRewardsEarned,
        pendingRewards: referral.pendingRewards,
      },
      plans: listStrategies(),
      recentDepositRewards: depositRewards,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboardSummary };
