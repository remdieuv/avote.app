/**
 * V1A Lot 1 — validation / sérialisation profil personnel (privé).
 * Aucune dérivation vers OrganizerProfile / facturation.
 */

const FIRST_NAME_MAX = 80;
const LAST_NAME_MAX = 80;
const PHONE_MAX = 40;
const COUNTRY_CODE_RE = /^[A-Z]{2}$/;

const PHOTO_PREFIX_CLDAUTH = "cldauth:";
const PHOTO_PREFIX_PRIVATE = "private:";

/**
 * @param {unknown} raw
 * @param {number} max
 * @returns {string | null | undefined} undefined = invalide ; null = clear
 */
function normalizeOptionalName(raw, max) {
  if (raw === null) return null;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim().replace(/\s+/g, " ");
  if (t === "") return null;
  if (t.length > max) return undefined;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return undefined;
  return t;
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizePhone(raw) {
  if (raw === null) return null;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  if (t.length > PHONE_MAX) return undefined;
  // Autorise +, chiffres, espaces, tirets, parenthèses — pas d’URL / e-mail.
  if (!/^[+0-9()\s.-]{3,40}$/.test(t)) return undefined;
  return t;
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizeCountryCode(raw) {
  if (raw === null) return null;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim().toUpperCase();
  if (t === "") return null;
  if (!COUNTRY_CODE_RE.test(t)) return undefined;
  return t;
}

/**
 * Whitelist PATCH /me/profile — ignore toute autre clé.
 * @param {unknown} body
 * @returns {{
 *   ok: true;
 *   data: {
 *     firstName?: string | null;
 *     lastName?: string | null;
 *     phone?: string | null;
 *     countryCode?: string | null;
 *   };
 * } | { ok: false; error: string }}
 */
function parseProfilePatch(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Corps JSON invalide." };
  }
  /** @type {Record<string, unknown>} */
  const src = /** @type {any} */ (body);
  /** @type {{
   *   firstName?: string | null;
   *   lastName?: string | null;
   *   phone?: string | null;
   *   countryCode?: string | null;
   * }} */
  const data = {};
  let touched = false;

  if (Object.prototype.hasOwnProperty.call(src, "firstName")) {
    const v = normalizeOptionalName(src.firstName, FIRST_NAME_MAX);
    if (v === undefined) {
      return { ok: false, error: "Prénom invalide." };
    }
    data.firstName = v;
    touched = true;
  }
  if (Object.prototype.hasOwnProperty.call(src, "lastName")) {
    const v = normalizeOptionalName(src.lastName, LAST_NAME_MAX);
    if (v === undefined) {
      return { ok: false, error: "Nom invalide." };
    }
    data.lastName = v;
    touched = true;
  }
  if (Object.prototype.hasOwnProperty.call(src, "phone")) {
    const v = normalizePhone(src.phone);
    if (v === undefined) {
      return { ok: false, error: "Téléphone invalide." };
    }
    data.phone = v;
    touched = true;
  }
  if (Object.prototype.hasOwnProperty.call(src, "countryCode")) {
    const v = normalizeCountryCode(src.countryCode);
    if (v === undefined) {
      return { ok: false, error: "Code pays invalide (ISO à 2 lettres)." };
    }
    data.countryCode = v;
    touched = true;
  }

  if (!touched) {
    return { ok: false, error: "Aucun champ modifiable fourni." };
  }
  return { ok: true, data };
}

/**
 * @param {string | null | undefined} stored
 * @returns {{ kind: "cldauth"; publicId: string } | { kind: "private"; filename: string } | null}
 */
function parseStoredPhotoRef(stored) {
  if (typeof stored !== "string") return null;
  const t = stored.trim();
  if (!t) return null;
  if (t.startsWith(PHOTO_PREFIX_CLDAUTH)) {
    const publicId = t.slice(PHOTO_PREFIX_CLDAUTH.length).trim();
    return publicId ? { kind: "cldauth", publicId } : null;
  }
  if (t.startsWith(PHOTO_PREFIX_PRIVATE)) {
    const filename = t.slice(PHOTO_PREFIX_PRIVATE.length).trim();
    // Refuse path traversal.
    if (!filename || filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
      return null;
    }
    return { kind: "private", filename };
  }
  return null;
}

/**
 * @param {string} publicId
 * @returns {string}
 */
function encodeCldAuthPhotoRef(publicId) {
  return `${PHOTO_PREFIX_CLDAUTH}${String(publicId || "").trim()}`;
}

/**
 * @param {string} filename
 * @returns {string}
 */
function encodePrivatePhotoRef(filename) {
  return `${PHOTO_PREFIX_PRIVATE}${String(filename || "").trim()}`;
}

/**
 * @param {{
 *   id: string;
 *   email: string;
 *   role?: string | null;
 *   eventCredits?: number | null;
 *   provider?: string | null;
 *   firstName?: string | null;
 *   lastName?: string | null;
 *   phone?: string | null;
 *   countryCode?: string | null;
 *   photoUrl?: string | null;
 *   createdAt?: Date | string | null;
 *   lastLoginAt?: Date | string | null;
 *   publicDisplayName?: string | null;
 *   publicDisplayNameUpdatedAt?: Date | string | null;
 *   preferredSpace?: string | null;
 * }} user
 * @param {{ photoDisplayUrl?: string | null }} [opts]
 */
function mapUserProfileJson(user, opts = {}) {
  const { mapPublicIdentityOwnerJson } = require("./publicIdentity");
  const createdAt =
    user.createdAt instanceof Date
      ? user.createdAt.toISOString()
      : typeof user.createdAt === "string"
        ? user.createdAt
        : null;
  const lastLoginAt =
    user.lastLoginAt instanceof Date
      ? user.lastLoginAt.toISOString()
      : typeof user.lastLoginAt === "string"
        ? user.lastLoginAt
        : null;
  const hasPhoto = Boolean(parseStoredPhotoRef(user.photoUrl));
  const emailVerifiedAt =
    user.emailVerifiedAt instanceof Date
      ? user.emailVerifiedAt.toISOString()
      : typeof user.emailVerifiedAt === "string"
        ? user.emailVerifiedAt
        : null;
  const publicIdentity = mapPublicIdentityOwnerJson(user);
  return {
    id: user.id,
    email: user.email,
    role: user.role || "USER",
    provider: user.provider || "CREDENTIALS",
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
    phone: user.phone ?? null,
    countryCode: user.countryCode ?? null,
    /** URL affichable (signée / endpoint auth) — jamais la ref stockage brute. */
    photoUrl:
      typeof opts.photoDisplayUrl === "string" && opts.photoDisplayUrl
        ? opts.photoDisplayUrl
        : null,
    hasPhoto,
    createdAt,
    lastLoginAt,
    emailVerifiedAt,
    emailVerified: Boolean(emailVerifiedAt),
    pendingEmail:
      typeof user.pendingEmail === "string" && user.pendingEmail.trim()
        ? user.pendingEmail.trim().toLowerCase()
        : null,
    eventCredits: Math.max(0, Number(user.eventCredits || 0)),
    /** EE.0.5 — identité publique (distincte du profil privé). */
    publicDisplayName: publicIdentity.publicDisplayName,
    publicDisplayNameUpdatedAt: publicIdentity.publicDisplayNameUpdatedAt,
    publicAvatarInitials: publicIdentity.publicAvatarInitials,
    hasPublicIdentity: publicIdentity.hasPublicIdentity,
    canChangePublicDisplayName: publicIdentity.canChangePublicDisplayName,
    nextPublicDisplayNameChangeAt: publicIdentity.nextPublicDisplayNameChangeAt,
    /** V1B Lot 1 — préférence de navigation, jamais une autorisation. */
    preferredSpace:
      String(user.preferredSpace || "").toUpperCase() === "PARTICIPANT"
        ? "PARTICIPANT"
        : "ORGANIZER",
  };
}

module.exports = {
  FIRST_NAME_MAX,
  LAST_NAME_MAX,
  PHONE_MAX,
  PHOTO_PREFIX_CLDAUTH,
  PHOTO_PREFIX_PRIVATE,
  normalizeOptionalName,
  normalizePhone,
  normalizeCountryCode,
  parseProfilePatch,
  parseStoredPhotoRef,
  encodeCldAuthPhotoRef,
  encodePrivatePhotoRef,
  mapUserProfileJson,
};
