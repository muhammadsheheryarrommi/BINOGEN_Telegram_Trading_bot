import React, { memo } from 'react';
import { t } from '../../i18n';
import {
  formatPl,
  getCurrentMartingaleLevel,
  getTradeProgress,
  isSessionLive,
  strategyDisplayName,
} from '../../utils/sessionUi';
import styles from './SessionProgressCard.module.css';

const SessionProgressCard = memo(function SessionProgressCard({ session, onStartNew }) {
  if (!session || session.state === 'idle') return null;

  const progress = getTradeProgress(session);
  const live = isSessionLive(session);
  const completed = session.state === 'completed';
  const finalMg = getCurrentMartingaleLevel(session);
  const net = Number(session.summary?.netProfit ?? session.sessionProfit) || 0;

  return (
    <section className={`${styles.card} ${completed ? styles.done : ''}`} aria-label={t('sessionProgressTitle')}>
      <div className={styles.top}>
        <span className={styles.title}>{t('sessionProgressTitle')}</span>
        <span className={styles.pct}>{progress.percent}%</span>
      </div>

      <div className={styles.track} aria-hidden>
        <div className={styles.fill} style={{ width: `${progress.percent}%` }} />
      </div>

      <div className={styles.meta}>
        <span>
          {t('sessionCompletedTrades')}: {progress.completed}/{progress.total || 0}
        </span>
        <span>
          {t('sessionRemainingShort')}: {progress.remaining}
        </span>
      </div>

      {live && (
        <div className={styles.pulse} role="status">
          <span className={styles.dot} />
          {t('sessionInProgress')}
        </div>
      )}

      {completed && (
        <div className={styles.final}>
          <p className={styles.finalTitle}>
            {session.error ? t('sessionFailedHeadline') : t('sessionCompletedHeadline')}
          </p>
          <p className={styles.finalRow}>
            {t('sessionFinalProfit')}:{' '}
            <strong className={net >= 0 ? styles.up : styles.down}>{formatPl(net)}</strong>
          </p>
          <p className={styles.finalRow}>
            {t('sessionFinalWins')}: {session.summary?.wins ?? 0} · {t('sessionFinalLosses')}:{' '}
            {session.summary?.losses ?? 0}
          </p>
          <p className={styles.finalRow}>
            {t('sessionFinalMartingale')}: {t('sessionLevelN', { n: finalMg })}
          </p>
          <p className={styles.finalRow}>
            {t('sessionStrategyLabel')}: {strategyDisplayName(session.strategyId)}
          </p>
          {session.error && <p className={styles.error}>{session.error}</p>}
          {onStartNew && (
            <button type="button" className={styles.newSessionBtn} onClick={onStartNew}>
              {t('tradingFlowStart')}
            </button>
          )}
        </div>
      )}
    </section>
  );
});

export default SessionProgressCard;
