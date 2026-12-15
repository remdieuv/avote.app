/**
 * Lot 4.2 — quantité Checkout (miroir FE, validation serveur fait foi).
 */

export const CHECKOUT_QTY_MIN = 1;
export const CHECKOUT_QTY_MAX = 50;

/**
 * @param {unknown} raw
 * @returns {number}
 */
export function clampCheckoutQuantity(raw) {
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n)) return CHECKOUT_QTY_MIN;
  return Math.min(CHECKOUT_QTY_MAX, Math.max(CHECKOUT_QTY_MIN, n));
}

/**
 * @param {number} unitAmountTtcCents
 * @param {number} quantity
 */
export function totalAmountTtcCents(unitAmountTtcCents, quantity) {
  const unit = Math.max(0, Math.trunc(Number(unitAmountTtcCents) || 0));
  const qty = clampCheckoutQuantity(quantity);
  return unit * qty;
}

/**
 * @param {number} cents
 * @returns {string}
 */
export function formatEurosFromCents(cents) {
  const n = Math.max(0, Math.trunc(Number(cents) || 0));
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(n / 100);
}
