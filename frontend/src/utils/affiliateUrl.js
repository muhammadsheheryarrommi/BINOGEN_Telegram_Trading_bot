/**
 * Partner registration URL from Vite env. Same base URL as AFFILIATE_REGISTRATION_URL on the bot.
 * Appends Telegram user id (and username when present) for tracking.
 */

function getBaseUrl() {
  return String(import.meta.env.VITE_AFFILIATE_REGISTRATION_URL || '').trim();
}

export function getAffiliateRegistrationBaseUrl() {
  return getBaseUrl();
}

export function buildTrackedAffiliateUrl() {
  const base = getBaseUrl();
  if (!base) return '';
  let url;
  try {
    url = new URL(base);
  } catch {
    return '';
  }
  const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp?.initDataUnsafe?.user : undefined;
  if (tg?.id != null) {
    url.searchParams.set('tg_user_id', String(tg.id));
  }
  if (tg?.username) {
    url.searchParams.set('tg_username', String(tg.username));
  }
  return url.toString();
}

export function openAffiliateRegistration() {
  const href = buildTrackedAffiliateUrl();
  if (!href) return false;
  const tg = window.Telegram?.WebApp;
  if (tg?.openLink) {
    tg.openLink(href, { try_instant_view: false });
  } else {
    window.open(href, '_blank', 'noopener,noreferrer');
  }
  return true;
}
