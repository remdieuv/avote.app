/**
 * Lot 4.2 — validation quantité achat activations (serveur = source de vérité).
 */

const CHECKOUT_QTY_MIN = 1;
const CHECKOUT_QTY_MAX = 50;

/**
 * @param {unknown} raw
 * @returns {{ ok: true; quantity: number } | { ok: false; code: string; error: string }}
 */
function parseCheckoutQuantity(raw) {
  if (raw == null || raw === "") {
    return { ok: true, quantity: CHECKOUT_QTY_MIN };
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    return {
      ok: false,
      code: "INVALID_QUANTITY",
      error: `Quantité invalide (entier ${CHECKOUT_QTY_MIN}–${CHECKOUT_QTY_MAX}).`,
    };
  }
  const trunc = Math.trunc(n);
  if (trunc !== n) {
    return {
      ok: false,
      code: "INVALID_QUANTITY",
      error: `Quantité invalide (entier ${CHECKOUT_QTY_MIN}–${CHECKOUT_QTY_MAX}).`,
    };
  }
  if (trunc < CHECKOUT_QTY_MIN || trunc > CHECKOUT_QTY_MAX) {
    return {
      ok: false,
      code: "INVALID_QUANTITY",
      error: `Quantité hors bornes (${CHECKOUT_QTY_MIN}–${CHECKOUT_QTY_MAX}).`,
    };
  }
  return { ok: true, quantity: trunc };
}

/**
 * Montant TTC attendu (centimes) = prix unitaire catalogue × qty.
 * Ne jamais faire confiance à un montant envoyé par le FE.
 * @param {number} unitAmountTtcCents
 * @param {number} quantity
 */
function expectedAmountTtcCents(unitAmountTtcCents, quantity) {
  const unit = Math.max(0, Math.trunc(Number(unitAmountTtcCents) || 0));
  const qty = Math.max(0, Math.trunc(Number(quantity) || 0));
  return unit * qty;
}

/**
 * Credits à attribuer depuis metadata Stripe (serveur).
 * @param {Record<string, string> | null | undefined} metadata
 * @param {{ lineQuantity?: unknown }} [opts]
 */
function resolveActivationCreditsFromSession(metadata, opts = {}) {
  const fromMetaQty = parseCheckoutQuantity(metadata?.quantity);
  const fromMetaCredits = parseCheckoutQuantity(metadata?.credits);
  const fromLine = parseCheckoutQuantity(opts.lineQuantity);
  if (fromLine.ok && opts.lineQuantity != null && opts.lineQuantity !== "") {
    return fromLine.quantity;
  }
  if (fromMetaCredits.ok && metadata?.credits != null && metadata?.credits !== "") {
    return fromMetaCredits.quantity;
  }
  if (fromMetaQty.ok) return fromMetaQty.quantity;
  return CHECKOUT_QTY_MIN;
}

module.exports = {
  CHECKOUT_QTY_MIN,
  CHECKOUT_QTY_MAX,
  parseCheckoutQuantity,
  expectedAmountTtcCents,
  resolveActivationCreditsFromSession,
};
