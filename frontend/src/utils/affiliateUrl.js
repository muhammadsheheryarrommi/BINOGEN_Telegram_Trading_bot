/**
 * Partner registration URL — Vite build env and/or runtime backend config.
 * Appends Telegram user id (and username when present) for tracking.
 */

const apiBase = import.meta.env.VITE_API_BASE_URL?.trim() || '/api';

let runtimeBaseUrl = '';
let configLoaded = false;
let configPromise = null;

function getViteBaseUrl() {
  return String(import.meta.env.VITE_AFFILIATE_REGISTRATION_URL || '').trim();
}

export function setRuntimeAffiliateBaseUrl(url) {
  runtimeBaseUrl = String(url || '').trim();
  configLoaded = true;
}

export function getAffiliateRegistrationBaseUrl() {
  return runtimeBaseUrl || getViteBaseUrl();
}

export async function ensureAffiliateConfig() {
  if (configLoaded) return getAffiliateRegistrationBaseUrl();
  if (configPromise) return configPromise;

  configPromise = (async () => {
    const viteUrl = getViteBaseUrl();
    if (viteUrl) {
      runtimeBaseUrl = viteUrl;
      configLoaded = true;
      return viteUrl;
    }
    try {
      const response = await fetch(`${apiBase}/config/public`);
      const data = await response.json();
      const url = String(data?.affiliateRegistrationUrl || '').trim();
      if (url) runtimeBaseUrl = url;
    } catch {
      /* keep empty — UI will show not configured */
    }
    configLoaded = true;
    return getAffiliateRegistrationBaseUrl();
  })();

  return configPromise;
}

export function buildTrackedAffiliateUrl() {
  const base = getAffiliateRegistrationBaseUrl();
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
