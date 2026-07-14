import React, { memo, useEffect, useRef } from 'react';
import { t } from '../../i18n';
import { formatPl, signalLabel, tradeHistoryLabel } from '../../utils/sessionUi';
import styles from './TradeHistoryCard.module.css';

const TradeHistoryCard = memo(function TradeHistoryCard({ session }) {
  const listRef = useRef(null);
  const trades = session?.trades || [];

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [trades.length, session?.state]);

  if (!session || session.state === 'idle') return null;

  return (
    <section className={styles.card} aria-live="polite" aria-label={t('sessionTradeHistoryTitle')}>
      <div className={styles.header}>
        <h3 className={styles.title}>{t('sessionTradeHistoryTitle')}</h3>
      </div>

      <div className={styles.list} ref={listRef}>
        {trades.length === 0 ? (
          <p className={styles.empty}>
            {session.state === 'completed' && session.error
              ? t('sessionNoTradesFailed')
              : t('sessionWaitingFirstTrade')}
          </p>
        ) : (
          trades.map((tr, index) => {
            const isWin = tr.result === 'win';
            const isLoss = tr.result === 'loss';
            return (
              <div
                key={`${tr.step || index}-${tr.executedAt || index}`}
                className={`${styles.row} ${isWin ? styles.win : isLoss ? styles.loss : ''}`}
              >
                <div className={styles.main}>
                  <span className={styles.label}>{tradeHistoryLabel(tr)}</span>
                  <div className={styles.badges}>
                    {isWin && <span className={styles.badgeWin}>{t('tradeResultWin')}</span>}
                    {isLoss && <span className={styles.badgeLoss}>{t('tradeResultLoss')}</span>}
                    {tr.direction && (
                      <span className={isWin ? styles.dirWin : isLoss ? styles.dirLoss : styles.dir}>
                        {signalLabel(tr.direction)}
                      </span>
                    )}
                  </div>
                </div>
                <div className={styles.meta}>
                  <span>{tr.assetPair || session.assetPair || '—'}</span>
                  <span>·</span>
                  <span>${Number(tr.amount || 0).toFixed(2)}</span>
                  {tr.profit != null && (
                    <>
                      <span>·</span>
                      <span className={isWin ? styles.up : isLoss ? styles.down : ''}>
                        {formatPl(tr.profit)}
                      </span>
                    </>
                  )}
                  {Number(tr.martingaleStep) > 0 && (
                    <>
                      <span>·</span>
                      <span>{t('sessionLevelN', { n: Math.max(0, Number(tr.martingaleStep) - 1) })}</span>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
});

export default TradeHistoryCard;
