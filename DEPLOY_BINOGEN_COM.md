# Deploy BINOGEN on Contabo — https://binogen.com

Step-by-step guide from **git pull** through **live Mini App**.  
Production URL (use **lowercase** everywhere): **`https://binogen.com`**

---

## Before you start

| Item | Who | Notes |
|------|-----|--------|
| DNS A record `@` → server IP | Client / registrar | Optional A `www` → same IP |
| Telegram `BOT_TOKEN` | You | Same token in `backend/.env` and `bot/.env` |
| MongoDB on server | Done | `mongodb://127.0.0.1:27017/binogen` |
| GitHub access | You | PAT for private repo pull |

---

## Part A — Pull latest code on the server

SSH to the VPS:

```bash
ssh root@YOUR_SERVER_IP
cd /var/www/binogen
git pull origin main
```

If `git pull` fails (auth):

```bash
cd /var/www
git clone https://github.com/Moonbridgesystems/BINOGEN_Telegram_Trading_bot.git binogen
cd binogen
```

---

## Part B — Environment files (not in git)

### 1. Backend

```bash
nano /var/www/binogen/backend/.env
```

Minimum production example:

```env
PORT=5000
NODE_ENV=production

MONGO_URI=mongodb://127.0.0.1:27017/binogen

BOT_TOKEN=YOUR_BOT_TOKEN_FROM_BOTFATHER
WEBAPP_URL=https://binogen.com

POCKET_EMAIL=
POCKET_API_PASSWORD=
POCKET_REF_ID=

ALLOW_PARTNER_MOCK_IN_PRODUCTION=true
```

Remove `ALLOW_PARTNER_MOCK_IN_PRODUCTION` (or set `false`) when client adds real Partner API credentials.

### 2. Bot

```bash
nano /var/www/binogen/bot/.env
```

```env
BOT_TOKEN=YOUR_BOT_TOKEN_FROM_BOTFATHER
WEBAPP_URL=https://binogen.com
```

**Must** start with `https://` — no trailing slash.

### 3. Test bot manually

```bash
cd /var/www/binogen/bot
node bot.js
```

Expected: `BINOGEN bot is running.`  
Press **Ctrl+C**.

---

## Part C — Install dependencies & build frontend

```bash
cd /var/www/binogen/backend && npm install
cd /var/www/binogen/bot && npm install
cd /var/www/binogen/frontend && npm install && npm run build
```

Same-host deploy: **do not** set `VITE_API_BASE_URL` — the app uses `/api` and `/ws` on `binogen.com`.

---

## Part D — PM2 (backend + bot)

```bash
cd /var/www/binogen
pm2 delete all
pm2 start ecosystem.config.js
pm2 save
pm2 status
```

Local API check:

```bash
curl -s http://127.0.0.1:5000/health
```

Both processes should be **online**.

---

## Part E — DNS (client)

At the domain registrar for **binogen.com**:

| Type | Host | Value |
|------|------|--------|
| A | `@` | Contabo server IP |
| A | `www` | Same IP (optional) |

Verify from the server:

```bash
dig +short binogen.com
```

---

## Part F — nginx

**Important:** Use the repo config as-is (HTTP only). Do **not** add `ssl_certificate` lines until after `certbot` runs.

```bash
sudo apt update
sudo apt install -y nginx
sudo cp /var/www/binogen/deploy/nginx/binogen.com.conf /etc/nginx/sites-available/binogen
sudo ln -sf /etc/nginx/sites-available/binogen /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Test HTTP (before SSL):

```bash
curl -I http://binogen.com
```

---

## Part G — SSL (Let’s Encrypt)

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d binogen.com -d www.binogen.com
```

Follow prompts (email, agree, redirect HTTP→HTTPS recommended).

```bash
sudo systemctl reload nginx
```

---

## Part H — BotFather

1. Open [@BotFather](https://t.me/BotFather)
2. Your bot → **Bot Settings** → **Menu Button** / **Web App**
3. Set URL exactly: **`https://binogen.com`**

Restart PM2 after any `.env` change:

```bash
pm2 restart all
```

---

## Part I — Production checks

```bash
curl -s https://binogen.com/api/health
curl -I https://binogen.com
pm2 status
pm2 logs binogen-bot --lines 20
```

In Telegram:

1. `/start` on your bot  
2. Tap **Open BINOGEN App**  
3. Login / onboarding  
4. Start a demo session (mock mode until `POCKET_*` are set)

---

## Part J — Updates later (code only)

```bash
cd /var/www/binogen
git pull origin main
cd frontend && npm run build
cd ..
pm2 restart all
```

`.env` files are **never** overwritten by `git pull`.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `WEBAPP_URL must start with https://` | Use `https://binogen.com` in `bot/.env` |
| Bot `errored` in PM2 | `cd bot && node bot.js` — read error line |
| Mini App blank / API errors | Check nginx `/api/` proxy; `pm2 logs binogen-backend` |
| CORS error in Telegram | `WEBAPP_URL` in `backend/.env` must match opened URL exactly |
| SSL fails | DNS must point to this server before `certbot` |
| `cannot load certificate ... fullchain.pem` | Remove SSL lines from nginx config; use HTTP-only file from repo, then run `certbot` |

---

## Go-live (client Partner API)

When the client sends Partner credentials:

```env
POCKET_EMAIL=...
POCKET_API_PASSWORD=...
POCKET_REF_ID=...
ALLOW_PARTNER_MOCK_IN_PRODUCTION=false
```

```bash
pm2 restart binogen-backend
curl -s https://binogen.com/api/health
```

`partnerMockMode` should be `false` in the health JSON.
