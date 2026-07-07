/**
 * Onboarding gate state.
 *
 * The server is the single source of truth: a user has completed onboarding
 * only when the backend reports `onboardingCompletedAt`. This keeps behavior
 * predictable — resetting the field in the database reliably shows the Sign Up
 * screen again (no device-local flag can permanently suppress it).
 */

export function isOnboardingComplete(user) {
  if (!user) return false;
  return Boolean(user.onboardingCompletedAt);
}

export function needsOnboarding(user, hasTelegram) {
  if (!hasTelegram) return false;
  if (!user) return false;
  return !isOnboardingComplete(user);
}
