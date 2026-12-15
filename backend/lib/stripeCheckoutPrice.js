/**
 * Lot 4.2 bis — validation Price Stripe avant Checkout.
 * Le catalogue peut afficher un montant (OfferPrice) alors que stripePriceId DB
 * est stale / live / introuvable pour la clé TEST → session.create échoue.
 * On retrieve + vérifie MODE TEST, puis fallback env si besoin.
 * Ne loggue jamais la clé secrète ni l’ID de prix complet si évitable.
 */

const { stripePriceIdForPack } = require("./participantPacks");
const {
  StripeModeError,
  assertStripeObjectIsTestMode,
} = require("./stripeModeGuard");

class CheckoutPriceError extends Error {
  /**
   * @param {string} message
   * @param {string} code
   * @param {number} [status]
   */
  constructor(message, code, status = 503) {
    super(message);
    this.name = "CheckoutPriceError";
    this.code = code;
    this.status = status;
  }
}

/**
 * @param {unknown} id
 * @returns {string}
 */
function normalizePriceId(id) {
  return String(id || "").trim();
}

/**
 * Préfixe sûr pour logs (jamais l’ID complet si long).
 * @param {string} priceId
 */
function priceIdLogHint(priceId) {
  const s = normalizePriceId(priceId);
  if (!s) return "(empty)";
  if (s.length <= 12) return s.slice(0, 4) + "…";
  return `${s.slice(0, 8)}…${s.slice(-4)}`;
}

/**
 * @param {import("stripe").Stripe.Price} price
 * @param {string} label
 */
function assertPriceUsableForPaymentCheckout(price, label = "price") {
  assertStripeObjectIsTestMode(price, label);
  if (!price || price.object !== "price") {
    throw new CheckoutPriceError(
      "Price Stripe invalide.",
      "STRIPE_PRICE_INVALID",
    );
  }
  if (price.active === false) {
    throw new CheckoutPriceError(
      "Price Stripe inactif.",
      "STRIPE_PRICE_INACTIVE",
    );
  }
  if (String(price.type || "") === "recurring") {
    throw new CheckoutPriceError(
      "Price Stripe récurrent incompatible avec le Checkout paiement unique.",
      "STRIPE_PRICE_RECURRING",
    );
  }
  const usage = price.recurring?.usage_type;
  if (usage === "metered") {
    throw new CheckoutPriceError(
      "Price Stripe metered incompatible avec une quantité Checkout.",
      "STRIPE_PRICE_METERED",
    );
  }
}

/**
 * @param {import("stripe").Stripe} stripe
 * @param {string} priceId
 */
async function retrieveUsableCheckoutPrice(stripe, priceId) {
  const id = normalizePriceId(priceId);
  if (!id) {
    throw new CheckoutPriceError(
      "Price Stripe manquant.",
      "STRIPE_PRICE_MISSING",
    );
  }
  if (!id.startsWith("price_")) {
    throw new CheckoutPriceError(
      "Identifiant Price Stripe invalide.",
      "STRIPE_PRICE_INVALID",
    );
  }
  let price;
  try {
    price = await stripe.prices.retrieve(id);
  } catch (e) {
    const code = String(e?.code || "");
    const type = String(e?.type || "");
    console.error(
      "stripeCheckoutPrice retrieve failed",
      priceIdLogHint(id),
      type || "error",
      code || e?.message || e,
    );
    if (code === "resource_missing" || e?.statusCode === 404) {
      throw new CheckoutPriceError(
        "Price Stripe introuvable pour la clé TEST.",
        "STRIPE_PRICE_MISSING",
      );
    }
    if (e instanceof StripeModeError || e instanceof CheckoutPriceError) {
      throw e;
    }
    throw new CheckoutPriceError(
      "Impossible de valider le Price Stripe.",
      "STRIPE_PRICE_UNAVAILABLE",
    );
  }
  assertPriceUsableForPaymentCheckout(price, "price");
  return price;
}

/**
 * Choisit un Price utilisable : candidats catalogue puis env pack.
 * @param {import("stripe").Stripe} stripe
 * @param {{
 *   pack: 50|100|250|500|1000;
 *   catalogPriceId?: unknown;
 * }} opts
 * @returns {Promise<{ priceId: string; source: "catalog" | "env_fallback"; price: import("stripe").Stripe.Price }>}
 */
async function resolveUsableCheckoutPriceId(stripe, opts) {
  const pack = opts.pack;
  const catalogId = normalizePriceId(opts.catalogPriceId);
  const envId = normalizePriceId(stripePriceIdForPack(pack));

  /** @type {{ id: string; source: "catalog" | "env_fallback" }[]} */
  const candidates = [];
  if (catalogId) {
    candidates.push({ id: catalogId, source: "catalog" });
  }
  if (envId && envId !== catalogId) {
    candidates.push({ id: envId, source: "env_fallback" });
  }

  if (!candidates.length) {
    throw new CheckoutPriceError(
      `Price Stripe manquant pour le pack ${pack}.`,
      "STRIPE_PRICE_MISSING",
    );
  }

  /** @type {CheckoutPriceError | StripeModeError | null} */
  let lastErr = null;
  for (const c of candidates) {
    try {
      const price = await retrieveUsableCheckoutPrice(stripe, c.id);
      if (c.source === "env_fallback") {
        console.warn(
          "stripeCheckoutPrice: fallback env utilisé (catalogue Price inutilisable)",
          "pack=",
          pack,
          "hint=",
          priceIdLogHint(catalogId),
        );
      }
      return { priceId: c.id, source: c.source, price };
    } catch (e) {
      if (e instanceof StripeModeError) {
        // Live / incohérence mode : ne pas masquer en enchaînant.
        throw e;
      }
      if (e instanceof CheckoutPriceError) {
        lastErr = e;
        continue;
      }
      lastErr = new CheckoutPriceError(
        "Impossible de valider le Price Stripe.",
        "STRIPE_PRICE_UNAVAILABLE",
      );
    }
  }

  throw (
    lastErr ||
    new CheckoutPriceError(
      `Price Stripe manquant pour le pack ${pack}.`,
      "STRIPE_PRICE_MISSING",
    )
  );
}

/**
 * Réponse API sûre pour une erreur Stripe (pas de secrets).
 * @param {unknown} err
 */
function stripeErrorPayload(err) {
  const type = String(err?.type || "").trim() || undefined;
  const code = String(err?.code || "").trim() || undefined;
  const param = String(err?.param || "").trim() || undefined;
  const statusCode = Number(err?.statusCode);
  return {
    error: "STRIPE_CHECKOUT_FAILED",
    message: "Impossible de créer la session de paiement Stripe.",
    stripeType: type,
    stripeCode: code,
    stripeParam: param,
    status: Number.isFinite(statusCode) && statusCode >= 400 ? statusCode : 500,
  };
}

/**
 * Log Stripe sans dump de secret / objet complet.
 * @param {string} route
 * @param {unknown} err
 */
function logStripeCheckoutError(route, err) {
  console.error(
    route,
    "stripe_error",
    String(err?.type || err?.name || "Error"),
    String(err?.code || ""),
    String(err?.param || ""),
    String(err?.message || err).slice(0, 180),
  );
}

/**
 * Metadata Checkout : omet les valeurs vides (évite unset ambigu).
 * @param {Record<string, string | number | null | undefined>} raw
 * @returns {Record<string, string>}
 */
function compactCheckoutMetadata(raw) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [k, v] of Object.entries(raw || {})) {
    if (v == null) continue;
    const s = String(v).trim();
    if (!s) continue;
    out[k] = s;
  }
  return out;
}

module.exports = {
  CheckoutPriceError,
  normalizePriceId,
  priceIdLogHint,
  assertPriceUsableForPaymentCheckout,
  retrieveUsableCheckoutPrice,
  resolveUsableCheckoutPriceId,
  stripeErrorPayload,
  logStripeCheckoutError,
  compactCheckoutMetadata,
};
