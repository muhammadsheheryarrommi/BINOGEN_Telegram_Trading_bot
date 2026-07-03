import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim() || '/api';

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

function telegramHeaders() {
  const initData = window.Telegram?.WebApp?.initData || '';
  return { 'x-telegram-init-data': initData };
}

export const loginWithTelegram = async (initData) => {
  const response = await api.post('/auth/telegram', { initData });
  return response.data;
};

export const getUserProfile = async () => {
  const response = await api.get('/user/profile', { headers: telegramHeaders() });
  return response.data;
};

export const completeOnboarding = async () => {
  const response = await api.post('/user/onboarding-complete', {}, { headers: telegramHeaders() });
  return response.data;
};

export const partnerOnboard = async () => {
  const response = await api.post('/partner/onboard', {}, { headers: telegramHeaders() });
  return response.data;
};

export const syncBalances = async (mode) => {
  const response = await api.get('/partner/balances', {
    headers: telegramHeaders(),
    params: mode ? { mode } : {},
  });
  return response.data;
};

export const setAccountMode = async (mode) => {
  const response = await api.post('/partner/account-mode', { mode }, { headers: telegramHeaders() });
  return response.data;
};

export const fetchPartnerAssets = async () => {
  const response = await api.get('/partner/assets', { headers: telegramHeaders() });
  return response.data;
};

export const fetchStrategies = async () => {
  const response = await api.get('/session/strategies');
  return response.data;
};

export const startTradingSession = async (payload) => {
  const response = await api.post('/session/start', payload, { headers: telegramHeaders() });
  return response.data;
};

export const getActiveSession = async () => {
  const response = await api.get('/session/active', { headers: telegramHeaders() });
  return response.data;
};

export const getSessionHistory = async (limit = 10) => {
  const response = await api.get('/session/history', {
    headers: telegramHeaders(),
    params: { limit },
  });
  return response.data;
};

export const executeManualTrade = async (payload) => {
  const response = await api.post('/trading/execute', payload, { headers: telegramHeaders() });
  return response.data;
};

export const getTradingStatus = async () => {
  const response = await api.get('/trading/status');
  return response.data;
};

export const getWallet = async () => {
  const response = await api.get('/wallet', { headers: telegramHeaders() });
  return response.data;
};

export const getWalletTransactions = async (limit = 20) => {
  const response = await api.get('/wallet/transactions', {
    headers: telegramHeaders(),
    params: { limit },
  });
  return response.data;
};

export const getReferrals = async () => {
  const response = await api.get('/referrals', { headers: telegramHeaders() });
  return response.data;
};

export const validateReferralCode = async (referralCode) => {
  const response = await api.post('/referrals/validate', { referralCode }, { headers: telegramHeaders() });
  return response.data;
};

export const getDashboardSummary = async () => {
  const response = await api.get('/dashboard/summary', { headers: telegramHeaders() });
  return response.data;
};

export const validateSessionTokens = async (strategyId) => {
  const response = await api.get('/session/validate', {
    headers: telegramHeaders(),
    params: { strategyId },
  });
  return response.data;
};

export const requestDepositReward = async (depositUsd, notes = '') => {
  const response = await api.post(
    '/rewards/deposits/request',
    { depositUsd, notes },
    { headers: telegramHeaders() }
  );
  return response.data;
};

export const getDepositRewards = async () => {
  const response = await api.get('/rewards/deposits', { headers: telegramHeaders() });
  return response.data;
};

export default api;
