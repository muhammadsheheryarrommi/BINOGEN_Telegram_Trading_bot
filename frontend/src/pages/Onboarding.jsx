import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTrading } from '../context/TradingContext';
import { completeOnboarding } from '../services/api';
import { t } from '../i18n';
import {
  ensureAffiliateConfig,
  getAffiliateRegistrationBaseUrl,
  openAffiliateRegistration,
} from '../utils/affiliateUrl';
import styles from './Onboarding.module.css';

const REGISTRATION_OPENED_KEY = 'binogen_registration_opened';

const Onboarding = ({ onComplete }) => {
  const { user, setUser } = useAuth();
  const { runOnboard } = useTrading();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [configReady, setConfigReady] = useState(false);
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [registrationOpened, setRegistrationOpened] = useState(false);
  const displayName = user?.firstName || user?.username || 'Trader';

  useEffect(() => {
    let mounted = true;
    (async () => {
      const url = await ensureAffiliateConfig();
      if (!mounted) return;
      setRegistrationUrl(url);
      setConfigReady(true);
      try {
        if (sessionStorage.getItem(REGISTRATION_OPENED_KEY) === '1') {
          setRegistrationOpened(true);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const finishOnboarding = async () => {
    if (busy) return;
    if (registrationUrl && !registrationOpened) {
      setError(t('onboardingOpenRegistrationFirst'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Attempt partner linking, but never block platform access on its failure.
      // The user has already registered on the partner site; internal linking
      // can be retried later (e.g. when starting a session).
      let partnerLinked = user?.partnerLinked ?? false;
      try {
        const onboardRes = await runOnboard();
        if (onboardRes?.user?.partnerLinked != null) {
          partnerLinked = onboardRes.user.partnerLinked;
        }
      } catch {
        /* partner linking will be retried later — do not block entry */
      }

      const res = await completeOnboarding();
      const completedAt = res?.user?.onboardingCompletedAt || new Date().toISOString();
      setUser((prev) => ({
        ...prev,
        onboardingCompletedAt: completedAt,
        partnerLinked: res?.user?.partnerLinked ?? partnerLinked,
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
    setRegistrationOpened(true);
    try {
      sessionStorage.setItem(REGISTRATION_OPENED_KEY, '1');
    } catch {
      /* ignore */
    }
    setError(null);
  };

  if (!configReady) {
    return (
      <div className={styles.screen}>
        <img src="/logo-transparent.png" alt="BINOGEN" className={styles.brandLogo} />
        <p className={styles.loading}>{t('loadingApp')}</p>
      </div>
    );
  }

  const hasRegistrationUrl = Boolean(registrationUrl || getAffiliateRegistrationBaseUrl());
  const canContinue = !hasRegistrationUrl || registrationOpened;

  return (
    <div className={styles.screen}>
      <img src="/logo-transparent.png" alt="BINOGEN" className={styles.brandLogo} />
      <h1 className={styles.title}>{t('onboardingSignUpTitle')}</h1>
      <p className={styles.subtitle}>{t('onboardingWelcome', { name: displayName })}</p>
      <p className={styles.lead}>{t('onboardingSubtitle')}</p>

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

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primaryBtn}
          onClick={handleOpenRegistration}
          disabled={busy || !hasRegistrationUrl}
        >
          {t('onboardingSignUpBtn')}
        </button>
        {!hasRegistrationUrl && (
          <p className={styles.warn} role="status">
            {t('affiliateNotConfigured')}
          </p>
        )}
        <button
          type="button"
          className={styles.secondaryBtn}
          onClick={finishOnboarding}
          disabled={busy || !canContinue}
        >
          {busy ? t('loadingPartner') : t('onboardingContinue')}
        </button>
        <p className={styles.hint}>
          {hasRegistrationUrl ? t('onboardingHint') : t('onboardingHintNoUrl')}
        </p>
      </div>
    </div>
  );
};

export default Onboarding;
