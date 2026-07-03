import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TradingProvider } from './context/TradingContext';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import Trading from './pages/Trading';
import Statistics from './pages/Statistics';
import Friends from './pages/Friends';
import Support from './pages/Support';
import Profile from './pages/Profile';
import Onboarding from './pages/Onboarding';
import { t } from './i18n';
import { needsOnboarding } from './utils/onboardingState';
import styles from './App.module.css';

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
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const { user, loading, error, hasTelegram } = useAuth();

  const showOnboarding =
    hasTelegram && user && needsOnboarding(user, hasTelegram) && !onboardingDismissed;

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

  if (showOnboarding) {
    return <Onboarding onComplete={() => setOnboardingDismissed(true)} />;
  }

  return (
    <div className={styles.app}>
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
