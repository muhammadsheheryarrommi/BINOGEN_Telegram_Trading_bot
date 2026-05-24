import React, { useEffect, useRef, useState } from 'react';
import Card from '../components/Card';
import { t } from '../i18n';
import { openAffiliateRegistration } from '../utils/affiliateUrl';
import styles from './Friends.module.css';

const Friends = () => {
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    []
  );

  const rewards = [
    { event: t('rewardFriendSignup'), reward: '+50 tokens' },
    { event: t('rewardDepositTier1'), reward: '+150 tokens' },
    { event: t('rewardDepositTier2'), reward: '+300 tokens' },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.infoBanner} role="status">
        {t('friendsBannerCaption')}
      </div>

      {toast && <div className={styles.toast}>{toast}</div>}

      <Card className={styles.cardTight}>
        <p className={styles.tableCaption}>{t('rewardsTableCaption')}</p>
        <div className={styles.tableHeader}>
          <span className={styles.tableHeadLeft}>{t('event')}</span>
          <span className={styles.tableHeadRight}>{t('youWillReceive')}</span>
        </div>
        {rewards.map((r, i) => (
          <div key={i} className={styles.tableRow}>
            <span className={styles.tableEvent}>{r.event}</span>
            <span className={styles.tableReward}>{r.reward}</span>
          </div>
        ))}
      </Card>

      <Card className={styles.cardTight}>
        <p className={styles.cardLabel}>{t('tokensEarned')}</p>
        <div className={styles.tokensRow}>
          <div className={styles.tokenCircle} />
          <svg width="24" height="24" viewBox="0 0 24 24" fill="#00c853" aria-hidden>
            <path d="M13 2L4.09 12.36C3.64 12.91 3.38 13.59 3.38 14.3A3.7 3.7 0 0 0 7.08 18h9.84A3.7 3.7 0 0 0 20.62 14.3c0-.71-.26-1.39-.71-1.94L11 2z" />
          </svg>
        </div>
      </Card>

      <Card className={styles.cardTight}>
        <div className={styles.friendsHeader}>
          <span className={styles.friendsTitle}>
            {t('friendsList')} (0)
          </span>
          <span className={styles.friendsEarned}>{t('earned')}</span>
        </div>
        <p className={styles.emptyState}>{t('friendsEmpty')}</p>
      </Card>

      <div className={styles.stickyFooter}>
        <button
          type="button"
          className={styles.inviteBtn}
          onClick={() => {
            if (!openAffiliateRegistration()) showToast(t('affiliateNotConfigured'));
          }}
        >
          {t('inviteFriendsBtn')}
        </button>
      </div>
    </div>
  );
};

export default Friends;
