import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TradingProvider } from './context/TradingContext';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import Trading from './pages/Trading';
import Statistics from './pages/Statistics';
import Friends from './pages/Friends';
import Support from './pages/Support';
import Profile from './pages/Profile';
import { t } from './i18n';
import { getAffiliateRegistrationBaseUrl, openAffiliateRegistration } from './utils/affiliateUrl';
import styles from './App.module.css';

const AFFILIATE_BANNER_KEY = 'binogen_affiliate_banner_dismissed';

const renderPage = (activePage, setActivePage) => {
  switch (activePage) {
    case 'trading':
      return <Trading />;
    case 'statistics':
      return <Statistics />;
    case 'friends':
      return <Friends />;
    case 'support':
      return <Support />;
    case 'profile':
      return <Profile onBack={() => setActivePage('trading')} />;
    default:
      return <Trading />;
  }
};

const AppInner = () => {
  const [activePage, setActivePage] = useState('trading');
  const [affiliateBannerVisible, setAffiliateBannerVisible] = useState(false);
  const { loading, error } = useAuth();

  useEffect(() => {
    try {
      if (!getAffiliateRegistrationBaseUrl()) return;
      if (sessionStorage.getItem(AFFILIATE_BANNER_KEY) === '1') return;
      setAffiliateBannerVisible(true);
    } catch {
      /* ignore */
    }
  }, []);

  const dismissAffiliateBanner = () => {
    try {
      sessionStorage.setItem(AFFILIATE_BANNER_KEY, '1');
    } catch {
      /* ignore */
    }
    setAffiliateBannerVisible(false);
  };

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.spinner} />
        <p>{t('loadingApp')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorScreen}>
        <p>{error}</p>
        <span>{t('openInTelegram')}</span>
      </div>
    );
  }

  return (
    <div className={styles.app}>
      {affiliateBannerVisible && (
        <div className={styles.affiliateBanner} role="region" aria-label={t('affiliateOnboardingTitle')}>
          <p className={styles.affiliateBannerTitle}>{t('affiliateOnboardingTitle')}</p>
          <p className={styles.affiliateBannerBody}>{t('affiliateOnboardingBody')}</p>
          <div className={styles.affiliateBannerActions}>
            <button
              type="button"
              className={styles.affiliateBannerPrimary}
              onClick={() => openAffiliateRegistration()}
            >
              {t('affiliateOpenRegistration')}
            </button>
            <button type="button" className={styles.affiliateBannerSecondary} onClick={dismissAffiliateBanner}>
              {t('affiliateLater')}
            </button>
          </div>
        </div>
      )}
      <Header onNavigate={setActivePage} />
      <main className={styles.main}>
        {renderPage(activePage, setActivePage)}
      </main>
      {activePage !== 'profile' && <BottomNav activePage={activePage} onNavigate={setActivePage} />}
    </div>
  );
};

const App = () => (
  <AuthProvider>
    <TradingProvider>
      <AppInner />
    </TradingProvider>
  </AuthProvider>
);

export default App;
