/**
 * Strategy plans for session engine — steps, token cost, martingale multiplier.
 * No profitability guarantees; risk labels only.
 */

const MAX_STEP_MULTIPLIER = 1000;
const MAX_TRADE_AMOUNT = 10000;
const MIN_TRADE_AMOUNT = 0.01;
const MAX_LOOP_STEPS = 10;

const STRATEGIES = {
  conservative: {
    id: 'conservative',
    risk: 'low',
    tokenCost: 5,
    multiplier: 1.5,
    maxSteps: 3,
    baseAmount: 1,
    targetProfit: 5,
    steps: [
      { step: 1, amountMultiplier: 1 },
      { step: 2, amountMultiplier: 1.5 },
      { step: 3, amountMultiplier: 2.25 },
    ],
  },
  balanced: {
    id: 'balanced',
    risk: 'medium',
    tokenCost: 10,
    multiplier: 2,
    maxSteps: 4,
    baseAmount: 2,
    targetProfit: 12,
    steps: [
      { step: 1, amountMultiplier: 1 },
      { step: 2, amountMultiplier: 2 },
      { step: 3, amountMultiplier: 4 },
      { step: 4, amountMultiplier: 8 },
    ],
  },
  aggressive: {
    id: 'aggressive',
    risk: 'high',
    tokenCost: 20,
    multiplier: 2.5,
    maxSteps: 5,
    baseAmount: 5,
    targetProfit: 25,
    steps: [
      { step: 1, amountMultiplier: 1 },
      { step: 2, amountMultiplier: 2.5 },
      { step: 3, amountMultiplier: 6.25 },
      { step: 4, amountMultiplier: 15.625 },
      { step: 5, amountMultiplier: 39.0625 },
    ],
  },
};

function validateStrategyDefinition(strategy) {
  if (!strategy?.steps?.length) {
    throw new Error(`Strategy ${strategy?.id} has no steps`);
  }
  if (strategy.maxSteps > strategy.steps.length) {
    throw new Error(`Strategy ${strategy.id}: maxSteps exceeds defined steps`);
  }
  if (strategy.maxSteps > MAX_LOOP_STEPS) {
    throw new Error(`Strategy ${strategy.id}: maxSteps exceeds safety cap`);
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

function getStrategy(strategyId) {
  return STRATEGIES[strategyId] || null;
}

function listStrategies() {
  return Object.values(STRATEGIES).map((s) => ({
    id: s.id,
    risk: s.risk,
    tokenCost: s.tokenCost,
    multiplier: s.multiplier,
    maxSteps: s.maxSteps,
    baseAmount: s.baseAmount,
    targetProfit: s.targetProfit,
    stepCount: s.steps.length,
  }));
}

/**
 * Safe trade amount for a martingale step (clamped).
 */
function computeStepAmount(strategy, stepIndex) {
  const stepDef = strategy.steps[stepIndex];
  if (!stepDef) return null;
  const mult = Math.min(Math.max(Number(stepDef.amountMultiplier) || 1, 0.1), MAX_STEP_MULTIPLIER);
  const raw = strategy.baseAmount * mult;
  const amount = Math.min(Math.max(raw, MIN_TRADE_AMOUNT), MAX_TRADE_AMOUNT);
  return parseFloat(amount.toFixed(2));
}

function shouldStopSession(sessionProfit, targetProfit, stepIndex, maxSteps) {
  if (sessionProfit >= targetProfit) return { stop: true, reason: 'target_profit' };
  if (stepIndex >= maxSteps) return { stop: true, reason: 'max_steps' };
  return { stop: false };
}

module.exports = {
  STRATEGIES,
  getStrategy,
  listStrategies,
  computeStepAmount,
  shouldStopSession,
  MAX_LOOP_STEPS,
};
