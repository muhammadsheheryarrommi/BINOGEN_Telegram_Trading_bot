const mongoose = require('mongoose');

const referralRewardSchema = new mongoose.Schema(
  {
    referrerTelegramId: { type: String, required: true, index: true },
    referredTelegramId: { type: String, required: true, index: true },
    referralId: { type: mongoose.Schema.Types.ObjectId, ref: 'Referral', required: true },
    tokens: { type: Number, required: true, default: 80 },
    status: { type: String, enum: ['pending', 'processing', 'granted', 'failed'], default: 'pending' },
    grantedAt: { type: Date, default: null },
    error: { type: String, default: null },
  },
  { timestamps: true }
);

referralRewardSchema.index({ referralId: 1 }, { unique: true });

module.exports = mongoose.model('ReferralReward', referralRewardSchema);
