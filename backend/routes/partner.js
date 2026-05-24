const express = require('express');
const router = express.Router();
const { telegramAuthMiddleware } = require('../middleware/telegramAuth');
const {
  onboardPartner,
  syncBalances,
  setAccountMode,
  getAssets,
} = require('../controllers/partnerController');

router.use(telegramAuthMiddleware);

router.post('/onboard', onboardPartner);
router.get('/balances', syncBalances);
router.post('/account-mode', setAccountMode);
router.get('/assets', getAssets);

module.exports = router;
