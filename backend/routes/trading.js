const express = require('express');
const router = express.Router();
const { telegramAuthMiddleware } = require('../middleware/telegramAuth');
const { executeManualTrade, getTradingStatus } = require('../controllers/tradingController');
const { requireBody } = require('../middleware/validate');

router.get('/status', getTradingStatus);

router.use(telegramAuthMiddleware);

router.post(
  '/execute',
  requireBody(['assetId', 'amount']),
  executeManualTrade
);

module.exports = router;
