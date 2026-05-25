# Deployment — Phase 3 (BINOGEN)

**Production domain:** `https://binogen.com`  
**Full Contabo checklist:** see [DEPLOY_BINOGEN_COM.md](./DEPLOY_BINOGEN_COM.md)

## Prerequisites

- Node.js 18+ (20+ recommended)
- MongoDB
- Domain **binogen.com** with DNS A → server IP
- HTTPS (required for Telegram Mini Apps)
- Telegram bot token + Mini App URL in BotFather

## Build Frontend

```bash
cd frontend
npm install
npm run build
```

Output: `frontend/dist/` — served by nginx at `https://binogen.com`.

**Same-host deploy (recommended):** leave `VITE_API_BASE_URL` and `VITE_WS_URL` unset. The app calls `/api` and `/ws` on the same domain.

Only set these if API is on a **different** host:

```env
VITE_API_BASE_URL=https://api.binogen.com
VITE_WS_URL=wss://api.binogen.com/ws
```

## Run Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — see DEPLOY_BINOGEN_COM.md
npm start
```

## PM2 (recommended)

From project root:

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

Processes:

- `binogen-backend` — API + WebSocket on `PORT` (default 5000), `exec_mode: fork`
- `binogen-bot` — Telegraf bot, `exec_mode: fork`

## nginx

Copy the site config:

```bash
sudo cp deploy/nginx/binogen.com.conf /etc/nginx/sites-available/binogen
sudo ln -sf /etc/nginx/sites-available/binogen /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d binogen.com -d www.binogen.com
```

See `deploy/nginx/binogen.com.conf` for `/api/` and `/ws` proxy rules.

## CORS (production)

In `backend/.env` and `bot/.env`:

```env
WEBAPP_URL=https://binogen.com
NODE_ENV=production
```

Optional:

```env
CORS_EXTRA_ORIGINS=https://www.binogen.com
```

## Post-Deploy Checks

1. `curl -s https://binogen.com/api/health`
2. Open Mini App from Telegram → onboarding succeeds
3. Start a strategy session → WebSocket + Telegram notifications
4. `pm2 logs binogen-backend`

## Session Recovery After Restart

On MongoDB connect, the backend marks sessions stuck in active states (older than `SESSION_STALE_MINUTES`, default 30) as `completed` with error `Session interrupted`. Users must start a new session.
