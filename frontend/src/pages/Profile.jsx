import React from 'react';
import Card from '../components/Card';
import TokenDashboard from '../components/TokenDashboard';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';
import styles from './Profile.module.css';

const Profile = ({ onBack }) => {
  const { user } = useAuth();
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.username || '—';
  const handle = user?.username ? `@${user.username}` : '—';

  return (
    <div className={styles.container}>
      <button type="button" className={styles.backBtn} onClick={onBack}>
        {'\u2039'} {t('profileBack')}
      </button>

      <div className={styles.statusPill} role="status">
        {t('accountStatus')}
      </div>

      <div className={styles.avatarWrap}>
        {user?.photoUrl ? (
          <img src={user.photoUrl} alt={name} className={styles.avatar} />
        ) : (
          <div className={styles.avatarPlaceholder}>
            <span>{(user?.firstName || user?.username || '?')[0]?.toUpperCase()}</span>
          </div>
        )}
      </div>

      <Card flush className={styles.infoCard}>
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t('profileName')}</span>
          <span className={styles.rowValue}>{name}</span>
        </div>
        <div className={styles.divider} />
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t('profileUsername')}</span>
          <span className={styles.rowValue}>{handle}</span>
        </div>
        <div className={styles.divider} />
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t('profileTelegramId')}</span>
          <span className={styles.rowValue}>{user?.telegramId ?? '—'}</span>
        </div>
        <div className={styles.divider} />
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t('profileTokens')}</span>
          <span className={styles.rowValue}>{user?.tokenBalance ?? '—'}</span>
        </div>
        <div className={styles.divider} />
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t('profileAccount')}</span>
          <span className={styles.rowValue}>{t('profileAccountTelegram')}</span>
        </div>
      </Card>

      <h2 className={styles.sectionTitle}>{t('tokenDashboardTitle')}</h2>
      <TokenDashboard />

      <p className={styles.phaseNote}>{t('profileTelegramAuthNote')}</p>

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

export default Profile;
