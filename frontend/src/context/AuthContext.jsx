import React, { createContext, useContext, useEffect, useState } from 'react';
import { getUserProfile, loginWithTelegram } from '../services/api';

const AuthContext = createContext(null);

const mapUser = (u) => ({
  telegramId: u.telegramId,
  username: u.username ?? null,
  firstName: u.firstName,
  lastName: u.lastName ?? null,
  photoUrl: u.photoUrl ?? null,
  tokenBalance: u.tokenBalance ?? 100,
  lifetimeTokensEarned: u.lifetimeTokensEarned ?? 100,
  lifetimeTokensSpent: u.lifetimeTokensSpent ?? 0,
  referralTokensEarned: u.referralTokensEarned ?? 0,
  depositTokensEarned: u.depositTokensEarned ?? 0,
  referralCode: u.referralCode ?? null,
  language: u.language ?? 'en',
  partnerLinked: u.partnerLinked ?? false,
  partnerRegisteredAt: u.partnerRegisteredAt ?? null,
  onboardingCompletedAt: u.onboardingCompletedAt ?? null,
  accountMode: u.accountMode ?? 'demo',
  demoBalance: u.demoBalance ?? 10000,
  realBalance: u.realBalance ?? 0,
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasTelegram = Boolean(window.Telegram?.WebApp?.initData);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const tg = window.Telegram?.WebApp;
        const initData = tg?.initData;

        if (!initData) {
          const devUser = {
            firstName: 'Trader',
            lastName: '',
            username: 'trader',
            telegramId: '000000',
            photoUrl: null,
            tokenBalance: 100,
            lifetimeTokensEarned: 100,
            lifetimeTokensSpent: 0,
            referralTokensEarned: 0,
            depositTokensEarned: 0,
            language: 'en',
            partnerLinked: false,
            accountMode: 'demo',
            demoBalance: 50453.61,
            realBalance: 0,
          };
          setUser(devUser);
          try {
            sessionStorage.setItem('binogen_ui_lang', devUser.language);
          } catch {
            /* ignore */
          }
          setLoading(false);
          return;
        }

        const data = await loginWithTelegram(initData);
        let merged = mapUser(data.user);

        try {
          const prof = await getUserProfile();
          if (prof?.success && prof.user) {
            merged = mapUser(prof.user);
          }
        } catch {
          /* keep auth payload if profile fetch fails */
        }

        setUser(merged);
        try {
          sessionStorage.setItem('binogen_ui_lang', merged.language || 'en');
        } catch {
          /* ignore */
        }
      } catch (err) {
        const message = err?.response?.data?.error || err.message || 'Authentication failed';
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, error, hasTelegram }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
