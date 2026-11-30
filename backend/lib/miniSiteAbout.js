/**
 * Lot 5 — À propos (présentation organisateur + partenaires).
 * Coordonnées explicites uniquement ; jamais auto depuis User / OrganizerProfile.
 */

const MAX_ABOUT_PARTNERS = 5;
const ABOUT_NAME_MAX = 120;
const ABOUT_BIO_MAX = 4000;
const ABOUT_PHONE_MAX = 40;
const ABOUT_EMAIL_MAX = 200;
const ABOUT_PARTNER_NAME_MAX = 120;
const ABOUT_SOCIAL_MAX = 8;

const ABOUT_SOCIAL_NETWORKS = Object.freeze([
  "facebook",
  "instagram",
  "linkedin",
  "x",
  "youtube",
  "tiktok",
  "other",
]);

/**
 * @param {unknown} raw
 * @returns {string | null | undefined} undefined = invalide
 */
function normalizeAboutHttpUrl(raw) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  if (t.length > 2048) return undefined;
  try {
    const u = new URL(t);
    if (u.protocol !== "http:" && u.protocol !== "https:") return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizeAboutEmail(raw) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  if (t.length > ABOUT_EMAIL_MAX) return undefined;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return undefined;
  return t;
}

/**
 * @param {unknown} raw
 * @param {number} max
 * @returns {string | null | undefined}
 */
function normalizeAboutText(raw, max) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  if (t.length > max) return undefined;
  return t;
}

/**
 * @param {unknown} raw
 * @returns {Array<{ network: string; url: string }> | null | undefined}
 */
function normalizeAboutSocialLinks(raw) {
  if (raw === null) return null;
  if (!Array.isArray(raw)) return undefined;
  if (raw.length === 0) return null;
  if (raw.length > ABOUT_SOCIAL_MAX) return undefined;
  /** @type {Array<{ network: string; url: string }>} */
  const out = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") return undefined;
    const networkRaw =
      typeof /** @type {{ network?: unknown }} */ (row).network === "string"
        ? /** @type {{ network: string }} */ (row).network.trim().toLowerCase()
        : "";
    if (!ABOUT_SOCIAL_NETWORKS.includes(networkRaw)) return undefined;
    const url = normalizeAboutHttpUrl(
      /** @type {{ url?: unknown }} */ (row).url,
    );
    if (url === undefined || url === null) return undefined;
    out.push({ network: networkRaw, url });
  }
  return out.length > 0 ? out : null;
}

/**
 * @param {unknown} stored
 * @returns {Array<{ network: string; url: string }>}
 */
function parseStoredAboutSocialLinks(stored) {
  if (!Array.isArray(stored)) return [];
  const normalized = normalizeAboutSocialLinks(stored);
  return Array.isArray(normalized) ? normalized : [];
}

/**
 * @param {{
 *   name?: unknown;
 *   logoUrl?: unknown;
 *   linkUrl?: unknown;
 *   cloudinaryPublicId?: unknown;
 *   id?: unknown;
 *   sortOrder?: unknown;
 *   createdAt?: unknown;
 *   updatedAt?: unknown;
 * }} partner
 * @param {{
 *   resolveMediaUrl?: (url: string | null | undefined, publicId?: string | null, opts?: { width?: number }) => string | null;
 * }} [ctx]
 */
function mapAboutPartnerJson(partner, ctx = {}) {
  const resolve = ctx.resolveMediaUrl;
  const rawUrl =
    typeof partner.logoUrl === "string" && partner.logoUrl.trim()
      ? partner.logoUrl.trim()
      : null;
  const publicId =
    typeof partner.cloudinaryPublicId === "string" &&
    partner.cloudinaryPublicId.trim()
      ? partner.cloudinaryPublicId.trim()
      : null;
  const logoUrl =
    typeof resolve === "function"
      ? resolve(rawUrl, publicId, { width: 320 }) ||
        resolve(rawUrl, publicId, {}) ||
        null
      : rawUrl;
  const linkUrl =
    typeof partner.linkUrl === "string" && partner.linkUrl.trim()
      ? partner.linkUrl.trim()
      : null;
  return {
    id: String(partner.id || ""),
    name:
      typeof partner.name === "string" && partner.name.trim()
        ? partner.name.trim()
        : "",
    logoUrl,
    linkUrl,
    sortOrder: Number(partner.sortOrder) || 0,
    createdAt:
      partner.createdAt instanceof Date
        ? partner.createdAt.toISOString()
        : partner.createdAt
          ? new Date(/** @type {string} */ (partner.createdAt)).toISOString()
          : null,
    updatedAt:
      partner.updatedAt instanceof Date
        ? partner.updatedAt.toISOString()
        : partner.updatedAt
          ? new Date(/** @type {string} */ (partner.updatedAt)).toISOString()
          : null,
  };
}

/**
 * Payload public À propos (onglet actif uniquement).
 * @param {object} event
 * @param {Array<object>} partners
 * @param {{
 *   slug: string;
 *   resolveMediaUrl?: (url: string | null | undefined, publicId?: string | null, opts?: { width?: number }) => string | null;
 *   resolveLogoUrl?: (url: string | null | undefined) => string | null;
 * }} ctx
 */
function buildMinisiteAbout(event, partners, ctx) {
  const social = parseStoredAboutSocialLinks(event.aboutSocialLinks);
  const partnerRows = Array.isArray(partners) ? partners : [];
  const mappedPartners = partnerRows
    .map((p) => mapAboutPartnerJson(p, ctx))
    .filter((p) => p.name);
  const organizerName =
    typeof event.aboutOrganizerName === "string" &&
    event.aboutOrganizerName.trim()
      ? event.aboutOrganizerName.trim()
      : null;
  const bio =
    typeof event.aboutBio === "string" && event.aboutBio.trim()
      ? event.aboutBio.trim()
      : null;
  const website =
    typeof event.aboutWebsite === "string" && event.aboutWebsite.trim()
      ? event.aboutWebsite.trim()
      : null;
  const email =
    typeof event.aboutEmail === "string" && event.aboutEmail.trim()
      ? event.aboutEmail.trim()
      : null;
  const phone =
    typeof event.aboutPhone === "string" && event.aboutPhone.trim()
      ? event.aboutPhone.trim()
      : null;
  const logoUrl =
    typeof ctx.resolveLogoUrl === "function"
      ? ctx.resolveLogoUrl(event.logoUrl)
      : typeof event.logoUrl === "string"
        ? event.logoUrl
        : null;

  return {
    enabled: true,
    slug: ctx.slug,
    organizer: {
      name: organizerName,
      bio,
      website,
      email,
      phone,
      socialLinks: social,
      logoUrl: logoUrl || null,
    },
    partners: mappedPartners,
    partnerLimit: MAX_ABOUT_PARTNERS,
    partnerUsed: mappedPartners.length,
  };
}

/**
 * Champs admin (toujours exposés ; indépendants de l’onglet).
 * @param {object | null | undefined} event
 */
function aboutAdminFields(event) {
  if (!event) {
    return {
      aboutOrganizerName: null,
      aboutBio: null,
      aboutWebsite: null,
      aboutEmail: null,
      aboutPhone: null,
      aboutSocialLinks: [],
    };
  }
  return {
    aboutOrganizerName:
      typeof event.aboutOrganizerName === "string" &&
      event.aboutOrganizerName.trim()
        ? event.aboutOrganizerName.trim()
        : null,
    aboutBio:
      typeof event.aboutBio === "string" && event.aboutBio.trim()
        ? event.aboutBio.trim()
        : null,
    aboutWebsite:
      typeof event.aboutWebsite === "string" && event.aboutWebsite.trim()
        ? event.aboutWebsite.trim()
        : null,
    aboutEmail:
      typeof event.aboutEmail === "string" && event.aboutEmail.trim()
        ? event.aboutEmail.trim()
        : null,
    aboutPhone:
      typeof event.aboutPhone === "string" && event.aboutPhone.trim()
        ? event.aboutPhone.trim()
        : null,
    aboutSocialLinks: parseStoredAboutSocialLinks(event.aboutSocialLinks),
  };
}

module.exports = {
  MAX_ABOUT_PARTNERS,
  ABOUT_NAME_MAX,
  ABOUT_BIO_MAX,
  ABOUT_PHONE_MAX,
  ABOUT_EMAIL_MAX,
  ABOUT_PARTNER_NAME_MAX,
  ABOUT_SOCIAL_MAX,
  ABOUT_SOCIAL_NETWORKS,
  normalizeAboutHttpUrl,
  normalizeAboutEmail,
  normalizeAboutText,
  normalizeAboutSocialLinks,
  parseStoredAboutSocialLinks,
  mapAboutPartnerJson,
  buildMinisiteAbout,
  aboutAdminFields,
};
