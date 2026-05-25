# API Setup — Phase 3

## Backend Environment

Copy `backend/.env.example` to `backend/.env` and set:

### Required (all environments)

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/binogen
BOT_TOKEN=your_telegram_bot_token
WEBAPP_URL=https://binogen.com
```

### Partner API (production)

Official reference: **`partners-api-docs.md`** (client-provided).

```env
POCKET_EMAIL=partner@example.com
POCKET_API_PASSWORD=your_partner_password
POCKET_REF_ID=your_referral_uid
# Optional (defaults shown):
# POCKET_API_URL=https://partners-po.com/partner-api
# POCKET_WS_URL=https://ws.partners-po.com
# PARTNER_USER_SECRET=optional_secret_for_telegram_user_passwords
```

When `POCKET_EMAIL` and `POCKET_API_PASSWORD` are set, the backend uses **live mode** (HTTP + Socket.IO per docs).

### Development / testing without credentials

Leave Partner fields empty. Mock mode activates automatically:

- Simulated register/login/balances/trades
- Safe random win/loss for session testing
- Banner in UI: “Partner API mock mode”

### Production mock guardrails

| Variable | Effect |
|----------|--------|
| (credentials missing) | **Server refuses to start** in `NODE_ENV=production` |
| `PARTNER_MOCK_MODE=true` | Forces mock (blocked in production unless allowed below) |
| `ALLOW_PARTNER_MOCK_IN_PRODUCTION=true` | Permits mock in production (test deploys only) |

## Frontend Environment

Copy `frontend/.env.example` to `frontend/.env` if needed:

```env
# Production API (when not using nginx /api proxy)
# Same-host production: leave VITE_* unset (see DEPLOY_BINOGEN_COM.md)
# VITE_API_BASE_URL=https://api.binogen.com
# VITE_WS_URL=wss://api.binogen.com/ws
# VITE_AFFILIATE_REGISTRATION_URL=https://partner.example/register
```

## API Routes

| Method | Path | Auth |
|--------|------|------|
| POST | `/auth/telegram` | body `initData` |
| GET | `/user/profile` | `x-telegram-init-data` |
| POST | `/partner/onboard` | initData header |
| GET | `/partner/assets` | initData header |
| GET | `/partner/balances` | initData header |
| POST | `/partner/account-mode` | initData header |
| GET | `/session/strategies` | public |
| POST | `/session/start` | initData header |
| GET | `/session/active` | initData header |
| POST | `/trading/execute` | initData header |
| WS | `/ws` | message `{ type: "auth", initData }` |

## Health Checks

- `GET /health` — includes `partnerMockMode` flag
- `GET /health/db` — MongoDB state

## Live API mapping (implemented)

| Feature | Protocol | Path / event |
|---------|----------|----------------|
| Partner login | HTTP POST | `/partner-auth/login` |
| User register | HTTP POST | `/user-auth/register` |
| User login | HTTP POST | `/user-auth/login` |
| Balances | HTTP GET | `/user/balances` |
| Assets list | WebSocket listen | `common.assets_list` |
| Demo / real trades | WebSocket emit | `user.demo.open_trade` / `user.real.open_trade` |

Implementation: `backend/services/partnerApiService.js`, `backend/services/partnerWsService.js`

Never commit real credentials. Use `.env` only on the server.
