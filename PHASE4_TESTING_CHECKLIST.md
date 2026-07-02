# Phase 4 Testing Checklist

## Prerequisites

- [ ] MongoDB running; `MONGO_URI` set
- [ ] `BOT_TOKEN`, `WEBAPP_URL` configured
- [ ] `BOT_USERNAME` set for referral links
- [ ] Optional: `ADMIN_API_SECRET` for deposit approval tests

## Token wallet

- [ ] New user auth creates `TokenWallet` with starter balance
- [ ] `GET /api/wallet` returns correct fields
- [ ] `GET /api/wallet/transactions` lists ledger entries
- [ ] Direct balance mutation is not possible via API (only via services)

## Session token deduction

- [ ] `GET /api/session/validate?strategyId=starter` shows required vs balance
- [ ] Starting session with sufficient tokens deducts immediately
- [ ] `TokenTransaction` type `session_deduction` created
- [ ] Insufficient balance returns `INSUFFICIENT_TOKENS`; session not created
- [ ] No double deduction on retry/race (concurrent start attempts)
- [ ] Frontend StrategyCard disables start when balance < cost
- [ ] WebSocket `token_update` received after deduction

## Plans (strategies)

- [ ] All 5 plans exposed via `/api/strategies` with trades, martingales, tokenCost
- [ ] Legacy IDs (conservative/balanced/aggressive) map correctly
- [ ] Session engine runs correct trade/martingale counts per plan

## Referrals

- [ ] User gets unique `referralCode` on first auth
- [ ] `GET /api/referrals` returns link, count, history
- [ ] New user with `start_param=CODE` sets `referredBy` (not self)
- [ ] Duplicate attach blocked for same referred user
- [ ] Qualification after partner link + first completed session
- [ ] Referrer receives 80 tokens once (`ReferralReward` dedup)
- [ ] WebSocket `referral_added` / `reward_granted` on grant
- [ ] Friends page: copy/share link, stats, recent list

## Deposit rewards (manual)

- [ ] `POST /rewards/deposits/request` creates pending record
- [ ] Approve with admin secret credits `usd × 2` tokens
- [ ] Reject does not credit
- [ ] `TokenTransaction` type `deposit_reward`
- [ ] **No** auto-credit from partner balance changes

## Telegram automations

- [ ] Welcome message on first auth (deduped)
- [ ] Session started/completed/summary notifications
- [ ] Martingale triggered notification
- [ ] Referral/deposit reward earned messages
- [ ] Low/zero token alerts (scheduler or trigger)
- [ ] Inactive / no-trade reminders (cron, configurable)
- [ ] `NotificationLog` prevents duplicate sends
- [ ] EN and FR message variants

## Frontend dashboards

- [ ] Profile: Token dashboard (balance, lifetime, transactions)
- [ ] Friends: referral dashboard fully wired
- [ ] Trading: plan cards show trades, martingales, cost, balance hint
- [ ] Header token badge updates on WS `token_update`

## Security

- [ ] Self-referral rejected
- [ ] Admin routes reject without secret
- [ ] Negative balance impossible after concurrent ops
- [ ] Replay of approve endpoint does not double-credit

## Regression (Phases 1–3)

- [ ] Telegram auth still works
- [ ] Partner onboarding / mock mode
- [ ] Session engine + martingale
- [ ] Live in-app session feed (no per-trade Telegram spam)
- [ ] WebSocket session updates

## Build & deploy

- [ ] `cd frontend && npm run build` succeeds
- [ ] `cd backend && node -e "require('./server')"` or `npm start` boots
- [ ] `GET /api/health` shows `phase: 4`
