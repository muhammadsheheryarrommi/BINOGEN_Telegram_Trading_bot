const express = require('express');
const { telegramAuthMiddleware } = require('../middleware/telegramAuth');
const { adminAuthMiddleware } = require('../middleware/adminAuth');
const {
  getDepositRewards,
  requestDepositReward,
  approveDeposit,
  rejectDeposit,
  processReferralRewards,
} = require('../controllers/rewardController');

const router = express.Router();

router.get('/deposits', telegramAuthMiddleware, getDepositRewards);
router.post('/deposits/request', telegramAuthMiddleware, requestDepositReward);

router.post('/process-referrals', adminAuthMiddleware, processReferralRewards);
router.post('/deposits/:rewardId/approve', adminAuthMiddleware, approveDeposit);
router.post('/deposits/:rewardId/reject', adminAuthMiddleware, rejectDeposit);

module.exports = router;
