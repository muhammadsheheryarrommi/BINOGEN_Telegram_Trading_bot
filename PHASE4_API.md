# Phase 4 API Reference

All user routes require Telegram `initData` auth (existing middleware).

Base path: `/api`

## Wallet

### `GET /wallet`

Returns wallet snapshot for authenticated user.

```json
{
  "success": true,
  "wallet": {
    "tokenBalance": 100,
    "lifetimeTokensEarned": 100,
    "lifetimeTokensSpent": 0,
    "referralTokensEarned": 0,
    "depositTokensEarned": 0
  }
}
```

### `GET /wallet/transactions?limit=20`

```json
{
  "success": true,
  "transactions": [
    {
      "_id": "...",
      "type": "session_deduction",
      "amount": -5,
      "balanceBefore": 100,
      "balanceAfter": 95,
      "reason": "Starter session",
      "createdAt": "..."
    }
  ]
}
```

## Session validation

### `GET /session/validate?strategyId=starter`

Pre-flight token check (no deduction).

```json
{
  "success": true,
  "strategy": { "id": "starter", "tokenCost": 5, "tradesPerSession": 1, "maxMartingalePerTrade": 2 },
  "validation": {
    "sufficient": true,
    "tokenBalance": 100,
    "required": 5,
    "balanceAfter": 95
  }
}
```

Insufficient:

```json
{
  "validation": { "sufficient": false, "error": "INSUFFICIENT_TOKENS", "required": 80, "tokenBalance": 10 }
}
```

## Referrals

### `GET /referrals`

Referral dashboard payload (link, counts, recent referrals, reward history).

### `POST /referrals/validate`

Body: `{ "referralCode": "A1B2C3D4" }`

Returns `{ success: true, valid: true }` or 400/404 errors (self-referral, invalid code).

## Rewards & deposits

### `POST /rewards/deposits/request` (user)

Body: `{ "depositUsd": 100, "note": "optional" }`

Creates `DepositReward` in `pending` state (no balance credit until approved).

### `POST /rewards/deposits/:id/approve` (admin)

Header: `x-admin-secret: {ADMIN_API_SECRET}` or `Authorization: Bearer {ADMIN_API_SECRET}`

Credits `depositUsd × 2` tokens transactionally.

### `POST /rewards/deposits/:id/reject` (admin)

### `POST /rewards/process-referrals` (admin)

Processes qualified referrals and grants 80-token rewards (idempotent).

## Dashboard

### `GET /dashboard/summary`

Aggregated wallet + referral + recent activity for home/profile widgets.

## WebSocket events

After auth on `/ws`:

| Event | Payload |
|-------|---------|
| `token_update` | `{ tokenBalance, lifetimeTokensSpent, ... }` |
| `reward_granted` | `{ type, amount, reason }` |
| `referral_added` | `{ referredTelegramId, status }` |
| `session_update` | (existing Phase 2/3) |

## Error codes

| Code | Meaning |
|------|---------|
| `INSUFFICIENT_TOKENS` | Cannot start session |
| `SESSION_ALREADY_ACTIVE` | Concurrent session blocked |
| `INVALID_REFERRAL` | Bad or self referral code |

## Admin authentication

Routes under `/rewards/deposits/*/approve|reject` and `/rewards/process-referrals` use `adminAuth` middleware.

Set `ADMIN_API_SECRET` in production; never expose in frontend.
