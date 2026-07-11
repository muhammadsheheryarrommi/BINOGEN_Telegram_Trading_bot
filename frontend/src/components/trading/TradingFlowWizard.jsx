import React, { useMemo, useState } from 'react';
import Card from '../Card';
import StrategyCard from '../StrategyCard';
import { t } from '../../i18n';
import styles from './TradingFlowWizard.module.css';

export const QUICK_INVESTMENT_AMOUNTS = [1, 1.5, 2, 2.5, 5, 10];

const STEPS = ['intro', 'account', 'asset', 'amount', 'plan'];

const TradingFlowWizard = ({
  assets,
  strategies,
  isDemo,
  displayBalance,
  tokenBalance,
  validationByStrategy,
  sessionBusy,
  sessionStarting,
  modeSwitching,
  onModeSwitch,
  onStartSession,
  partnerLinked = true,
  linking = false,
  onRetryLink,
  disabled,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedAssetId, setSelectedAssetId] = useState(null);
  const [selectedAmount, setSelectedAmount] = useState(QUICK_INVESTMENT_AMOUNTS[0]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const needsPartnerLink = !partnerLinked;

  const assetList = useMemo(() => {
    if (assets?.length) {
      return assets.map((a) => {
        const raw = a.payout ?? a.max_payout ?? a.payoutPercent ?? null;
        const payout = raw != null && Number.isFinite(Number(raw)) ? Math.round(Number(raw)) : null;
        return {
          id: String(a.id),
          pair: a.pair || a.symbol || a.name || String(a.id),
          payout,
        };
      });
    }
    return [
      { id: '6', pair: 'EUR/USD', payout: 89 },
      { id: '1', pair: 'GBP/USD', payout: 88 },
      { id: '2', pair: 'USD/JPY', payout: 87 },
      { id: '3', pair: 'EUR/USD OTC', payout: 91 },
    ];
  }, [assets]);

  const resolvedAssetId = selectedAssetId || assetList[0]?.id;
  const resolvedPlanId = selectedPlanId || strategies[0]?.id;
  const selectedPlan = strategies.find((s) => s.id === resolvedPlanId);
  const selectedValidation = resolvedPlanId ? validationByStrategy[resolvedPlanId] : null;

  const step = STEPS[stepIndex];
  const canBack = stepIndex > 0 && step !== 'intro';

  const goNext = () => setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  const goBack = () => setStepIndex((i) => Math.max(i - 1, 0));

  const handleLaunch = () => {
    if (!selectedPlan || disabled || needsPartnerLink || sessionBusy || sessionStarting) return;
    const asset = assetList.find((a) => a.id === resolvedAssetId) || assetList[0];
    onStartSession({
      strategy: selectedPlan,
      assetId: asset.id,
      assetPair: asset.pair,
      investmentAmount: selectedAmount,
      accountMode: isDemo ? 'demo' : 'real',
    });
  };

  return (
    <section className={styles.wrap} aria-label={t('tradingFlowTitle')}>
      <div className={styles.stepHeader}>
        {step !== 'intro' && (
          <div className={styles.progressDots}>
            {STEPS.slice(1).map((s, i) => (
              <span
                key={s}
                className={`${styles.dot} ${i + 1 <= stepIndex ? styles.dotDone : ''} ${i + 1 === stepIndex ? styles.dotActive : ''}`}
              />
            ))}
          </div>
        )}
        <h2 className={styles.flowTitle}>
          {step === 'intro' && t('tradingFlowTitle')}
          {step === 'account' && t('tradingFlowAccount')}
          {step === 'asset' && t('tradingFlowAsset')}
          {step === 'amount' && t('tradingFlowAmount')}
          {step === 'plan' && t('tradingFlowPlan')}
        </h2>
      </div>

      {needsPartnerLink && (
        <Card className={styles.linkWarn}>
          <p className={styles.linkWarnTitle}>{t('partnerLinkRequiredTitle')}</p>
          <p className={styles.linkWarnText}>{t('partnerLinkRequiredBody')}</p>
          {onRetryLink && (
            <button
              type="button"
              className={styles.retryBtn}
              onClick={onRetryLink}
              disabled={linking}
            >
              {linking ? t('loadingPartner') : t('partnerLinkRetry')}
            </button>
          )}
        </Card>
      )}

      {step === 'intro' && (
        <Card className={styles.introCard}>
          <p className={styles.introLead}>{t('tradingFlowIntro')}</p>
          <p className={styles.balancePreview}>
            {isDemo ? t('practiceBalanceLabel') : t('realAccount')}:{' '}
            <strong>
              $
              {Number(displayBalance).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </strong>
          </p>
          <button type="button" className={styles.primaryBtn} onClick={goNext} disabled={disabled}>
            {t('tradingFlowStart')}
          </button>
        </Card>
      )}

      {step === 'account' && (
        <Card className={styles.stepCard}>
          <p className={styles.stepHint}>{t('tradingFlowAccountHint')}</p>
          <div className={styles.modeTabs}>
            <button
              type="button"
              className={`${styles.modeTab} ${isDemo ? styles.modeActive : ''}`}
              onClick={() => onModeSwitch(true)}
              disabled={modeSwitching || sessionBusy}
            >
              {t('practiceModeLabel')}
            </button>
            <button
              type="button"
              className={`${styles.modeTab} ${!isDemo ? styles.modeActive : ''}`}
              onClick={() => onModeSwitch(false)}
              disabled={modeSwitching || sessionBusy}
            >
              {t('realAccount')}
            </button>
          </div>
          <div className={styles.navRow}>
            {canBack && (
              <button type="button" className={styles.backBtn} onClick={goBack}>
                {t('back')}
              </button>
            )}
            <button type="button" className={styles.primaryBtn} onClick={goNext}>
              {t('continue')}
            </button>
          </div>
        </Card>
      )}

      {step === 'asset' && (
        <Card className={styles.stepCard}>
          <p className={styles.stepHint}>{t('tradingFlowAssetHint')}</p>
          <div className={styles.assetGrid}>
            {assetList.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`${styles.assetBtn} ${resolvedAssetId === a.id ? styles.assetSelected : ''}`}
                onClick={() => setSelectedAssetId(a.id)}
              >
                <span className={styles.assetPair}>{a.pair}</span>
                <span className={styles.assetPayout}>
                  {a.payout != null ? `${a.payout}%` : '—'}
                </span>
              </button>
            ))}
          </div>
          <div className={styles.navRow}>
            <button type="button" className={styles.backBtn} onClick={goBack}>
              {t('back')}
            </button>
            <button type="button" className={styles.primaryBtn} onClick={goNext}>
              {t('continue')}
            </button>
          </div>
        </Card>
      )}

      {step === 'amount' && (
        <Card className={styles.stepCard}>
          <p className={styles.stepHint}>{t('tradingFlowAmountHint')}</p>
          <div className={styles.amountGrid}>
            {QUICK_INVESTMENT_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                className={`${styles.amountBtn} ${selectedAmount === amt ? styles.amountSelected : ''}`}
                onClick={() => setSelectedAmount(amt)}
              >
                ${amt}
              </button>
            ))}
          </div>
          <div className={styles.navRow}>
            <button type="button" className={styles.backBtn} onClick={goBack}>
              {t('back')}
            </button>
            <button type="button" className={styles.primaryBtn} onClick={goNext}>
              {t('continue')}
            </button>
          </div>
        </Card>
      )}

      {step === 'plan' && (
        <div className={styles.planStep}>
          <p className={styles.stepHint}>{t('tradingFlowPlanHint')}</p>
          {selectedValidation && (
            <Card className={styles.validationCard}>
              <p className={styles.validationTitle}>{t('sessionValidationTitle')}</p>
              <p className={styles.validationRow}>
                {t('sessionValidationRequired')}:{' '}
                <strong>{selectedValidation.required ?? selectedValidation.requiredAmount}</strong>
              </p>
              <p className={styles.validationRow}>
                {t('sessionValidationCurrent')}: <strong>{selectedValidation.tokenBalance}</strong>
              </p>
            </Card>
          )}
          {strategies.map((s) => (
            <StrategyCard
              key={s.id}
              planId={s.id}
              name={s.name}
              description={s.description}
              risk={s.risk}
              tokenCost={s.tokenCost}
              tradesPerSession={s.tradesPerSession}
              maxMartingalePerTrade={s.maxMartingalePerTrade}
              tokenBalance={tokenBalance}
              selected={resolvedPlanId === s.id}
              onSelect={() => setSelectedPlanId(s.id)}
              showStart={false}
            />
          ))}
          <div className={styles.navRow}>
            <button type="button" className={styles.backBtn} onClick={goBack}>
              {t('back')}
            </button>
            <button
              type="button"
              className={styles.launchBtn}
              onClick={handleLaunch}
              disabled={
                disabled ||
                needsPartnerLink ||
                sessionBusy ||
                sessionStarting ||
                !selectedPlan ||
                (tokenBalance != null && tokenBalance < (selectedPlan?.tokenCost ?? 0))
              }
            >
              {sessionStarting
                ? t('sessionInProgress')
                : needsPartnerLink
                  ? t('partnerLinkRequiredTitle')
                  : t('tradingFlowLaunch')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default TradingFlowWizard;
