/**
 * Lot 4.4 — profil de facturation (validation + sérialisation).
 * Indépendant des profils organisateurs. Ne réécrit pas les factures historiques.
 */

const CLIENT_TYPES = Object.freeze({
  INDIVIDUAL: "individual",
  BUSINESS: "business",
});

/**
 * @param {unknown} value
 * @returns {"individual"|"business"}
 */
function normalizeClientType(value) {
  const v = String(value || "")
    .trim()
    .toLowerCase();
  if (v === "business" || v === "professionnel" || v === "organization" || v === "organisation") {
    return CLIENT_TYPES.BUSINESS;
  }
  return CLIENT_TYPES.INDIVIDUAL;
}

/**
 * @param {unknown} value
 * @param {number} max
 * @returns {string|null}
 */
function trimOrNull(value, max = 200) {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s) return null;
  return s.slice(0, max);
}

/**
 * @param {unknown} value
 * @returns {string|null}
 */
function normalizeCountryCode(value) {
  if (value == null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const up = raw.toUpperCase();
  if (!/^[A-Z]{2}$/.test(up)) return null;
  return up;
}

/**
 * @param {unknown} value
 * @returns {string|null}
 */
function normalizeBillingEmail(value) {
  const s = trimOrNull(value, 254);
  if (!s) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return null;
  return s.toLowerCase();
}

/**
 * Valide et normalise un body PUT profil.
 * @param {unknown} body
 * @returns {{ ok: true, data: object } | { ok: false, error: string, code: string }}
 */
function parseBillingProfileInput(body) {
  const raw = body && typeof body === "object" ? body : {};
  const clientType = normalizeClientType(raw.clientType);
  const firstName = trimOrNull(raw.firstName, 100);
  const lastName = trimOrNull(raw.lastName, 100);
  const companyName = trimOrNull(raw.companyName ?? raw.legalName, 200);
  const siret = trimOrNull(raw.siret, 32);
  const vatNumber = trimOrNull(raw.vatNumber, 32);
  const addressLine1 = trimOrNull(raw.addressLine1, 200);
  const addressLine2 = trimOrNull(raw.addressLine2, 200);
  const postalCode = trimOrNull(raw.postalCode, 20);
  const city = trimOrNull(raw.city, 100);
  const countryCode = normalizeCountryCode(raw.countryCode ?? raw.country);
  const billingEmail = normalizeBillingEmail(raw.billingEmail);

  if (raw.billingEmail != null && String(raw.billingEmail).trim() && !billingEmail) {
    return {
      ok: false,
      code: "INVALID_BILLING_EMAIL",
      error: "Adresse e-mail de facturation invalide.",
    };
  }
  if (raw.countryCode != null && String(raw.countryCode).trim() && !countryCode) {
    return {
      ok: false,
      code: "INVALID_COUNTRY",
      error: "Pays invalide (code ISO à 2 lettres).",
    };
  }

  let legalName = trimOrNull(raw.legalName, 200);
  if (!legalName) {
    if (clientType === CLIENT_TYPES.BUSINESS) {
      legalName = companyName;
    } else {
      legalName = [firstName, lastName].filter(Boolean).join(" ") || null;
    }
  }

  return {
    ok: true,
    data: {
      clientType,
      legalName,
      firstName,
      lastName,
      companyName:
        clientType === CLIENT_TYPES.BUSINESS ? companyName || legalName : companyName,
      siret,
      vatNumber,
      addressLine1,
      addressLine2,
      postalCode,
      city,
      countryCode,
      billingEmail,
    },
  };
}

/**
 * @param {object|null|undefined} row
 * @param {{ email?: string|null }} [user]
 */
function serializeBillingProfile(row, user = {}) {
  if (!row) {
    return {
      clientType: CLIENT_TYPES.INDIVIDUAL,
      legalName: null,
      firstName: null,
      lastName: null,
      companyName: null,
      siret: null,
      vatNumber: null,
      addressLine1: null,
      addressLine2: null,
      postalCode: null,
      city: null,
      countryCode: null,
      billingEmail: user.email ? String(user.email) : null,
      updatedAt: null,
    };
  }
  return {
    clientType: normalizeClientType(row.clientType),
    legalName: row.legalName || null,
    firstName: row.firstName || null,
    lastName: row.lastName || null,
    companyName: row.companyName || null,
    siret: row.siret || null,
    vatNumber: row.vatNumber || null,
    addressLine1: row.addressLine1 || null,
    addressLine2: row.addressLine2 || null,
    postalCode: row.postalCode || null,
    city: row.city || null,
    countryCode: row.countryCode || null,
    billingEmail: row.billingEmail || (user.email ? String(user.email) : null),
    updatedAt: row.updatedAt
      ? row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : String(row.updatedAt)
      : null,
  };
}

/**
 * Nom affiché Stripe Customer.
 * @param {ReturnType<typeof serializeBillingProfile>} profile
 * @param {{ email?: string|null, firstName?: string|null, lastName?: string|null }} user
 */
function resolveCustomerDisplayName(profile, user = {}) {
  if (profile?.clientType === CLIENT_TYPES.BUSINESS) {
    return (
      profile.companyName ||
      profile.legalName ||
      [user.firstName, user.lastName].filter(Boolean).join(" ") ||
      user.email ||
      "Client AVOTE"
    );
  }
  return (
    [profile?.firstName || user.firstName, profile?.lastName || user.lastName]
      .filter(Boolean)
      .join(" ") ||
    profile?.legalName ||
    user.email ||
    "Client AVOTE"
  );
}

/**
 * Prérequis vendeur / fiscaux (sans inventer de TVA).
 * Les factures Stripe utilisent la config Dashboard ; AVOTE ne force aucun taux.
 * @returns {{ ready: boolean, missing: string[], warnings: string[], notes: string[] }}
 */
function assessSellerFiscalReadiness() {
  /** @type {string[]} */
  const missing = [];
  /** @type {string[]} */
  const warnings = [];
  /** @type {string[]} */
  const notes = [];

  const sellerName = String(process.env.BILLING_SELLER_NAME || "").trim();
  const sellerAddress = String(process.env.BILLING_SELLER_ADDRESS || "").trim();
  const sellerSiret = String(process.env.BILLING_SELLER_SIRET || "").trim();
  const sellerVat = String(process.env.BILLING_SELLER_VAT || "").trim();
  const sellerEmail = String(process.env.BILLING_SELLER_EMAIL || "").trim();

  if (!sellerName) missing.push("BILLING_SELLER_NAME");
  if (!sellerAddress) missing.push("BILLING_SELLER_ADDRESS");
  if (!sellerSiret) warnings.push("BILLING_SELLER_SIRET (recommandé FR)");
  if (!sellerVat) warnings.push("BILLING_SELLER_VAT (si assujetti TVA)");
  if (!sellerEmail) warnings.push("BILLING_SELLER_EMAIL");

  notes.push(
    "Les factures sont générées nativement par Stripe (MODE TEST). Le nom / adresse vendeur et les paramètres fiscaux doivent être configurés dans le Dashboard Stripe et/ou via les variables BILLING_SELLER_*.",
  );
  notes.push(
    "AVOTE n’applique aucun taux de TVA arbitraire. Activez Stripe Tax ou configurez les taxes dans le Dashboard si requis.",
  );
  notes.push(
    "L’envoi automatique des factures par e-mail dépend des réglages Stripe (Customer emails / Invoice emails).",
  );

  return {
    ready: missing.length === 0,
    missing,
    warnings,
    notes,
    seller: {
      name: sellerName || null,
      address: sellerAddress || null,
      siret: sellerSiret || null,
      vatNumber: sellerVat || null,
      email: sellerEmail || null,
    },
  };
}

module.exports = {
  CLIENT_TYPES,
  normalizeClientType,
  parseBillingProfileInput,
  serializeBillingProfile,
  resolveCustomerDisplayName,
  assessSellerFiscalReadiness,
};
