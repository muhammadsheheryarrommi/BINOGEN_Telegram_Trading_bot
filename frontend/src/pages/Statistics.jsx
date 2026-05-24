import React, { useState } from 'react';
import Card from '../components/Card';
import { t } from '../i18n';
import styles from './Statistics.module.css';

const Statistics = () => {
  const [practiceMode, setPracticeMode] = useState(true);

  return (
    <div className={styles.container}>
      <div className={styles.infoBanner} role="status">
        {t('statsBannerCaption')}
      </div>

      <p className={styles.sectionTitle}>{t('globalStats')}</p>

      <div className={styles.globalGrid}>
        <Card className={styles.globalCard}>
          <p className={styles.gcLabel}>{t('activeTraders')}</p>
          <p className={styles.gcValue}>55,726</p>
          <p className={styles.gcChange} style={{ color: '#00c853' }}>
            +10.8% <span className={styles.gcHint}>({t('gcChangeSuffix')})</span>
          </p>
        </Card>
        <Card className={styles.globalCard}>
          <p className={styles.gcLabel}>{t('totalProfit')}</p>
          <p className={styles.gcValue}>$5.39M</p>
          <p className={styles.gcChange} style={{ color: '#00c853' }}>
            +15.1% <span className={styles.gcHint}>({t('gcChangeSuffix')})</span>
          </p>
        </Card>
      </div>

      <Card>
        <p className={styles.chartLabel}>{t('profit24h')}</p>
        <svg viewBox="0 0 280 80" className={styles.chartSvg} preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00c853" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#00c853" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0,65 C20,60 40,50 60,40 C80,30 100,22 120,24 C140,26 160,24 180,30 C200,36 220,50 240,55 C255,58 268,62 280,65"
            fill="none"
            stroke="#00c853"
            strokeWidth="2"
          />
          <path
            d="M0,65 C20,60 40,50 60,40 C80,30 100,22 120,24 C140,26 160,24 180,30 C200,36 220,50 240,55 C255,58 268,62 280,65 L280,80 L0,80 Z"
            fill="url(#cg)"
          />
        </svg>
        <div className={styles.chartAxis}>
          <span>{t('chartAxis0h')}</span>
          <span>{t('chartAxis6h')}</span>
          <span>{t('chartAxis12h')}</span>
          <span>{t('chartAxis18h')}</span>
          <span>{t('chartAxis24h')}</span>
        </div>
      </Card>

      <div className={styles.globalGrid}>
        <Card className={styles.globalCard}>
          <p className={styles.gcLabel}>{t('totalLoss')}</p>
          <p className={`${styles.gcValue} ${styles.red}`}>$473k</p>
          <p className={styles.gcSub} style={{ color: '#ef4444' }}>
            {t('biggestLoss')}: $16,572
          </p>
        </Card>
        <Card className={styles.globalCard}>
          <p className={styles.gcLabel}>{t('totalGain')}</p>
          <p className={`${styles.gcValue} ${styles.green}`}>$3.49M</p>
          <p className={styles.gcSub} style={{ color: '#00c853' }}>
            {t('biggestWin')}: $38,387
          </p>
        </Card>
      </div>

      <Card>
        <div className={styles.winrateHeader}>
          <span className={styles.winrateLabel}>{t('avgWinrate')}</span>
          <span className={styles.winratePct}>77%</span>
        </div>
        <div className={styles.winrateTrack}>
          <div className={styles.winrateFill} style={{ width: '77%' }} />
        </div>
      </Card>

      <p className={styles.sectionTitle}>{t('myStats')}</p>

      <Card>
        <div className={styles.modeTabs}>
          <button
            type="button"
            className={`${styles.modeTab} ${practiceMode ? styles.modeActive : ''}`}
            onClick={() => setPracticeMode(true)}
          >
            {t('practiceModeLabel')}
          </button>
          <button
            type="button"
            className={`${styles.modeTab} ${!practiceMode ? styles.modeActive : ''}`}
            onClick={() => setPracticeMode(false)}
          >
            {t('realAccount')}
          </button>
        </div>
        <div className={styles.myStatsRow}>
          <div className={styles.myStatCell}>
            <p className={styles.myStatLabel}>{t('profit')}</p>
            <p className={styles.myStatVal}>$0</p>
          </div>
          <div className={styles.myStatDivider} />
          <div className={styles.myStatCell}>
            <p className={styles.myStatLabel}>{t('operations')}</p>
            <p className={styles.myStatVal}>0</p>
          </div>
          <div className={styles.myStatDivider} />
          <div className={styles.myStatCell}>
            <p className={styles.myStatLabel}>{t('winrateShort')}</p>
            <p className={styles.myStatVal}>0%</p>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default Statistics;
