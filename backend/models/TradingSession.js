const mongoose = require('mongoose');

const SESSION_STATES = [
  'idle',
  'preparing',
  'analyzing',
  'signal_generated',
  'executing',
  'waiting_result',
  'win',
  'loss',
  'martingale',
  'completed',
];

const tradeLegSchema = new mongoose.Schema(
  {
    step: Number,
    direction: { type: String, enum: ['call', 'put'], default: 'call' },
    amount: Number,
    assetId: String,
    assetPair: String,
    result: { type: String, enum: ['win', 'loss', 'pending', null], default: 'pending' },
    profit: { type: Number, default: 0 },
    externalTradeId: { type: String, default: null },
    executedAt: { type: Date, default: null },
  },
  { _id: false }
);

const tradingSessionSchema = new mongoose.Schema(
  {
    telegramId: { type: String, required: true, index: true },
    strategyId: { type: String, required: true },
    state: { type: String, enum: SESSION_STATES, default: 'idle' },
    accountMode: { type: String, enum: ['demo', 'real'], default: 'demo' },
    assetId: { type: String, default: null },
    assetPair: { type: String, default: null },
    currentStep: { type: Number, default: 0 },
    maxSteps: { type: Number, default: 1 },
    sessionProfit: { type: Number, default: 0 },
    targetProfit: { type: Number, default: 0 },
    tokenCost: { type: Number, default: 0 },
    trades: [tradeLegSchema],
    summary: {
      totalTrades: { type: Number, default: 0 },
      wins: { type: Number, default: 0 },
      losses: { type: Number, default: 0 },
      netProfit: { type: Number, default: 0 },
    },
    error: { type: String, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

tradingSessionSchema.index({ telegramId: 1, createdAt: -1 });
tradingSessionSchema.index({ state: 1 });
tradingSessionSchema.index({ telegramId: 1, state: 1 });
tradingSessionSchema.index({ state: 1, updatedAt: 1 });

module.exports = mongoose.model('TradingSession', tradingSessionSchema);
module.exports.SESSION_STATES = SESSION_STATES;
