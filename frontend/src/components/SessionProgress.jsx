import React from 'react';
import { t } from '../i18n';
import styles from './SessionProgress.module.css';

const STATE_ORDER = [
  'preparing',
  'analyzing',
  'signal_generated',
  'executing',
  'waiting_result',
  'win',
  'loss',
  'martingale',
  'completed',
];

const stateLabel = (state) => {
  const key = `sessionState_${state}`;
  const label = t(key);
  return label === key ? state : label;
};

const SessionProgress = ({ session }) => {
  if (!session || session.state === 'idle') return null;

  const idx = STATE_ORDER.indexOf(session.state);
  const progress = idx >= 0 ? Math.round(((idx + 1) / STATE_ORDER.length) * 100) : 10;
  const runningPl = Number(session.sessionProfit) || 0;
  const step = session.currentStep || session.trades?.length || 0;
  const maxSteps = session.maxSteps || step || 1;

  const isActive = !['completed', 'win', 'loss'].includes(session.state);
  const tone =
    session.state === 'win'
      ? styles.toneWin
      : session.state === 'loss'
        ? styles.toneLoss
        : session.state === 'completed'
          ? styles.toneDone
          : styles.toneActive;

  return (
    <div className={`${styles.wrap} ${tone}`}>
      <div className={styles.top}>
        <span className={styles.stateLabel}>{stateLabel(session.state)}</span>
        {session.assetPair && <span className={styles.pair}>{session.assetPair}</span>}
      </div>
      <div className={styles.track} aria-hidden>
        <div className={styles.fill} style={{ width: `${Math.min(progress, 100)}%` }} />
      </div>
      <div className={styles.metaRow}>
        <span>
          {t('sessionStepProgress')}: {step}/{maxSteps}
        </span>
        <span className={runningPl >= 0 ? styles.plUp : styles.plDown}>
          {t('sessionRunningPl')}: {runningPl >= 0 ? '+' : ''}${Math.abs(runningPl).toFixed(2)}
        </span>
      </div>
      {isActive && (
        <div className={styles.pulse} role="status">
          <span className={styles.dot} />
          {t('sessionInProgress')}
        </div>
      )}
      {session.state === 'completed' && session.summary && (
        <p className={styles.summary}>
          {t('sessionSummary')}: {session.summary.wins}W / {session.summary.losses}L ·{' '}
          {session.summary.netProfit >= 0 ? '+' : ''}${Number(session.summary.netProfit).toFixed(2)}
        </p>
      )}
    </div>
  );
};

export default SessionProgress;
