const mongoose = require('mongoose');

const REFERRAL_STATUS = ['pending', 'qualified', 'rewarding', 'rewarded', 'rejected'];

const referralSchema = new mongoose.Schema(
  {
    referrerTelegramId: { type: String, required: true, index: true },
    referredTelegramId: { type: String, required: true, unique: true, index: true },
    referralCode: { type: String, required: true, index: true },
    status: { type: String, enum: REFERRAL_STATUS, default: 'pending' },
    qualifiedAt: { type: Date, default: null },
    rewardedAt: { type: Date, default: null },
    rewardTokens: { type: Number, default: 80 },
    qualificationMeta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

referralSchema.index({ referrerTelegramId: 1, createdAt: -1 });
referralSchema.index({ status: 1 });

module.exports = mongoose.model('Referral', referralSchema);
module.exports.REFERRAL_STATUS = REFERRAL_STATUS;
