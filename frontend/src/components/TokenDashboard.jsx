import React, { useEffect, useState } from 'react';
import Card from '../components/Card';
import { getDashboardSummary, getWallet, getWalletTransactions } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';
import styles from './TokenDashboard.module.css';

const TokenDashboard = () => {
  const { user } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [w, tx, summary] = await Promise.all([
          getWallet().catch(() => null),
          getWalletTransactions(15).catch(() => ({ transactions: [] })),
          getDashboardSummary().catch(() => ({ plans: [] })),
        ]);
        if (!mounted) return;
        if (w?.wallet) setWallet(w.wallet);
        setTransactions(tx.transactions || []);
        setPlans(summary.plans || []);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user?.tokenBalance]);

  const w = wallet || {
    tokenBalance: user?.tokenBalance ?? 0,
    lifetimeTokensEarned: user?.lifetimeTokensEarned ?? 0,
    lifetimeTokensSpent: user?.lifetimeTokensSpent ?? 0,
    referralTokensEarned: user?.referralTokensEarned ?? 0,
    depositTokensEarned: user?.depositTokensEarned ?? 0,
  };

  if (loading) {
    return <p className={styles.loading}>{t('loadingApp')}</p>;
  }

  return (
    <div className={styles.wrap}>
      <Card className={styles.balanceCard}>
        <p className={styles.label}>{t('tokenDashboardBalance')}</p>
        <p className={styles.balance}>{w.tokenBalance}</p>
        <p className={styles.sub}>{t('tokens')}</p>
      </Card>

      <div className={styles.grid}>
        <div className={styles.stat}>
          <span>{t('tokenLifetimeEarned')}</span>
          <strong>{w.lifetimeTokensEarned}</strong>
        </div>
        <div className={styles.stat}>
          <span>{t('tokenLifetimeSpent')}</span>
          <strong>{w.lifetimeTokensSpent}</strong>
        </div>
        <div className={styles.stat}>
          <span>{t('tokenReferralEarned')}</span>
          <strong>{w.referralTokensEarned}</strong>
        </div>
        <div className={styles.stat}>
          <span>{t('tokenDepositEarned')}</span>
          <strong>{w.depositTokensEarned}</strong>
        </div>
      </div>

      <Card className={styles.txCard}>
        <p className={styles.txTitle}>{t('tokenPlanCosts')}</p>
        {plans.length === 0 ? (
          <p className={styles.empty}>{t('tokenNoPlanData')}</p>
        ) : (
          plans.map((plan) => (
            <div key={plan.id} className={styles.txRow}>
              <div>
                <span className={styles.txType}>{plan.name}</span>
                <span className={styles.txReason}>
                  {plan.tradesPerSession} {t('planTradesLabel')} • {plan.maxMartingalePerTrade} {t('planMartingaleLabel')}
                </span>
              </div>
              <span className={styles.credit}>{plan.tokenCost}</span>
            </div>
          ))
        )}
      </Card>

      <Card className={styles.txCard}>
        <p className={styles.txTitle}>{t('tokenRecentTransactions')}</p>
        {transactions.length === 0 ? (
          <p className={styles.empty}>{t('tokenNoTransactions')}</p>
        ) : (
          transactions.map((tx) => (
            <div key={tx._id} className={styles.txRow}>
              <div>
                <span className={styles.txType}>{tx.type.replace(/_/g, ' ')}</span>
                <span className={styles.txReason}>{tx.reason}</span>
              </div>
              <span className={tx.amount >= 0 ? styles.credit : styles.debit}>
                {tx.amount >= 0 ? '+' : ''}
                {tx.amount}
              </span>
            </div>
          ))
        )}
      </Card>
    </div>
  );
};

export default TokenDashboard;
