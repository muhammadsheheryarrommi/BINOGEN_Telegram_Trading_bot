/**
 * Sanitize errors before sending to clients (no stack traces or internal details in production).
 */

const { config } = require('../config/env');

const SAFE_CLIENT_MESSAGES = {
  PARTNER_ERROR: 'Trading service temporarily unavailable. Please try again.',
  TIMEOUT: 'Request timed out. Please try again.',
  WS_TIMEOUT: 'Could not load live assets. Tap Refresh to try again.',
  WS_ASSETS: 'Could not load live assets. Tap Refresh to try again.',
  WS_CONNECT: 'Could not reach trading service. Tap Refresh to try again.',
  WS_AUTH: 'Trading session expired. Tap Retry Link or Refresh.',
  WS_TOKEN_EXPIRED: 'Trading session expired. Tap Retry Link or Refresh.',
  SESSION_BUSY: 'A session is already in progress.',
  SESSION_ALREADY_ACTIVE: 'A session is already in progress.',
  SESSION_INVALID: 'Unable to start session. Check your account and try again.',
  INSUFFICIENT_BALANCE: 'Insufficient live balance. Switch to Demo or fund your live account.',
};

function sanitizeForClient(err, fallback = 'An error occurred. Please try again.') {
  const isProd = config.nodeEnv === 'production';
  const code = err?.code;
  if (code && SAFE_CLIENT_MESSAGES[code]) {
    return SAFE_CLIENT_MESSAGES[code];
  }
  if (err?.statusCode && err.statusCode < 500) {
    return err.message || fallback;
  }
  if (isProd) {
    return fallback;
  }
  return err?.message || fallback;
}

function clientError(message, statusCode = 400, code = null) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

module.exports = { sanitizeForClient, clientError, SAFE_CLIENT_MESSAGES };
