import React, { useEffect, useRef, useState } from 'react';
import Card from '../components/Card';
import { getReferrals } from '../services/api';
import { t } from '../i18n';
import styles from './Friends.module.css';

const Friends = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const loadReferrals = async (mounted = true) => {
    try {
      const res = await getReferrals();
      if (!mounted) return;
      setData(res);
      setLoadError(null);
    } catch {
      if (!mounted) return;
      setData(null);
      setLoadError(t('referralLoadError'));
    } finally {
      if (mounted) setLoading(false);
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    let mounted = true;
    loadReferrals(mounted);
    const onReferralUpdate = () => loadReferrals(mounted);
    window.addEventListener('binogen:referrals-updated', onReferralUpdate);
    return () => {
      mounted = false;
      window.removeEventListener('binogen:referrals-updated', onReferralUpdate);
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const copyLink = async () => {
    if (!data?.referralLink) {
      showToast(t('referralNotReady'));
      return;
    }
    try {
      await navigator.clipboard.writeText(data.referralLink);
      showToast(t('referralLinkCopied'));
    } catch {
      showToast(data.referralLink);
    }
  };

  const shareLink = () => {
    if (!data?.referralLink) {
      showToast(t('referralNotReady'));
      return;
    }
    if (navigator.share) {
      navigator.share({ title: t('friends'), url: data.referralLink }).catch(() => {});
    } else {
      copyLink();
    }
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <p className={styles.loading}>{t('loadingApp')}</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.infoBanner} role="status">
        {t('friendsBannerCaption')}
      </div>

      {toast && <div className={styles.toast}>{toast}</div>}
      {loadError && <div className={styles.toast}>{loadError}</div>}

      <Card className={styles.cardTight}>
        <p className={styles.cardLabel}>{t('referralYourLink')}</p>
        <p className={styles.linkText}>{data?.referralLink || '—'}</p>
        <div className={styles.linkActions}>
          <button type="button" className={styles.copyBtn} onClick={copyLink}>
            {t('referralCopy')}
          </button>
          <button type="button" className={styles.shareBtn} onClick={shareLink}>
            {t('referralShare')}
          </button>
        </div>
        <p className={styles.codeLabel}>
          {t('referralCode')}: <strong>{data?.referralCode || '—'}</strong>
        </p>
      </Card>

      <div className={styles.statsGrid}>
        <Card className={styles.statCard}>
          <span>{t('referralCount')}</span>
          <strong>{data?.referralCount ?? 0}</strong>
        </Card>
        <Card className={styles.statCard}>
          <span>{t('referralTokensEarned')}</span>
          <strong>{data?.referralRewardsEarned ?? 0}</strong>
        </Card>
        <Card className={styles.statCard}>
          <span>{t('referralPending')}</span>
          <strong>{data?.pendingRewards ?? 0}</strong>
        </Card>
      </div>

      <Card className={styles.cardTight}>
        <p className={styles.tableCaption}>{t('referralRewardRule')}</p>
        <p className={styles.rewardRule}>+80 {t('tokens')} — {t('referralQualifiedHint')}</p>
      </Card>

      <Card className={styles.cardTight}>
        <div className={styles.friendsHeader}>
          <span className={styles.friendsTitle}>
            {t('friendsList')} ({data?.recentReferrals?.length ?? 0})
          </span>
          <span className={styles.friendsEarned}>{t('earned')}</span>
        </div>
        {data?.recentReferrals?.length ? (
          data.recentReferrals.map((r) => (
            <div key={r.id} className={styles.referralRow}>
              <span>ID {r.referredTelegramId}</span>
              <span>
                +{r.status === 'rewarded' ? r.rewardTokens : 0} {t('tokens')}
                <span className={styles.statusBadge}> {t(`referralStatus_${r.status}`)}</span>
              </span>
            </div>
          ))
        ) : (
          <p className={styles.emptyState}>{t('friendsEmpty')}</p>
        )}
      </Card>

      <Card className={styles.cardTight}>
        <p className={styles.cardLabel}>{t('referralRewardHistory')}</p>
        {data?.rewardHistory?.length ? (
          data.rewardHistory.map((r) => (
            <div key={r.id} className={styles.referralRow}>
              <span>+{r.tokens} {t('tokens')}</span>
              <span className={styles.statusBadge}>{t(`referralStatus_${r.status}`)}</span>
            </div>
          ))
        ) : (
          <p className={styles.emptyState}>{t('tokenNoTransactions')}</p>
        )}
      </Card>
    </div>
  );
};

export default Friends;
