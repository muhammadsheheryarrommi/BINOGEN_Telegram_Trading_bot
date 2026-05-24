/**
 * Structured JSON logging for sessions, trades, and errors.
 */

const { config } = require('../config/env');

function log(level, category, message, meta = {}) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    category,
    message,
    env: config.nodeEnv,
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

module.exports = {
  info: (category, message, meta) => log('info', category, message, meta),
  warn: (category, message, meta) => log('warn', category, message, meta),
  error: (category, message, meta) => log('error', category, message, meta),
};
