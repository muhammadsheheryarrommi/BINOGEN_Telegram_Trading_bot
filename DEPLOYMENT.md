# Deployment — Phase 3

## Prerequisites

- Node.js 18+
- MongoDB
- Domain with HTTPS (required for Telegram Mini Apps)
- Telegram bot token + Mini App URL configured in BotFather

## Build Frontend

```bash
cd frontend
npm install
npm run build
```

Output: `frontend/dist/` — serve via nginx or static host.

Set production env before build:

```env
VITE_API_BASE_URL=https://api.yourdomain.com
VITE_WS_URL=wss://api.yourdomain.com/ws
```

## Run Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — production MUST include Partner credentials
npm start
```

## PM2 (recommended)

From project root:

```bash
pm2 start ecosystem.config.js
pm2 save
```

Processes:

- `binogen-backend` — API + WebSocket on `PORT` (default 5000)
- `binogen-bot` — Telegraf bot

## nginx Example

```nginx
# Mini App static files
server {
    listen 443 ssl;
    server_name app.yourdomain.com;

    root /var/www/binogen/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:5000/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /ws {
        proxy_pass http://127.0.0.1:5000/ws;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400;
    }
}
```

**WebSocket notes:**

- Use `proxy_http_version 1.1` and `Upgrade` headers
- Path must match `WS_PATH` (default `/ws`)
- Long `proxy_read_timeout` avoids idle disconnects

## CORS (production)

Set in `backend/.env`:

```env
WEBAPP_URL=https://app.yourdomain.com
NODE_ENV=production
```

Optional extra origins:

```env
CORS_EXTRA_ORIGINS=https://staging.yourdomain.com
```

Production does **not** allow open CORS (`origin: true`).

## Post-Deploy Checks

1. `curl https://api.yourdomain.com/health` → `partnerMockMode: false` in production
2. Open Mini App from Telegram → onboarding succeeds
3. Start a strategy session → WebSocket updates + Telegram notifications
4. `pm2 logs binogen-backend` — structured JSON logs for sessions

## Session Recovery After Restart

On MongoDB connect, the backend marks sessions stuck in active states (older than `SESSION_STALE_MINUTES`, default 30) as `completed` with error `Session interrupted`. Users must start a new session.
