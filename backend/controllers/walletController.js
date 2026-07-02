const walletService = require('../services/walletService');

async function getWallet(req, res, next) {
  try {
    const telegramId = String(req.telegramUser.id);
    const wallet = await walletService.getWalletSummary(telegramId);
    res.json({ success: true, wallet });
  } catch (err) {
    next(err);
  }
}

async function getTransactions(req, res, next) {
  try {
    const telegramId = String(req.telegramUser.id);
    const limit = Math.min(parseInt(req.query.limit || '20', 10), 100);
    const transactions = await walletService.getTransactions(telegramId, limit);
    res.json({ success: true, transactions });
  } catch (err) {
    next(err);
  }
}

module.exports = { getWallet, getTransactions };
