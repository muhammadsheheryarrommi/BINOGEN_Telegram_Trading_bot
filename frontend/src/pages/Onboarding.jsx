import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTrading } from '../context/TradingContext';
import { completeOnboarding } from '../services/api';
import { t } from '../i18n';
import { getAffiliateRegistrationBaseUrl, openAffiliateRegistration } from '../utils/affiliateUrl';
import { markOnboardingCompleteLocal } from '../utils/onboardingState';
import styles from './Onboarding.module.css';

const Onboarding = ({ onComplete }) => {
  const { user, setUser } = useAuth();
  const { runOnboard } = useTrading();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const hasRegistrationUrl = Boolean(getAffiliateRegistrationBaseUrl());
  const displayName = user?.firstName || user?.username || 'Trader';

  const finishOnboarding = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await runOnboard();
      const res = await completeOnboarding();
      const completedAt = res?.user?.onboardingCompletedAt || new Date().toISOString();
      markOnboardingCompleteLocal(user?.telegramId);
      setUser((prev) => ({
        ...prev,
        onboardingCompletedAt: completedAt,
        partnerLinked: res?.user?.partnerLinked ?? prev?.partnerLinked ?? true,
      }));
      onComplete();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || t('onboardingError'));
    } finally {
      setBusy(false);
    }
  };

  const handleOpenRegistration = () => {
    if (!openAffiliateRegistration()) {
      setError(t('affiliateNotConfigured'));
      return;
    }
    setError(null);
  };

  return (
    <div className={styles.screen}>
      <p className={styles.brand}>BINOGEN</p>
      <h1 className={styles.title}>{t('onboardingWelcome', { name: displayName })}</h1>
      <p className={styles.subtitle}>{t('onboardingSubtitle')}</p>

      <div className={styles.steps}>
        <div className={styles.step}>
          <span className={styles.stepNum}>1</span>
          <div className={styles.stepBody}>
            <p className={styles.stepTitle}>{t('onboardingStep1Title')}</p>
            <p className={styles.stepText}>{t('onboardingStep1Text')}</p>
          </div>
        </div>
        <div className={styles.step}>
          <span className={styles.stepNum}>2</span>
          <div className={styles.stepBody}>
            <p className={styles.stepTitle}>{t('onboardingStep2Title')}</p>
            <p className={styles.stepText}>{t('onboardingStep2Text')}</p>
          </div>
        </div>
        <div className={styles.step}>
          <span className={styles.stepNum}>3</span>
          <div className={styles.stepBody}>
            <p className={styles.stepTitle}>{t('onboardingStep3Title')}</p>
            <p className={styles.stepText}>{t('onboardingStep3Text')}</p>
          </div>
        </div>
      </div>

      {error && <p className={styles.error} role="alert">{error}</p>}

      <div className={styles.actions}>
        {hasRegistrationUrl && (
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={handleOpenRegistration}
            disabled={busy}
          >
            {t('affiliateOpenRegistration')}
          </button>
        )}
        <button
          type="button"
          className={hasRegistrationUrl ? styles.secondaryBtn : styles.primaryBtn}
          onClick={finishOnboarding}
          disabled={busy}
        >
          {busy ? t('loadingPartner') : t('onboardingContinue')}
        </button>
        <p className={styles.hint}>{t('onboardingHint')}</p>
      </div>
    </div>
  );
};

export default Onboarding;
