const sessionEngine = require('../services/sessionEngine');
const { listStrategies } = require('../config/strategies');
const partnerApi = require('../services/partnerApiService');
const { sanitizeForClient } = require('../utils/sanitizeError');
const { isDbConnected } = require('../utils/dbState');

const getStrategies = async (req, res) => {
  res.status(200).json({
    success: true,
    strategies: listStrategies(),
    mockMode: partnerApi.isMockMode(),
  });
};

const startSession = async (req, res) => {
  try {
    const telegramId = String(req.telegramUser.id);
    const { strategyId, assetId, assetPair, accountMode, investmentAmount } = req.body;

    if (!strategyId || !assetId) {
      return res.status(400).json({ success: false, error: 'strategyId and assetId are required' });
    }
    const stake =
      investmentAmount != null && Number.isFinite(Number(investmentAmount)) && Number(investmentAmount) > 0
        ? Number(investmentAmount)
        : null;
    if (!isDbConnected()) {
      return res.status(503).json({
        success: false,
        error: 'Database is not connected. Start MongoDB to run trading sessions.',
      });
    }

    const session = await sessionEngine.startSession(telegramId, {
      strategyId,
      assetId,
      assetPair: assetPair || assetId,
      accountMode,
      investmentAmount: stake,
    });

    return res.status(201).json({ success: true, session });
  } catch (err) {
    const status =
      err.code === 'SESSION_BUSY' ||
      err.code === 'SESSION_ALREADY_ACTIVE' ||
      err.code === 'INSUFFICIENT_TOKENS' ||
      err.code === 'INSUFFICIENT_BALANCE' ||
      /Insufficient|onboarding|Unknown/i.test(err.message)
        ? 400
        : 500;
    return res.status(status).json({
      success: false,
      error: sanitizeForClient(err, err.message),
      details: err.details || null,
    });
  }
};

const validateSession = async (req, res, next) => {
  try {
    const telegramId = String(req.telegramUser.id);
    const { strategyId } = req.query;
    if (!strategyId) {
      return res.status(400).json({ success: false, error: 'strategyId is required' });
    }
    const { strategy, validation } = await sessionEngine.validateSessionStart(telegramId, strategyId);
    return res.status(200).json({
      success: true,
      strategy: {
        id: strategy.id,
        name: strategy.name,
        tokenCost: strategy.tokenCost,
        tradesPerSession: strategy.tradesPerSession,
        maxMartingalePerTrade: strategy.maxMartingalePerTrade,
      },
      validation,
    });
  } catch (err) {
    next(err);
  }
};

const getActiveSession = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(200).json({ success: true, session: null, databaseConnected: false });
    }
    const telegramId = String(req.telegramUser.id);
    const session = await sessionEngine.getActiveSession(telegramId);
    return res.status(200).json({ success: true, session });
  } catch (err) {
    next(err);
  }
};

const getSessionHistory = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(200).json({ success: true, sessions: [], databaseConnected: false });
    }
    const telegramId = String(req.telegramUser.id);
    const limit = Math.min(parseInt(req.query.limit || '10', 10), 50);
    const sessions = await sessionEngine.getSessionHistory(telegramId, limit);
    return res.status(200).json({ success: true, sessions });
  } catch (err) {
    next(err);
  }
};

module.exports = { getStrategies, startSession, validateSession, getActiveSession, getSessionHistory };
