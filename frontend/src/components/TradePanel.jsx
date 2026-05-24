import React, { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import styles from './TradePanel.module.css';

const TIMES = ['1m', '2m', '5m', '15m', '30m', '1h'];

const TradePanel = ({ asset, onTrade, disabled }) => {
  const [activeTime, setActiveTime] = useState('1m');
  const [amount, setAmount] = useState(10);
  const [actionHint, setActionHint] = useState(null);
  const [executing, setExecuting] = useState(false);
  const hintTimer = useRef(null);

  useEffect(
    () => () => {
      if (hintTimer.current) window.clearTimeout(hintTimer.current);
    },
    []
  );

  const payout = asset?.payout ?? 92;
  const profit = ((amount * payout) / 100).toFixed(2);
  const total = (amount + parseFloat(profit)).toFixed(2);

  const dec = () => setAmount((a) => Math.max(1, a >= 10 ? a - 5 : a - 1));
  const inc = () => setAmount((a) => (a >= 10 ? a + 5 : a + 1));

  const handleTrade = async (direction) => {
    if (disabled || executing) return;
    if (!onTrade) {
      setActionHint(t('tradeActionHint'));
      if (hintTimer.current) window.clearTimeout(hintTimer.current);
      hintTimer.current = window.setTimeout(() => setActionHint(null), 2800);
      return;
    }
    setExecuting(true);
    try {
      const result = await onTrade({ direction, amount, assetId: asset?.id });
      const label =
        result?.trade?.result === 'win'
          ? `${t('tradeExecuted')}: +$${result.trade.profit}`
          : result?.trade?.result === 'loss'
            ? `${t('loss')}: $${result.trade.profit}`
            : t('tradeExecuted');
      setActionHint(label);
    } catch (err) {
      setActionHint(err?.response?.data?.error || err.message || t('tradeActionHint'));
    } finally {
      setExecuting(false);
      if (hintTimer.current) window.clearTimeout(hintTimer.current);
      hintTimer.current = window.setTimeout(() => setActionHint(null), 3200);
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.topRow}>
        <div className={styles.assetChip}>
          <span className={styles.chipFlags}>
            {asset?.f1 ?? '\u{1F1EA}\u{1F1FA}'}
            {asset?.f2 ?? '\u{1F1FA}\u{1F1F8}'}
          </span>
          <span className={styles.chipPair}>{asset?.pair ?? 'EUR/USD'}</span>
          {asset?.otc && <span className={styles.otcTag}>OTC</span>}
        </div>
        <div className={styles.timesScroll}>
          {TIMES.map((timeBtn) => (
            <button
              type="button"
              key={timeBtn}
              className={`${styles.timeBtn} ${activeTime === timeBtn ? styles.timeBtnActive : ''}`}
              onClick={() => setActiveTime(timeBtn)}
            >
              {timeBtn}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.midRow}>
        <div className={styles.amountBox}>
          <button type="button" className={styles.amtBtn} onClick={dec}>
            −
          </button>
          <div className={styles.amtCenter}>
            <span className={styles.amtCurrency}>$</span>
            <span className={styles.amtValue}>{amount.toFixed(2)}</span>
          </div>
          <button type="button" className={styles.amtBtn} onClick={inc}>
            +
          </button>
        </div>
        <div className={styles.separator} />
        <div className={styles.payoutBox}>
          <span className={styles.payoutPct}>+{payout}%</span>
          <span className={styles.statLabel}>{t('tradePanelPayout')}</span>
        </div>
        <div className={styles.separator} />
        <div className={styles.profitBox}>
          <span className={styles.profitVal}>${total}</span>
          <span className={styles.statLabel}>{t('tradePanelTotal')}</span>
        </div>
      </div>

      {actionHint && <div className={styles.actionHint}>{actionHint}</div>}

      <div className={styles.tradeRow}>
        <button type="button" className={styles.upBtn} disabled={disabled || executing} onClick={() => handleTrade('call')}>
          <span className={styles.tradeArrow}>▲</span>
          <span className={styles.tradeLabel}>{t('tradePanelCall')}</span>
        </button>
        <button type="button" className={styles.aiBtn} disabled={disabled || executing} onClick={() => handleTrade('call')}>
          <span className={styles.aiIcon} aria-hidden>
            ⚡
          </span>
          <span className={styles.tradeLabel}>{t('tradePanelAi')}</span>
        </button>
        <button type="button" className={styles.downBtn} disabled={disabled || executing} onClick={() => handleTrade('put')}>
          <span className={styles.tradeArrow}>▼</span>
          <span className={styles.tradeLabel}>{t('tradePanelPut')}</span>
        </button>
      </div>
    </div>
  );
};

export default TradePanel;
