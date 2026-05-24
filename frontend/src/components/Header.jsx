import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTrading } from '../context/TradingContext';
import { t } from '../i18n';
import styles from './Header.module.css';

const Header = ({ onNavigate }) => {
  const { user } = useAuth();
  const trading = useTrading();
  const tokens = user?.tokenBalance ?? 0;
  const balanceAmount = trading?.displayBalance ?? user?.demoBalance ?? 50453.61;
  const isPractice = (trading?.accountMode ?? user?.accountMode ?? 'demo') === 'demo';

  const balanceLabel = `$${Number(balanceAmount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <div className={styles.logoWrap}>
          <img src="/logo.png" alt="BINOGEN" className={styles.logoImg} />
        </div>
        <span className={styles.brandName}>BINOGEN</span>
      </div>

      <div className={styles.balanceCol}>
        <span className={styles.balance}>{balanceLabel}</span>
        <span className={styles.balanceBadge}>
          {isPractice ? t('practiceBalanceLabel') : t('realAccount')}
        </span>
        {trading?.mockMode && (
          <span className={styles.mockTag}>{t('mockModeTag')}</span>
        )}
      </div>

      <div className={styles.right}>
        <div className={styles.tokenBadge} title={t('tokenBalance')}>
          <span>{tokens}</span>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="#ffffff" aria-hidden>
            <path d="M13 2L4.09 12.36C3.64 12.91 3.38 13.59 3.38 14.3A3.7 3.7 0 0 0 7.08 18h9.84A3.7 3.7 0 0 0 20.62 14.3c0-.71-.26-1.39-.71-1.94L11 2z" />
          </svg>
        </div>
        <button
          type="button"
          className={styles.hamburger}
          onClick={() => onNavigate?.('profile')}
          aria-label={t('profileBack')}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
    </header>
  );
};

export default Header;
