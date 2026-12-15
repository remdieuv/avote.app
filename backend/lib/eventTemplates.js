/**
 * V1A Lot 3 — modèles d’événements réutilisables (snapshot présentation).
 * Whitelist stricte : salle + mini-site existants. Pas de votes, dates Discover,
 * contenus (articles/galerie/programme), IDs photos, paiements.
 */

/** @type {readonly string[]} */
const TEMPLATE_SETTING_KEYS = Object.freeze([
  /** Salle /join */
  "logoUrl",
  "backgroundUrl",
  "primaryColor",
  "themeMode",
  "backgroundOverlayStrength",
  "roomBackgroundColor",
  "infoSectionTitle",
  "infoSectionText",
  "infoPrimaryCtaLabel",
  "infoPrimaryCtaUrl",
  "infoSecondaryCtaLabel",
  "infoSecondaryCtaUrl",
  "infoShowOnFinished",
  /** Mini-site (présentation) — hors dates libres / IDs photos événement */
  "landingEnabled",
  "landingCoverUrl",
  "landingTitle",
  "landingDescription",
  "miniSiteShowKeyStats",
  "miniSiteTabResults",
  "miniSiteTabJournal",
  "miniSiteTabGallery",
  "miniSiteTabAbout",
  "aboutOrganizerName",
  "aboutBio",
  "aboutWebsite",
  "aboutEmail",
  "aboutPhone",
  "aboutSocialLinks",
  "landingIntroTitle",
  "landingIntroBody",
  "landingThanksTitle",
  "landingThanksBody",
  "landingKeepPhotosAfter",
  "landingKeepResultsAfter",
  "landingKeepMessagesAfter",
]);

const BOOL_KEYS = new Set([
  "infoShowOnFinished",
  "landingEnabled",
  "miniSiteShowKeyStats",
  "miniSiteTabResults",
  "miniSiteTabJournal",
  "miniSiteTabGallery",
  "miniSiteTabAbout",
  "landingKeepPhotosAfter",
  "landingKeepResultsAfter",
  "landingKeepMessagesAfter",
]);

const THEME_MODES = new Set(["dark", "light", "auto"]);
const OVERLAY_STRENGTHS = new Set(["low", "medium", "strong"]);

/**
 * @param {unknown} raw
 * @returns {Record<string, unknown>}
 */
function sanitizeTemplateSettings(raw) {
  const src =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? /** @type {Record<string, unknown>} */ (raw)
      : {};
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const key of TEMPLATE_SETTING_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(src, key)) continue;
    const val = src[key];
    if (val === undefined) continue;
    if (BOOL_KEYS.has(key)) {
      out[key] = Boolean(val);
      continue;
    }
    if (key === "themeMode") {
      const m = String(val || "")
        .trim()
        .toLowerCase();
      if (THEME_MODES.has(m)) out[key] = m;
      continue;
    }
    if (key === "backgroundOverlayStrength") {
      const s = String(val || "")
        .trim()
        .toLowerCase();
      if (OVERLAY_STRENGTHS.has(s)) out[key] = s;
      continue;
    }
    if (key === "primaryColor" || key === "roomBackgroundColor") {
      const c = typeof val === "string" ? val.trim() : "";
      if (/^#[0-9A-Fa-f]{6}$/.test(c)) out[key] = c;
      else if (val === null || c === "") out[key] = null;
      continue;
    }
    if (key === "aboutSocialLinks") {
      if (val == null) {
        out[key] = null;
        continue;
      }
      if (!Array.isArray(val)) continue;
      const links = [];
      for (const row of val) {
        if (!row || typeof row !== "object") continue;
        const network =
          typeof row.network === "string" ? row.network.trim().toLowerCase() : "";
        const url = typeof row.url === "string" ? row.url.trim() : "";
        if (network && url) links.push({ network, url });
      }
      out[key] = links.length ? links : null;
      continue;
    }
    if (typeof val === "string") {
      const t = val.trim();
      out[key] = t || null;
      continue;
    }
    if (val === null) out[key] = null;
  }
  return out;
}

/**
 * Extrait un snapshot modèle depuis un Event (ou objet plat).
 * @param {Record<string, unknown>} event
 */
function extractSettingsFromEvent(event) {
  /** @type {Record<string, unknown>} */
  const raw = {};
  for (const key of TEMPLATE_SETTING_KEYS) {
    if (event && Object.prototype.hasOwnProperty.call(event, key)) {
      raw[key] = event[key];
    }
  }
  return sanitizeTemplateSettings(raw);
}

/**
 * Données Prisma à merger à la création d’événement (instantané).
 * @param {unknown} settings
 */
function settingsToEventCreateData(settings) {
  return sanitizeTemplateSettings(settings);
}

/**
 * JSON API liste / détail.
 * @param {Record<string, any>} row
 * @param {{ includeSettings?: boolean }} [opts]
 */
function mapEventTemplateJson(row, opts = {}) {
  const includeSettings = opts.includeSettings !== false;
  /** @type {Record<string, unknown>} */
  const out = {
    id: row.id,
    name: row.name,
    organizerProfileId: row.organizerProfileId ?? null,
    isDefault: Boolean(row.isDefault),
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : row.createdAt ?? null,
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : row.updatedAt ?? null,
  };
  if (row.organizerProfile) {
    out.organizerProfile = {
      id: row.organizerProfile.id,
      displayName: row.organizerProfile.displayName,
      type: String(row.organizerProfile.type || "").toLowerCase(),
      isPublic: Boolean(row.organizerProfile.isPublic),
    };
  }
  if (includeSettings) {
    out.settings = sanitizeTemplateSettings(row.settings);
  }
  return out;
}

module.exports = {
  TEMPLATE_SETTING_KEYS,
  sanitizeTemplateSettings,
  extractSettingsFromEvent,
  settingsToEventCreateData,
  mapEventTemplateJson,
};
