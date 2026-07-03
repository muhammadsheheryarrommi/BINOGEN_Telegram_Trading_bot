const STORAGE_PREFIX = 'binogen_onboarding_';

export function isOnboardingComplete(user) {
  if (!user) return false;
  if (user.onboardingCompletedAt || user.partnerRegisteredAt) return true;
  if (!user.telegramId) return false;
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}${user.telegramId}`) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingCompleteLocal(telegramId) {
  if (!telegramId) return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${telegramId}`, '1');
  } catch {
    /* ignore */
  }
}

export function needsOnboarding(user, hasTelegram) {
  if (!hasTelegram) return false;
  return !isOnboardingComplete(user);
}
