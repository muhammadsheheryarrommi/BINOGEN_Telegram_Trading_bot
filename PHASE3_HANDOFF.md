# Phase 3 Handoff — BINOGEN Mini App

## What Phase 3 Delivers

- Partner API integration layer (live + mock fallback)
- Silent Telegram user onboarding with referral linking
- Trading session engine with martingale progression
- Demo/real account mode and balance sync
- WebSocket live updates for sessions and balances
- Telegram notifications for session lifecycle (EN/FR)
- Production-hardened env validation and error sanitization

## Architecture

| Layer | Stack |
|-------|--------|
| Frontend | React + Vite, internal page state, WebSocket client |
| Backend | Node.js + Express + MongoDB |
| Bot | Telegraf (`/start`, Mini App button) |
| Notifications | Backend → Telegram Bot API (same `BOT_TOKEN`) |

## Key Files

- `backend/services/sessionEngine.js` — session lifecycle
- `backend/services/partnerApiService.js` — Partner HTTP client
- `backend/services/wsHub.js` — WebSocket hub
- `backend/config/env.js` — startup validation
- `frontend/src/context/TradingContext.jsx` — trading state + WS

## Session States

`preparing` → `analyzing` → `signal_generated` → `executing` → `waiting_result` → `win` | `loss` → `martingale` (optional) → `completed`

## Safety Notes

- No autonomous AI trading; no profit guarantees in copy or logic
- Mock mode for development only; production requires Partner credentials (see `API_SETUP.md`)
- Stale sessions are closed safely on server restart (not auto-resumed)

## Related Docs

- [API_SETUP.md](./API_SETUP.md) — Partner credentials and env
- [DEPLOYMENT.md](./DEPLOYMENT.md) — VPS, PM2, nginx, WebSocket
- [TESTING_CHECKLIST.md](./TESTING_CHECKLIST.md) — manual QA steps

## Production Readiness Score: **82 / 100**

| Area | Score | Notes |
|------|-------|--------|
| Session engine | 85 | State machine, locks, stale recovery |
| Partner API | 75 | Adapter ready; live endpoints depend on client credentials |
| Security | 88 | initData on protected routes, prod CORS, no secret leak |
| Frontend UX | 80 | Loading/disabled states; browser preview limited |
| Observability | 78 | Structured JSON logs; no external APM |
| Tests | 40 | Manual checklist only (no automated suite yet) |

## Remaining External Dependencies

1. Valid Pocket Option Partner API credentials and confirmed endpoint paths
2. MongoDB instance (Atlas or VPS)
3. Telegram bot + Mini App URL in BotFather
4. HTTPS domain + nginx for production Mini App
5. Optional: affiliate registration URL for funding CTAs

## Known Limitations

- Partner API HTTP paths are conventional placeholders until mapped to your provider’s spec
- Browser preview cannot run full Telegram auth/sessions
- Session loop runs in-process (single-node); horizontal scaling would need a job queue
- No automated integration test suite in repo yet
