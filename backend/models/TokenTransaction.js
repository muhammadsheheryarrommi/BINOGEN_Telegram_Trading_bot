const mongoose = require('mongoose');

const TX_TYPES = [
  'session_deduction',
  'session_refund',
  'referral_reward',
  'deposit_reward',
  'manual_adjustment',
];

const tokenTransactionSchema = new mongoose.Schema(
  {
    telegramId: { type: String, required: true, index: true },
    type: { type: String, enum: TX_TYPES, required: true },
    amount: { type: Number, required: true },
    balanceBefore: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    reason: { type: String, default: '' },
    referenceId: { type: String, default: null, index: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

tokenTransactionSchema.index({ telegramId: 1, createdAt: -1 });
tokenTransactionSchema.index({ type: 1, createdAt: -1 });

module.exports = mongoose.model('TokenTransaction', tokenTransactionSchema);
module.exports.TX_TYPES = TX_TYPES;
