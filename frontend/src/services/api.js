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

export default api;
