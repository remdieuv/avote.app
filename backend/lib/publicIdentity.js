/**
 * EE.0.5 — socle d’identité publique participant (réutilisable EE.1–EE.6 + V1B).
 *
 * Principes :
 * - Identité centralisée sur User (pas de second compte / Participant).
 * - Pas de snapshot authorDisplayName ; l’affichage lit l’identité actuelle.
 * - Aucune relation User ↔ voterSessionId / Vote / LeadCapture.
 * - Avatar public = initiales du seul publicDisplayName (jamais privé / e-mail / photo).
 * - Gate publish : auth + emailVerifiedAt + pseudo valide (sans obliger verify ailleurs).
 */

const PUBLIC_DISPLAY_NAME_MIN = 2;
const PUBLIC_DISPLAY_NAME_MAX = 30;
/** Délai entre deux modifications après la 1ʳᵉ définition. */
const PUBLIC_DISPLAY_NAME_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Appellations réservées (normalisation simple : NFD, sans accents, lower, espaces).
 * Pas d’auto-déclaration « Organisateur » via le pseudo participant.
 */
const RESERVED_PUBLIC_DISPLAY_NAMES = Object.freeze([
  "organisateur",
  "organisatrice",
  "organisateur avote",
  "organisatrice avote",
  "administrateur",
  "administratrice",
  "administrateur avote",
  "administratrice avote",
  "admin",
  "admin avote",
  "avote",
  "moderateur",
  "moderatrice",
  "moderateur avote",
  "moderatrice avote",
  "support",
  "support avote",
  "equipe avote",
  "équipe avote",
]);

/**
 * Champs publics whitelist — zéro fuite privée / voterSessionId.
 * @typedef {{
 *   publicDisplayName: string | null;
 *   publicDisplayNameUpdatedAt: string | null;
 *   publicAvatarInitials: string | null;
 *   hasPublicIdentity: boolean;
 *   canChangePublicDisplayName: boolean;
 *   nextPublicDisplayNameChangeAt: string | null;
 * }} PublicIdentityOwnerView
 */

/**
 * Vue publique minimale (listes futures commentaires, etc.).
 * EE.0.5.1 — pas de User.id / userId dans le JSON public.
 * @typedef {{
 *   publicDisplayName: string;
 *   publicAvatarInitials: string;
 * }} PublicIdentityPublicView
 */

/** @param {string} raw */
function stripDiacritics(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/**
 * Normalisation pour comparaison réservés / anti-doublon local.
 * @param {string} raw
 */
function normalizePublicDisplayNameKey(raw) {
  return stripDiacritics(raw)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {unknown} raw
 * @returns {{ ok: true; value: string } | { ok: false; error: string; code?: string }}
 */
function normalizePublicDisplayName(raw) {
  if (raw === null || raw === undefined) {
    return { ok: false, error: "Le nom d’affichage public est requis.", code: "REQUIRED" };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: "Nom d’affichage public invalide.", code: "INVALID_TYPE" };
  }

  // Refuse caractères de contrôle avant trim (sauf espaces classiques).
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(raw)) {
    return {
      ok: false,
      error: "Caractères de contrôle interdits.",
      code: "CONTROL_CHARS",
    };
  }

  const t = raw.trim().replace(/\s+/g, " ");
  if (t.length < PUBLIC_DISPLAY_NAME_MIN) {
    return {
      ok: false,
      error: `Le nom d’affichage doit contenir au moins ${PUBLIC_DISPLAY_NAME_MIN} caractères.`,
      code: "TOO_SHORT",
    };
  }
  if (t.length > PUBLIC_DISPLAY_NAME_MAX) {
    return {
      ok: false,
      error: `Le nom d’affichage ne peut pas dépasser ${PUBLIC_DISPLAY_NAME_MAX} caractères.`,
      code: "TOO_LONG",
    };
  }

  // Emoji / pictographes (étendus) — refus.
  if (/\p{Extended_Pictographic}/u.test(t) || /\p{Emoji_Presentation}/u.test(t)) {
    return {
      ok: false,
      error: "Les emojis ne sont pas autorisés dans le nom d’affichage.",
      code: "EMOJI",
    };
  }

  // HTML / balises / chevrons.
  if (/[<>]/.test(t) || /&\s*#?\w+;/.test(t)) {
    return {
      ok: false,
      error: "HTML et balises interdits.",
      code: "HTML",
    };
  }

  // E-mail.
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) || /@[^\s@]+\.[^\s@]+/.test(t)) {
    return {
      ok: false,
      error: "Une adresse e-mail n’est pas un nom d’affichage valide.",
      code: "EMAIL",
    };
  }

  // URL / schéma / www.
  if (
    /https?:\/\//i.test(t) ||
    /www\./i.test(t) ||
    /\b[a-z0-9-]+\.(com|net|org|fr|io|app|dev)\b/i.test(t)
  ) {
    return {
      ok: false,
      error: "Les URL ne sont pas autorisées dans le nom d’affichage.",
      code: "URL",
    };
  }

  // Lettres (unicode), chiffres, espaces, tirets / apostrophes courants.
  // Refuse symboles divers hors accents déjà dans les lettres.
  if (!/^[\p{L}\p{N}]+(?:[\s'\u2019-][\p{L}\p{N}]+)*$/u.test(t)) {
    return {
      ok: false,
      error:
        "Caractères non autorisés. Utilisez lettres, chiffres, espaces, tirets ou apostrophes.",
      code: "CHARSET",
    };
  }

  const key = normalizePublicDisplayNameKey(t);
  if (RESERVED_PUBLIC_DISPLAY_NAMES.includes(key)) {
    return {
      ok: false,
      error: "Cette appellation est réservée.",
      code: "RESERVED",
    };
  }
  // Variante « équipe avote » après strip accents.
  if (key === "equipe avote") {
    return {
      ok: false,
      error: "Cette appellation est réservée.",
      code: "RESERVED",
    };
  }

  return { ok: true, value: t };
}

/**
 * Initiales publiques — uniquement depuis publicDisplayName.
 * @param {string | null | undefined} publicDisplayName
 * @returns {string | null}
 */
function publicAvatarInitials(publicDisplayName) {
  const name = String(publicDisplayName || "").trim().replace(/\s+/g, " ");
  if (!name) return null;
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) {
    const a = parts[0].charAt(0);
    const b = parts[parts.length - 1].charAt(0);
    const out = `${a}${b}`.toUpperCase();
    return out || null;
  }
  const single = parts[0] || "";
  if (single.length >= 2) {
    return single.slice(0, 2).toUpperCase();
  }
  return single.charAt(0).toUpperCase() || null;
}

/**
 * @param {Date | string | null | undefined} d
 * @returns {string | null}
 */
function isoOrNull(d) {
  if (!d) return null;
  try {
    return new Date(d).toISOString();
  } catch {
    return null;
  }
}

/**
 * @param {{
 *   publicDisplayName?: string | null;
 *   publicDisplayNameUpdatedAt?: Date | string | null;
 * }} user
 * @param {{ now?: Date }} [opts]
 * @returns {{
 *   canChange: boolean;
 *   nextAllowedAt: Date | null;
 *   isFirstDefinition: boolean;
 * }}
 */
function computePublicDisplayNameChangeWindow(user, opts = {}) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const current =
    typeof user.publicDisplayName === "string" && user.publicDisplayName.trim()
      ? user.publicDisplayName.trim()
      : null;
  if (!current) {
    return { canChange: true, nextAllowedAt: null, isFirstDefinition: true };
  }
  const updatedAt = user.publicDisplayNameUpdatedAt
    ? new Date(user.publicDisplayNameUpdatedAt)
    : null;
  if (!updatedAt || Number.isNaN(updatedAt.getTime())) {
    // Donnée incohérente : autoriser (rectification / migration partielle).
    return { canChange: true, nextAllowedAt: null, isFirstDefinition: false };
  }
  const next = new Date(updatedAt.getTime() + PUBLIC_DISPLAY_NAME_COOLDOWN_MS);
  if (now.getTime() >= next.getTime()) {
    return { canChange: true, nextAllowedAt: null, isFirstDefinition: false };
  }
  return { canChange: false, nextAllowedAt: next, isFirstDefinition: false };
}

/**
 * Vue propriétaire (compte) — champs publics + métadonnées de délai.
 * @param {{
 *   publicDisplayName?: string | null;
 *   publicDisplayNameUpdatedAt?: Date | string | null;
 * }} user
 * @param {{ now?: Date }} [opts]
 * @returns {PublicIdentityOwnerView}
 */
function mapPublicIdentityOwnerJson(user, opts = {}) {
  const name =
    typeof user.publicDisplayName === "string" && user.publicDisplayName.trim()
      ? user.publicDisplayName.trim()
      : null;
  const window = computePublicDisplayNameChangeWindow(user, opts);
  return {
    publicDisplayName: name,
    publicDisplayNameUpdatedAt: isoOrNull(user.publicDisplayNameUpdatedAt),
    publicAvatarInitials: publicAvatarInitials(name),
    hasPublicIdentity: Boolean(name),
    canChangePublicDisplayName: window.canChange,
    nextPublicDisplayNameChangeAt: window.nextAllowedAt
      ? window.nextAllowedAt.toISOString()
      : null,
  };
}

/**
 * Whitelist publique stricte (futurs commentaires / listes).
 * EE.0.5.1 — expose UNIQUEMENT publicDisplayName + publicAvatarInitials.
 * User.id reste interne (permissions, titulaire, futurs commentaires).
 * @param {{ publicDisplayName?: string | null }} user
 * @returns {PublicIdentityPublicView | null}
 */
function mapPublicIdentityPublicJson(user) {
  const name =
    typeof user.publicDisplayName === "string" && user.publicDisplayName.trim()
      ? user.publicDisplayName.trim()
      : null;
  if (!name) return null;
  const initials = publicAvatarInitials(name);
  if (!initials) return null;
  return {
    publicDisplayName: name,
    publicAvatarInitials: initials,
  };
}

/**
 * Helper serveur réutilisable (futurs publish EE.1+).
 * N’impose PAS la vérification e-mail pour login / votes / usage actuel.
 *
 * @param {{
 *   id?: string | null;
 *   emailVerifiedAt?: Date | string | null;
 *   publicDisplayName?: string | null;
 * } | null | undefined} user
 * @returns {{
 *   ok: true;
 *   userId: string;
 *   publicDisplayName: string;
 *   publicAvatarInitials: string;
 * } | {
 *   ok: false;
 *   status: number;
 *   code: string;
 *   error: string;
 * }}
 */
function assertCanPublishWithPublicIdentity(user) {
  const userId = user && typeof user.id === "string" ? user.id.trim() : "";
  if (!userId) {
    return {
      ok: false,
      status: 401,
      code: "AUTH_REQUIRED",
      error: "Authentification requise.",
    };
  }
  if (!user.emailVerifiedAt) {
    return {
      ok: false,
      status: 403,
      code: "EMAIL_NOT_VERIFIED",
      error: "Vérifiez votre adresse e-mail pour publier.",
    };
  }
  const name =
    typeof user.publicDisplayName === "string" ? user.publicDisplayName.trim() : "";
  if (!name) {
    return {
      ok: false,
      status: 403,
      code: "PUBLIC_IDENTITY_REQUIRED",
      error: "Définissez un nom d’affichage public pour publier.",
    };
  }
  const checked = normalizePublicDisplayName(name);
  if (!checked.ok) {
    return {
      ok: false,
      status: 403,
      code: "PUBLIC_IDENTITY_INVALID",
      error: checked.error,
    };
  }
  const initials = publicAvatarInitials(checked.value);
  return {
    ok: true,
    userId,
    publicDisplayName: checked.value,
    publicAvatarInitials: initials || checked.value.slice(0, 2).toUpperCase(),
  };
}

/**
 * Verrou ligne User (anti-concurrence rename).
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {string} userId
 */
async function lockUserRowForPublicIdentity(tx, userId) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}

/**
 * Définition / modification du pseudo public.
 * - 1ʳᵉ définition : immédiate
 * - ensuite : délai 30 j serveur
 * - bypassAdmin : rectification exceptionnelle (ADMIN / RGPD) — pas d’UI dédiée
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   userId: string;
 *   publicDisplayName: unknown;
 *   bypassAdmin?: boolean;
 *   now?: Date;
 *   afterUpdate?: (tx: any, change: { previous: string | null; next: string | null }) => Promise<void>;
 * }} opts
 */
async function updatePublicDisplayName(prisma, opts) {
  const userId = String(opts.userId || "").trim();
  if (!userId) {
    return { ok: false, status: 401, error: "Non authentifié.", code: "AUTH_REQUIRED" };
  }

  const parsed = normalizePublicDisplayName(opts.publicDisplayName);
  if (!parsed.ok) {
    return {
      ok: false,
      status: 400,
      error: parsed.error,
      code: parsed.code || "INVALID",
    };
  }

  const now = opts.now instanceof Date ? opts.now : new Date();
  const bypassAdmin = Boolean(opts.bypassAdmin);

  try {
    const result = await prisma.$transaction(async (tx) => {
      await lockUserRowForPublicIdentity(tx, userId);
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          publicDisplayName: true,
          publicDisplayNameUpdatedAt: true,
        },
      });
      if (!user) {
        return {
          ok: false,
          status: 404,
          error: "Compte introuvable.",
          code: "NOT_FOUND",
        };
      }

      const current =
        typeof user.publicDisplayName === "string" && user.publicDisplayName.trim()
          ? user.publicDisplayName.trim()
          : null;

      if (current && current === parsed.value) {
        return {
          ok: true,
          unchanged: true,
          user,
        };
      }

      if (!bypassAdmin) {
        const window = computePublicDisplayNameChangeWindow(user, { now });
        if (!window.canChange) {
          return {
            ok: false,
            status: 429,
            error:
              "Vous pourrez modifier votre nom d’affichage public à la date indiquée.",
            code: "PUBLIC_DISPLAY_NAME_COOLDOWN",
            nextPublicDisplayNameChangeAt: window.nextAllowedAt
              ? window.nextAllowedAt.toISOString()
              : null,
          };
        }
      }

      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          publicDisplayName: parsed.value,
          publicDisplayNameUpdatedAt: now,
        },
        select: {
          id: true,
          publicDisplayName: true,
          publicDisplayNameUpdatedAt: true,
        },
      });
      if (typeof opts.afterUpdate === "function") {
        await opts.afterUpdate(tx, {
          previous: current,
          next:
            typeof updated.publicDisplayName === "string" && updated.publicDisplayName.trim()
              ? updated.publicDisplayName.trim()
              : null,
        });
      }
      return { ok: true, unchanged: false, user: updated };
    });

    if (!result.ok) return result;

    return {
      ok: true,
      unchanged: Boolean(result.unchanged),
      identity: mapPublicIdentityOwnerJson(result.user, { now }),
    };
  } catch (e) {
    console.error("[publicIdentity] updatePublicDisplayName", e?.message || e);
    return {
      ok: false,
      status: 500,
      error: "Impossible de mettre à jour le nom d’affichage public.",
      code: "SERVER_ERROR",
    };
  }
}

/**
 * Rectification exceptionnelle (ADMIN plateforme / traitement RGPD manuel).
 * Pas d’UI admin complexe ; pas de contournement pour non-habilités.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   actorUserId: string;
 *   targetUserId: string;
 *   publicDisplayName: unknown;
 * }} opts
 */
async function adminRectifyPublicDisplayName(prisma, opts) {
  const actorUserId = String(opts.actorUserId || "").trim();
  const targetUserId = String(opts.targetUserId || "").trim();
  if (!actorUserId || !targetUserId) {
    return { ok: false, status: 400, error: "Paramètres manquants.", code: "BAD_REQUEST" };
  }
  const actor = await prisma.user.findUnique({
    where: { id: actorUserId },
    select: { id: true, role: true },
  });
  if (!actor || String(actor.role || "").toUpperCase() !== "ADMIN") {
    return {
      ok: false,
      status: 403,
      error: "Action réservée aux administrateurs AVOTE.",
      code: "FORBIDDEN",
    };
  }
  return updatePublicDisplayName(prisma, {
    userId: targetUserId,
    publicDisplayName: opts.publicDisplayName,
    bypassAdmin: true,
    afterUpdate: opts.afterUpdate,
  });
}

/**
 * Identité officielle organisateur pour un événement (futurs replies EE.4).
 * Réutilise OrganizerProfile + ownership existants — pas d’auto-déclaration.
 *
 * Limites documentées :
 * - Pas de collaborateurs événement (seul le owner User de l’Event).
 * - Événements sans organizerProfileId → pas d’identité orga officielle liée.
 * - ADMIN plateforme peut intervenir via assertEventOwnedByOrPlatformAdmin
 *   mais n’hérite pas automatiquement du profil orga de l’événement.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ eventId: string; userId: string }} opts
 */
async function resolveOfficialOrganizerIdentity(prisma, opts) {
  const eventId = String(opts.eventId || "").trim();
  const userId = String(opts.userId || "").trim();
  if (!eventId || !userId) {
    return {
      ok: false,
      status: 400,
      code: "BAD_REQUEST",
      error: "Événement ou utilisateur manquant.",
    };
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      userId: true,
      organizerProfileId: true,
      organizerProfile: {
        select: {
          id: true,
          ownerUserId: true,
          displayName: true,
          slug: true,
          type: true,
          imageUrl: true,
          isPublic: true,
        },
      },
    },
  });
  if (!event) {
    return { ok: false, status: 404, code: "EVENT_NOT_FOUND", error: "Événement introuvable." };
  }

  const isOwner = event.userId && event.userId === userId;
  let isPlatformAdmin = false;
  if (!isOwner) {
    const actor = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    isPlatformAdmin = String(actor?.role || "").toUpperCase() === "ADMIN";
  }

  if (!isOwner && !isPlatformAdmin) {
    return {
      ok: false,
      status: 403,
      code: "NOT_EVENT_OWNER",
      error: "Droits organisateur insuffisants pour cet événement.",
      limits: {
        collaboratorsSupported: false,
        note: "AVOTE n’a pas de collaborateurs événement ; seul le propriétaire du compte Event peut agir en orga.",
      },
    };
  }

  const profile = event.organizerProfile;
  if (!profile) {
    return {
      ok: false,
      status: 409,
      code: "NO_ORGANIZER_PROFILE",
      error:
        "Cet événement n’est pas lié à un profil organisateur. Associez un OrganizerProfile pour une réponse officielle.",
      limits: {
        collaboratorsSupported: false,
        eventsWithoutProfile: true,
      },
    };
  }

  // Le profil doit appartenir au owner de l’événement (cohérence données).
  if (event.userId && profile.ownerUserId !== event.userId) {
    return {
      ok: false,
      status: 409,
      code: "ORGANIZER_PROFILE_MISMATCH",
      error: "Le profil organisateur lié n’appartient pas au propriétaire de l’événement.",
    };
  }

  /** Résultat interne (permissions) — contient actorUserId. Ne pas sérialiser tel quel en public. */
  return {
    ok: true,
    kind: "ORGANIZER_OFFICIAL",
    eventId: event.id,
    actorUserId: userId,
    isEventOwner: Boolean(isOwner),
    isPlatformAdmin,
    organizerProfile: {
      id: profile.id,
      displayName: profile.displayName,
      slug: profile.slug,
      type: String(profile.type || "").toLowerCase(),
      imageUrl: profile.imageUrl ?? null,
      isPublic: Boolean(profile.isPublic),
    },
    /** Vue publique dérivée — sans User.id. */
    public: mapOfficialOrganizerPublicJson({
      displayName: profile.displayName,
      slug: profile.slug,
      type: profile.type,
      imageUrl: profile.imageUrl,
    }),
    limits: {
      collaboratorsSupported: false,
      eventsWithoutProfile: false,
      note:
        "Signature officielle = OrganizerProfile.displayName de l’événement. Pas d’auto-déclaration via publicDisplayName participant.",
    },
  };
}

/**
 * Représentation publique de la signature orga officielle.
 * Pas de User.id / ownerUserId / actorUserId.
 * @param {{
 *   displayName?: string | null;
 *   slug?: string | null;
 *   type?: string | null;
 *   imageUrl?: string | null;
 * }} profile
 */
function mapOfficialOrganizerPublicJson(profile) {
  const displayName =
    typeof profile?.displayName === "string" && profile.displayName.trim()
      ? profile.displayName.trim()
      : null;
  if (!displayName) return null;
  return {
    kind: "ORGANIZER_OFFICIAL",
    displayName,
    slug:
      typeof profile.slug === "string" && profile.slug.trim()
        ? profile.slug.trim()
        : null,
    type: String(profile.type || "").toLowerCase() || null,
    imageUrl:
      typeof profile.imageUrl === "string" && profile.imageUrl.trim()
        ? profile.imageUrl.trim()
        : null,
  };
}

/**
 * Paramètres e-mail verify observés (pour CR / écarts brief).
 * Source de vérité : lib/emailActions.js + emailActionLimiter server.js.
 */
const EMAIL_VERIFY_OBSERVED = Object.freeze({
  tokenTtlMs: 24 * 60 * 60 * 1000,
  resendCooldownMs: 60 * 1000,
  /** EE.3 : plafond 5 demandes / heure / compte (complète EE.0.5). */
  maxPerHourPerAccount: 5,
  /** express-rate-limit IP : 20 / 15 min (conservé). */
  ipRateLimitWindowMs: 15 * 60 * 1000,
  ipRateLimitMax: 20,
  briefExpectations: {
    tokenTtl: "24h",
    resendCooldown: "60s",
    hourlyCap: "5/h",
  },
  gapsVsBrief: [],
});

module.exports = {
  PUBLIC_DISPLAY_NAME_MIN,
  PUBLIC_DISPLAY_NAME_MAX,
  PUBLIC_DISPLAY_NAME_COOLDOWN_MS,
  RESERVED_PUBLIC_DISPLAY_NAMES,
  EMAIL_VERIFY_OBSERVED,
  stripDiacritics,
  normalizePublicDisplayNameKey,
  normalizePublicDisplayName,
  publicAvatarInitials,
  computePublicDisplayNameChangeWindow,
  mapPublicIdentityOwnerJson,
  mapPublicIdentityPublicJson,
  mapOfficialOrganizerPublicJson,
  assertCanPublishWithPublicIdentity,
  updatePublicDisplayName,
  adminRectifyPublicDisplayName,
  resolveOfficialOrganizerIdentity,
  lockUserRowForPublicIdentity,
};
