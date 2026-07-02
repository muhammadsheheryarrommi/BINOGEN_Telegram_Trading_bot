const mongoose = require('mongoose');

const DEPOSIT_STATUS = ['pending', 'processing', 'approved', 'rejected'];

const depositRewardSchema = new mongoose.Schema(
  {
    telegramId: { type: String, required: true, index: true },
    depositUsd: { type: Number, required: true, min: 0.01 },
    tokensAwarded: { type: Number, required: true, min: 0 },
    status: { type: String, enum: DEPOSIT_STATUS, default: 'pending' },
    source: { type: String, enum: ['manual', 'admin', 'api_adapter'], default: 'manual' },
    externalReference: { type: String, default: null },
    approvedBy: { type: String, default: null },
    approvedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

depositRewardSchema.index({ telegramId: 1, createdAt: -1 });
depositRewardSchema.index({ status: 1 });

module.exports = mongoose.model('DepositReward', depositRewardSchema);
module.exports.DEPOSIT_STATUS = DEPOSIT_STATUS;
