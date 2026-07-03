/**
 * PM2 process file for VPS deployment.
 * Loads backend/.env and bot/.env so pm2 restart --update-env cannot wipe secrets.
 */
const fs = require('fs');
const path = require('path');

const root = __dirname;

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return {};
  const env = {};
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

const backendEnv = loadEnvFile(path.join(root, 'backend', '.env'));
const botEnv = loadEnvFile(path.join(root, 'bot', '.env'));

module.exports = {
  apps: [
    {
      name: 'binogen-backend',
      cwd: path.join(root, 'backend'),
      script: 'server.js',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        ...backendEnv,
      },
    },
    {
      name: 'binogen-bot',
      cwd: path.join(root, 'bot'),
      script: 'bot.js',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        ...botEnv,
      },
    },
  ],
};
