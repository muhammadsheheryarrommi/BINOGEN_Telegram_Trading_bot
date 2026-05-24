const mongoose = require('mongoose');

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

function isDbUnavailableError(err) {
  return /buffering timed out|ECONNREFUSED|not connected|MongoDB/i.test(err?.message || '');
}

function profileFromTelegramUser(tgUser = {}) {
  const language = (tgUser.language_code || 'en').startsWith('fr') ? 'fr' : 'en';
  return {
    telegramId: String(tgUser.id || '000000'),
    username: tgUser.username || null,
    firstName: tgUser.first_name || 'Trader',
    lastName: tgUser.last_name || null,
    photoUrl: tgUser.photo_url || null,
    tokenBalance: 100,
    language,
    partnerLinked: false,
    accountMode: 'demo',
    demoBalance: 10000,
    realBalance: 0,
    createdAt: new Date().toISOString(),
    mockPersistence: true,
  };
}

module.exports = {
  isDbConnected,
  isDbUnavailableError,
  profileFromTelegramUser,
};
