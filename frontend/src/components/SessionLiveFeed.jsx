import React, { useEffect, useRef } from 'react';
import { t } from '../i18n';
import styles from './SessionLiveFeed.module.css';

const ACTIVE_STATES = new Set([
  'preparing',
  'analyzing',
  'signal_generated',
  'executing',
  'waiting_result',
  'win',
  'loss',
  'martingale',
]);

const stateLabel = (state) => {
  const key = `sessionState_${state}`;
  const label = t(key);
  return label === key ? state : label;
};

const formatPl = (value) => {
  const n = Number(value) || 0;
  const sign = n >= 0 ? '+' : '';
  return `${sign}$${Math.abs(n).toFixed(2)}`;
};

const SessionLiveFeed = ({ session }) => {
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [session?.trades?.length, session?.state]);

  if (!session || session.state === 'idle') return null;

  const isLive = ACTIVE_STATES.has(session.state);
  const trades = session.trades || [];
  const runningPl = Number(session.sessionProfit) || 0;
  const step = session.currentStep || trades.length || 0;
  const maxSteps = session.maxSteps || step || 1;
  const wins = session.summary?.wins ?? trades.filter((tr) => tr.result === 'win').length;
  const losses = session.summary?.losses ?? trades.filter((tr) => tr.result === 'loss').length;

  return (
    <section className={styles.wrap} aria-live="polite" aria-label={t('sessionLiveFeedTitle')}>
      <div className={styles.header}>
        <h3 className={styles.title}>{t('sessionLiveFeedTitle')}</h3>
        {isLive && (
          <span className={styles.liveBadge}>
            <span className={styles.liveDot} />
            {t('sessionLiveBadge')}
          </span>
        )}
      </div>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statLabel}>{t('sessionStepProgress')}</span>
          <span className={styles.statValue}>
            {step}/{maxSteps}
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>{t('sessionRunningPl')}</span>
          <span className={`${styles.statValue} ${runningPl >= 0 ? styles.plUp : styles.plDown}`}>
            {formatPl(runningPl)}
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>{t('sessionWinLoss')}</span>
          <span className={styles.statValue}>
            {wins}W / {losses}L
          </span>
        </div>
      </div>

      {session.state === 'martingale' && (
        <div className={styles.martingaleBanner} role="status">
          {t('sessionMartingaleActive', { step: step + 1, max: maxSteps })}
        </div>
      )}

      {isLive && (
        <p className={styles.currentState}>
          {t('sessionCurrentPhase')}: <strong>{stateLabel(session.state)}</strong>
          {session.assetPair ? ` · ${session.assetPair}` : ''}
        </p>
      )}

      <div className={styles.list} ref={listRef}>
        {trades.length === 0 ? (
          <p className={styles.empty}>{t('sessionWaitingFirstTrade')}</p>
        ) : (
          trades.map((tr, index) => {
            const isWin = tr.result === 'win';
            const isLoss = tr.result === 'loss';
            return (
              <div
                key={`${tr.step || index}-${tr.executedAt || index}`}
                className={`${styles.tradeRow} ${isWin ? styles.tradeWin : isLoss ? styles.tradeLoss : ''}`}
              >
                <div className={styles.tradeMain}>
                  <span className={styles.tradeNum}>{t('sessionTradeNumber', { n: tr.step || index + 1 })}</span>
                  <span className={`${styles.tradeResult} ${isWin ? styles.resultWin : isLoss ? styles.resultLoss : ''}`}>
                    {isWin ? t('tradeResultWin') : isLoss ? t('tradeResultLoss') : t('tradePending')}
                  </span>
                </div>
                <div className={styles.tradeMeta}>
                  <span>{tr.assetPair || session.assetPair || '—'}</span>
                  <span>·</span>
                  <span>${Number(tr.amount || 0).toFixed(2)}</span>
                  {tr.profit != null && (
                    <>
                      <span>·</span>
                      <span className={isWin ? styles.plUp : isLoss ? styles.plDown : ''}>
                        {formatPl(tr.profit)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {session.state === 'completed' && session.summary && (
        <div className={styles.finalSummary}>
          <p className={styles.finalTitle}>{t('sessionSummary')}</p>
          <p className={styles.finalBody}>
            {session.summary.wins}W / {session.summary.losses}L · {formatPl(session.summary.netProfit)}
          </p>
          {session.error && <p className={styles.finalError}>{session.error}</p>}
        </div>
      )}
    </section>
  );
};

export default SessionLiveFeed;
