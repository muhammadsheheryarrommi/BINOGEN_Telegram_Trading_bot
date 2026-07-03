const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    telegramId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    username: {
      type: String,
      default: null,
    },
    firstName: {
      type: String,
      required: true,
    },
    lastName: {
      type: String,
      default: null,
    },
    photoUrl: {
      type: String,
      default: null,
    },
    tokenBalance: {
      type: Number,
      default: 100,
      min: 0,
    },
    lifetimeTokensEarned: { type: Number, default: 100, min: 0 },
    lifetimeTokensSpent: { type: Number, default: 0, min: 0 },
    referralTokensEarned: { type: Number, default: 0, min: 0 },
    depositTokensEarned: { type: Number, default: 0, min: 0 },
    referralCode: { type: String, unique: true, sparse: true, index: true },
    referredBy: { type: String, default: null, index: true },
    referralCount: { type: Number, default: 0, min: 0 },
    referralRewardsEarned: { type: Number, default: 0, min: 0 },
    lastActiveAt: { type: Date, default: Date.now },
    lastTradeAt: { type: Date, default: null },
    welcomeSentAt: { type: Date, default: null },
    language: {
      type: String,
      default: 'en',
    },
    // Phase 3 — Partner API linkage
    partnerUserId: {
      type: String,
      default: null,
    },
    partnerLinked: {
      type: Boolean,
      default: false,
    },
    partnerRegisteredAt: {
      type: Date,
      default: null,
    },
    onboardingCompletedAt: {
      type: Date,
      default: null,
    },
    partnerAccessToken: {
      type: String,
      default: null,
      select: false,
    },
    partnerRefreshToken: {
      type: String,
      default: null,
      select: false,
    },
    partnerTokenExpiresAt: {
      type: Date,
      default: null,
    },
    partnerRealLogin: {
      type: String,
      default: null,
    },
    accountMode: {
      type: String,
      enum: ['demo', 'real'],
      default: 'demo',
    },
    demoBalance: {
      type: Number,
      default: 10000,
    },
    realBalance: {
      type: Number,
      default: 0,
    },
    lastBalanceSyncAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('User', userSchema);
