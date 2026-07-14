import React, { memo } from 'react';
import { t } from '../../i18n';
import { formatPl, getTradeProgress } from '../../utils/sessionUi';
import styles from './ProfitCard.module.css';

const ProfitCard = memo(function ProfitCard({ session }) {
  if (!session || session.state === 'idle') return null;

  const runningPl = Number(session.sessionProfit) || 0;
  const wins = session.summary?.wins ?? 0;
  const losses = session.summary?.losses ?? 0;
  const progress = getTradeProgress(session);
  const plClass = runningPl >= 0 ? styles.up : styles.down;

  return (
    <section className={styles.card} aria-label={t('sessionProfitTitle')}>
      <div className={styles.grid}>
        <div className={styles.main}>
          <span className={styles.label}>{t('sessionRunningPl')}</span>
          <p className={`${styles.pl} ${plClass}`}>{formatPl(runningPl)}</p>
        </div>
        <div className={styles.side}>
          <div className={styles.stat}>
            <span className={styles.label}>{t('sessionWinLoss')}</span>
            <span className={styles.value}>
              {wins}W / {losses}L
            </span>
          </div>
          <div className={styles.stat}>
            <span className={styles.label}>{t('sessionTradeOf')}</span>
            <span className={styles.value}>
              {t('sessionTradeSlash', {
                current:
                  session.state === 'completed' && (session.summary?.totalTrades || 0) === 0
                    ? 0
                    : Math.max(
                        0,
                        Number(session.currentTradeRound) ||
                          (session.state === 'completed' ? progress.completed : 1) ||
                          0
                      ),
                total: progress.total || Math.max(1, Number(session.currentTradeRound) || 1),
              })}
            </span>
          </div>
          <div className={styles.stat}>
            <span className={styles.label}>{t('sessionRemainingTrades')}</span>
            <span className={styles.value}>
              {progress.total > 0 ? t('sessionRemainingValue', { n: progress.remaining }) : '—'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
});

export default ProfitCard;
