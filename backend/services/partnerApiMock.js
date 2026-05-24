/**
 * Safe mock responses for Partner API when credentials are not configured.
 */

const MOCK_ASSETS = [
  { id: 'eurusd', pair: 'EUR/USD', payout: 92, otc: false, category: 'forex' },
  { id: 'gbpusd', pair: 'GBP/USD', payout: 88, otc: false, category: 'forex' },
  { id: 'usdjpy', pair: 'USD/JPY', payout: 88, otc: false, category: 'forex' },
  { id: 'audcad_otc', pair: 'AUD/CAD OTC', payout: 92, otc: true, category: 'otc' },
  { id: 'eurusd_otc', pair: 'EUR/USD OTC', payout: 91, otc: true, category: 'otc' },
];

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function mockPartnerId(telegramId) {
  return `mock_${telegramId}`;
}

async function authenticate() {
  await delay(200);
  return { success: true, token: 'mock_partner_token', expiresIn: 3600 };
}

async function registerUser({ telegramId, email, refId }) {
  await delay(300);
  return {
    success: true,
    userId: mockPartnerId(telegramId),
    email: email || `tg_${telegramId}@binogen.local`,
    referralApplied: Boolean(refId),
  };
}

async function loginUser({ telegramId }) {
  await delay(250);
  return {
    success: true,
    userId: mockPartnerId(telegramId),
    sessionToken: `mock_session_${telegramId}`,
  };
}

async function fetchBalances(userId, mode = 'demo') {
  await delay(150);
  return {
    success: true,
    mode,
    balance: mode === 'real' ? 0 : 10000 + Math.floor(Math.random() * 500),
    currency: 'USD',
    userId,
  };
}

async function fetchAssets() {
  await delay(100);
  return { success: true, assets: MOCK_ASSETS };
}

async function executeTrade({ userId, assetId, direction, amount, durationSec, mode }) {
  await delay(800);
  const asset = MOCK_ASSETS.find((a) => a.id === assetId) || MOCK_ASSETS[0];
  const payoutPct = asset.payout / 100;
  const win = Math.random() > 0.45;
  const profit = win ? amount * payoutPct : -amount;
  return {
    success: true,
    tradeId: `mock_trade_${Date.now()}`,
    userId,
    assetId: asset.id,
    assetPair: asset.pair,
    direction,
    amount,
    mode: mode || 'demo',
    result: win ? 'win' : 'loss',
    profit: parseFloat(profit.toFixed(2)),
    executedAt: new Date().toISOString(),
  };
}

module.exports = {
  MOCK_ASSETS,
  authenticate,
  registerUser,
  loginUser,
  fetchBalances,
  fetchAssets,
  executeTrade,
};
