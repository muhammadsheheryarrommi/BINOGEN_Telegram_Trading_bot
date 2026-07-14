/**
 * Trading session lifecycle engine — Phase 4 multi-trade + martingale per trade.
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
const walletService = require('./walletService');
const automationService = require('./automationService');
const rewardProcessingEngine = require('./rewardProcessingEngine');
const wsHub = require('./wsHub');
const logger = require('../utils/logger');

const TERMINAL_STATES = ['completed', 'idle'];
const ACTIVE_STATES = [
  'starting',
  'preparing',
  'analyzing',
  'signal_generated',
  'executing',
  'waiting_result',
  'win',
  'loss',
  'martingale',
];

const runningByUser = new Map();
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
    currentTradeRound: doc.currentTradeRound,
    tradesPerSession: doc.tradesPerSession,
    maxMartingalePerTrade: doc.maxMartingalePerTrade,
    maxSteps: doc.maxSteps,
    currentDirection: doc.currentDirection ?? null,
    currentAmount: doc.currentAmount ?? null,
    currentMartingaleLevel: doc.currentMartingaleLevel ?? 0,
    investmentAmount: doc.investmentAmount ?? null,
    phaseEndsAt: doc.phaseEndsAt ?? null,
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

function friendlySessionError(err) {
  const msg = String(err?.message || 'Session failed');
  const lower = msg.toLowerCase();
  const code = err?.code;
  if (
    code === 'INSUFFICIENT_BALANCE' ||
    lower.includes('insufficient') ||
    lower.includes('not enough') ||
    (lower.includes('balance') && lower.includes('fail'))
  ) {
    return 'Trade failed: insufficient live balance. Switch to Demo or fund your live account, then try again.';
  }
  if (code === 'WS_AUTH' || code === 'WS_TOKEN_EXPIRED' || lower.includes('token expired') || lower.includes('invalid token')) {
    return 'Trading session expired. Use Retry Link, then start a new session.';
  }
  if (code === 'TRADE_FAIL' || lower.includes('trade open failed')) {
    return msg.length < 120 ? msg : 'Trade open failed. Check your live balance and try again.';
  }
  return msg;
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

    logger.info('session', 'Loop started', {
      sessionId,
      telegramId,
      strategyId: strategy.id,
      tradesPerSession: strategy.tradesPerSession,
    });

    await automationService.send('session_started', telegramId, {
      plan: strategy.name || strategy.id,
      sessionId,
    });

    session = await updateSession(session, { state: 'preparing' });
    await delay(400);
    session = await updateSession(session, {
      state: 'analyzing',
      phaseEndsAt: new Date(Date.now() + config.session.analyzeDelayMs),
    });
    await delay(config.session.analyzeDelayMs);

    const effectiveStrategy = session.investmentAmount
      ? { ...strategy, baseAmount: session.investmentAmount }
      : strategy;

    let sessionProfit = session.sessionProfit || 0;
    let tradeRound = 0;
    let globalStep = 0;

    while (tradeRound < strategy.tradesPerSession && globalStep < MAX_LOOP_STEPS) {
      const stopBefore = shouldStopSession(
        sessionProfit,
        strategy.targetProfit,
        tradeRound,
        strategy.tradesPerSession
      );
      if (stopBefore.stop && tradeRound > 0) break;

      let martingaleStep = 0;
      let roundWon = false;

      while (martingaleStep <= strategy.maxMartingalePerTrade && globalStep < MAX_LOOP_STEPS) {
        globalStep += 1;
        const amount = computeStepAmount(effectiveStrategy, martingaleStep);
        if (amount == null) break;

        const direction = pickDirection();

        session = await updateSession(session, {
          state: 'signal_generated',
          currentStep: globalStep,
          currentTradeRound: tradeRound + 1,
          currentDirection: direction,
          currentAmount: amount,
          currentMartingaleLevel: martingaleStep,
          phaseEndsAt: new Date(Date.now() + 400),
        });

        await delay(400);
        session = await updateSession(session, {
          state: 'executing',
          currentDirection: direction,
          currentAmount: amount,
          currentMartingaleLevel: martingaleStep,
          phaseEndsAt: new Date(Date.now() + 60 * 1000),
        });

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
          logger.error('session', 'Trade execution failed', { sessionId, err: tradeErr.message });
          throw tradeErr;
        }

        if (!tradeResult?.result) {
          throw new Error('Invalid trade response from partner API');
        }

        session.trades.push({
          step: globalStep,
          tradeRound: tradeRound + 1,
          martingaleStep: martingaleStep + 1,
          direction,
          amount,
          assetId: session.assetId,
          assetPair: session.assetPair,
          result: tradeResult.result,
          profit: tradeResult.profit ?? 0,
          externalTradeId: tradeResult.tradeId,
          executedAt: new Date(),
        });

        session = await updateSession(session, {
          state: 'waiting_result',
          trades: session.trades,
          phaseEndsAt: new Date(Date.now() + config.session.mockTradeDelayMs),
        });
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
          roundWon = true;
          break;
        }

        session.summary.losses = (session.summary.losses || 0) + 1;
        session = await updateSession(session, {
          state: 'loss',
          sessionProfit,
          summary: session.summary,
          trades: session.trades,
        });

        martingaleStep += 1;
        if (martingaleStep <= strategy.maxMartingalePerTrade) {
          // Live martingale progress is shown in the Mini App via session_update (no Telegram spam).
          session = await updateSession(session, {
            state: 'martingale',
            currentMartingaleLevel: martingaleStep,
          });
          await delay(600);
        }
      }

      tradeRound += 1;

      const stopAfter = shouldStopSession(
        sessionProfit,
        strategy.targetProfit,
        tradeRound,
        strategy.tradesPerSession
      );
      if (stopAfter.stop || roundWon) {
        if (stopAfter.reason === 'target_profit') break;
      }
    }

    session.summary.netProfit = sessionProfit;
    session = await completeSession(session, {
      sessionProfit,
      summary: session.summary,
    });

    await User.findOneAndUpdate(
      { telegramId },
      { lastTradeAt: new Date(), lastActiveAt: new Date() }
    );

    logger.info('session', 'Loop completed', {
      sessionId,
      telegramId,
      netProfit: sessionProfit,
      trades: session.summary?.totalTrades,
    });

    // Telegram: session lifecycle only — per-trade / duplicate summary updates stay in Mini App WS.
    await automationService.send('session_completed', telegramId, {
      summary: session.summary,
      sessionId,
    });

    await rewardProcessingEngine.onSessionCompleted(telegramId);
    await syncBalance(user);
  } catch (err) {
    logger.error('session', 'Loop error', { sessionId, telegramId, err: err.message, code: err.code });
    const session = await TradingSession.findById(sessionId);
    if (session && !TERMINAL_STATES.includes(session.state)) {
      session.summary = session.summary || { totalTrades: 0, wins: 0, losses: 0, netProfit: 0 };
      const hadNoTrades = !(session.trades && session.trades.length);
      const friendly = friendlySessionError(err);
      await completeSession(session, {
        sessionProfit: session.sessionProfit,
        summary: session.summary,
        error: friendly,
      });
      // Refund tokens if the first trade never opened (user paid for nothing).
      if (hadNoTrades && Number(session.tokenCost) > 0) {
        try {
          await walletService.creditTokens(telegramId, Number(session.tokenCost), {
            type: 'session_refund',
            reason: `Refund: session failed before first trade (${session._id})`,
            referenceId: String(session._id),
            metadata: { sessionId: String(session._id), originalError: err.message },
          });
        } catch (refundErr) {
          logger.error('session', 'Token refund failed', {
            sessionId,
            telegramId,
            err: refundErr.message,
          });
        }
      }
      const failedUser = await User.findOne({ telegramId });
      if (failedUser) {
        await automationService.send('session_error', telegramId, { message: friendly });
      }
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

  runningByUser.clear();
  runningBySession.clear();
  return stale.length;
}

async function validateSessionStart(telegramId, strategyId) {
  const strategy = getStrategy(strategyId);
  if (!strategy) {
    const err = new Error('Unknown strategy');
    err.code = 'INVALID_STRATEGY';
    throw err;
  }
  const validation = await walletService.validateSessionTokens(telegramId, strategy.tokenCost);
  return { strategy, validation };
}

async function startSession(telegramId, { strategyId, assetId, assetPair, accountMode, investmentAmount }) {
  if (runningByUser.has(telegramId)) {
    const err = new Error('A session is already in progress');
    err.code = 'SESSION_ALREADY_ACTIVE';
    throw err;
  }

  const active = await TradingSession.findOne({
    telegramId,
    state: { $in: ACTIVE_STATES },
  });
  if (active) {
    const err = new Error('A session is already in progress');
    err.code = 'SESSION_ALREADY_ACTIVE';
    throw err;
  }

  const user = await User.findOne({ telegramId }).select(
    '+partnerAccessToken +partnerRefreshToken +partnerRealLogin'
  );
  if (!user) throw new Error('User not found');
  if (!user.partnerLinked) {
    throw new Error('Complete partner onboarding before starting a session');
  }

  const { strategy, validation } = await validateSessionStart(telegramId, strategyId);
  if (!validation.sufficient) {
    const err = new Error('Insufficient tokens');
    err.code = 'INSUFFICIENT_TOKENS';
    err.details = validation;
    throw err;
  }

  const mode = accountMode || user.accountMode || 'demo';
  const tradeAmount =
    investmentAmount != null && Number.isFinite(Number(investmentAmount)) && Number(investmentAmount) > 0
      ? Number(investmentAmount)
      : strategy.baseAmount;

  // Block live sessions when the Pocket balance cannot cover the first trade.
  if (mode === 'real') {
    try {
      if (user.partnerAccessToken) {
        const bal = await partnerApi.fetchBalances(user.partnerUserId, 'real', user);
        if (bal.realLogin) user.partnerRealLogin = bal.realLogin;
        user.realBalance = bal.realBalance ?? bal.balance ?? user.realBalance;
        await user.save();
      }
    } catch (balErr) {
      logger.warn('session', 'Preflight balance sync failed', { telegramId, err: balErr.message });
    }
    const liveBal = Number(user.realBalance) || 0;
    if (liveBal < tradeAmount) {
      const err = new Error(
        `Insufficient live balance ($${liveBal.toFixed(2)}). Need at least $${Number(tradeAmount).toFixed(2)}, or switch to Demo.`
      );
      err.code = 'INSUFFICIENT_BALANCE';
      throw err;
    }
  }

  const baseSession = {
    telegramId,
    strategyId: strategy.id,
    state: 'starting',
    accountMode: mode,
    assetId,
    assetPair: assetPair || assetId,
    currentStep: 0,
    currentTradeRound: 0,
    tradesPerSession: strategy.tradesPerSession,
    maxMartingalePerTrade: strategy.maxMartingalePerTrade,
    maxSteps: strategy.tradesPerSession * (strategy.maxMartingalePerTrade + 1),
    targetProfit: strategy.targetProfit,
    tokenCost: strategy.tokenCost,
    investmentAmount:
      investmentAmount != null && Number.isFinite(Number(investmentAmount)) && Number(investmentAmount) > 0
        ? Number(investmentAmount)
        : null,
    trades: [],
    summary: { totalTrades: 0, wins: 0, losses: 0, netProfit: 0 },
  };

  let session;
  try {
    session = await TradingSession.create(baseSession);
  } catch (err) {
    if (err?.code === 11000) {
      const sessionBusyErr = new Error('A session is already in progress');
      sessionBusyErr.code = 'SESSION_ALREADY_ACTIVE';
      throw sessionBusyErr;
    }
    throw err;
  }

  const sessionId = session._id.toString();
  runningByUser.set(telegramId, sessionId);

  try {
    await walletService.deductTokens(telegramId, strategy.tokenCost, {
      reason: `Session start: ${strategy.name || strategy.id}`,
      referenceId: sessionId,
      metadata: { strategyId: strategy.id },
    });
    session = await updateSession(session, { state: 'preparing' });
  } catch (err) {
    releaseLocks(telegramId, sessionId);
    await TradingSession.findByIdAndDelete(sessionId).catch(() => null);
    throw err;
  }

  logger.info('session', 'Session created', { sessionId, telegramId, strategyId: strategy.id });

  wsHub.broadcastSession(telegramId, serializeSession(session.toObject()));

  setImmediate(() => runSessionLoop(sessionId, telegramId));

  return serializeSession(session.toObject());
}

async function getActiveSession(telegramId) {
  let session = await TradingSession.findOne({
    telegramId,
    state: { $in: ACTIVE_STATES },
  }).sort({ createdAt: -1 });

  if (!session) {
    const recentCutoff = new Date(Date.now() - 30 * 60 * 1000);
    session = await TradingSession.findOne({
      telegramId,
      state: 'completed',
      completedAt: { $gte: recentCutoff },
    }).sort({ completedAt: -1 });
  }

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
  validateSessionStart,
  getActiveSession,
  getSessionHistory,
  serializeSession,
  runSessionLoop,
  recoverStaleSessions,
  ACTIVE_STATES,
  TERMINAL_STATES,
};
