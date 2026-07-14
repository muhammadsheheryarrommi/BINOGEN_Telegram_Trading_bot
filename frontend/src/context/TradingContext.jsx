import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  fetchPartnerAssets,
  fetchStrategies,
  getActiveSession,
  getTradingStatus,
  partnerOnboard,
  setAccountMode,
  startTradingSession,
  syncBalances,
} from '../services/api';
import { createTradingSocket } from '../services/ws';
import { dismissSession } from '../utils/sessionUi';

const TradingContext = createContext(null);

export const STRATEGY_LABELS = {
  starter: { nameKey: 'planStarter', descKey: 'planStarterDesc', risk: 'low' },
  explorer: { nameKey: 'planExplorer', descKey: 'planExplorerDesc', risk: 'low' },
  balance: { nameKey: 'planBalance', descKey: 'planBalanceDesc', risk: 'medium' },
  elite: { nameKey: 'planElite', descKey: 'planEliteDesc', risk: 'medium' },
  titan: { nameKey: 'planTitan', descKey: 'planTitanDesc', risk: 'high' },
  conservative: { nameKey: 'planStarter', descKey: 'planStarterDesc', risk: 'low' },
  balanced: { nameKey: 'planExplorer', descKey: 'planExplorerDesc', risk: 'low' },
  aggressive: { nameKey: 'planBalance', descKey: 'planBalanceDesc', risk: 'medium' },
};

const isSessionActive = (session) =>
  session && session.state && !['completed', 'idle'].includes(session.state);

export const TradingProvider = ({ children }) => {
  const { user, setUser, hasTelegram } = useAuth();
  const [assets, setAssets] = useState([]);
  const [assetsError, setAssetsError] = useState(null);
  const [strategies, setStrategies] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [mockMode, setMockMode] = useState(true);
  const [onboarding, setOnboarding] = useState(false);
  const [onboardError, setOnboardError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionStarting, setSessionStarting] = useState(false);
  const [modeSwitching, setModeSwitching] = useState(false);

  const refreshSession = useCallback(async () => {
    if (!hasTelegram) return;
    try {
      const res = await getActiveSession();
      setActiveSession(res.session || null);
    } catch {
      /* ignore */
    }
  }, [hasTelegram]);

  const refreshAssets = useCallback(async () => {
    if (!hasTelegram || !user?.partnerLinked) return;
    try {
      const assetsRes = await fetchPartnerAssets();
      setAssets(Array.isArray(assetsRes.assets) ? assetsRes.assets : []);
      setAssetsError(null);
    } catch (err) {
      setAssetsError(err?.response?.data?.error || err.message || 'Failed to load assets');
      /* keep previous list on transient failure */
    }
  }, [hasTelegram, user?.partnerLinked]);

  const runOnboard = useCallback(async () => {
    if (!hasTelegram) return null;
    setOnboarding(true);
    setOnboardError(null);
    let res = null;
    try {
      res = await partnerOnboard();
      if (res.user) {
        setUser((prev) => ({
          ...prev,
          partnerLinked: res.user.partnerLinked,
          accountMode: res.user.accountMode,
          demoBalance: res.user.demoBalance,
          realBalance: res.user.realBalance,
          tokenBalance: res.user.tokenBalance ?? prev?.tokenBalance,
        }));
      }
      setMockMode(Boolean(res.mockMode));
      return res;
    } catch (err) {
      setOnboardError(err?.response?.data?.error || err.message || 'Onboarding failed');
      throw err;
    } finally {
      setOnboarding(false);
    }
  }, [hasTelegram, setUser]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [stratRes, statusRes] = await Promise.all([
          fetchStrategies().catch(() => ({ strategies: [] })),
          getTradingStatus().catch(() => ({ mockMode: true })),
        ]);
        if (!mounted) return;
        setStrategies(stratRes.strategies || []);
        setMockMode(statusRes.mockMode !== false);

        // Users who have finished onboarding but are not yet partner-linked
        // (e.g. partner API was unavailable during Continue) get a silent
        // background retry so live features work once the API is healthy.
        if (hasTelegram && user && user.onboardingCompletedAt && !user.partnerLinked) {
          try {
            await runOnboard();
          } catch {
            /* stay in demo view — no user-facing error */
          }
        }

        if (hasTelegram && user?.partnerLinked) {
          await refreshAssets();
          await refreshSession();
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [hasTelegram, user?.partnerLinked, user?.telegramId, runOnboard, refreshSession, refreshAssets]);

  // Auto-refresh live asset list so unavailable / low-payout assets drop out.
  useEffect(() => {
    if (!hasTelegram || !user?.partnerLinked) return undefined;
    const id = window.setInterval(() => {
      refreshAssets();
    }, 45000);
    return () => window.clearInterval(id);
  }, [hasTelegram, user?.partnerLinked, refreshAssets]);

  useEffect(() => {
    if (!hasTelegram) return undefined;
    const socket = createTradingSocket({
      onEvent: (event, data) => {
        if (event === 'session_update') setActiveSession(data);
        if (event === 'balance_update') {
          setUser((prev) => ({
            ...prev,
            demoBalance: data.demoBalance ?? prev.demoBalance,
            realBalance: data.realBalance ?? prev.realBalance,
          }));
        }
        if (event === 'token_update') {
          setUser((prev) => ({
            ...prev,
            tokenBalance: data.tokenBalance ?? prev.tokenBalance,
            lifetimeTokensEarned: data.lifetimeTokensEarned ?? prev.lifetimeTokensEarned,
            lifetimeTokensSpent: data.lifetimeTokensSpent ?? prev.lifetimeTokensSpent,
            referralTokensEarned: data.referralTokensEarned ?? prev.referralTokensEarned,
            depositTokensEarned: data.depositTokensEarned ?? prev.depositTokensEarned,
          }));
        }
        if (event === 'reward_granted' || event === 'referral_added') {
          window.dispatchEvent(new CustomEvent('binogen:referrals-updated', { detail: { event, data } }));
        }
      },
      onError: () => {
        /* transient — socket will retry */
      },
    });
    return () => socket.close();
  }, [hasTelegram, setUser]);

  const toggleAccountMode = async (mode) => {
    if (modeSwitching) return;
    setModeSwitching(true);
    // Optimistic UI — never leave the Practice/Live tabs stuck waiting on Partner API.
    setUser((prev) => (prev ? { ...prev, accountMode: mode } : prev));
    try {
      const res = await setAccountMode(mode);
      setUser((prev) => ({
        ...prev,
        accountMode: res.accountMode || mode,
        demoBalance: res.demoBalance ?? prev?.demoBalance,
        realBalance: res.realBalance ?? prev?.realBalance,
      }));
      // Balance sync is best-effort and must not block tab switching.
      syncBalances(mode)
        .then((bal) => {
          if (!bal?.balance) return;
          setUser((prev) => {
            if (!prev) return prev;
            if (mode === 'real') {
              return { ...prev, realBalance: bal.balance.realBalance ?? bal.balance.amount ?? prev.realBalance };
            }
            return { ...prev, demoBalance: bal.balance.demoBalance ?? bal.balance.amount ?? prev.demoBalance };
          });
        })
        .catch(() => {
          /* keep optimistic mode */
        });
    } catch {
      /* keep optimistic mode so user can continue the wizard */
    } finally {
      setModeSwitching(false);
    }
  };

  const startSession = async ({ strategyId, assetId, assetPair, accountMode, investmentAmount }) => {
    if (sessionStarting || isSessionActive(activeSession)) {
      throw new Error('Session already active');
    }
    setSessionStarting(true);
    try {
      const res = await startTradingSession({
        strategyId,
        assetId,
        assetPair,
        accountMode: accountMode || user?.accountMode || 'demo',
        investmentAmount,
      });
      setActiveSession(res.session);
      return res.session;
    } finally {
      setSessionStarting(false);
    }
  };

  const displayBalance =
    user?.accountMode === 'real' ? (user?.realBalance ?? 0) : (user?.demoBalance ?? 10000);

  const sessionBusy = isSessionActive(activeSession) || sessionStarting;

  return (
    <TradingContext.Provider
      value={{
        assets,
        assetsError,
        strategies,
        activeSession,
        mockMode,
        onboarding,
        onboardError,
        loading,
        sessionStarting,
        sessionBusy,
        modeSwitching,
        displayBalance,
        accountMode: user?.accountMode || 'demo',
        partnerLinked: user?.partnerLinked ?? false,
        hasTelegram,
        startSession,
        refreshSession,
        refreshAssets,
        toggleAccountMode,
        runOnboard,
        dismissSessionView: () => {
          if (activeSession?.id) dismissSession(activeSession.id);
          setActiveSession(null);
        },
      }}
    >
      {children}
    </TradingContext.Provider>
  );
};

export const useTrading = () => useContext(TradingContext);
