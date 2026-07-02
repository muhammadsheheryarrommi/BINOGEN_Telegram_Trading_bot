/**
 * Phase 4 strategy plans — trades per session, martingale per trade, token costs.
 */

const MAX_STEP_MULTIPLIER = 1000;
const MAX_TRADE_AMOUNT = 10000;
const MIN_TRADE_AMOUNT = 0.01;
const MAX_LOOP_STEPS = 50;

const LEGACY_ALIASES = {
  conservative: 'starter',
  balanced: 'explorer',
  aggressive: 'balance',
};

function buildMartingaleSteps(maxMartingale, multiplier) {
  const steps = [];
  for (let i = 0; i <= maxMartingale; i += 1) {
    steps.push({ step: i + 1, amountMultiplier: Math.pow(multiplier, i) });
  }
  return steps;
}

const STRATEGIES = {
  starter: {
    id: 'starter',
    name: 'Starter',
    risk: 'low',
    tokenCost: 5,
    tradesPerSession: 1,
    maxMartingalePerTrade: 2,
    multiplier: 1.5,
    baseAmount: 1,
    targetProfit: 5,
    steps: buildMartingaleSteps(2, 1.5),
  },
  explorer: {
    id: 'explorer',
    name: 'Explorer',
    risk: 'low',
    tokenCost: 8,
    tradesPerSession: 2,
    maxMartingalePerTrade: 3,
    multiplier: 1.75,
    baseAmount: 1,
    targetProfit: 10,
    steps: buildMartingaleSteps(3, 1.75),
  },
  balance: {
    id: 'balance',
    name: 'Balance',
    risk: 'medium',
    tokenCost: 15,
    tradesPerSession: 3,
    maxMartingalePerTrade: 4,
    multiplier: 2,
    baseAmount: 2,
    targetProfit: 20,
    steps: buildMartingaleSteps(4, 2),
  },
  elite: {
    id: 'elite',
    name: 'Elite',
    risk: 'medium',
    tokenCost: 24,
    tradesPerSession: 4,
    maxMartingalePerTrade: 5,
    multiplier: 2,
    baseAmount: 3,
    targetProfit: 35,
    steps: buildMartingaleSteps(5, 2),
  },
  titan: {
    id: 'titan',
    name: 'Titan',
    risk: 'high',
    tokenCost: 80,
    tradesPerSession: 10,
    maxMartingalePerTrade: 7,
    multiplier: 2.5,
    baseAmount: 5,
    targetProfit: 100,
    steps: buildMartingaleSteps(7, 2.5),
  },
};

function validateStrategyDefinition(strategy) {
  if (!strategy?.steps?.length) {
    throw new Error(`Strategy ${strategy?.id} has no steps`);
  }
  const maxStepsPerTrade = strategy.maxMartingalePerTrade + 1;
  if (strategy.steps.length < maxStepsPerTrade) {
    throw new Error(`Strategy ${strategy.id}: steps shorter than martingale depth`);
  }
  for (const step of strategy.steps) {
    if (!Number.isFinite(step.amountMultiplier) || step.amountMultiplier <= 0) {
      throw new Error(`Strategy ${strategy.id}: invalid multiplier on step ${step.step}`);
    }
    if (step.amountMultiplier > MAX_STEP_MULTIPLIER) {
      throw new Error(`Strategy ${strategy.id}: multiplier too large on step ${step.step}`);
    }
  }
}

Object.values(STRATEGIES).forEach(validateStrategyDefinition);

function resolveStrategyId(strategyId) {
  if (!strategyId) return null;
  const id = String(strategyId).toLowerCase();
  return LEGACY_ALIASES[id] || id;
}

function getStrategy(strategyId) {
  const id = resolveStrategyId(strategyId);
  return STRATEGIES[id] || null;
}

function listStrategies() {
  return Object.values(STRATEGIES).map((s) => ({
    id: s.id,
    name: s.name,
    risk: s.risk,
    tokenCost: s.tokenCost,
    tradesPerSession: s.tradesPerSession,
    maxMartingalePerTrade: s.maxMartingalePerTrade,
    multiplier: s.multiplier,
    baseAmount: s.baseAmount,
    targetProfit: s.targetProfit,
    martingaleSteps: s.maxMartingalePerTrade,
    maxStepsPerTrade: s.maxMartingalePerTrade + 1,
  }));
}

function computeStepAmount(strategy, stepIndex) {
  const stepDef = strategy.steps[stepIndex];
  if (!stepDef) return null;
  const mult = Math.min(Math.max(Number(stepDef.amountMultiplier) || 1, 0.1), MAX_STEP_MULTIPLIER);
  const raw = strategy.baseAmount * mult;
  const amount = Math.min(Math.max(raw, MIN_TRADE_AMOUNT), MAX_TRADE_AMOUNT);
  return parseFloat(amount.toFixed(2));
}

function shouldStopSession(sessionProfit, targetProfit, tradeRound, tradesPerSession) {
  if (sessionProfit >= targetProfit) return { stop: true, reason: 'target_profit' };
  if (tradeRound >= tradesPerSession) return { stop: true, reason: 'max_trades' };
  return { stop: false };
}

module.exports = {
  STRATEGIES,
  LEGACY_ALIASES,
  getStrategy,
  listStrategies,
  computeStepAmount,
  shouldStopSession,
  MAX_LOOP_STEPS,
};
