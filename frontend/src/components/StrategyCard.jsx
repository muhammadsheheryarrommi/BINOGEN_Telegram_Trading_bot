import React from 'react';
import Card from './Card';
import styles from './StrategyCard.module.css';
import { t } from '../i18n';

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
  name,
  description,
  risk,
  tokenCost,
  tradesPerSession,
  maxMartingalePerTrade,
  tokenBalance,
  onStart,
  disabled,
}) => {
  const insufficient = tokenBalance != null && tokenBalance < tokenCost;

  return (
    <Card className={styles.shell}>
      <div className={styles.header}>
        <span className={styles.name}>{name}</span>
        <span
          className={styles.riskBadge}
          style={{ color: RISK_COLORS[risk], background: RISK_BG[risk] }}
        >
          {riskLabel(risk)}
        </span>
      </div>
      <p className={styles.description}>{description}</p>

      <div className={styles.planMeta}>
        <span>
          {tradesPerSession} {t('planTradesLabel')}
        </span>
        <span>
          {maxMartingalePerTrade} {t('planMartingaleLabel')}
        </span>
        <span className={styles.cost}>
          {tokenCost} {t('tokens')}
        </span>
      </div>

      {tokenBalance != null && (
        <p className={`${styles.balanceHint} ${insufficient ? styles.insufficient : ''}`}>
          {insufficient ? t('insufficientTokens') : t('planBalanceOk', { balance: tokenBalance })}
        </p>
      )}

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
    </Card>
  );
};

export default StrategyCard;
