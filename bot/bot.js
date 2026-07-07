require('dotenv').config();
const { Telegraf, Markup } = require('telegraf');

const BOT_TOKEN = process.env.BOT_TOKEN;
const WEBAPP_URL = process.env.WEBAPP_URL;
const BOT_USERNAME = (process.env.BOT_USERNAME || '').trim().replace('@', '');
const MINI_APP_SHORT_NAME = (process.env.MINI_APP_SHORT_NAME || '').trim();
const PROXY_URL = process.env.PROXY_URL;
const AFFILIATE_REGISTRATION_URL = (process.env.AFFILIATE_REGISTRATION_URL || '').trim();

if (!BOT_TOKEN) {
  console.error('[Startup] BOT_TOKEN is required — create bot/.env (not in git)');
  process.exit(1);
}

if (!WEBAPP_URL) {
  console.error('[Startup] WEBAPP_URL is required — set HTTPS Mini App URL in bot/.env');
  process.exit(1);
}

if (!WEBAPP_URL.startsWith('https://')) {
  console.error('[Startup] WEBAPP_URL must start with https://');
  process.exit(1);
}

async function createTelegramAgent() {
  if (!PROXY_URL) return undefined;
  if (PROXY_URL.startsWith('socks')) {
    const { SocksProxyAgent } = await import('socks-proxy-agent');
    console.log('Using SOCKS proxy for Telegram API');
    return new SocksProxyAgent(PROXY_URL);
  }
  const { HttpsProxyAgent } = await import('https-proxy-agent');
  console.log('Using HTTP(S) proxy for Telegram API');
  return new HttpsProxyAgent(PROXY_URL);
}

function buildAffiliateRegistrationUrl(telegramId, username) {
  if (!AFFILIATE_REGISTRATION_URL) return null;
  try {
    const url = new URL(AFFILIATE_REGISTRATION_URL);
    if (telegramId != null) url.searchParams.set('tg_user_id', String(telegramId));
    if (username) url.searchParams.set('tg_username', String(username));
    return url.toString();
  } catch {
    return null;
  }
}

function escapeHtml(text) {
  if (!text) return '';
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const getLang = (ctx) => {
  const code = ctx.from?.language_code || 'en';
  return code.startsWith('fr') ? 'fr' : 'en';
};

const MESSAGES = {
  en: {
    welcome: (name) =>
      `<b>Welcome to BINOGEN, ${escapeHtml(name)}!</b>\n\n` +
      'Complete your trading account registration in the app to activate your workspace.\n\n' +
      '• Sign up through our secure registration link\n' +
      '• Practice balance and performance overview\n' +
      '• Token rewards and referral program\n\n' +
      'Tap below to start registration:',
    openApp: 'Sign Up — Open App',
    help:
      '<b>BINOGEN</b>\n\n' +
      '<b>Commands</b>\n' +
      '/start — Open the Mini App\n' +
      '/help — This message\n\n' +
      'This assistant opens your secure web workspace. For funding and execution status, use in-app Support.',
    onboard1:
      '<b>Account ready</b>\n\n' +
      'Your workspace includes <b>100 starter tokens</b> for upcoming signal and session features. ' +
      'Accrual rules follow your plan once billing is live.',
    onboard2:
      '<b>How it works</b>\n\n' +
      '1. Open the app and create your trading account\n' +
      '2. Return to the app and tap Continue\n' +
      '3. Access your dashboard, strategies, and sessions\n\n' +
      'Questions? Open Support inside the app.',
    openAppBtn: 'Open Sign Up',
    registerOnboard:
      '<b>Trading account</b>\n\n' +
      'Complete registration on our registration page to deposit and continue onboarding. ' +
      'Your Telegram ID is added to the link for tracking.',
    registerBtn: 'Open registration and deposits',
    referralWelcome: (code) =>
      `<b>Referral active</b>\n\nCode <code>${escapeHtml(code)}</code> was applied. ` +
      'Open the app to complete signup and link your account.',
  },
  fr: {
    welcome: (name) =>
      `<b>Bienvenue sur BINOGEN, ${escapeHtml(name)} !</b>\n\n` +
      'Créez votre compte de trading dans l’app pour activer votre espace.\n\n' +
      '• Inscription via notre lien sécurisé\n' +
      '• Solde d’entraînement et aperçu des performances\n' +
      '• Jetons et programme de parrainage\n\n' +
      'Appuyez ci-dessous pour commencer l’inscription :',
    openApp: "S'inscrire — Ouvrir l'app",
    help:
      '<b>BINOGEN</b>\n\n' +
      '<b>Commandes</b>\n' +
      '/start — Ouvrir la Mini App\n' +
      '/help — Ce message\n\n' +
      'Cet assistant ouvre votre espace web sécurisé. Pour le statut des fonds et de l’exécution, utilisez le support in-app.',
    onboard1:
      '<b>Compte prêt</b>\n\n' +
      'Votre espace inclut <b>100 jetons de départ</b> pour les futures fonctions signaux et sessions. ' +
      'Les règles d’accumulation suivent votre formule lorsque la facturation est active.',
    onboard2:
      '<b>Comment ça marche</b>\n\n' +
      '1. Ouvrez l’app et créez votre compte de trading\n' +
      '2. Revenez dans l’app et appuyez sur Continuer\n' +
      '3. Accédez au tableau de bord, aux stratégies et aux sessions\n\n' +
      'Des questions ? Ouvrez Support dans l’app.',
    openAppBtn: "Ouvrir l'inscription",
    registerOnboard:
      '<b>Compte de trading</b>\n\n' +
      'Finalisez l’inscription sur notre page d’inscription pour déposer et poursuivre l’onboarding. ' +
      'Votre ID Telegram est ajouté au lien pour le suivi.',
    registerBtn: 'Inscription et dépôts',
    referralWelcome: (code) =>
      `<b>Parrainage actif</b>\n\nLe code <code>${escapeHtml(code)}</code> a été appliqué. ` +
      'Ouvrez l’app pour finaliser l’inscription et lier votre compte.',
  },
};

function buildWebAppOpenUrl(referralCode) {
  const code = String(referralCode || '').trim();
  if (code && BOT_USERNAME && MINI_APP_SHORT_NAME) {
    return `https://t.me/${BOT_USERNAME}/${MINI_APP_SHORT_NAME}?startapp=${encodeURIComponent(code)}`;
  }
  return WEBAPP_URL;
}

function registerHandlers(bot) {
  bot.start(async (ctx) => {
    const lang = getLang(ctx);
    const msg = MESSAGES[lang];
    const firstName = ctx.from?.first_name || 'Trader';
    const referralCode = (ctx.startPayload || '').trim();
    const appUrl = buildWebAppOpenUrl(referralCode);

    await ctx.reply(msg.welcome(firstName), {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([[Markup.button.webApp(msg.openApp, appUrl)]]),
    });

    if (referralCode) {
      await ctx.reply(msg.referralWelcome(referralCode), { parse_mode: 'HTML' });
    }

    await new Promise((r) => setTimeout(r, 700));
    await ctx.reply(msg.onboard1, { parse_mode: 'HTML' });

    await new Promise((r) => setTimeout(r, 550));
    await ctx.reply(msg.onboard2, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([[Markup.button.webApp(msg.openAppBtn, appUrl)]]),
    });

    const regUrl = buildAffiliateRegistrationUrl(ctx.from?.id, ctx.from?.username);
    if (regUrl) {
      await new Promise((r) => setTimeout(r, 550));
      await ctx.reply(msg.registerOnboard, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([[Markup.button.url(msg.registerBtn, regUrl)]]),
      });
    }
  });

  bot.help((ctx) => {
    const lang = getLang(ctx);
    const msg = MESSAGES[lang];
    const regUrl = buildAffiliateRegistrationUrl(ctx.from?.id, ctx.from?.username);
    const extra = regUrl ? Markup.inlineKeyboard([[Markup.button.url(msg.registerBtn, regUrl)]]) : {};
    return ctx.reply(msg.help, { parse_mode: 'HTML', ...extra });
  });
}

async function main() {
  const agent = await createTelegramAgent();
  const bot = new Telegraf(BOT_TOKEN, { telegram: { agent } });
  registerHandlers(bot);

  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));

  console.log('Connecting to Telegram API...');
  await bot.launch();
  console.log('BINOGEN bot is running.');
}

main().catch((err) => {
  console.error('Failed to launch bot:', err.message);
  process.exit(1);
});
