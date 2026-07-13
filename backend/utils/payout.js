/**
 * Normalize partner payout values to an integer percent (0–100).
 * Handles fractions (0.89 → 89) and strings like "89%".
 */
function normalizePayoutPercent(value) {
  if (value == null || value === '') return null;
  const cleaned = String(value).replace(/%/g, '').trim();
  let n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  if (n > 0 && n <= 1) n *= 100;
  if (n > 100) return null;
  return Math.round(n);
}

/** Best payout percent from common partner asset field names. */
function resolveAssetPayout(item = {}) {
  const candidates = [
    item.payout,
    item.max_payout,
    item.maxPayout,
    item.payoutPercent,
    item.profit,
  ];
  let best = null;
  for (const c of candidates) {
    const n = normalizePayoutPercent(c);
    if (n != null && (best == null || n > best)) best = n;
  }
  return best;
}

module.exports = { normalizePayoutPercent, resolveAssetPayout };
