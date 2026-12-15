/**
 * Lot 4.1 — AVOTE exclusivement Stripe MODE TEST.
 * Refuse clés Live / événements livemode / configs incohérentes.
 * Ne loggue jamais la valeur d’une clé.
 */

class StripeModeError extends Error {
  /**
   * @param {string} message
   * @param {string} [code]
   */
  constructor(message, code = "STRIPE_TEST_REQUIRED") {
    super(message);
    this.name = "StripeModeError";
    this.code = code;
  }
}

/**
 * Classifie une clé secrète sans l’exposer.
 * @param {unknown} secret
 * @returns {"missing" | "test" | "live" | "unknown"}
 */
function classifyStripeSecretKey(secret) {
  const s = String(secret || "").trim();
  if (!s) return "missing";
  if (s.startsWith("sk_test_")) return "test";
  if (s.startsWith("sk_live_")) return "live";
  if (s.startsWith("rk_test_")) return "test";
  if (s.startsWith("rk_live_")) return "live";
  return "unknown";
}

/**
 * @param {unknown} secret
 * @returns {"test"}
 */
function assertStripeSecretIsTest(secret) {
  const kind = classifyStripeSecretKey(secret);
  if (kind === "missing") {
    throw new StripeModeError(
      "STRIPE_SECRET_KEY manquant.",
      "STRIPE_SECRET_MISSING",
    );
  }
  if (kind === "live") {
    throw new StripeModeError(
      "AVOTE refuse les clés Stripe Live. Utilisez exclusivement une clé test (sk_test_…).",
      "STRIPE_LIVE_FORBIDDEN",
    );
  }
  if (kind !== "test") {
    throw new StripeModeError(
      "Clé Stripe non reconnue comme MODE TEST. AVOTE n’accepte que sk_test_…",
      "STRIPE_SECRET_INVALID",
    );
  }
  return "test";
}

/**
 * @param {{ livemode?: unknown } | null | undefined} obj
 * @param {string} [label]
 */
function assertStripeObjectIsTestMode(obj, label = "objet Stripe") {
  if (obj && obj.livemode === true) {
    throw new StripeModeError(
      `AVOTE refuse le MODE LIVE Stripe (${label}).`,
      "STRIPE_LIVEMODE_FORBIDDEN",
    );
  }
}

/**
 * Lecture env courante (sans exposer la clé).
 * @returns {{ configured: boolean; mode: "missing" | "test" | "live" | "unknown"; financialOpsAllowed: boolean }}
 */
function getStripeModeStatus() {
  const mode = classifyStripeSecretKey(process.env.STRIPE_SECRET_KEY);
  return {
    configured: mode !== "missing",
    mode,
    financialOpsAllowed: mode === "test",
  };
}

module.exports = {
  StripeModeError,
  classifyStripeSecretKey,
  assertStripeSecretIsTest,
  assertStripeObjectIsTestMode,
  getStripeModeStatus,
};
