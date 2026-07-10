import React, { memo } from 'react';
import { t } from '../../i18n';
import {
  getCurrentAmount,
  getCurrentMartingaleLevel,
  getCurrentSignal,
  isSessionLive,
  signalLabel,
  signalTone,
  stateLabel,
  strategyDisplayName,
} from '../../utils/sessionUi';
import { usePhaseCountdown } from '../../hooks/usePhaseCountdown';
import styles from './SessionStatusCard.module.css';

const SessionStatusCard = memo(function SessionStatusCard({ session }) {
  const showCountdown = Boolean(
    session && ['signal_generated', 'analyzing', 'executing', 'waiting_result'].includes(session.state)
  );
  const secondsLeft = usePhaseCountdown(session?.phaseEndsAt, showCountdown);

  if (!session || session.state === 'idle') return null;

  const live = isSessionLive(session);
  const strategyName = strategyDisplayName(session.strategyId);
  const tradesTotal = Number(session.tradesPerSession) || 0;
  const tradeNum = Math.min(tradesTotal || 1, Math.max(1, Number(session.currentTradeRound) || 1));
  const maxMg = Number(session.maxMartingalePerTrade) || 0;
  const mgLevel = getCurrentMartingaleLevel(session);
  const direction = getCurrentSignal(session);
  const amount = getCurrentAmount(session);
  const tone = signalTone(direction);
  const showSignal = Boolean(direction) && ['signal_generated', 'executing', 'waiting_result'].includes(session.state);
  const isWin = session.state === 'win';
  const isLoss = session.state === 'loss';

  return (
    <section className={styles.card} aria-label={t('sessionStatusTitle')}>
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{t('sessionStrategyLabel')}</p>
          <h3 className={styles.strategy}>{strategyName}</h3>
        </div>
        <div className={styles.badges}>
          {isWin && <span className={styles.resultWin}>{t('tradeResultWin')}</span>}
          {isLoss && <span className={styles.resultLoss}>{t('tradeResultLoss')}</span>}
          {live && !isWin && !isLoss && (
            <span className={styles.liveBadge}>
              <span className={styles.liveDot} />
              {t('sessionLiveBadge')}
            </span>
          )}
        </div>
      </div>

      {session.assetPair && <p className={styles.pair}>{session.assetPair}</p>}

      <div className={styles.grid}>
        <div className={styles.cell}>
          <span className={styles.label}>{t('sessionTradeOf')}</span>
          <span className={styles.value}>
            {t('sessionTradeOfValue', { current: tradeNum, total: tradesTotal || tradeNum })}
          </span>
        </div>
        <div className={styles.cell}>
          <span className={styles.label}>{t('sessionMartingaleOf')}</span>
          <span className={styles.value}>
            {t('sessionMartingaleOfValue', { current: mgLevel, max: maxMg })}
          </span>
        </div>
      </div>

      <div className={styles.statusBlock}>
        <span className={styles.label}>{t('sessionCurrentStatus')}</span>
        <p className={styles.statusText}>{stateLabel(session.state, mgLevel)}</p>
        {showCountdown && secondsLeft != null && (
          <p className={styles.countdown}>
            {t('sessionCountdown')}: <strong>{secondsLeft}s</strong>
          </p>
        )}
      </div>

      <div className={styles.signalRow}>
        <div className={styles.cell}>
          <span className={styles.label}>{t('sessionCurrentSignal')}</span>
          {showSignal ? (
            <span
              className={`${styles.signal} ${tone === 'buy' ? styles.signalBuy : styles.signalSell}`}
            >
              {signalLabel(direction)}
            </span>
          ) : (
            <span className={styles.muted}>—</span>
          )}
        </div>
        <div className={styles.cell}>
          <span className={styles.label}>{t('sessionCurrentAmount')}</span>
          <span className={styles.value}>
            {amount != null ? `$${amount.toFixed(2)}` : '—'}
          </span>
        </div>
        <div className={styles.cell}>
          <span className={styles.label}>{t('sessionMartingaleLevel')}</span>
          <span className={styles.value}>{t('sessionLevelN', { n: mgLevel })}</span>
        </div>
      </div>
    </section>
  );
});

export default SessionStatusCard;
