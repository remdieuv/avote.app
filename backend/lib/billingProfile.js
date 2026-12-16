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
 * Prérequis vendeur / fiscaux (admin only — sans inventer de TVA).
 * Les factures Stripe utilisent surtout le Dashboard ; les env Railway
 * BILLING_SELLER_* servent au statut interne AVOTE, pas à inventer un régime.
 * @returns {{ ready: boolean, missing: string[], warnings: string[], notes: string[], placements: object[], seller: object }}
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
  if (!sellerSiret) warnings.push("BILLING_SELLER_SIRET");
  if (!sellerVat) warnings.push("BILLING_SELLER_VAT");
  if (!sellerEmail) warnings.push("BILLING_SELLER_EMAIL");

  /** Emplacements attendus (manuel — aucune valeur inventée). */
  const placements = [
    {
      key: "BILLING_SELLER_NAME",
      expected: "Raison sociale / nom commercial AVOTE (texte libre réel)",
      where: "Railway → Variables d’environnement (backend) ; miroir Dashboard Stripe → Settings → Business → Public details / Business name",
    },
    {
      key: "BILLING_SELLER_ADDRESS",
      expected: "Adresse légale complète du vendeur",
      where: "Railway env ; Dashboard Stripe → Settings → Business → Business details / Address",
    },
    {
      key: "BILLING_SELLER_SIRET",
      expected: "SIRET (ou identifiant local) si applicable — ne pas inventer",
      where: "Railway env ; éventuellement champ légal / Tax ID Dashboard Stripe",
    },
    {
      key: "BILLING_SELLER_VAT",
      expected: "N° TVA intracommunautaire si assujetti — laisser vide sinon ; ne pas inventer",
      where: "Railway env ; Dashboard Stripe → Tax IDs / Business settings",
    },
    {
      key: "BILLING_SELLER_EMAIL",
      expected: "E-mail de contact facturation (ex. contact@avote.app)",
      where: "Railway env ; Dashboard Stripe → Public details / Support email",
    },
    {
      key: "STRIPE_DASHBOARD_BRANDING",
      expected: "Logo, couleurs, nom affiché sur factures PDF",
      where: "Dashboard Stripe TEST → Settings → Branding",
    },
    {
      key: "STRIPE_CUSTOMER_EMAILS",
      expected: "Successful payments / Invoice emails activés pour l’envoi auto",
      where: "Dashboard Stripe TEST → Settings → Customer emails",
    },
    {
      key: "STRIPE_TAX",
      expected: "Ne pas activer Stripe Tax sans validation métier / juridique",
      where: "Dashboard Stripe → Tax — rester désactivé jusqu’à GO explicite",
    },
  ];

  notes.push(
    "Les factures sont générées nativement par Stripe (MODE TEST). Identité vendeur = Dashboard Stripe en priorité ; BILLING_SELLER_* = suivi interne AVOTE uniquement.",
  );
  notes.push(
    "AVOTE n’applique aucun taux de TVA arbitraire. Ne pas activer Stripe Tax sans validation.",
  );
  notes.push(
    "Réservé à l’admin interne : ne jamais exposer les noms de variables d’environnement aux clients.",
  );

  return {
    ready: missing.length === 0,
    missing,
    warnings,
    notes,
    placements,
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
