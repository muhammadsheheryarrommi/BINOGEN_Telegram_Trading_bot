import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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

const TradingContext = createContext(null);

export const STRATEGY_LABELS = {
  conservative: { nameKey: 'strategyNameLow', descKey: 'strategyDescLow', risk: 'low' },
  balanced: { nameKey: 'strategyNameMed', descKey: 'strategyDescMed', risk: 'medium' },
  aggressive: { nameKey: 'strategyNameHigh', descKey: 'strategyDescHigh', risk: 'high' },
};

const isSessionActive = (session) =>
  session && session.state && !['completed', 'idle'].includes(session.state);

export const TradingProvider = ({ children }) => {
  const { user, setUser, hasTelegram } = useAuth();
  const [assets, setAssets] = useState([]);
  const [strategies, setStrategies] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [mockMode, setMockMode] = useState(true);
  const [onboarding, setOnboarding] = useState(false);
  const [onboardError, setOnboardError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionStarting, setSessionStarting] = useState(false);
  const [modeSwitching, setModeSwitching] = useState(false);
  const onboardAttempted = useRef(false);

  const refreshSession = useCallback(async () => {
    if (!hasTelegram) return;
    try {
      const res = await getActiveSession();
      setActiveSession(res.session || null);
    } catch {
      /* ignore */
    }
  }, [hasTelegram]);

  const runOnboard = useCallback(async () => {
    if (!hasTelegram) return;
    setOnboarding(true);
    setOnboardError(null);
    try {
      const res = await partnerOnboard();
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
    } catch (err) {
      setOnboardError(err?.response?.data?.error || err.message || 'Onboarding failed');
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

        if (hasTelegram && user && !user.partnerLinked && !onboardAttempted.current) {
          onboardAttempted.current = true;
          await runOnboard();
        }

        if (hasTelegram) {
          try {
            const assetsRes = await fetchPartnerAssets();
            if (mounted) setAssets(assetsRes.assets || []);
          } catch {
            /* ignore */
          }
          await refreshSession();
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [hasTelegram, user?.partnerLinked, user?.telegramId, runOnboard, refreshSession]);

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
    try {
      const res = await setAccountMode(mode);
      setUser((prev) => ({
        ...prev,
        accountMode: res.accountMode,
        demoBalance: res.demoBalance,
        realBalance: res.realBalance,
      }));
      await syncBalances(mode);
    } finally {
      setModeSwitching(false);
    }
  };

  const startSession = async ({ strategyId, assetId, assetPair }) => {
    if (sessionStarting || isSessionActive(activeSession)) {
      throw new Error('Session already active');
    }
    setSessionStarting(true);
    try {
      const res = await startTradingSession({
        strategyId,
        assetId,
        assetPair,
        accountMode: user?.accountMode || 'demo',
      });
      setActiveSession(res.session);
      if (res.session?.tokenCost != null) {
        setUser((prev) => ({
          ...prev,
          tokenBalance: Math.max(0, (prev.tokenBalance ?? 0) - res.session.tokenCost),
        }));
      }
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
        toggleAccountMode,
        runOnboard,
      }}
    >
      {children}
    </TradingContext.Provider>
  );
};

export const useTrading = () => useContext(TradingContext);
