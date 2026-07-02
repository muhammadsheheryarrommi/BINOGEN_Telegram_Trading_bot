import React, { useEffect, useMemo, useRef, useState } from 'react';
import Card from '../components/Card';
import TradePanel from '../components/TradePanel';
import StrategyCard from '../components/StrategyCard';
import SessionLiveFeed from '../components/SessionLiveFeed';
import SessionProgress from '../components/SessionProgress';
import { useTrading, STRATEGY_LABELS } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';
import { executeManualTrade, validateSessionTokens } from '../services/api';
import { t } from '../i18n';
import { getAffiliateRegistrationBaseUrl, openAffiliateRegistration } from '../utils/affiliateUrl';
import styles from './Trading.module.css';

const SESSION_COUNT = 12;

const RECENT_TRADES = [
  { pair: 'EUR/USD PREMIUM OTC', amount: 1.0, profit: 10.12 },
  { pair: 'EUR/USD RARE OTC', amount: 1.0, profit: 9.94 },
  { pair: 'EUR/USD RARE OTC', amount: 2.0, profit: 12.86 },
];

const F = {
  AE: '\u{1F1E6}\u{1F1EA}',
  CN: '\u{1F1E8}\u{1F1F3}',
  AU: '\u{1F1E6}\u{1F1FA}',
  CA: '\u{1F1E8}\u{1F1E6}',
  CH: '\u{1F1E8}\u{1F1ED}',
  NO: '\u{1F1F3}\u{1F1F4}',
  EU: '\u{1F1EA}\u{1F1FA}',
  US: '\u{1F1FA}\u{1F1F8}',
  GB: '\u{1F1EC}\u{1F1E7}',
  JP: '\u{1F1EF}\u{1F1F5}',
};

const ASSETS = [
  { id: 1, pair: 'AED/CNY', f1: F.AE, f2: F.CN, payout: 92, otc: true, fav: true, trend: 'up' },
  { id: 2, pair: 'AUD/CAD', f1: F.AU, f2: F.CA, payout: 92, otc: true, fav: true, trend: 'up' },
  { id: 3, pair: 'CAD/CHF', f1: F.CA, f2: F.CH, payout: 92, otc: true, fav: false, trend: 'up' },
  { id: 4, pair: 'CHF/NOK', f1: F.CH, f2: F.NO, payout: 92, otc: true, fav: false, trend: 'up' },
  { id: 5, pair: 'EUR/CHF', f1: F.EU, f2: F.CH, payout: 92, otc: false, fav: false, trend: 'up' },
  { id: 6, pair: 'EUR/USD', f1: F.EU, f2: F.US, payout: 92, otc: false, fav: false, trend: 'up' },
  { id: 7, pair: 'GBP/USD', f1: F.GB, f2: F.US, payout: 88, otc: false, fav: false, trend: 'down' },
  { id: 8, pair: 'USD/JPY', f1: F.US, f2: F.JP, payout: 88, otc: false, fav: false, trend: 'down' },
  { id: 9, pair: 'AUD/USD', f1: F.AU, f2: F.US, payout: 86, otc: false, fav: false, trend: 'down' },
];

function mapApiAsset(a, index) {
  return {
    id: a.id || String(index),
    pair: a.pair,
    payout: a.payout ?? 92,
    otc: Boolean(a.otc),
    fav: index < 2,
    trend: 'up',
    f1: F.EU,
    f2: F.US,
    category: a.category || 'forex',
  };
}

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

  const mappedAssets = useMemo(() => {
    if (apiAssets?.length) return apiAssets.map(mapApiAsset);
    return ASSETS;
  }, [apiAssets]);

  const [practiceMode, setPracticeMode] = useState(true);
  const [tradingMode, setTradingMode] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(true);
  const [selectedAsset, setSelectedAsset] = useState(ASSETS[0]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [strategyToast, setStrategyToast] = useState(null);
  const [validationByStrategy, setValidationByStrategy] = useState({});
  const [selectedStrategyId, setSelectedStrategyId] = useState(null);
  const toastTimerRef = useRef(null);
  const hasAffiliateFunding = Boolean(getAffiliateRegistrationBaseUrl());

  const sessionIsLive =
    activeSession && activeSession.state && !['completed', 'idle'].includes(activeSession.state);

  useEffect(() => {
    if (sessionIsLive) {
      setTradingMode(true);
    }
  }, [sessionIsLive, activeSession?.id]);

  const isDemo = hasTelegram ? accountMode === 'demo' : practiceMode;

  const categories = [
    { id: 'all', label: t('catForex') },
    { id: 'crypto', label: t('catCrypto') },
    { id: 'otc', label: t('catOtc') },
    { id: 'fav', label: t('catFav') },
  ];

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

  const assetSource = mappedAssets.length ? mappedAssets : ASSETS;
  const selectedValidation = selectedStrategyId ? validationByStrategy[selectedStrategyId] : null;

  const visibleAssets =
    activeCategory === 'fav'
      ? assetSource.filter((a) => a.fav)
      : activeCategory === 'otc'
        ? assetSource.filter((a) => a.otc)
        : activeCategory === 'crypto'
          ? assetSource.filter((a) => a.category === 'crypto')
          : assetSource;

  const handleModeSwitch = async (demo) => {
    if (hasTelegram) {
      await toggleAccountMode(demo ? 'demo' : 'real');
    }
    setPracticeMode(demo);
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
    const asset = selectedAsset?.id ? selectedAsset : assetSource[0];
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
      setTradingMode(true);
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

  const handleManualTrade = async ({ direction, amount, assetId }) => {
    return executeManualTrade({
      assetId: String(assetId),
      direction,
      amount,
      accountMode: isDemo ? 'demo' : 'real',
    });
  };

  const showStrategyToast = (msg) => {
    setStrategyToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setStrategyToast(null), 3200);
  };

  if (tradingLoading && hasTelegram) {
    return (
      <div className={styles.container}>
        <p className={styles.loadingState} role="status">
          {onboarding ? t('loadingPartner') : t('loadingApp')}
        </p>
      </div>
    );
  }

  if (tradingMode) {
    return (
      <div className={`${styles.container} ${styles.deskContainer}`}>
        <div className={styles.workspaceBar} role="status">
          <span className={styles.workspaceBarDot} />
          {t('practiceEnvironmentLabel')}
        </div>

        <button type="button" className={styles.backBtn} onClick={() => setTradingMode(false)}>
          {'\u2039'} {t('back')}
        </button>

        <div className={styles.catRow}>
          {categories.map((cat) => (
            <button
              type="button"
              key={cat.id}
              className={`${styles.catBtn} ${activeCategory === cat.id ? styles.catActive : ''}`}
              onClick={() => setActiveCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className={styles.assetList}>
          {visibleAssets.length === 0 ? (
            <div className={styles.emptyAssets}>{t('tradingEmptyCategory')}</div>
          ) : (
            visibleAssets.map((asset) => (
              <button
                type="button"
                key={asset.id}
                className={`${styles.assetRow} ${selectedAsset.id === asset.id ? styles.assetActive : ''}`}
                onClick={() => setSelectedAsset(asset)}
              >
                <div className={styles.assetLeft}>
                  <span className={styles.flags}>
                    {asset.f1}
                    {asset.f2}
                  </span>
                  <div>
                    <span className={styles.assetPair}>{asset.pair}</span>
                    {asset.otc && <span className={styles.otcBadge}>OTC</span>}
                  </div>
                </div>
                <div className={styles.assetRight}>
                  <span
                    className={`${styles.assetPayout} ${
                      asset.trend === 'up'
                        ? styles.payUp
                        : asset.trend === 'down'
                          ? styles.payDown
                          : styles.payFlat
                    }`}
                  >
                    {asset.trend === 'up' ? '\u25B2' : asset.trend === 'down' ? '\u25BC' : '\u2014'} {asset.payout}%
                  </span>
                </div>
              </button>
            ))
          )}
        </div>

        <SessionProgress session={activeSession} />
        <SessionLiveFeed session={activeSession} />

        <TradePanel
          asset={selectedAsset}
          onTrade={hasTelegram && partnerLinked ? handleManualTrade : undefined}
          disabled={sessionBusy}
        />

        <p className={styles.footerNote}>{t('deskFooterNote')}</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.workspaceBar} role="status">
        <span className={styles.workspaceBarDot} />
        {t('workspaceEnvTag')} — {t('indicativeFiguresLabel')}
      </div>

      <SessionProgress session={activeSession} />
      <SessionLiveFeed session={activeSession} />

      {strategyToast && <div className={styles.floatingToast}>{strategyToast}</div>}

      {mockMode && (
        <p className={styles.mockBanner} role="status">
          {t('mockModeBanner')}
        </p>
      )}

      {bannerVisible && (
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
            <p className={styles.statLabel}>
              {t('profitToday')}
            </p>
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
            <p className={styles.validationTitle}>
              {t('sessionValidationTitle')}
            </p>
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
        <div className={styles.modeTabs}>
          <button type="button" className={`${styles.modeTab} ${styles.modeActive}`}>
            {t('practiceModeLabel')}
          </button>
          <button type="button" className={styles.modeTab} disabled>
            {t('realAccount')}
          </button>
        </div>

        <div className={styles.historyHeader}>
          <span className={styles.histLabel}>{t('recentOps')}</span>
          <span className={styles.histCount}>
            {SESSION_COUNT} {t('sessionsWord')}
          </span>
        </div>

        {RECENT_TRADES.map((row, i) => (
          <div key={i} className={styles.histRow}>
            <span className={styles.tradePair}>
              {row.pair} <span className={styles.tradeAmt}>${row.amount.toFixed(2)}</span>
            </span>
            <span className={styles.tradeProfit}>+${row.profit.toFixed(2)}</span>
          </div>
        ))}

        <button type="button" className={styles.seeAll} disabled>
          {t('seeAll')}
        </button>
      </Card>

      <div className={styles.stickyFooter}>
        <button
          type="button"
          className={styles.startBtn}
          onClick={() => setTradingMode(true)}
          disabled={sessionStarting}
        >
          {sessionStarting ? t('sessionInProgress') : t('tradingDeskCta')}
        </button>
        <p className={styles.stickyHint}>{t('deskFooterNote')}</p>
      </div>
    </div>
  );
};

export default Trading;
