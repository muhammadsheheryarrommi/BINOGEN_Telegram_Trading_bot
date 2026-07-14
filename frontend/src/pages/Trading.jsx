import React, { useEffect, useMemo, useRef, useState } from 'react';
import SessionStatusCard from '../components/session/SessionStatusCard';
import ProfitCard from '../components/session/ProfitCard';
import SessionProgressCard from '../components/session/SessionProgressCard';
import TradeHistoryCard from '../components/session/TradeHistoryCard';
import TradingFlowWizard from '../components/trading/TradingFlowWizard';
import DemoCalibrationCard from '../components/trading/DemoCalibrationCard';
import { useTrading, STRATEGY_LABELS } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';
import { validateSessionTokens } from '../services/api';
import { t } from '../i18n';
import { openAffiliateRegistration, ensureAffiliateConfig } from '../utils/affiliateUrl';
import { clearDismissedSession, isSessionVisible } from '../utils/sessionUi';
import styles from './Trading.module.css';

const Trading = () => {
  const { hasTelegram } = useAuth();
  const {
    assets: apiAssets,
    assetsError,
    strategies: apiStrategies,
    activeSession,
    displayBalance,
    accountMode,
    partnerLinked,
    startSession,
    toggleAccountMode,
    mockMode,
    loading: tradingLoading,
    sessionBusy,
    sessionStarting,
    modeSwitching,
    onboarding,
    dismissSessionView,
    runOnboard,
    onboardError,
    refreshAssets,
  } = useTrading();
  const { user } = useAuth();

  const [practiceMode, setPracticeMode] = useState(true);
  const [strategyToast, setStrategyToast] = useState(null);
  const [validationByStrategy, setValidationByStrategy] = useState({});
  const [hasAffiliateFunding, setHasAffiliateFunding] = useState(false);
  const [showDemoCalibration, setShowDemoCalibration] = useState(false);
  const [linking, setLinking] = useState(false);
  const toastTimerRef = useRef(null);
  const prevSessionRef = useRef(null);

  useEffect(() => {
    ensureAffiliateConfig().then((url) => setHasAffiliateFunding(Boolean(url)));
  }, []);

  const isDemo = hasTelegram ? accountMode === 'demo' : practiceMode;

  const strategyList = useMemo(() => {
    const list =
      apiStrategies?.length > 0
        ? apiStrategies
        : [
            { id: 'starter', risk: 'low', tokenCost: 5, tradesPerSession: 1, maxMartingalePerTrade: 2 },
            { id: 'explorer', risk: 'low', tokenCost: 8, tradesPerSession: 2, maxMartingalePerTrade: 3 },
            { id: 'balance', risk: 'medium', tokenCost: 15, tradesPerSession: 3, maxMartingalePerTrade: 4 },
            { id: 'elite', risk: 'medium', tokenCost: 24, tradesPerSession: 4, maxMartingalePerTrade: 5 },
            { id: 'titan', risk: 'high', tokenCost: 80, tradesPerSession: 10, maxMartingalePerTrade: 7 },
          ];
    return list.map((s) => {
      const labels = STRATEGY_LABELS[s.id] || {};
      return {
        id: s.id,
        name: labels.nameKey ? t(labels.nameKey) : s.name || s.id,
        description: labels.descKey ? t(labels.descKey) : '',
        risk: labels.risk || s.risk,
        tokenCost: s.tokenCost,
        tradesPerSession: s.tradesPerSession,
        maxMartingalePerTrade: s.maxMartingalePerTrade ?? s.martingaleSteps,
      };
    });
  }, [apiStrategies]);

  useEffect(() => {
    const prev = prevSessionRef.current;
    if (
      prev &&
      prev.state !== 'completed' &&
      activeSession?.state === 'completed' &&
      activeSession?.accountMode === 'demo'
    ) {
      setShowDemoCalibration(true);
    }
    prevSessionRef.current = activeSession;
  }, [activeSession]);

  const showStrategyToast = (msg) => {
    setStrategyToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setStrategyToast(null), 3200);
  };

  const handleModeSwitch = async (demo) => {
    setPracticeMode(demo);
    if (!hasTelegram) return;
    try {
      await toggleAccountMode(demo ? 'demo' : 'real');
    } catch (err) {
      showStrategyToast(err?.response?.data?.error || err.message || t('partnerLinkFailed'));
    }
  };

  const handleRetryPartnerLink = async () => {
    if (linking) return;
    setLinking(true);
    try {
      const res = await runOnboard();
      if (res?.user?.partnerLinked) {
        showStrategyToast(t('partnerLinkSuccess'));
      } else {
        showStrategyToast(onboardError || t('partnerLinkFailed'));
      }
    } catch (err) {
      showStrategyToast(err?.response?.data?.error || err.message || t('partnerLinkFailed'));
    } finally {
      setLinking(false);
    }
  };

  const handleStartSession = async ({ strategy, assetId, assetPair, investmentAmount, accountMode: mode }) => {
    if (!hasTelegram) {
      showStrategyToast(t('openInTelegram'));
      return;
    }
    if (!partnerLinked) {
      showStrategyToast(t('partnerOnboardingRequired'));
      return;
    }
    if (sessionBusy) {
      showStrategyToast(t('sessionAlreadyActive'));
      return;
    }
    try {
      const validation = await validateSessionTokens(strategy.id);
      setValidationByStrategy((prev) => ({ ...prev, [strategy.id]: validation.validation }));
      if (!validation.validation?.sufficient) {
        showStrategyToast(t('insufficientTokens'));
        return;
      }
      await startSession({
        strategyId: strategy.id,
        assetId: String(assetId),
        assetPair,
        investmentAmount,
        accountMode: mode,
      });
      clearDismissedSession();
      setShowDemoCalibration(false);
      showStrategyToast(
        t('sessionStartedDeduction', {
          cost: validation.strategy?.tokenCost ?? strategy.tokenCost,
          balance: validation.validation?.balanceAfter ?? 0,
        })
      );
    } catch (err) {
      showStrategyToast(err?.response?.data?.error || err.message);
    }
  };

  useEffect(() => {
    if (!hasTelegram || strategyList.length === 0) return;
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(
        strategyList.map(async (strategy) => {
          try {
            const res = await validateSessionTokens(strategy.id);
            return [strategy.id, res.validation];
          } catch {
            return [strategy.id, null];
          }
        })
      );
      if (cancelled) return;
      setValidationByStrategy(Object.fromEntries(entries.filter(([, v]) => v)));
    })();
    return () => {
      cancelled = true;
    };
  }, [hasTelegram, strategyList, user?.tokenBalance]);

  if (tradingLoading && hasTelegram) {
    return (
      <div className={styles.container}>
        <p className={styles.loadingState} role="status">
          {onboarding ? t('loadingPartner') : t('loadingApp')}
        </p>
      </div>
    );
  }

  const sessionActive = isSessionVisible(activeSession);
  const sessionCompleted = activeSession?.state === 'completed';

  return (
    <div className={styles.container}>
      {mockMode && (
        <p className={styles.mockBanner} role="status">
          {t('mockModeBanner')}
        </p>
      )}

      {sessionActive && (
        <div className={styles.sessionDashboard} aria-live="polite">
          <SessionStatusCard session={activeSession} />
          <ProfitCard session={activeSession} />
          <SessionProgressCard
            session={activeSession}
            onStartNew={sessionCompleted ? dismissSessionView : null}
          />
          <TradeHistoryCard session={activeSession} />
        </div>
      )}

      {showDemoCalibration && sessionCompleted && activeSession?.accountMode === 'demo' && (
        <DemoCalibrationCard
          onSwitchReal={
            hasAffiliateFunding
              ? () => {
                  openAffiliateRegistration();
                  setShowDemoCalibration(false);
                }
              : null
          }
          onDismiss={() => setShowDemoCalibration(false)}
        />
      )}

      {!sessionActive && !sessionBusy && (
        <TradingFlowWizard
          assets={apiAssets}
          strategies={strategyList}
          isDemo={isDemo}
          displayBalance={displayBalance}
          tokenBalance={user?.tokenBalance}
          validationByStrategy={validationByStrategy}
          sessionBusy={sessionBusy}
          sessionStarting={sessionStarting}
          modeSwitching={modeSwitching}
          onModeSwitch={handleModeSwitch}
          onStartSession={handleStartSession}
          partnerLinked={partnerLinked}
          linking={linking || onboarding}
          onRetryLink={handleRetryPartnerLink}
          onRefreshAssets={refreshAssets}
          assetsError={assetsError}
          disabled={!hasTelegram}
        />
      )}

      {strategyToast && <div className={styles.floatingToast}>{strategyToast}</div>}
    </div>
  );
};

export default Trading;
