const mongoose = require('mongoose');

const tokenWalletSchema = new mongoose.Schema(
  {
    telegramId: { type: String, required: true, unique: true, index: true },
    tokenBalance: { type: Number, default: 100, min: 0 },
    lifetimeTokensEarned: { type: Number, default: 0, min: 0 },
    lifetimeTokensSpent: { type: Number, default: 0, min: 0 },
    referralTokensEarned: { type: Number, default: 0, min: 0 },
    depositTokensEarned: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TokenWallet', tokenWalletSchema);
