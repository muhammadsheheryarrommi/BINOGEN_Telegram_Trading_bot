# Phase 4 Handoff — Token Economy & Engagement

## Overview

Phase 4 adds monetization and engagement: token wallet, plan-based session costs, referrals, deposit reward architecture (admin-approved), Telegram automations, and dashboards.

**Phase:** 4 (builds on Phases 1–3; does not include Phase 5 features)

## Architecture

```
Telegram Mini App
    ├── Auth (initData + start_param referral)
    ├── Trading (session start → wallet deduct)
    ├── Profile → Token Dashboard
    └── Friends → Referral Dashboard

Backend (Express)
    ├── walletService — atomic balance + TokenTransaction ledger
    ├── referralService — codes, qualification, dashboard
    ├── depositRewardService — request/approve (no fake verification)
    ├── rewardProcessingEngine — referral rewards after qualification
    ├── automationService — centralized Telegram notifications
    ├── automationScheduler — node-cron campaigns
    └── sessionEngine — multi-trade/martingale + token gate

WebSocket Hub
    token_update | reward_granted | referral_added | session events
```

## Database Models

| Model | Purpose |
|-------|---------|
| `TokenWallet` | Per-user balances (tokenBalance, lifetime*, referral*, deposit*) |
| `TokenTransaction` | Immutable ledger (session_deduction, referral_reward, deposit_reward, manual_adjustment) |
| `Referral` | Referrer ↔ referred link, status (pending/qualified/rewarded) |
| `ReferralReward` | Granted referral payouts (dedup) |
| `DepositReward` | Deposit requests pending admin approval |
| `NotificationLog` | Automation deduplication |
| `User` (extended) | referralCode, referredBy, referralCount, referralRewardsEarned, lastActiveAt, etc. |

## Plan Token Costs

| Plan | Trades | Martingales/trade | Tokens |
|------|--------|-------------------|--------|
| Starter | 1 | 2 | 5 |
| Explorer | 2 | 3 | 8 |
| Balance | 3 | 4 | 15 |
| Elite | 4 | 5 | 24 |
| Titan | 10 | 7 | 80 |

Legacy aliases: `conservative`→starter, `balanced`→explorer, `aggressive`→balance.

## Referral Rules

- Unique `referralCode` per user; link: `https://t.me/{BOT_USERNAME}?startapp={CODE}`
- Capture via Mini App `start_param` on first auth (new users only)
- Qualification: referred user `partnerLinked` + first `completed` session
- Reward: **80 tokens** to referrer (configurable via `REFERRAL_REWARD_TOKENS`)
- Self-referrals and duplicate rewards blocked at DB/service layer

## Deposit Rewards

- Formula: `tokens = depositUsd × 2`
- **No automatic Partner API verification** (API does not expose deposits)
- Flow: user/admin request → `pending` → admin approve/reject via `ADMIN_API_SECRET`
- Architecture ready for future Partner webhook adapter

## Environment Variables

See `backend/.env.example` Phase 4 section:

- `BOT_USERNAME` — referral link generation
- `ADMIN_API_SECRET` — admin deposit/reward routes
- `REFERRAL_REWARD_TOKENS` — default 80
- `AUTOMATION_*` — scheduler toggles, thresholds, cron expressions

Bot process (`bot/.env`):

- `BOT_USERNAME`, `MINI_APP_SHORT_NAME` — `/start REFCODE` deep links with `startapp`

## Deployment

```bash
cd frontend && npm run build
cd ../backend && npm install
pm2 restart all --update-env
```

Set `ADMIN_API_SECRET` before enabling deposit approvals in production.

## Known Limitations

1. Deposit verification is manual/admin-only until Partner API supports webhooks.
2. Referral links require `BOT_USERNAME` (and bot `MINI_APP_SHORT_NAME` for `/start` deep links).
3. No token refunds after session start (by design).
4. Automation duplicate prevention uses `NotificationLog`; tune cron if volume grows.

## Related Docs

- `PHASE4_API.md` — route reference
- `PHASE4_TESTING_CHECKLIST.md` — QA steps
- `PHASE4_DELIVERY_REPORT.md` — readiness score and blockers
