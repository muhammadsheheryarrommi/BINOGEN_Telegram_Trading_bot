import React, { useEffect, useRef, useState } from 'react';
import Card from '../components/Card';
import { t } from '../i18n';
import { openAffiliateRegistration, ensureAffiliateConfig } from '../utils/affiliateUrl';
import styles from './Support.module.css';

const FAQ_KEYS = [
  { q: 'faqHowWorksQ', a: 'faqHowWorksA' },
  { q: 'faqDepositQ', a: 'faqDepositA' },
  { q: 'faqTokensQ', a: 'faqTokensA' },
];

const Support = () => {
  const [openFaq, setOpenFaq] = useState(null);
  const [hint, setHint] = useState(null);
  const hintTimer = useRef(null);

  const tutorials = [
    { titleKey: 'tutorialQuickStart', subKey: 'tutorialQuickStartSub' },
    { titleKey: 'tutorialMartingale', subKey: 'tutorialMartingaleSub' },
    { titleKey: 'tutorialDeposit', subKey: 'tutorialDepositSub' },
    { titleKey: 'tutorialTokens', subKey: 'tutorialTokensSub' },
  ];

  const showHint = (msg) => {
    setHint(msg);
    if (hintTimer.current) window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setHint(null), 3200);
  };

  useEffect(() => {
    ensureAffiliateConfig();
  }, []);

  useEffect(
    () => () => {
      if (hintTimer.current) window.clearTimeout(hintTimer.current);
    },
    []
  );

  return (
    <div className={styles.container}>
      <div className={styles.infoBanner} role="status">
        {t('supportBannerCaption')}
      </div>

      {hint && <div className={styles.hintToast}>{hint}</div>}

      <p className={styles.actionHint}>{t('supportButtonsHint')}</p>

      <div className={styles.actionRow}>
        <button
          type="button"
          className={styles.depositBtn}
          onClick={() => {
            if (!openAffiliateRegistration()) showHint(t('affiliateNotConfigured'));
          }}
        >
          <span className={styles.depositIcon}>+</span>
          <span>{t('rechargeBalance')}</span>
        </button>
        <button
          type="button"
          className={styles.tokenBtn}
          onClick={() => {
            if (!openAffiliateRegistration()) showHint(t('affiliateNotConfigured'));
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="#00c853" aria-hidden>
            <path d="M13 2L4.09 12.36C3.64 12.91 3.38 13.59 3.38 14.3A3.7 3.7 0 0 0 7.08 18h9.84A3.7 3.7 0 0 0 20.62 14.3c0-.71-.26-1.39-.71-1.94L11 2z" />
          </svg>
          <span className={styles.tokenBtnText}>{t('buyTokens')}</span>
        </button>
      </div>

      <p className={styles.sectionTitle}>{t('videoTutorials')}</p>
      <Card className={styles.cardStack}>
        <div className={styles.tutorialList}>
          {tutorials.map((item, i) => (
            <button
              type="button"
              key={i}
              className={styles.tutorialRow}
              onClick={() => showHint(t('launchComingSoon'))}
            >
              <div className={styles.tutorialThumb} aria-hidden />
              <div className={styles.tutorialInfo}>
                <p className={styles.tutorialTitle}>{t(item.titleKey)}</p>
                <p className={styles.tutorialSub}>{t(item.subKey)}</p>
              </div>
            </button>
          ))}
        </div>
      </Card>

      <p className={styles.sectionTitle}>{t('howItWorks')}</p>
      <Card className={styles.cardStack}>
        <div className={styles.faqList}>
          {FAQ_KEYS.map((item, i) => (
            <div key={i} className={styles.faqItem}>
              <button
                type="button"
                className={styles.faqQuestion}
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                aria-expanded={openFaq === i}
              >
                <span>{t(item.q)}</span>
                <span className={`${styles.faqChevron} ${openFaq === i ? styles.open : ''}`}>›</span>
              </button>
              {openFaq === i && <p className={styles.faqAnswer}>{t(item.a)}</p>}
            </div>
          ))}
        </div>
      </Card>

      <p className={styles.contactHint}>
        {t('contactOnTelegram')}{' '}
        <a href="https://t.me/binogen_support" className={styles.telegramLink}>
          Telegram
        </a>
      </p>

      <div className={styles.stickyFooter}>
        <a
          href="https://t.me/binogen_support"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.contactBtn}
        >
          {t('contactSupport')}
        </a>
      </div>
    </div>
  );
};

export default Support;
