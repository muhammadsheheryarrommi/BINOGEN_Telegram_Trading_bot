import React, { useEffect, useMemo, useRef, useState } from 'react';
import Card from '../components/Card';
import StrategyCard from '../components/StrategyCard';
import SessionStatusCard from '../components/session/SessionStatusCard';
import ProfitCard from '../components/session/ProfitCard';
import SessionProgressCard from '../components/session/SessionProgressCard';
import TradeHistoryCard from '../components/session/TradeHistoryCard';
import { useTrading, STRATEGY_LABELS } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';
import { validateSessionTokens } from '../services/api';
import { t } from '../i18n';
import { openAffiliateRegistration, ensureAffiliateConfig } from '../utils/affiliateUrl';
import { isSessionVisible } from '../utils/sessionUi';
import styles from './Trading.module.css';

const SESSION_COUNT = 12;

const Trading = () => {
  const { hasTelegram } = useAuth();
  const {
    assets: apiAssets,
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
  } = useTrading();
  const { user } = useAuth();

  const [practiceMode, setPracticeMode] = useState(true);
  const [bannerVisible, setBannerVisible] = useState(true);
  const [strategyToast, setStrategyToast] = useState(null);
  const [validationByStrategy, setValidationByStrategy] = useState({});
  const [selectedStrategyId, setSelectedStrategyId] = useState(null);
  const toastTimerRef = useRef(null);
  const [hasAffiliateFunding, setHasAffiliateFunding] = useState(false);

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

  const defaultAsset = useMemo(() => {
    if (apiAssets?.length) {
      const a = apiAssets[0];
      return { id: a.id || '1', pair: a.pair || 'EUR/USD' };
    }
    return { id: '6', pair: 'EUR/USD' };
  }, [apiAssets]);

  const selectedValidation = selectedStrategyId ? validationByStrategy[selectedStrategyId] : null;

  const handleModeSwitch = async (demo) => {
    if (hasTelegram) {
      await toggleAccountMode(demo ? 'demo' : 'real');
    }
    setPracticeMode(demo);
  };

  const showStrategyToast = (msg) => {
    setStrategyToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setStrategyToast(null), 3200);
  };

  const handleStartStrategy = async (strategy) => {
    setSelectedStrategyId(strategy.id);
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
    const asset = defaultAsset;
    try {
      const validation = await validateSessionTokens(strategy.id);
      setValidationByStrategy((prev) => ({ ...prev, [strategy.id]: validation.validation }));
      if (!validation.validation?.sufficient) {
        showStrategyToast(t('insufficientTokens'));
        return;
      }
      await startSession({
        strategyId: strategy.id,
        assetId: String(asset.id),
        assetPair: asset.pair,
      });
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
      setSelectedStrategyId((prev) => prev || strategyList[0]?.id || null);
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

  return (
    <div className={styles.container}>
      <div className={styles.workspaceBar} role="status">
        <span className={styles.workspaceBarDot} />
        {t('workspaceEnvTag')} — {t('indicativeFiguresLabel')}
      </div>

      {isSessionVisible(activeSession) && (
        <div className={styles.sessionDashboard} aria-live="polite">
          <SessionStatusCard session={activeSession} />
          <ProfitCard session={activeSession} />
          <SessionProgressCard session={activeSession} />
          <TradeHistoryCard session={activeSession} />
        </div>
      )}

      {strategyToast && <div className={styles.floatingToast}>{strategyToast}</div>}

      {mockMode && (
        <p className={styles.mockBanner} role="status">
          {t('mockModeBanner')}
        </p>
      )}

      {bannerVisible && !mockMode && (
        <div className={styles.banner}>
          <div className={styles.bannerLeft}>
            <div className={styles.bannerIcon} aria-hidden>
              i
            </div>
            <div className={styles.bannerBody}>
              <p className={styles.bannerTitle}>{t('tradingBannerTitle')}</p>
              <p className={styles.bannerText}>{t('tradingBannerText')}</p>
              <button type="button" className={styles.bannerLink} onClick={() => setBannerVisible(false)}>
                {t('tradingBannerCta')}
              </button>
            </div>
          </div>
          <button type="button" className={styles.bannerClose} onClick={() => setBannerVisible(false)} aria-label={t('back')}>
            {'\u2715'}
          </button>
        </div>
      )}

      <Card className={styles.accountCard}>
        <div className={styles.modeTabs}>
          <button
            type="button"
            className={`${styles.modeTab} ${isDemo ? styles.modeActive : ''}`}
            onClick={() => handleModeSwitch(true)}
            disabled={modeSwitching || sessionBusy}
          >
            {t('practiceModeLabel')}
          </button>
          <button
            type="button"
            className={`${styles.modeTab} ${!isDemo ? styles.modeActive : ''}`}
            onClick={() => handleModeSwitch(false)}
            disabled={modeSwitching || sessionBusy}
          >
            {t('realAccount')}
          </button>
        </div>

        <p className={styles.balLabel}>{isDemo ? t('practiceBalanceLabel') : t('realAccount')}</p>
        <p className={styles.balAmount}>
          $
          {Number(displayBalance).toLocaleString('en-US', {
            minimumFractionDigits: 2,
          })}
        </p>
        <p className={styles.balSubtext}>{t('indicativeFiguresLabel')}</p>

        <div className={styles.statsRow}>
          <div className={styles.statCell}>
            <p className={styles.statLabel}>{t('profitToday')}</p>
            <p className={styles.statVal}>$0</p>
          </div>
          <div className={styles.statDivider} />
          <div className={styles.statCell}>
            <p className={styles.statLabel}>{t('operations')}</p>
            <p className={styles.statVal}>0</p>
          </div>
          <div className={styles.statDivider} />
          <div className={styles.statCell}>
            <p className={styles.statLabel}>{t('winrateShort')}</p>
            <p className={styles.statVal}>0%</p>
          </div>
        </div>

        <button
          type="button"
          className={styles.switchBtn}
          disabled={!hasAffiliateFunding}
          title={hasAffiliateFunding ? t('switchToRealHint') : t('depositComingSoon')}
          onClick={() => {
            if (hasAffiliateFunding) openAffiliateRegistration();
          }}
        >
          {t('switchToReal')}
        </button>
      </Card>

      <div className={styles.strategySection}>
        <p className={styles.sectionLabel}>{t('strategies')}</p>
        <p className={styles.sectionHint}>{t('selectStrategy')}</p>
        {selectedValidation && (
          <Card className={styles.validationCard}>
            <p className={styles.validationTitle}>{t('sessionValidationTitle')}</p>
            <p className={styles.validationRow}>
              {t('sessionValidationRequired')}: <strong>{selectedValidation.required ?? selectedValidation.requiredAmount}</strong>
            </p>
            <p className={styles.validationRow}>
              {t('sessionValidationCurrent')}: <strong>{selectedValidation.tokenBalance}</strong>
            </p>
            <p className={styles.validationRow}>
              {t('sessionValidationAfter')}: <strong>{selectedValidation.balanceAfter}</strong>
            </p>
          </Card>
        )}
        {strategyList.map((s) => (
          <StrategyCard
            key={s.id}
            name={s.name}
            description={s.description}
            risk={s.risk}
            tokenCost={s.tokenCost}
            tradesPerSession={s.tradesPerSession}
            maxMartingalePerTrade={s.maxMartingalePerTrade}
            tokenBalance={user?.tokenBalance}
            onStart={() => handleStartStrategy(s)}
            disabled={sessionBusy || sessionStarting}
          />
        ))}
      </div>

      <Card className={styles.historyCard}>
        <div className={styles.historyHeader}>
          <span className={styles.histLabel}>{t('recentOps')}</span>
          <span className={styles.histCount}>
            {SESSION_COUNT} {t('sessionsWord')}
          </span>
        </div>

        <p className={styles.emptyHistory}>{t('noRecentActivity')}</p>

        <button type="button" className={styles.seeAll} disabled>
          {t('seeAll')}
        </button>
      </Card>
    </div>
  );
};

export default Trading;
