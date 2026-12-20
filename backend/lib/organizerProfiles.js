/**
 * Lot D / Lot 2 — profils organisateurs (Particulier / Organisation).
 * Jamais de displayName dérivé automatiquement de l’e-mail.
 * Snapshot mini-site à la création d’événement uniquement (instantané indépendant).
 */

const {
  normalizeAboutEmail,
  normalizeAboutSocialLinks,
  normalizeAboutHttpUrl,
  ABOUT_NAME_MAX,
  ABOUT_BIO_MAX,
  ABOUT_PHONE_MAX,
} = require("./miniSiteAbout");
const {
  normalizePhone,
  normalizeCountryCode,
} = require("./userProfile");

const PROFILE_TYPES = Object.freeze({
  PERSONAL: "PERSONAL",
  ORGANIZATION: "ORGANIZATION",
});

/** Catégories d’organisation (Lot 2) — libellés FR côté UI. */
const ORGANIZATION_CATEGORIES = Object.freeze({
  COMPANY: "COMPANY",
  ASSOCIATION: "ASSOCIATION",
  LOCAL_AUTHORITY: "LOCAL_AUTHORITY",
  PUBLIC_INSTITUTION: "PUBLIC_INSTITUTION",
  POLITICAL_ORGANIZATION: "POLITICAL_ORGANIZATION",
  MEDIA: "MEDIA",
  CONTENT_CREATOR: "CONTENT_CREATOR",
  OTHER: "OTHER",
});

const ORGANIZATION_CATEGORY_LABELS_FR = Object.freeze({
  COMPANY: "Entreprise",
  ASSOCIATION: "Association",
  LOCAL_AUTHORITY: "Collectivité territoriale",
  PUBLIC_INSTITUTION: "Institution publique",
  POLITICAL_ORGANIZATION: "Organisation politique",
  MEDIA: "Média",
  CONTENT_CREATOR: "Créateur de contenu",
  OTHER: "Autre",
});

const DISPLAY_NAME_MAX = 80;
const BIO_MAX = 2000;
const WEBSITE_MAX = 500;
const SLUG_MAX = 64;
const CITY_MAX = 120;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * @param {unknown} raw
 * @returns {"PERSONAL" | "ORGANIZATION" | null}
 */
function parseProfileType(raw) {
  if (typeof raw !== "string") return null;
  const u = raw.trim().toUpperCase();
  if (u === "PERSONAL" || u === "PARTICULIER") return PROFILE_TYPES.PERSONAL;
  if (u === "ORGANIZATION" || u === "ORGANISATION" || u === "ORG") {
    return PROFILE_TYPES.ORGANIZATION;
  }
  return null;
}

/**
 * @param {unknown} raw
 * @returns {keyof typeof ORGANIZATION_CATEGORIES | null | undefined}
 *   null = clear ; undefined = invalide / absent non parsé
 */
function parseOrganizationCategory(raw) {
  if (raw === null) return null;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  const aliases = {
    ENTREPRISE: "COMPANY",
    COMPANY: "COMPANY",
    ASSOCIATION: "ASSOCIATION",
    COLLECTIVITE: "LOCAL_AUTHORITY",
    COLLECTIVITE_TERRITORIALE: "LOCAL_AUTHORITY",
    LOCAL_AUTHORITY: "LOCAL_AUTHORITY",
    INSTITUTION: "PUBLIC_INSTITUTION",
    INSTITUTION_PUBLIQUE: "PUBLIC_INSTITUTION",
    PUBLIC_INSTITUTION: "PUBLIC_INSTITUTION",
    POLITIQUE: "POLITICAL_ORGANIZATION",
    ORGANISATION_POLITIQUE: "POLITICAL_ORGANIZATION",
    POLITICAL_ORGANIZATION: "POLITICAL_ORGANIZATION",
    MEDIA: "MEDIA",
    MEDIAS: "MEDIA",
    CREATEUR: "CONTENT_CREATOR",
    CREATEUR_DE_CONTENU: "CONTENT_CREATOR",
    CONTENT_CREATOR: "CONTENT_CREATOR",
    AUTRE: "OTHER",
    OTHER: "OTHER",
  };
  const hit = aliases[t];
  if (!hit || !ORGANIZATION_CATEGORIES[hit]) return undefined;
  return hit;
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined} undefined = invalide
 */
function normalizeDisplayName(raw) {
  if (raw === null || raw === undefined) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim().replace(/\s+/g, " ");
  if (t === "") return null;
  if (t.length > DISPLAY_NAME_MAX) return undefined;
  // Refuse un displayName qui ressemble à un e-mail collé tel quel.
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return undefined;
  return t;
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizeBio(raw) {
  if (raw === null) return null;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  if (t.length > BIO_MAX) return undefined;
  return t;
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizeWebsiteUrl(raw) {
  if (raw === null) return null;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  if (t.length > WEBSITE_MAX) return undefined;
  if (!/^https?:\/\//i.test(t)) return undefined;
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
 * @returns {boolean | undefined}
 */
function normalizeIsPublic(raw) {
  if (raw === undefined) return undefined;
  if (typeof raw === "boolean") return raw;
  return undefined;
}

/**
 * Ville publique du profil (pas d’adresse privée).
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizeProfileCity(raw) {
  if (raw === null) return null;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim().replace(/\s+/g, " ");
  if (t === "") return null;
  if (t.length > CITY_MAX) return undefined;
  return t;
}

/**
 * E-mail explicitement public du profil.
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizePublicEmail(raw) {
  return normalizeAboutEmail(raw);
}

/**
 * Téléphone explicitement public du profil.
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizePublicPhone(raw) {
  return normalizePhone(raw);
}

/**
 * Réseaux sociaux (même format que mini-site À propos).
 * @param {unknown} raw
 * @returns {Array<{ network: string; url: string }> | null | undefined}
 */
function normalizeProfileSocialLinks(raw) {
  return normalizeAboutSocialLinks(raw);
}

/**
 * Slug URL-safe depuis un nom affiché (sans e-mail).
 * @param {string} displayName
 */
function slugifyDisplayName(displayName) {
  const base = String(displayName || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, SLUG_MAX);
  return base || "orga";
}

/**
 * Slug contrôlé (édition maîtrisée).
 * @param {unknown} raw
 * @returns {string | null | undefined} null = absent vide ; undefined = invalide
 */
function normalizeProfileSlug(raw) {
  if (raw === null || raw === undefined) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (t === "") return null;
  if (t.length > SLUG_MAX) return undefined;
  if (!SLUG_RE.test(t)) return undefined;
  return t;
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {string} slug
 * @param {string} [excludeProfileId]
 * @returns {Promise<boolean>}
 */
async function isProfileSlugTaken(prisma, slug, excludeProfileId) {
  const hit = await prisma.organizerProfile.findFirst({
    where: {
      slug,
      ...(excludeProfileId ? { NOT: { id: excludeProfileId } } : {}),
    },
    select: { id: true },
  });
  if (hit) return true;
  const aliasHit = await prisma.organizerProfileSlugAlias.findFirst({
    where: {
      slug,
      ...(excludeProfileId
        ? { NOT: { profileId: excludeProfileId } }
        : {}),
    },
    select: { id: true },
  });
  return Boolean(aliasHit);
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {string} displayName
 * @param {string} [excludeId]
 */
async function allocateUniqueProfileSlug(prisma, displayName, excludeId) {
  const base = slugifyDisplayName(displayName).slice(0, 48) || "orga";
  for (let i = 0; i < 40; i += 1) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`.slice(0, SLUG_MAX);
    const taken = await isProfileSlugTaken(prisma, candidate, excludeId);
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`.slice(0, SLUG_MAX);
}

/**
 * Résout un profil par slug courant, alias historique, ou id.
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {string} key
 */
async function findProfileBySlugOrAliasOrId(prisma, key) {
  const k = String(key || "").trim();
  if (!k) return null;
  const direct = await prisma.organizerProfile.findFirst({
    where: { OR: [{ slug: k }, { id: k }] },
  });
  if (direct) return { profile: direct, viaAlias: null };
  const alias = await prisma.organizerProfileSlugAlias.findUnique({
    where: { slug: k },
    include: { profile: true },
  });
  if (alias?.profile) {
    return { profile: alias.profile, viaAlias: alias.slug };
  }
  return null;
}

/**
 * Change le slug en préservant l’ancien dans les alias (SEO / abonnements).
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {{ id: string; slug: string }} existing
 * @param {string} nextSlug
 */
async function changeProfileSlugPreservingAlias(prisma, existing, nextSlug) {
  if (nextSlug === existing.slug) return existing.slug;
  const taken = await isProfileSlugTaken(prisma, nextSlug, existing.id);
  if (taken) {
    const err = new Error("SLUG_TAKEN");
    err.code = "SLUG_TAKEN";
    throw err;
  }
  // Si l’ancien slug était déjà un alias d’un autre profil → bloqué par isProfileSlugTaken.
  // Réutiliser l’ancien slug comme alias de ce profil.
  await prisma.organizerProfileSlugAlias.upsert({
    where: { slug: existing.slug },
    create: { profileId: existing.id, slug: existing.slug },
    update: { profileId: existing.id },
  });
  // Si nextSlug était un alias de CE profil, le retirer (il devient le slug courant).
  await prisma.organizerProfileSlugAlias.deleteMany({
    where: { profileId: existing.id, slug: nextSlug },
  });
  return nextSlug;
}

/**
 * Profil exposable via API / page publique.
 * @param {Record<string, any>} profile
 */
function isProfilePubliclyVisible(profile) {
  return Boolean(profile?.isPublic) && !profile?.publicVisibilityRestrictedAt;
}

/**
 * @param {Record<string, any>} profile
 */
function mapOrganizationCategoryJson(profile) {
  if (profile.type !== PROFILE_TYPES.ORGANIZATION) return null;
  const cat = profile.organizationCategory || null;
  if (!cat) return null;
  return {
    key: String(cat),
    label:
      ORGANIZATION_CATEGORY_LABELS_FR[cat] ||
      ORGANIZATION_CATEGORY_LABELS_FR.OTHER,
  };
}

/**
 * Payload propriétaire (compte).
 * @param {Record<string, any>} profile
 * @param {(url: string|null|undefined) => string|null} [absolutize]
 */
function mapOwnerProfileJson(profile, absolutize) {
  const abs = typeof absolutize === "function" ? absolutize : (u) => u ?? null;
  const social = Array.isArray(profile.socialLinks)
    ? profile.socialLinks
    : null;
  return {
    id: profile.id,
    type: String(profile.type || "").toLowerCase(),
    slug: profile.slug,
    displayName: profile.displayName,
    bio: profile.bio ?? null,
    imageUrl: abs(profile.imageUrl),
    websiteUrl: profile.websiteUrl ?? null,
    organizationCategory:
      profile.type === PROFILE_TYPES.ORGANIZATION
        ? profile.organizationCategory ?? null
        : null,
    organizationCategoryLabel: mapOrganizationCategoryJson(profile)?.label ?? null,
    publicEmail: profile.publicEmail ?? null,
    publicPhone: profile.publicPhone ?? null,
    city: profile.city ?? null,
    countryCode: profile.countryCode ?? null,
    socialLinks: social,
    isPublic: Boolean(profile.isPublic),
    createdAt:
      profile.createdAt instanceof Date
        ? profile.createdAt.toISOString()
        : profile.createdAt || null,
    updatedAt:
      profile.updatedAt instanceof Date
        ? profile.updatedAt.toISOString()
        : profile.updatedAt || null,
  };
}

/**
 * Payload public (sans ownerUserId / adresse privée / e-mail compte).
 * @param {Record<string, any>} profile
 * @param {(url: string|null|undefined) => string|null} [absolutize]
 */
function mapPublicProfileJson(profile, absolutize) {
  const owner = mapOwnerProfileJson(profile, absolutize);
  return {
    id: owner.id,
    type: owner.type,
    slug: owner.slug,
    displayName: owner.displayName,
    bio: owner.bio,
    imageUrl: owner.imageUrl,
    websiteUrl: owner.websiteUrl,
    organizationCategory: owner.organizationCategory,
    organizationCategoryLabel: owner.organizationCategoryLabel,
    publicEmail: owner.publicEmail,
    publicPhone: owner.publicPhone,
    city: owner.city,
    countryCode: owner.countryCode,
    socialLinks: owner.socialLinks,
    /** Lot E : bouton Suivre disponible. */
    canFollow: true,
    followAvailable: true,
  };
}

/**
 * Carte organisateur pour Discover.
 * @param {Record<string, any> | null | undefined} profile
 * @param {(url: string|null|undefined) => string|null} [absolutize]
 */
function mapDiscoverOrganizerCard(profile, absolutize) {
  if (!profile || !isProfilePubliclyVisible(profile)) return null;
  const abs = typeof absolutize === "function" ? absolutize : (u) => u ?? null;
  return {
    id: profile.id,
    slug: profile.slug,
    displayName: profile.displayName,
    type: String(profile.type || "").toLowerCase(),
    imageUrl: abs(profile.imageUrl),
    organizationCategory: profile.organizationCategory ?? null,
    profilePath: `/organizers/${profile.slug}`,
  };
}

/**
 * Construit l’instantané mini-site (champs réellement supportés) depuis un profil.
 * Indépendant : ne réécrit pas le profil ; n’efface pas les valeurs déjà saisies
 * sur l’événement si `onlyEmpty` (défaut true).
 *
 * @param {Record<string, any>} profile
 * @param {{
 *   aboutOrganizerName?: string | null;
 *   aboutBio?: string | null;
 *   aboutWebsite?: string | null;
 *   aboutEmail?: string | null;
 *   aboutPhone?: string | null;
 *   aboutSocialLinks?: unknown;
 *   logoUrl?: string | null;
 *   miniSiteTabAbout?: boolean;
 * } | null | undefined} [event]
 * @param {{ onlyEmpty?: boolean }} [opts]
 * @returns {Record<string, unknown>}
 */
function buildEventAboutSnapshotFromProfile(profile, event, opts) {
  const onlyEmpty = opts?.onlyEmpty !== false;
  const ev = event || {};
  /** @type {Record<string, unknown>} */
  const data = {};

  const setIf = (key, next, current) => {
    if (next == null || next === "") return;
    if (onlyEmpty) {
      const cur = current;
      const empty =
        cur == null ||
        cur === "" ||
        (Array.isArray(cur) && cur.length === 0);
      if (!empty) return;
    }
    data[key] = next;
  };

  const name = normalizeDisplayName(profile.displayName);
  if (name) {
    setIf(
      "aboutOrganizerName",
      name.slice(0, ABOUT_NAME_MAX),
      ev.aboutOrganizerName,
    );
  }
  if (profile.bio) {
    setIf(
      "aboutBio",
      String(profile.bio).slice(0, ABOUT_BIO_MAX),
      ev.aboutBio,
    );
  }
  if (profile.websiteUrl) {
    const w = normalizeAboutHttpUrl(profile.websiteUrl);
    if (w) setIf("aboutWebsite", w, ev.aboutWebsite);
  }
  if (profile.publicEmail) {
    setIf("aboutEmail", profile.publicEmail, ev.aboutEmail);
  }
  if (profile.publicPhone) {
    setIf(
      "aboutPhone",
      String(profile.publicPhone).slice(0, ABOUT_PHONE_MAX),
      ev.aboutPhone,
    );
  }
  const socials = normalizeProfileSocialLinks(profile.socialLinks ?? null);
  if (socials && socials.length) {
    setIf("aboutSocialLinks", socials, ev.aboutSocialLinks);
  }
  if (profile.imageUrl) {
    setIf("logoUrl", profile.imageUrl, ev.logoUrl);
  }

  const willHaveAbout =
    data.aboutOrganizerName ||
    data.aboutBio ||
    data.aboutWebsite ||
    data.aboutEmail ||
    data.aboutPhone ||
    data.aboutSocialLinks ||
    ev.aboutOrganizerName ||
    ev.aboutBio ||
    ev.aboutWebsite ||
    ev.aboutEmail ||
    ev.aboutPhone ||
    (Array.isArray(ev.aboutSocialLinks) && ev.aboutSocialLinks.length);
  if (willHaveAbout && !ev.miniSiteTabAbout) {
    data.miniSiteTabAbout = true;
  }

  return data;
}

/**
 * Parse les champs optionnels communs POST/PATCH (hors type / displayName).
 * @param {Record<string, unknown>} body
 * @param {{ requireOrganizationCategory?: boolean; isOrganization?: boolean }} [ctx]
 * @returns {{ ok: true; data: Record<string, unknown> } | { ok: false; error: string; code?: string }}
 */
function parseOptionalProfileFields(body, ctx) {
  /** @type {Record<string, unknown>} */
  const data = {};
  const src = body && typeof body === "object" ? body : {};

  if (Object.prototype.hasOwnProperty.call(src, "bio")) {
    const bio = normalizeBio(src.bio);
    if (bio === undefined) return { ok: false, error: "bio invalide." };
    data.bio = bio;
  }
  if (Object.prototype.hasOwnProperty.call(src, "websiteUrl")) {
    const websiteUrl = normalizeWebsiteUrl(src.websiteUrl);
    if (websiteUrl === undefined) {
      return {
        ok: false,
        error: "websiteUrl invalide (https://… attendu).",
      };
    }
    data.websiteUrl = websiteUrl;
  }
  if (Object.prototype.hasOwnProperty.call(src, "isPublic")) {
    const isPublic = normalizeIsPublic(src.isPublic);
    if (isPublic === undefined) {
      return { ok: false, error: "isPublic invalide." };
    }
    data.isPublic = isPublic;
  }
  if (Object.prototype.hasOwnProperty.call(src, "publicEmail")) {
    const publicEmail = normalizePublicEmail(src.publicEmail);
    if (publicEmail === undefined) {
      return { ok: false, error: "publicEmail invalide." };
    }
    data.publicEmail = publicEmail;
  }
  if (Object.prototype.hasOwnProperty.call(src, "publicPhone")) {
    const publicPhone = normalizePublicPhone(src.publicPhone);
    if (publicPhone === undefined) {
      return { ok: false, error: "publicPhone invalide." };
    }
    data.publicPhone = publicPhone;
  }
  if (Object.prototype.hasOwnProperty.call(src, "city")) {
    const city = normalizeProfileCity(src.city);
    if (city === undefined) return { ok: false, error: "city invalide." };
    data.city = city;
  }
  if (Object.prototype.hasOwnProperty.call(src, "countryCode")) {
    const countryCode = normalizeCountryCode(src.countryCode);
    if (countryCode === undefined) {
      return {
        ok: false,
        error: "countryCode invalide (ISO à 2 lettres).",
      };
    }
    data.countryCode = countryCode;
  }
  if (Object.prototype.hasOwnProperty.call(src, "socialLinks")) {
    const socialLinks = normalizeProfileSocialLinks(src.socialLinks);
    if (socialLinks === undefined) {
      return { ok: false, error: "socialLinks invalide." };
    }
    data.socialLinks = socialLinks;
  }
  if (Object.prototype.hasOwnProperty.call(src, "organizationCategory")) {
    const cat = parseOrganizationCategory(src.organizationCategory);
    if (cat === undefined) {
      return {
        ok: false,
        error: "organizationCategory invalide.",
        code: "INVALID_ORGANIZATION_CATEGORY",
      };
    }
    if (ctx?.isOrganization === false && cat !== null) {
      return {
        ok: false,
        error:
          "organizationCategory réservé aux profils organisation.",
        code: "CATEGORY_NOT_ALLOWED",
      };
    }
    data.organizationCategory = cat;
  } else if (ctx?.requireOrganizationCategory) {
    return {
      ok: false,
      error: "organizationCategory requis pour une organisation.",
      code: "ORGANIZATION_CATEGORY_REQUIRED",
    };
  }

  return { ok: true, data };
}

module.exports = {
  PROFILE_TYPES,
  ORGANIZATION_CATEGORIES,
  ORGANIZATION_CATEGORY_LABELS_FR,
  DISPLAY_NAME_MAX,
  BIO_MAX,
  WEBSITE_MAX,
  CITY_MAX,
  SLUG_MAX,
  parseProfileType,
  parseOrganizationCategory,
  normalizeDisplayName,
  normalizeBio,
  normalizeWebsiteUrl,
  normalizeIsPublic,
  normalizeProfileCity,
  normalizePublicEmail,
  normalizePublicPhone,
  normalizeProfileSocialLinks,
  normalizeProfileSlug,
  slugifyDisplayName,
  allocateUniqueProfileSlug,
  isProfileSlugTaken,
  findProfileBySlugOrAliasOrId,
  changeProfileSlugPreservingAlias,
  isProfilePubliclyVisible,
  mapOwnerProfileJson,
  mapPublicProfileJson,
  mapDiscoverOrganizerCard,
  buildEventAboutSnapshotFromProfile,
  parseOptionalProfileFields,
};
