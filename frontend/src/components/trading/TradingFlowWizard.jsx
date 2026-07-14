import React, { useEffect, useMemo, useState } from 'react';
import Card from '../Card';
import StrategyCard from '../StrategyCard';
import { t } from '../../i18n';
import styles from './TradingFlowWizard.module.css';

export const QUICK_INVESTMENT_AMOUNTS = [1, 1.5, 2, 2.5, 5, 10];
export const DANGEROUS_AMOUNTS = new Set([5, 10]);
export const MIN_PAYOUT_PERCENT = 80;

/** Normalize payout to 0–100 integer percent (handles 0.89 → 89). */
function normalizePayoutPercent(value) {
  if (value == null || value === '') return null;
  const cleaned = String(value).replace(/%/g, '').trim();
  let n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  if (n > 0 && n <= 1) n *= 100;
  if (n > 100) return null;
  return Math.round(n);
}

function resolvePayout(asset) {
  const candidates = [asset?.payout, asset?.max_payout, asset?.maxPayout, asset?.payoutPercent];
  let best = null;
  for (const c of candidates) {
    const n = normalizePayoutPercent(c);
    if (n != null && (best == null || n > best)) best = n;
  }
  return best;
}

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
  onRefreshAssets,
  assetsError = null,
  disabled,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedAssetId, setSelectedAssetId] = useState(null);
  const [selectedAmount, setSelectedAmount] = useState(QUICK_INVESTMENT_AMOUNTS[0]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const needsPartnerLink = !partnerLinked;

  const assetList = useMemo(() => {
    if (!assets?.length) return [];
    return assets
      .map((a) => {
        const payout = resolvePayout(a);
        return {
          id: String(a.id),
          pair: a.pair || a.symbol || a.name || String(a.id),
          payout,
        };
      })
      .filter((a) => a.payout != null && a.payout >= MIN_PAYOUT_PERCENT)
      .sort((a, b) => (b.payout || 0) - (a.payout || 0));
  }, [assets]);

  // Drop selection if the asset left the live list; auto-pick first when empty.
  useEffect(() => {
    if (!assetList.length) {
      if (selectedAssetId) setSelectedAssetId(null);
      return;
    }
    if (!selectedAssetId || !assetList.some((a) => a.id === selectedAssetId)) {
      setSelectedAssetId(assetList[0].id);
    }
  }, [assetList, selectedAssetId]);

  const resolvedAssetId = selectedAssetId || assetList[0]?.id;
  const resolvedPlanId = selectedPlanId || strategies[0]?.id;
  const selectedPlan = strategies.find((s) => s.id === resolvedPlanId);
  const selectedValidation = resolvedPlanId ? validationByStrategy[resolvedPlanId] : null;
  const isDangerousAmount = DANGEROUS_AMOUNTS.has(selectedAmount);

  const step = STEPS[stepIndex];
  const canBack = stepIndex > 0 && step !== 'intro';

  // Prefer an affordable plan so Start Session can enable when tokens allow.
  useEffect(() => {
    if (step !== 'plan' || !strategies?.length) return;
    const current = strategies.find((s) => s.id === selectedPlanId);
    const currentOk =
      current && (tokenBalance == null || tokenBalance >= (current.tokenCost ?? 0));
    if (currentOk) return;
    const affordable = strategies.find(
      (s) => tokenBalance == null || tokenBalance >= (s.tokenCost ?? 0)
    );
    if (affordable) setSelectedPlanId(affordable.id);
  }, [step, strategies, tokenBalance, selectedPlanId]);

  const goNext = () => setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  const goBack = () => setStepIndex((i) => Math.max(i - 1, 0));

  const handleLaunch = () => {
    if (!selectedPlan || disabled || needsPartnerLink || sessionBusy || sessionStarting) return;
    const asset = assetList.find((a) => a.id === resolvedAssetId);
    if (!asset) return;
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
              onClick={() => onModeSwitch?.(true)}
              disabled={modeSwitching}
            >
              {t('practiceModeLabel')}
            </button>
            <button
              type="button"
              className={`${styles.modeTab} ${!isDemo ? styles.modeActive : ''}`}
              onClick={() => onModeSwitch?.(false)}
              disabled={modeSwitching}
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
          <div className={styles.assetHeader}>
            <p className={styles.stepHint}>{t('tradingFlowAssetHint', { min: MIN_PAYOUT_PERCENT })}</p>
            {onRefreshAssets && (
              <button
                type="button"
                className={styles.refreshBtn}
                onClick={onRefreshAssets}
                disabled={needsPartnerLink}
              >
                {t('tradingFlowRefreshAssets')}
              </button>
            )}
          </div>
          {assetList.length === 0 ? (
            <p className={styles.emptyAssets}>
              {needsPartnerLink
                ? t('tradingFlowAssetsNeedLink')
                : assetsError
                  ? t('tradingFlowAssetsLoadError')
                  : t('tradingFlowNoAssets')}
            </p>
          ) : (
            <div className={styles.assetGrid}>
              {assetList.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`${styles.assetBtn} ${resolvedAssetId === a.id ? styles.assetSelected : ''}`}
                  onClick={() => setSelectedAssetId(a.id)}
                >
                  <span className={styles.assetPair}>{a.pair}</span>
                  <span className={styles.assetPayout}>{a.payout}%</span>
                </button>
              ))}
            </div>
          )}
          <div className={styles.navRow}>
            <button type="button" className={styles.backBtn} onClick={goBack}>
              {t('back')}
            </button>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={goNext}
              disabled={assetList.length === 0}
            >
              {t('continue')}
            </button>
          </div>
        </Card>
      )}

      {step === 'amount' && (
        <Card className={styles.stepCard}>
          <p className={styles.stepHint}>{t('tradingFlowAmountHint')}</p>
          <div className={styles.amountGrid}>
            {QUICK_INVESTMENT_AMOUNTS.map((amt) => {
              const dangerous = DANGEROUS_AMOUNTS.has(amt);
              return (
                <button
                  key={amt}
                  type="button"
                  className={`${styles.amountBtn} ${selectedAmount === amt ? styles.amountSelected : ''} ${dangerous ? styles.amountDanger : ''}`}
                  onClick={() => setSelectedAmount(amt)}
                >
                  <span className={styles.amountValue}>${amt}</span>
                  {dangerous && <span className={styles.dangerTag}>{t('amountDangerLabel')}</span>}
                </button>
              );
            })}
          </div>
          {isDangerousAmount && (
            <p className={styles.dangerHint}>{t('amountDangerHint')}</p>
          )}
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
                  : tokenBalance != null && tokenBalance < (selectedPlan?.tokenCost ?? 0)
                    ? t('insufficientTokens')
                    : t('tradingFlowLaunch')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default TradingFlowWizard;
