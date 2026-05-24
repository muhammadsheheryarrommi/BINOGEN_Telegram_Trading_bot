# Phase 3 — Manual QA Checklist

## Environment

- [ ] Backend starts with mock mode (no Partner credentials) in development
- [ ] `GET /health` returns `partnerMockMode: true` in dev mock
- [ ] Production `.env` with credentials starts with `partnerMockMode: false`
- [ ] Production without credentials **fails startup** (expected)

## Authentication

- [ ] Open Mini App from Telegram — user loads without error
- [ ] Invalid/expired initData returns 401 on protected routes
- [ ] Browser preview shows local dev user (no crash)

## Partner Onboarding

- [ ] First launch triggers silent `/partner/onboard`
- [ ] `partnerLinked: true` after onboard
- [ ] Second launch returns `alreadyLinked` without error
- [ ] Balances visible in header after sync

## Session Engine

- [ ] Start **conservative** strategy — states progress: preparing → analyzing → signal → executing → waiting → win/loss → completed
- [ ] Telegram receives: session started, analysis, trade, result, summary (if notifications enabled)
- [ ] Cannot start second session while first is active (toast/error)
- [ ] Session completes with summary P/L on UI
- [ ] Tokens deducted once at session start
- [ ] After backend restart, stale session shows `completed` with interrupt message (if was mid-flight > stale window)

## Martingale

- [ ] On repeated losses, state shows `martingale` before next leg
- [ ] Stops after max steps for strategy
- [ ] Stops on first win
- [ ] Does not exceed 10 loop iterations (safety cap)

## Manual Trading (desk mode)

- [ ] CALL/PUT executes when partner linked
- [ ] Buttons disabled while session running
- [ ] Error toast on API failure (no white screen)

## WebSocket

- [ ] Session progress updates without full page refresh
- [ ] Reconnect after toggling airplane mode (within ~30s backoff)
- [ ] Only one active connection per user (no duplicate events)

## Account Mode

- [ ] Toggle demo/real updates balance label
- [ ] Toggle disabled during active session

## Security

- [ ] No `BOT_TOKEN` or Partner password in frontend bundle
- [ ] API errors in production do not expose stack traces
- [ ] CORS blocks unknown origins in production

## Copy / Compliance

- [ ] No “guaranteed profit” or “AI predicts wins” text
- [ ] Trade panel shows “Quick entry” (not “AI signal”)
- [ ] Mock mode banner visible when applicable

## Build

- [ ] `npm run frontend:build` succeeds
- [ ] `node --check backend/server.js` succeeds

## Sign-off

| Role | Name | Date | Pass |
|------|------|------|------|
| Dev | | | |
| Client | | | |
