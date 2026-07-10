import React from 'react';
import Card from './Card';
import styles from './StrategyCard.module.css';
import { t } from '../i18n';

const PLAN_EMOJI = {
  starter: '🌱',
  explorer: '🚀',
  balance: '⚖️',
  elite: '👑',
  titan: '🔥',
};

const RISK_COLORS = {
  low: '#34d399',
  medium: '#fbbf24',
  high: '#f87171',
};

const RISK_BG = {
  low: 'rgba(52,211,153,0.1)',
  medium: 'rgba(251,191,36,0.1)',
  high: 'rgba(248,113,113,0.1)',
};

const riskLabel = (risk) => {
  if (risk === 'low') return t('lowRisk');
  if (risk === 'medium') return t('mediumRisk');
  return t('highRisk');
};

const StrategyCard = ({
  planId,
  name,
  description,
  risk,
  tokenCost,
  tradesPerSession,
  maxMartingalePerTrade,
  tokenBalance,
  onStart,
  onSelect,
  selected,
  disabled,
  showStart = true,
}) => {
  const insufficient = tokenBalance != null && tokenBalance < tokenCost;
  const emoji = PLAN_EMOJI[planId] || '•';
  const selectable = typeof onSelect === 'function';

  const shellClass = [styles.shell, selected ? styles.selected : '', selectable ? styles.selectable : '']
    .filter(Boolean)
    .join(' ');

  const inner = (
    <>
      <div className={styles.header}>
        <span className={styles.name}>
          <span className={styles.emoji} aria-hidden>
            {emoji}
          </span>
          {name}
        </span>
        <span
          className={styles.riskBadge}
          style={{ color: RISK_COLORS[risk], background: RISK_BG[risk] }}
        >
          {riskLabel(risk)}
        </span>
      </div>

      {description && <p className={styles.description}>{description}</p>}

      <ul className={styles.statsList}>
        <li>
          <span className={styles.statValue}>{tradesPerSession}</span>
          <span className={styles.statLabel}>
            {tradesPerSession === 1 ? t('planTradeSingular') : t('planTradesLabel')}
          </span>
        </li>
        <li>
          <span className={styles.statValue}>{maxMartingalePerTrade}</span>
          <span className={styles.statLabel}>{t('planMartingaleLabel')}</span>
        </li>
        <li>
          <span className={`${styles.statValue} ${styles.tokenValue}`}>{tokenCost}</span>
          <span className={styles.statLabel}>{t('planTokensRequired')}</span>
        </li>
      </ul>

      {tokenBalance != null && showStart && (
        <p className={`${styles.balanceHint} ${insufficient ? styles.insufficient : ''}`}>
          {insufficient ? t('insufficientTokens') : t('planBalanceOk', { balance: tokenBalance })}
        </p>
      )}

      {showStart && (
        <div className={styles.footer}>
          <button
            type="button"
            className={styles.startBtn}
            onClick={onStart}
            disabled={disabled || insufficient}
          >
            {t('startWithStrategy')}
          </button>
        </div>
      )}
    </>
  );

  if (selectable) {
    return (
      <button
        type="button"
        className={shellClass}
        onClick={onSelect}
        disabled={disabled || insufficient}
        aria-pressed={selected}
      >
        <Card className={styles.cardInner}>{inner}</Card>
      </button>
    );
  }

  return <Card className={shellClass}>{inner}</Card>;
};

export default StrategyCard;
