const express = require('express');
const { telegramAuthMiddleware } = require('../middleware/telegramAuth');
const { getWallet, getTransactions } = require('../controllers/walletController');

const router = express.Router();
router.use(telegramAuthMiddleware);
router.get('/', getWallet);
router.get('/transactions', getTransactions);

module.exports = router;
