/**
 * Trading session lifecycle engine with martingale progression.
 */

const TradingSession = require('../models/TradingSession');
const User = require('../models/User');
const {
  getStrategy,
  computeStepAmount,
  shouldStopSession,
  MAX_LOOP_STEPS,
} = require('../config/strategies');
const { config } = require('../config/env');
const partnerApi = require('./partnerApiService');
const telegramNotify = require('./telegramNotify');
const wsHub = require('./wsHub');
const logger = require('../utils/logger');

const TERMINAL_STATES = ['completed', 'idle'];
const ACTIVE_STATES = [
  'preparing',
  'analyzing',
  'signal_generated',
  'executing',
  'waiting_result',
  'win',
  'loss',
  'martingale',
];

/** In-memory locks: telegramId -> sessionId */
const runningByUser = new Map();
/** sessionId -> true while loop runs */
const runningBySession = new Map();

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function serializeSession(doc) {
  return {
    id: doc._id?.toString(),
    telegramId: doc.telegramId,
    strategyId: doc.strategyId,
    state: doc.state,
    accountMode: doc.accountMode,
    assetId: doc.assetId,
    assetPair: doc.assetPair,
    currentStep: doc.currentStep,
    maxSteps: doc.maxSteps,
    sessionProfit: doc.sessionProfit,
    targetProfit: doc.targetProfit,
    tokenCost: doc.tokenCost,
    trades: doc.trades || [],
    summary: doc.summary || {},
    error: doc.error,
    completedAt: doc.completedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function updateSession(session, patch) {
  const fresh = await TradingSession.findById(session._id);
  if (!fresh || TERMINAL_STATES.includes(fresh.state)) {
    return fresh || session;
  }
  Object.assign(fresh, patch);
  await fresh.save();
  const plain = fresh.toObject();
  wsHub.broadcastSession(fresh.telegramId, serializeSession(plain));
  return fresh;
}

async function completeSession(session, { sessionProfit, summary, error = null }) {
  const patch = {
    state: 'completed',
    sessionProfit: sessionProfit ?? session.sessionProfit,
    summary: summary ?? session.summary,
    completedAt: new Date(),
  };
  if (error) patch.error = error;
  if (patch.summary) patch.summary.netProfit = patch.sessionProfit;
  return updateSession(session, patch);
}

async function deductTokens(user, amount) {
  const fresh = await User.findOne({ telegramId: user.telegramId });
  if (!fresh || fresh.tokenBalance < amount) {
    throw new Error('Insufficient tokens for this strategy');
  }
  fresh.tokenBalance -= amount;
  await fresh.save();
  return fresh;
}

async function syncBalance(user) {
  if (!user.partnerUserId) return user;
  try {
    const bal = await partnerApi.fetchBalances(user.partnerUserId, user.accountMode, user);
    if (bal.realLogin) user.partnerRealLogin = bal.realLogin;
    if (user.accountMode === 'real') {
      user.realBalance = bal.balance ?? user.realBalance;
    } else {
      user.demoBalance = bal.balance ?? user.demoBalance;
    }
    user.lastBalanceSyncAt = new Date();
    await user.save();
    wsHub.broadcastBalance(user.telegramId, {
      mode: user.accountMode,
      demoBalance: user.demoBalance,
      realBalance: user.realBalance,
    });
  } catch (err) {
    logger.warn('session', 'Balance sync failed', { telegramId: user.telegramId, err: err.message });
  }
  return user;
}

function pickDirection() {
  return Math.random() > 0.5 ? 'call' : 'put';
}

function releaseLocks(telegramId, sessionId) {
  if (runningByUser.get(telegramId) === sessionId) runningByUser.delete(telegramId);
  runningBySession.delete(sessionId);
}

async function runSessionLoop(sessionId, telegramId) {
  if (runningBySession.get(sessionId)) {
    logger.warn('session', 'Duplicate loop prevented', { sessionId, telegramId });
    return;
  }
  runningBySession.set(sessionId, true);

  try {
    let session = await TradingSession.findById(sessionId);
    if (!session || TERMINAL_STATES.includes(session.state)) return;

    const user = await User.findOne({ telegramId }).select(
      '+partnerAccessToken +partnerRefreshToken +partnerRealLogin'
    );
    if (!user) throw new Error('User not found');

    const strategy = getStrategy(session.strategyId);
    if (!strategy) throw new Error('Invalid strategy');

    const maxSteps = Math.min(strategy.maxSteps, strategy.steps.length, MAX_LOOP_STEPS);

    logger.info('session', 'Loop started', {
      sessionId,
      telegramId,
      strategyId: strategy.id,
      maxSteps,
    });

    await telegramNotify.notify(user, 'session_started', {
      strategyId: strategy.id,
      strategyName: strategy.id,
    });

    session = await updateSession(session, { state: 'preparing' });
    await delay(400);

    session = await updateSession(session, { state: 'analyzing' });
    await telegramNotify.notify(user, 'analysis_started');
    await delay(config.session.analyzeDelayMs);

    let stepIndex = 0;
    let sessionProfit = session.sessionProfit || 0;
    let loopGuard = 0;

    while (loopGuard < MAX_LOOP_STEPS) {
      loopGuard += 1;

      const stopCheck = shouldStopSession(sessionProfit, strategy.targetProfit, stepIndex, maxSteps);
      if (stopCheck.stop && stepIndex > 0) break;
      if (stepIndex >= maxSteps) break;

      const amount = computeStepAmount(strategy, stepIndex);
      if (amount == null) {
        logger.error('session', 'Invalid step amount', { sessionId, stepIndex });
        break;
      }

      const direction = pickDirection();

      session = await updateSession(session, {
        state: 'signal_generated',
        currentStep: stepIndex + 1,
      });

      await telegramNotify.notify(user, 'signal_generated', {
        pair: session.assetPair,
        direction,
      });

      await delay(500);
      session = await updateSession(session, { state: 'executing' });

      let tradeResult;
      try {
        tradeResult = await partnerApi.executeTrade({
          user,
          userId: user.partnerUserId,
          assetId: session.assetId,
          assetSymbol: session.assetPair || session.assetId,
          direction,
          amount,
          durationSec: 60,
          mode: session.accountMode,
        });
      } catch (tradeErr) {
        logger.error('session', 'Trade execution failed', {
          sessionId,
          err: tradeErr.message,
        });
        throw tradeErr;
      }

      if (!tradeResult?.result) {
        throw new Error('Invalid trade response from partner API');
      }

      session.trades.push({
        step: stepIndex + 1,
        direction,
        amount,
        assetId: session.assetId,
        assetPair: session.assetPair,
        result: tradeResult.result,
        profit: tradeResult.profit ?? 0,
        externalTradeId: tradeResult.tradeId,
        executedAt: new Date(),
      });

      await telegramNotify.notify(user, 'trade_executed', {
        pair: session.assetPair,
        amount,
      });

      session = await updateSession(session, { state: 'waiting_result', trades: session.trades });
      await delay(config.session.mockTradeDelayMs);

      const won = tradeResult.result === 'win';
      sessionProfit += Number(tradeResult.profit) || 0;

      session.summary.totalTrades = (session.summary.totalTrades || 0) + 1;

      if (won) {
        session.summary.wins = (session.summary.wins || 0) + 1;
        session = await updateSession(session, {
          state: 'win',
          sessionProfit,
          summary: session.summary,
          trades: session.trades,
        });
        await telegramNotify.notify(user, 'win', { profit: tradeResult.profit });
        break;
      }

      session.summary.losses = (session.summary.losses || 0) + 1;
      session = await updateSession(session, {
        state: 'loss',
        sessionProfit,
        summary: session.summary,
        trades: session.trades,
      });
      await telegramNotify.notify(user, 'loss', { amount: tradeResult.profit });

      stepIndex += 1;

      const afterLoss = shouldStopSession(sessionProfit, strategy.targetProfit, stepIndex, maxSteps);
      if (afterLoss.stop) break;

      if (stepIndex < maxSteps) {
        session = await updateSession(session, { state: 'martingale' });
        await telegramNotify.notify(user, 'martingale', {
          step: stepIndex + 1,
          maxSteps,
        });
        await delay(600);
      }
    }

    session.summary.netProfit = sessionProfit;
    session = await completeSession(session, {
      sessionProfit,
      summary: session.summary,
    });

    logger.info('session', 'Loop completed', {
      sessionId,
      telegramId,
      netProfit: sessionProfit,
      trades: session.summary?.totalTrades,
    });

    await telegramNotify.notify(user, 'session_completed', { summary: session.summary });
    await syncBalance(user);
  } catch (err) {
    logger.error('session', 'Loop error', { sessionId, telegramId, err: err.message });
    const session = await TradingSession.findById(sessionId);
    if (session && !TERMINAL_STATES.includes(session.state)) {
      session.summary = session.summary || { totalTrades: 0, wins: 0, losses: 0, netProfit: 0 };
      await completeSession(session, {
        sessionProfit: session.sessionProfit,
        summary: session.summary,
        error: err.message,
      });
    }
  } finally {
    releaseLocks(telegramId, sessionId);
  }
}

async function recoverStaleSessions() {
  const cutoff = new Date(Date.now() - config.session.staleRecoveryMinutes * 60 * 1000);
  const stale = await TradingSession.find({
    state: { $in: ACTIVE_STATES },
    updatedAt: { $lt: cutoff },
  });

  for (const s of stale) {
    logger.warn('session', 'Recovering stale session', {
      sessionId: s._id.toString(),
      telegramId: s.telegramId,
      state: s.state,
    });
    s.summary = s.summary || { totalTrades: 0, wins: 0, losses: 0, netProfit: 0 };
    await completeSession(s, {
      sessionProfit: s.sessionProfit,
      summary: s.summary,
      error: 'Session interrupted (server restart or timeout).',
    });
    releaseLocks(s.telegramId, s._id.toString());
  }

  // Clear in-memory locks on startup
  runningByUser.clear();
  runningBySession.clear();

  return stale.length;
}

async function startSession(telegramId, { strategyId, assetId, assetPair, accountMode }) {
  if (runningByUser.has(telegramId)) {
    const err = new Error('A session is already in progress');
    err.code = 'SESSION_BUSY';
    throw err;
  }

  const active = await TradingSession.findOne({
    telegramId,
    state: { $in: ACTIVE_STATES },
  });
  if (active) {
    const err = new Error('A session is already in progress');
    err.code = 'SESSION_BUSY';
    throw err;
  }

  const user = await User.findOne({ telegramId });
  if (!user) throw new Error('User not found');
  if (!user.partnerLinked) {
    throw new Error('Complete partner onboarding before starting a session');
  }

  const strategy = getStrategy(strategyId);
  if (!strategy) throw new Error('Unknown strategy');

  if (user.tokenBalance < strategy.tokenCost) {
    throw new Error('Insufficient tokens');
  }

  await deductTokens(user, strategy.tokenCost);

  const session = await TradingSession.create({
    telegramId,
    strategyId: strategy.id,
    state: 'preparing',
    accountMode: accountMode || user.accountMode || 'demo',
    assetId,
    assetPair: assetPair || assetId,
    currentStep: 0,
    maxSteps: Math.min(strategy.maxSteps, MAX_LOOP_STEPS),
    targetProfit: strategy.targetProfit,
    tokenCost: strategy.tokenCost,
    trades: [],
    summary: { totalTrades: 0, wins: 0, losses: 0, netProfit: 0 },
  });

  const sessionId = session._id.toString();
  runningByUser.set(telegramId, sessionId);

  logger.info('session', 'Session created', { sessionId, telegramId, strategyId: strategy.id });

  wsHub.broadcastSession(telegramId, serializeSession(session.toObject()));

  setImmediate(() => runSessionLoop(sessionId, telegramId));

  return serializeSession(session.toObject());
}

async function getActiveSession(telegramId) {
  const session = await TradingSession.findOne({
    telegramId,
    state: { $in: ACTIVE_STATES },
  }).sort({ createdAt: -1 });
  if (!session) return null;
  return serializeSession(session.toObject());
}

async function getSessionHistory(telegramId, limit = 10) {
  const sessions = await TradingSession.find({ telegramId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return sessions.map(serializeSession);
}

module.exports = {
  startSession,
  getActiveSession,
  getSessionHistory,
  serializeSession,
  runSessionLoop,
  recoverStaleSessions,
  ACTIVE_STATES,
  TERMINAL_STATES,
};
