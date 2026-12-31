/**
 * EE.1 — moteur backend unique des commentaires événementiels.
 *
 * Principes :
 * - Contextes : EVENT | ARTICLE | PHOTO uniquement.
 * - Identité : EE.0.5 à chaud (pas de authorDisplayNameSnapshot / voterSessionId).
 * - Isolation stricte Vote / LeadCapture / packs / Stripe / claimParticipantSlot.
 * - Accès soft-gate mini-site (pas visibility seul).
 * - Pas de Socket.IO / polling.
 */

const {
  assertCanPublishWithPublicIdentity,
  mapPublicIdentityPublicJson,
  mapOfficialOrganizerPublicJson,
  resolveOfficialOrganizerIdentity,
} = require("./publicIdentity");

const COMMENT_BODY_MAX = 500;
const COMMENT_PAGE_DEFAULT = 20;
const COMMENT_PAGE_MAX = 50;
const REPLY_PAGE_DEFAULT = 20;
const REPLY_PAGE_MAX = 50;

/** Anti-abus : intervalle mini entre deux créations (commentaire ou réponse). */
const ABUSE_MIN_INTERVAL_MS = 15 * 1000;
/** Anti-abus : plafond créations / heure / userId. */
const ABUSE_MAX_PER_HOUR = 20;
/** Anti-abus léger sur edits répétés (hors suppression). */
const EDIT_MIN_INTERVAL_MS = 5 * 1000;

/**
 * Version courante des règles de contribution.
 * Alignée sur les CGU cgu-2026-12-31-2 (articles 9 et 10).
 * Les acceptations `ee1-v1-draft` restent valides pour ne pas bloquer
 * les comptes déjà passés par la case technique ; une nouvelle acceptation
 * enregistre la version courante.
 */
const CURRENT_CONTRIBUTION_RULES_VERSION = "cgu-2026-12-31-2";
const PREVIOUS_CONTRIBUTION_RULES_VERSION = "ee1-v1-draft";
const CONTRIBUTION_RULES_LEGALLY_EFFECTIVE = true;
const CONTRIBUTION_RULES_TEXT =
  "Pour publier un commentaire ou une contribution, vous acceptez les CGU d’AVOTE, notamment les articles 9 et 10 : pas de contenu illicite, haineux, diffamatoire, frauduleux ou portant atteinte aux mineurs. L’organisateur peut modérer les échanges de son événement. AVOTE peut retirer ou masquer un contenu en cas de contenu illicite ou de manquement, après examen humain.";

function isContributionRulesVersionAccepted(version) {
  const accepted = typeof version === "string" ? version.trim() : "";
  return (
    accepted === CURRENT_CONTRIBUTION_RULES_VERSION ||
    accepted === PREVIOUS_CONTRIBUTION_RULES_VERSION
  );
}

const EXCHANGES_MODES = Object.freeze(["OFF", "OPEN", "CLOSED"]);
const COMMENT_CONTEXTS = Object.freeze(["EVENT", "ARTICLE", "PHOTO"]);
const COMMENT_STATUSES = Object.freeze([
  "PENDING",
  "PUBLISHED",
  "REJECTED",
  "HIDDEN",
  "DELETED",
]);
const AUTHOR_KINDS = Object.freeze(["PARTICIPANT", "ORGANIZER"]);
const DELETED_BY = Object.freeze(["AUTHOR", "ORG", "ADMIN"]);

const AUTHOR_DELETED_PLACEHOLDER = "Commentaire supprimé par son auteur";

/**
 * Transitions de statut autorisées (modération / édition).
 * DELETED par auteur = terminal (pas de restauration).
 */
const STATUS_TRANSITIONS = Object.freeze({
  PENDING: Object.freeze(["PUBLISHED", "REJECTED", "DELETED"]),
  PUBLISHED: Object.freeze(["HIDDEN", "DELETED", "PENDING"]),
  REJECTED: Object.freeze(["PENDING", "DELETED"]),
  HIDDEN: Object.freeze(["PUBLISHED", "DELETED"]),
  DELETED: Object.freeze([]),
});

const MODERATION_ACTIONS = Object.freeze({
  APPROVE: "APPROVE",
  REJECT: "REJECT",
  HIDE: "HIDE",
  RESTORE: "RESTORE",
  DELETE: "MODERATE_DELETE",
  PIN: "PIN",
  UNPIN: "UNPIN",
  BLOCK: "BLOCK",
  UNBLOCK: "UNBLOCK",
  SETTINGS: "SETTINGS",
  PLATFORM_SUSPEND: "PLATFORM_SUSPEND",
  PLATFORM_UNSUSPEND: "PLATFORM_UNSUSPEND",
  ADMIN_RESTRICT: "ADMIN_RESTRICT_EXCHANGES",
  ADMIN_LIFT_RESTRICT: "ADMIN_LIFT_EXCHANGES_RESTRICTION",
});

/**
 * Comptage Unicode grapheme-aware (accents / emojis).
 * @param {string} text
 * @returns {number}
 */
function unicodeLength(text) {
  const s = String(text ?? "");
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    try {
      const seg = new Intl.Segmenter("fr", { granularity: "grapheme" });
      let n = 0;
      for (const _ of seg.segment(s)) n += 1;
      return n;
    } catch {
      /* fallthrough */
    }
  }
  return Array.from(s).length;
}

/**
 * Normalise / valide le corps d’un commentaire (texte brut anti-XSS).
 * @param {unknown} raw
 * @returns {{ ok: true; value: string } | { ok: false; status: number; code: string; error: string }}
 */
function normalizeCommentBody(raw) {
  if (raw === null || raw === undefined) {
    return {
      ok: false,
      status: 400,
      code: "BODY_REQUIRED",
      error: "Le contenu est requis.",
    };
  }
  if (typeof raw !== "string") {
    return {
      ok: false,
      status: 400,
      code: "BODY_INVALID",
      error: "Contenu invalide.",
    };
  }
  // Refuse caractères de contrôle hors \t \n \r.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(raw)) {
    return {
      ok: false,
      status: 400,
      code: "BODY_CONTROL_CHARS",
      error: "Caractères de contrôle interdits.",
    };
  }
  // Défense anti-XSS : pas de balises HTML / scripts.
  if (/[<>]/.test(raw) || /<\/?[a-z][\s\S]*>/i.test(raw)) {
    return {
      ok: false,
      status: 400,
      code: "BODY_HTML_FORBIDDEN",
      error: "Le HTML n’est pas autorisé.",
    };
  }
  // Normalise fins de ligne ; conserve retours à la ligne utiles.
  let value = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  // Trim extrémités (espaces / lignes vides) sans écraser les sauts internes.
  value = value.replace(/^[ \t\f\v]+/, "").replace(/[ \t\f\v]+$/, "");
  value = value.replace(/^\n+/, "").replace(/\n+$/, "");
  if (!value.trim()) {
    return {
      ok: false,
      status: 400,
      code: "BODY_EMPTY",
      error: "Le commentaire ne peut pas être vide.",
    };
  }
  if (unicodeLength(value) > COMMENT_BODY_MAX) {
    return {
      ok: false,
      status: 400,
      code: "BODY_TOO_LONG",
      error: `Le commentaire ne peut pas dépasser ${COMMENT_BODY_MAX} caractères.`,
    };
  }
  return { ok: true, value };
}

/**
 * Échappe pour restitution texte brut sûre (jamais interpréter HTML).
 * @param {string} text
 */
function escapePlainText(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * @param {unknown} mode
 * @returns {mode is 'OFF'|'OPEN'|'CLOSED'}
 */
function isExchangesMode(mode) {
  return EXCHANGES_MODES.includes(String(mode || ""));
}

/**
 * @param {unknown} ctx
 * @returns {ctx is 'EVENT'|'ARTICLE'|'PHOTO'}
 */
function isCommentContext(ctx) {
  return COMMENT_CONTEXTS.includes(String(ctx || ""));
}

/** Rang de restrictivité : OFF > CLOSED > OPEN. */
const EXCHANGES_MODE_RANK = Object.freeze({ OFF: 0, CLOSED: 1, OPEN: 2 });

/**
 * Condition la plus restrictive entre deux modes.
 * @param {string} a
 * @param {string} b
 * @returns {'OFF'|'CLOSED'|'OPEN'}
 */
function mostRestrictiveExchangesMode(a, b) {
  const ma = String(a || "OFF").toUpperCase();
  const mb = String(b || "OFF").toUpperCase();
  const ra = EXCHANGES_MODE_RANK[ma] ?? 0;
  const rb = EXCHANGES_MODE_RANK[mb] ?? 0;
  return ra <= rb ? /** @type {'OFF'|'CLOSED'|'OPEN'} */ (ma) : /** @type {'OFF'|'CLOSED'|'OPEN'} */ (mb);
}

/**
 * EE.5 — restriction administrative prioritaire active pour un contexte.
 * Distincte de la préférence orga (exchanges*Mode) qui est conservée.
 * @param {{
 *   exchangesAdminRestrictedAt?: Date | string | null;
 *   exchangesAdminRestrictionLiftedAt?: Date | string | null;
 *   exchangesAdminRestrictionScope?: string | null;
 * }} event
 * @param {'EVENT'|'ARTICLE'|'PHOTO'|string} context
 */
function isAdminExchangesRestrictionActive(event, context) {
  if (!event?.exchangesAdminRestrictedAt) return false;
  if (event.exchangesAdminRestrictionLiftedAt) return false;
  const scope = String(event.exchangesAdminRestrictionScope || "ALL").toUpperCase();
  if (scope === "ALL") return true;
  const ctx = String(context || "").toUpperCase();
  if (scope === "GENERAL") return ctx === "EVENT";
  if (scope === "JOURNAL") return ctx === "ARTICLE" || ctx === "PHOTO";
  return false;
}

/**
 * Mode d’échanges applicable au contexte.
 * EE.5 : restriction admin NONE (absente) | CLOSED | OFF.
 * Applique systématiquement le max restrictif entre config orga et restriction AVOTE.
 * L’orga ne peut pas annuler cette surcharge via exchanges*Mode.
 * @param {{
 *   exchangesGeneralMode?: string;
 *   exchangesJournalMode?: string;
 *   exchangesAdminRestrictedAt?: Date | string | null;
 *   exchangesAdminRestrictionLiftedAt?: Date | string | null;
 *   exchangesAdminRestrictionScope?: string | null;
 *   exchangesAdminRestrictionMode?: string | null;
 * }} event
 * @param {'EVENT'|'ARTICLE'|'PHOTO'} context
 */
function resolveExchangesModeForContext(event, context) {
  const base =
    context === "EVENT"
      ? String(event?.exchangesGeneralMode || "OFF")
      : String(event?.exchangesJournalMode || "OFF");
  if (!isAdminExchangesRestrictionActive(event, context)) {
    return base;
  }
  const adminModeRaw = String(event?.exchangesAdminRestrictionMode || "CLOSED").toUpperCase();
  const adminMode = adminModeRaw === "OFF" ? "OFF" : "CLOSED";
  return mostRestrictiveExchangesMode(base, adminMode);
}

/**
 * @param {string} from
 * @param {string} to
 */
function canTransitionStatus(from, to) {
  const allowed = STATUS_TRANSITIONS[String(from)] || [];
  return allowed.includes(String(to));
}

/**
 * Acceptation versionnée des règles de contribution (gate technique).
 * Même si la version provisoire est acceptée, ce n’est PAS une acceptation
 * juridiquement effective tant que CONTRIBUTION_RULES_LEGALLY_EFFECTIVE=false.
 * @param {{ contributionRulesAcceptedVersion?: string | null }} user
 * @param {{ requiredVersion?: string }} [opts]
 */
function assertContributionRulesAccepted(user, opts = {}) {
  const required = opts.requiredVersion || CURRENT_CONTRIBUTION_RULES_VERSION;
  const accepted =
    typeof user?.contributionRulesAcceptedVersion === "string"
      ? user.contributionRulesAcceptedVersion.trim()
      : "";
  const acceptedOk =
    opts.requiredVersion
      ? accepted === required
      : isContributionRulesVersionAccepted(accepted);
  if (!accepted || !acceptedOk) {
    return {
      ok: false,
      status: 403,
      code: "CONTRIBUTION_RULES_REQUIRED",
      error: "Acceptez les règles de contribution pour publier.",
      requiredVersion: required,
      legallyEffective: CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
    };
  }
  return {
    ok: true,
    version: accepted,
    legallyEffective: CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
    provisional: !CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ userId: string; version?: string; now?: Date }} opts
 */
async function acceptContributionRules(prisma, opts) {
  const userId = String(opts.userId || "").trim();
  if (!userId) {
    return { ok: false, status: 401, code: "AUTH_REQUIRED", error: "Non authentifié." };
  }
  const version = String(opts.version || CURRENT_CONTRIBUTION_RULES_VERSION).trim();
  if (!version) {
    return { ok: false, status: 400, code: "VERSION_REQUIRED", error: "Version requise." };
  }
  // Ne fige pas un texte juridique : on enregistre seulement la version acceptée.
  if (version !== CURRENT_CONTRIBUTION_RULES_VERSION) {
    return {
      ok: false,
      status: 400,
      code: "VERSION_UNKNOWN",
      error: "Version des règles inconnue.",
      currentVersion: CURRENT_CONTRIBUTION_RULES_VERSION,
    };
  }
  const now = opts.now instanceof Date ? opts.now : new Date();
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      contributionRulesAcceptedVersion: version,
      contributionRulesAcceptedAt: now,
    },
    select: {
      id: true,
      contributionRulesAcceptedVersion: true,
      contributionRulesAcceptedAt: true,
    },
  });
  return {
    ok: true,
    contributionRulesAcceptedVersion: updated.contributionRulesAcceptedVersion,
    contributionRulesAcceptedAt:
      updated.contributionRulesAcceptedAt instanceof Date
        ? updated.contributionRulesAcceptedAt.toISOString()
        : updated.contributionRulesAcceptedAt,
    legallyEffective: CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
    provisional: !CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
    note: CONTRIBUTION_RULES_TEXT,
  };
}

/**
 * @param {{ contributionsSuspendedAt?: Date | string | null }} user
 */
function isContributionsSuspended(user) {
  return Boolean(user?.contributionsSuspendedAt);
}

/**
 * Blocage événement actif ?
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ eventId: string; userId: string }} opts
 */
async function findActiveEventCommentBlock(prisma, opts) {
  const eventId = String(opts.eventId || "").trim();
  const userId = String(opts.userId || "").trim();
  if (!eventId || !userId) return null;
  return prisma.eventCommentBlock.findFirst({
    where: {
      eventId,
      userId,
      liftedAt: null,
    },
    select: {
      id: true,
      eventId: true,
      userId: true,
      reason: true,
      createdAt: true,
    },
  });
}

/**
 * Gate publish participant (auth + e-mail + identité + règles + suspensions).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   user: {
 *     id?: string | null;
 *     emailVerifiedAt?: Date | string | null;
 *     publicDisplayName?: string | null;
 *     contributionRulesAcceptedVersion?: string | null;
 *     contributionsSuspendedAt?: Date | string | null;
 *   } | null | undefined;
 *   eventId: string;
 * }} opts
 */
async function assertCanPublishComment(prisma, opts) {
  const identity = assertCanPublishWithPublicIdentity(opts.user);
  if (!identity.ok) return identity;

  if (isContributionsSuspended(opts.user)) {
    return {
      ok: false,
      status: 403,
      code: "CONTRIBUTIONS_SUSPENDED",
      error: "Vos contributions sont suspendues.",
    };
  }

  const rules = assertContributionRulesAccepted(opts.user);
  if (!rules.ok) return rules;

  const block = await findActiveEventCommentBlock(prisma, {
    eventId: opts.eventId,
    userId: identity.userId,
  });
  if (block) {
    return {
      ok: false,
      status: 403,
      code: "EVENT_COMMENT_BLOCKED",
      error: "Vous ne pouvez pas commenter sur cet événement.",
    };
  }

  return {
    ok: true,
    userId: identity.userId,
    publicDisplayName: identity.publicDisplayName,
    publicAvatarInitials: identity.publicAvatarInitials,
  };
}

/**
 * Résout et valide la cible (même événement, publiée / accessible).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   event: {
 *     id: string;
 *     exchangesGeneralMode?: string;
 *     exchangesJournalMode?: string;
 *     exchangesRequirePremoderation?: boolean;
 *     landingEnabled?: boolean;
 *   };
 *   context: string;
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   forPublicRead?: boolean;
 *   forWrite?: boolean;
 * }} opts
 */
async function resolveCommentTarget(prisma, opts) {
  const context = String(opts.context || "").toUpperCase();
  if (!isCommentContext(context)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_CONTEXT",
      error: "Contexte de commentaire invalide.",
    };
  }

  const eventId = opts.event.id;
  const mode = resolveExchangesModeForContext(opts.event, context);

  if (opts.forWrite) {
    if (mode === "OFF") {
      return {
        ok: false,
        status: 403,
        code: "EXCHANGES_OFF",
        error: "Les échanges sont désactivés.",
      };
    }
    if (mode === "CLOSED") {
      return {
        ok: false,
        status: 403,
        code: "EXCHANGES_CLOSED",
        error: "Les échanges sont fermés.",
      };
    }
  }

  if (opts.forPublicRead && mode === "OFF") {
    return {
      ok: false,
      status: 404,
      code: "EXCHANGES_OFF",
      error: "Commentaires indisponibles.",
    };
  }

  /** @type {string | null} */
  let articleId = null;
  /** @type {string | null} */
  let photoId = null;
  /** @type {any} */
  let article = null;
  /** @type {any} */
  let photo = null;

  if (context === "EVENT") {
    if (opts.articleId || opts.photoId) {
      return {
        ok: false,
        status: 400,
        code: "TARGET_MISMATCH",
        error: "La discussion générale n’accepte pas de cible article/Moment.",
      };
    }
  } else if (context === "ARTICLE") {
    articleId = String(opts.articleId || "").trim() || null;
    if (!articleId) {
      return {
        ok: false,
        status: 400,
        code: "ARTICLE_REQUIRED",
        error: "Article requis.",
      };
    }
    article = await prisma.eventArticle.findUnique({
      where: { id: articleId },
      select: {
        id: true,
        eventId: true,
        status: true,
        commentsClosed: true,
        title: true,
      },
    });
    if (!article || article.eventId !== eventId) {
      return {
        ok: false,
        status: 404,
        code: "ARTICLE_NOT_FOUND",
        error: "Article introuvable pour cet événement.",
      };
    }
    if (opts.forPublicRead || opts.forWrite) {
      if (article.status !== "PUBLISHED") {
        return {
          ok: false,
          status: 404,
          code: "ARTICLE_NOT_PUBLIC",
          error: "Commentaires indisponibles pour cet article.",
        };
      }
    }
    if (opts.forWrite && article.commentsClosed) {
      return {
        ok: false,
        status: 403,
        code: "COMMENTS_CLOSED",
        error: "Les commentaires sont fermés sur cet article.",
      };
    }
  } else if (context === "PHOTO") {
    photoId = String(opts.photoId || "").trim() || null;
    if (!photoId) {
      return {
        ok: false,
        status: 400,
        code: "PHOTO_REQUIRED",
        error: "Moment requis.",
      };
    }
    photo = await prisma.eventLandingPhoto.findUnique({
      where: { id: photoId },
      select: {
        id: true,
        eventId: true,
        commentsClosed: true,
        hidden: true,
      },
    });
    if (!photo || photo.eventId !== eventId || photo.hidden) {
      return {
        ok: false,
        status: 404,
        code: "PHOTO_NOT_FOUND",
        error: "Moment introuvable pour cet événement.",
      };
    }
    if (opts.forWrite && photo.commentsClosed) {
      return {
        ok: false,
        status: 403,
        code: "COMMENTS_CLOSED",
        error: "Les commentaires sont fermés sur ce Moment.",
      };
    }
  }

  return {
    ok: true,
    context,
    eventId,
    articleId,
    photoId,
    article,
    photo,
    mode,
    requirePremoderation: Boolean(opts.event.exchangesRequirePremoderation),
  };
}

/**
 * Anti-abus création (15 s / 20/h) — basé userId, pas IP seule.
 * Doit être appelé sous verrou ligne User (FOR UPDATE) pour résister
 * aux requêtes concurrentes / multi-instances (pas de compteur mémoire process).
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {{ userId: string; now?: Date }} opts
 */
async function assertCommentAbuseLimits(prisma, opts) {
  const userId = String(opts.userId || "").trim();
  const now = opts.now instanceof Date ? opts.now : new Date();
  if (!userId) {
    return { ok: false, status: 401, code: "AUTH_REQUIRED", error: "Non authentifié." };
  }

  const last = await prisma.eventComment.findFirst({
    where: { authorUserId: userId },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, body: true, parentId: true, eventId: true },
  });
  if (last?.createdAt) {
    const elapsed = now.getTime() - new Date(last.createdAt).getTime();
    if (elapsed < ABUSE_MIN_INTERVAL_MS) {
      return {
        ok: false,
        status: 429,
        code: "COMMENT_RATE_LIMIT_BURST",
        error: "Patientez quelques secondes avant de republier.",
        retryAfterSec: Math.ceil((ABUSE_MIN_INTERVAL_MS - elapsed) / 1000),
      };
    }
  }

  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const count = await prisma.eventComment.count({
    where: {
      authorUserId: userId,
      createdAt: { gte: hourAgo },
    },
  });
  if (count >= ABUSE_MAX_PER_HOUR) {
    return {
      ok: false,
      status: 429,
      code: "COMMENT_RATE_LIMIT_HOUR",
      error: "Limite de contributions atteinte pour cette heure.",
    };
  }

  return { ok: true, last };
}

/**
 * Verrouille la ligne User pour sérialiser créations concurrentes (anti-abus).
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {string} userId
 */
async function lockUserRowForCommentAbuse(tx, userId) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}

/**
 * Protection doublon involontaire (même corps + même parent + même event, fenêtre courte).
 * @param {{ last?: { body?: string; parentId?: string | null; eventId?: string; createdAt?: Date } | null; body: string; parentId: string | null; eventId: string; now?: Date }} opts
 */
function assertNotDuplicateBurst(opts) {
  const last = opts.last;
  if (!last?.createdAt) return { ok: true };
  const now = opts.now instanceof Date ? opts.now : new Date();
  const elapsed = now.getTime() - new Date(last.createdAt).getTime();
  if (elapsed >= ABUSE_MIN_INTERVAL_MS) return { ok: true };
  if (
    last.body === opts.body &&
    (last.parentId || null) === (opts.parentId || null) &&
    last.eventId === opts.eventId
  ) {
    return {
      ok: false,
      status: 409,
      code: "COMMENT_DUPLICATE",
      error: "Contribution déjà enregistrée.",
    };
  }
  return { ok: true };
}

/**
 * @param {number | string | undefined} raw
 * @param {number} fallback
 * @param {number} max
 */
function parsePageLimit(raw, fallback, max) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(max, Math.floor(n));
}

/**
 * Cursor opaque (createdAt|id) — pagination déterministe.
 * @param {{ createdAt: Date | string; id: string }} row
 */
function encodeCommentCursor(row) {
  const ts =
    row.createdAt instanceof Date
      ? row.createdAt.toISOString()
      : String(row.createdAt);
  return Buffer.from(`${ts}|${row.id}`, "utf8").toString("base64url");
}

/**
 * @param {unknown} raw
 * @returns {{ createdAt: Date; id: string } | null}
 */
function decodeCommentCursor(raw) {
  if (!raw || typeof raw !== "string") return null;
  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    const idx = decoded.indexOf("|");
    if (idx < 0) return null;
    const createdAt = new Date(decoded.slice(0, idx));
    const id = decoded.slice(idx + 1);
    if (!id || Number.isNaN(createdAt.getTime())) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

/**
 * Représentation publique d’un commentaire (zéro User.id / e-mail / privé).
 * @param {any} row
 * @param {{
 *   viewerUserId?: string | null;
 *   includeModeration?: boolean;
 *   slug?: string | null;
 * }} [opts]
 */
function mapCommentPublicJson(row, opts = {}) {
  const viewerUserId = opts.viewerUserId || null;
  const isOwn = Boolean(viewerUserId && row.authorUserId === viewerUserId);
  const status = String(row.status || "");
  const deletedByAuthor =
    status === "DELETED" && String(row.deletedBy || "") === "AUTHOR";

  /** Placeholder public si suppression auteur avec réponses conservées. */
  if (deletedByAuthor && !opts.includeModeration) {
    return {
      id: row.id,
      context: row.context,
      articleId: row.articleId ?? null,
      photoId: row.photoId ?? null,
      parentId: row.parentId ?? null,
      status: "DELETED",
      body: null,
      placeholder: AUTHOR_DELETED_PLACEHOLDER,
      author: null,
      authorKind: null,
      isOfficial: false,
      pinnedAt: null,
      editedAt: null,
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : String(row.createdAt || ""),
      isOwnComment: isOwn,
      canEdit: false,
      canDelete: false,
      replyCount:
        typeof row._count?.replies === "number"
          ? row._count.replies
          : typeof row.replyCount === "number"
            ? row.replyCount
            : undefined,
      contextTarget: mapCommentContextTarget(row, opts.slug || ""),
    };
  }

  if (status !== "PUBLISHED" && !opts.includeModeration && !isOwn) {
    return null;
  }

  const isOfficial = String(row.authorKind || "") === "ORGANIZER";
  /** @type {any} */
  let author = null;
  if (isOfficial) {
    if (row.organizerProfile) {
      author = mapOfficialOrganizerPublicJson(row.organizerProfile);
    } else {
      // Profil orga indisponible / supprimé : pas de fausse attribution.
      author = {
        kind: "ORGANIZER_OFFICIAL",
        displayName: null,
        slug: null,
        type: null,
        imageUrl: null,
        profileUnavailable: true,
      };
    }
  } else {
    author = mapPublicIdentityPublicJson(row.author || {});
  }

  const deletedBy = row.deletedBy ? String(row.deletedBy) : null;
  const orgDeleted =
    status === "DELETED" && deletedBy && deletedBy !== "AUTHOR";
  const bodyVisible =
    status === "DELETED" && !opts.includeModeration
      ? ""
      : typeof row.body === "string"
        ? row.body
        : "";
  const placeholder =
    deletedByAuthor
      ? AUTHOR_DELETED_PLACEHOLDER
      : orgDeleted
        ? "Commentaire supprimé par la modération"
        : null;

  /** @type {Record<string, unknown>} */
  const mapped = {
    id: row.id,
    context: row.context,
    articleId: row.articleId ?? null,
    photoId: row.photoId ?? null,
    parentId: row.parentId ?? null,
    status: opts.includeModeration || isOwn ? status : "PUBLISHED",
    body: deletedByAuthor || orgDeleted ? (opts.includeModeration ? bodyVisible : null) : bodyVisible,
    placeholder,
    author,
    authorKind: isOfficial ? "ORGANIZER" : "PARTICIPANT",
    isOfficial,
    pinnedAt:
      row.pinnedAt instanceof Date
        ? row.pinnedAt.toISOString()
        : row.pinnedAt
          ? String(row.pinnedAt)
          : null,
    editedAt:
      row.editedAt instanceof Date
        ? row.editedAt.toISOString()
        : row.editedAt
          ? String(row.editedAt)
          : null,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt || ""),
    isOwnComment: isOwn,
    canEdit: Boolean(isOwn && (status === "PUBLISHED" || status === "PENDING")),
    canDelete: Boolean(isOwn && status !== "DELETED"),
    replyCount:
      typeof row._count?.replies === "number"
        ? row._count.replies
        : typeof row.replyCount === "number"
          ? row.replyCount
          : undefined,
    contextTarget: mapCommentContextTarget(row, opts.slug || ""),
  };

  if (opts.includeModeration) {
    mapped.deletedBy = deletedBy;
    mapped.authorUserId = row.authorUserId || null;
    mapped.openReportsCount =
      typeof row.openReportsCount === "number"
        ? row.openReportsCount
        : typeof row._count?.reports === "number"
          ? row._count.reports
          : 0;
    mapped.articleTitle =
      typeof row.article?.title === "string" ? row.article.title : null;
    mapped.photoCaption =
      typeof row.photo?.caption === "string" ? row.photo.caption : null;
    mapped.commentsClosed =
      row.context === "ARTICLE"
        ? Boolean(row.article?.commentsClosed)
        : row.context === "PHOTO"
          ? Boolean(row.photo?.commentsClosed)
          : false;
  }

  return mapped;
}

/**
 * Where clause racines d’une discussion.
 * @param {{ eventId: string; context: string; articleId?: string | null; photoId?: string | null }} target
 */
function rootThreadWhere(target) {
  /** @type {any} */
  const where = {
    eventId: target.eventId,
    context: target.context,
    parentId: null,
  };
  if (target.context === "ARTICLE") where.articleId = target.articleId;
  if (target.context === "PHOTO") where.photoId = target.photoId;
  if (target.context === "EVENT") {
    where.articleId = null;
    where.photoId = null;
  }
  return where;
}

/**
 * Liste publique paginée.
 * - Défaut (onglet / fil) : pin en tête, puis récents → anciens ; placeholders auteur conservés.
 * - `variant: "latest"` (teaser Accueil) : uniquement PUBLISHED, récents → anciens, **sans** priorité pin,
 *   pas de placeholders / deleted / réponses.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId: string;
 *   context: string;
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   cursor?: string | null;
 *   limit?: number;
 *   viewerUserId?: string | null;
 *   variant?: 'default' | 'latest';
 * }} opts
 */
async function listRootComments(prisma, opts) {
  const variant = String(opts.variant || "default").toLowerCase() === "latest"
    ? "latest"
    : "default";
  const limitCap = variant === "latest" ? 3 : COMMENT_PAGE_MAX;
  const limitDefault = variant === "latest" ? 3 : COMMENT_PAGE_DEFAULT;
  const limit = parsePageLimit(opts.limit, limitDefault, limitCap);

  const whereBase =
    variant === "latest"
      ? {
          ...rootThreadWhere(opts),
          status: "PUBLISHED",
        }
      : {
          ...rootThreadWhere(opts),
          OR: [
            { status: "PUBLISHED" },
            // Placeholder auteur si au moins une réponse PUBLISHED
            {
              status: "DELETED",
              deletedBy: "AUTHOR",
              replies: {
                some: { status: "PUBLISHED", parentId: { not: null } },
              },
            },
          ],
        };

  const cursor = decodeCommentCursor(opts.cursor);

  // Page 1 (mode défaut uniquement) : pin publié + page récents hors pin.
  /** @type {any[]} */
  let pinned = [];
  if (variant === "default" && !cursor) {
    pinned = await prisma.eventComment.findMany({
      where: {
        ...rootThreadWhere(opts),
        pinnedAt: { not: null },
        status: "PUBLISHED",
      },
      take: 1,
      orderBy: [{ pinnedAt: "desc" }, { id: "asc" }],
      include: commentPublicInclude(),
    });
  }

  /** @type {any} */
  const where = {
    ...whereBase,
  };
  if (pinned[0]) {
    where.id = { not: pinned[0].id };
  }
  if (cursor) {
    where.AND = [
      {
        OR: [
          { createdAt: { lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { lt: cursor.id } },
        ],
      },
    ];
  }

  const rows = await prisma.eventComment.findMany({
    where,
    take: limit + 1,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: commentPublicInclude(),
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const items = [...pinned, ...page]
    .map((r) =>
      mapCommentPublicJson(r, {
        viewerUserId: opts.viewerUserId,
        slug: opts.slug || null,
      }),
    )
    .filter(Boolean);

  const last = page[page.length - 1];
  return {
    ok: true,
    items,
    nextCursor: hasMore && last ? encodeCommentCursor(last) : null,
    limit,
    variant,
  };
}

/**
 * Fil public « Tous les échanges » : racines des contextes accessibles, récents d’abord.
 * L’épinglage reste appliqué dans chaque contexte dédié, pas dans ce fil mixte.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   event: any;
 *   cursor?: string | null;
 *   limit?: number;
 *   viewerUserId?: string | null;
 *   slug?: string | null;
 *   category?: 'ALL' | 'ARTICLE' | 'PHOTO';
 * }} opts
 */
async function listAllPublicRootComments(prisma, opts) {
  const event = opts.event;
  const category = String(opts.category || "ALL").toUpperCase();
  const generalMode = resolveExchangesModeForContext(event, "EVENT");
  const journalMode = resolveExchangesModeForContext(event, "ARTICLE");
  const generalVisible = generalMode === "OPEN" || generalMode === "CLOSED";
  const journalVisible = journalMode === "OPEN" || journalMode === "CLOSED";
  const categoryOff =
    category === "ARTICLE" || category === "PHOTO"
      ? !journalVisible
      : !generalVisible && !journalVisible;
  if (categoryOff) {
    return {
      ok: false,
      status: 404,
      code: "EXCHANGES_OFF",
      error: "Commentaires indisponibles.",
    };
  }

  const limit = parsePageLimit(opts.limit, COMMENT_PAGE_DEFAULT, COMMENT_PAGE_MAX);
  /** @type {any[]} */
  const contextOr = [];
  if (category === "ALL" && generalVisible) {
    contextOr.push({ context: "EVENT", articleId: null, photoId: null });
  }
  if (journalVisible && (category === "ALL" || category === "ARTICLE")) {
    contextOr.push({
      context: "ARTICLE",
      article: { status: "PUBLISHED" },
    });
  }
  if (journalVisible && (category === "ALL" || category === "PHOTO")) {
    contextOr.push({
      context: "PHOTO",
      photoId: { not: null },
    });
  }
  if (contextOr.length === 0) {
    return {
      ok: false,
      status: 404,
      code: "EXCHANGES_OFF",
      error: "Commentaires indisponibles.",
    };
  }

  /** @type {any} */
  const where = {
    eventId: event.id,
    parentId: null,
    OR: contextOr,
    AND: [
      {
        OR: [
          { status: "PUBLISHED" },
          {
            status: "DELETED",
            deletedBy: "AUTHOR",
            replies: { some: { status: "PUBLISHED" } },
          },
        ],
      },
    ],
  };
  const cursor = decodeCommentCursor(opts.cursor);
  if (cursor) {
    where.AND.push({
      OR: [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ],
    });
  }

  const rows = await prisma.eventComment.findMany({
    where,
    take: limit + 1,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: commentPublicInclude(),
  });
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const items = page
    .map((r) =>
      mapCommentPublicJson(r, {
        viewerUserId: opts.viewerUserId,
        slug: opts.slug || null,
      }),
    )
    .filter(Boolean);
  const last = page[page.length - 1];
  return {
    ok: true,
    items,
    nextCursor: hasMore && last ? encodeCommentCursor(last) : null,
    limit,
    variant: "all",
  };
}

/**
 * Compteurs publics groupés. Aucun compteur persistant.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ event: any }} opts
 */
async function getPublicCommentCounts(prisma, opts) {
  const event = opts.event;
  const generalMode = resolveExchangesModeForContext(event, "EVENT");
  const journalMode = resolveExchangesModeForContext(event, "ARTICLE");
  const generalVisible = generalMode === "OPEN" || generalMode === "CLOSED";
  const journalVisible = journalMode === "OPEN" || journalMode === "CLOSED";

  const empty = {
    ok: true,
    totalVisible: 0,
    generalOpen: generalMode === "OPEN",
    journalOpen: journalMode === "OPEN",
    anyOpen: generalMode === "OPEN" || journalMode === "OPEN",
    anyAccessible: generalVisible || journalVisible,
    articles: {},
    photos: {},
  };
  if (!generalVisible && !journalVisible) return empty;

  /** @type {any[]} */
  const contextOr = [];
  if (generalVisible) {
    contextOr.push({ context: "EVENT", articleId: null, photoId: null });
  }
  if (journalVisible) {
    contextOr.push({
      context: "ARTICLE",
      article: { status: "PUBLISHED" },
    });
    contextOr.push({
      context: "PHOTO",
      photoId: { not: null },
    });
  }

  const accessibleWhere = {
    eventId: event.id,
    OR: contextOr,
  };

  // Un parent reste un fil visible s’il est publié, ou supprimé par son auteur
  // avec au moins une réponse publiée. Le commentaire supprimé lui-même n’est pas compté.
  const visibleParentWhere = {
    parentId: null,
    OR: [
      { status: "PUBLISHED" },
      {
        status: "DELETED",
        deletedBy: "AUTHOR",
        replies: { some: { status: "PUBLISHED" } },
      },
    ],
  };

  const [rootGroups, replyGroups] = await Promise.all([
    prisma.eventComment.groupBy({
      by: ["context", "articleId", "photoId"],
      where: {
        ...accessibleWhere,
        parentId: null,
        status: "PUBLISHED",
      },
      _count: { _all: true },
    }),
    prisma.eventComment.groupBy({
      by: ["context", "articleId", "photoId"],
      where: {
        ...accessibleWhere,
        parentId: { not: null },
        status: "PUBLISHED",
        parent: visibleParentWhere,
      },
      _count: { _all: true },
    }),
  ]);

  let totalVisible = 0;
  /** @type {Record<string, number>} */
  const articleCounts = {};
  /** @type {Record<string, number>} */
  const photoCounts = {};

  for (const group of [...rootGroups, ...replyGroups]) {
    const n = Number(group?._count?._all) || 0;
    if (n <= 0) continue;
    totalVisible += n;
    if (group.context === "ARTICLE" && group.articleId) {
      const key = String(group.articleId);
      articleCounts[key] = (articleCounts[key] || 0) + n;
    }
    if (group.context === "PHOTO" && group.photoId) {
      const key = String(group.photoId);
      photoCounts[key] = (photoCounts[key] || 0) + n;
    }
  }

  // Les états individuels sont lus même sans commentaire visible,
  // sinon une discussion fermée absente de l’agrégation paraîtrait ouverte.
  const [articleFlags, photoFlags] = await Promise.all([
    journalVisible
      ? prisma.eventArticle.findMany({
          where: { eventId: event.id, status: "PUBLISHED" },
          select: { id: true, commentsClosed: true },
        })
      : Promise.resolve([]),
    journalVisible
      ? prisma.eventLandingPhoto.findMany({
          where: { eventId: event.id, hidden: false },
          select: { id: true, commentsClosed: true },
        })
      : Promise.resolve([]),
  ]);

  /** @type {Record<string, { count: number; commentsClosed: boolean }>} */
  const articles = {};
  for (const row of articleFlags) {
    const id = String(row.id);
    articles[id] = {
      count: articleCounts[id] || 0,
      commentsClosed: Boolean(row.commentsClosed),
    };
  }
  /** @type {Record<string, { count: number; commentsClosed: boolean }>} */
  const photos = {};
  for (const row of photoFlags) {
    const id = String(row.id);
    photos[id] = {
      count: photoCounts[id] || 0,
      commentsClosed: Boolean(row.commentsClosed),
    };
  }

  return {
    ...empty,
    totalVisible,
    articles,
    photos,
  };
}

function commentPublicInclude() {
  return {
    author: {
      select: {
        publicDisplayName: true,
      },
    },
    organizerProfile: {
      select: {
        displayName: true,
        slug: true,
        type: true,
        imageUrl: true,
      },
    },
    _count: {
      select: {
        replies: {
          where: { status: "PUBLISHED" },
        },
      },
    },
    article: {
      select: { id: true, title: true, coverUrl: true, status: true },
    },
    photo: {
      select: { id: true, caption: true, url: true },
    },
  };
}

/**
 * Cible publique d’un commentaire, sans donnée privée.
 * @param {any} row
 * @param {string} slug
 */
function mapCommentContextTarget(row, slug) {
  const context = String(row?.context || "");
  if (context === "ARTICLE" && row.article && row.article.status === "PUBLISHED") {
    const id = String(row.article.id || row.articleId || "");
    return {
      kind: "ARTICLE",
      title: typeof row.article.title === "string" ? row.article.title : null,
      imageUrl: typeof row.article.coverUrl === "string" ? row.article.coverUrl : null,
      href: slug && id ? `/e/${encodeURIComponent(slug)}/journal/${encodeURIComponent(id)}#commentaires` : null,
    };
  }
  if (context === "PHOTO" && row.photo) {
    const id = String(row.photo.id || row.photoId || "");
    return {
      kind: "PHOTO",
      caption: typeof row.photo.caption === "string" ? row.photo.caption : null,
      imageUrl: typeof row.photo.url === "string" ? row.photo.url : null,
      href: slug && id
        ? `/e/${encodeURIComponent(slug)}/journal?moment=${encodeURIComponent(id)}`
        : null,
    };
  }
  if (context === "EVENT") {
    return { kind: "EVENT", href: slug ? `/e/${encodeURIComponent(slug)}/echanges` : null };
  }
  return null;
}

const OWN_CONTRIBUTIONS_MAX = 500;

/** Champs événement nécessaires à l’accès mini-site et aux modes d’échanges. */
function ownContributionEventSelect() {
  return {
    id: true,
    title: true,
    slug: true,
    userId: true,
    landingEnabled: true,
    inviteEnabled: true,
    inviteCodeHash: true,
    visibility: true,
    exchangesGeneralMode: true,
    exchangesJournalMode: true,
    exchangesRequirePremoderation: true,
    exchangesAdminRestrictedAt: true,
    exchangesAdminRestrictionScope: true,
    exchangesAdminRestrictionMode: true,
    exchangesAdminRestrictionLiftedAt: true,
  };
}

/**
 * Publication d’origine encore consultable (mini-site + échanges non OFF).
 * @param {any} row
 * @param {boolean} landingAccessible
 */
function ownContributionPublicationAccessible(row, landingAccessible) {
  if (!landingAccessible) return false;
  const mode = resolveExchangesModeForContext(row.event || {}, row.context);
  if (mode === "OFF") return false;
  if (row.context === "ARTICLE" && row.article?.status !== "PUBLISHED") {
    return false;
  }
  if (row.context === "PHOTO" && !row.photo) return false;
  return true;
}

/**
 * Contribution du compte connecté — réutilise le mapping public EE.1.
 * @param {any} row
 * @param {{
 *   viewerUserId: string;
 *   publicationAccessible?: boolean;
 * }} opts
 */
function mapOwnContributionJson(row, opts) {
  const slug = typeof row.event?.slug === "string" ? row.event.slug : "";
  const mapped = mapCommentPublicJson(row, {
    viewerUserId: opts.viewerUserId,
    slug,
  });
  if (!mapped) return null;
  const mode = resolveExchangesModeForContext(row.event || {}, row.context);
  const target = mapped.contextTarget;
  const publicationPath =
    opts.publicationAccessible && target && typeof target.href === "string"
      ? target.href
      : null;
  const contextTitle =
    row.context === "ARTICLE" && typeof row.article?.title === "string"
      ? row.article.title
      : row.context === "PHOTO" && typeof row.photo?.caption === "string"
        ? row.photo.caption
        : null;
  return {
    ...mapped,
    canEdit: Boolean(mapped.canEdit && mode === "OPEN"),
    kind: row.parentId ? "REPLY" : "COMMENT",
    event: {
      id: row.event?.id || row.eventId || null,
      title:
        typeof row.event?.title === "string" && row.event.title.trim()
          ? row.event.title.trim()
          : "Événement",
      slug,
    },
    contextTitle,
    publicationPath,
  };
}

/**
 * Liste les commentaires et réponses du compte, sans second moteur.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   userId: string;
 *   limit?: unknown;
 *   resolveLandingAccess?: (event: any) => Promise<{ allowed?: boolean } | null>;
 * }} opts
 */
async function listOwnContributions(prisma, opts) {
  const userId = String(opts.userId || "").trim();
  if (!userId) {
    return { ok: false, status: 401, error: "Non authentifié." };
  }
  const limitRaw = Number(opts.limit);
  const take =
    Number.isFinite(limitRaw) && limitRaw > 0
      ? Math.min(Math.floor(limitRaw), OWN_CONTRIBUTIONS_MAX)
      : OWN_CONTRIBUTIONS_MAX;

  const [total, rows] = await Promise.all([
    prisma.eventComment.count({ where: { authorUserId: userId } }),
    prisma.eventComment.findMany({
      where: { authorUserId: userId },
      orderBy: { createdAt: "desc" },
      take,
      include: {
        ...commentPublicInclude(),
        event: { select: ownContributionEventSelect() },
      },
    }),
  ]);

  /** @type {Map<string, boolean>} */
  const accessCache = new Map();
  async function landingAccessible(event) {
    const eventId = typeof event?.id === "string" ? event.id : "";
    if (!eventId) return false;
    if (accessCache.has(eventId)) return accessCache.get(eventId);
    let allowed = false;
    if (
      event.landingEnabled &&
      typeof opts.resolveLandingAccess === "function"
    ) {
      try {
        const access = await opts.resolveLandingAccess(event);
        allowed = Boolean(access && access.allowed);
      } catch {
        allowed = false;
      }
    }
    accessCache.set(eventId, allowed);
    return allowed;
  }

  /** @type {any[]} */
  const contributions = [];
  /** @type {Map<string, { id: string; title: string; slug: string }>} */
  const eventsMap = new Map();
  for (const row of rows) {
    const landingOk = await landingAccessible(row.event);
    const mapped = mapOwnContributionJson(row, {
      viewerUserId: userId,
      publicationAccessible: ownContributionPublicationAccessible(
        row,
        landingOk,
      ),
    });
    if (!mapped) continue;
    contributions.push(mapped);
    if (mapped.event?.id && !eventsMap.has(mapped.event.id)) {
      eventsMap.set(mapped.event.id, mapped.event);
    }
  }

  return {
    ok: true,
    total,
    contributions,
    events: [...eventsMap.values()],
  };
}

/** Include Prisma pour la file de modération orga (EE.4). */
function commentModerationInclude() {
  return {
    author: {
      select: {
        publicDisplayName: true,
      },
    },
    organizerProfile: {
      select: {
        displayName: true,
        slug: true,
        type: true,
        imageUrl: true,
      },
    },
    article: {
      select: { id: true, title: true, commentsClosed: true },
    },
    photo: {
      select: { id: true, caption: true, commentsClosed: true },
    },
    _count: {
      select: {
        replies: true,
        reports: { where: { status: "OPEN" } },
      },
    },
  };
}

/**
 * Réponses d’un parent (chrono croissant).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   parentId: string;
 *   cursor?: string | null;
 *   limit?: number;
 *   viewerUserId?: string | null;
 * }} opts
 */
async function listReplies(prisma, opts) {
  const limit = parsePageLimit(opts.limit, REPLY_PAGE_DEFAULT, REPLY_PAGE_MAX);
  const cursor = decodeCommentCursor(opts.cursor);
  /** @type {any} */
  const where = {
    parentId: opts.parentId,
    status: "PUBLISHED",
  };
  if (cursor) {
    where.AND = [
      {
        OR: [
          { createdAt: { gt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { gt: cursor.id } },
        ],
      },
    ];
  }
  const rows = await prisma.eventComment.findMany({
    where,
    take: limit + 1,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: commentPublicInclude(),
  });
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const items = page
    .map((r) => mapCommentPublicJson(r, { viewerUserId: opts.viewerUserId }))
    .filter(Boolean);
  const last = page[page.length - 1];
  return {
    ok: true,
    items,
    nextCursor: hasMore && last ? encodeCommentCursor(last) : null,
    limit,
  };
}

/**
 * Création commentaire racine ou réponse.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   event: any;
 *   user: any;
 *   context: string;
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   parentId?: string | null;
 *   body: unknown;
 *   asOfficial?: boolean;
 *   now?: Date;
 *   honeypot?: unknown;
 * }} opts
 */
async function createComment(prisma, opts) {
  // Honeypot anti-robot léger (frontend EE.3) — si rempli, refus silencieux-ish.
  if (opts.honeypot != null && String(opts.honeypot).trim() !== "") {
    return {
      ok: false,
      status: 400,
      code: "REJECTED",
      error: "Requête invalide.",
    };
  }

  const now = opts.now instanceof Date ? opts.now : new Date();
  const parentId = opts.parentId ? String(opts.parentId).trim() : null;

  const bodyNorm = normalizeCommentBody(opts.body);
  if (!bodyNorm.ok) return bodyNorm;

  const asOfficial = Boolean(opts.asOfficial);
  /** @type {any} */
  let authorKind = "PARTICIPANT";
  /** @type {string | null} */
  let organizerProfileId = null;
  /** @type {string} */
  let authorUserId;

  if (asOfficial) {
    const official = await resolveOfficialOrganizerIdentity(prisma, {
      eventId: opts.event.id,
      userId: String(opts.user?.id || ""),
    });
    if (!official.ok) return official;
    // NO_ORGANIZER_PROFILE conservé — traitement UX EE.4.
    authorKind = "ORGANIZER";
    organizerProfileId = official.organizerProfile.id;
    authorUserId = official.actorUserId;
    // Orga officiel : pas de gate participant (e-mail / pseudo / règles),
    // mais soft-gate accès événement déjà vérifié par l’appelant + ownership.
    if (isContributionsSuspended(opts.user)) {
      return {
        ok: false,
        status: 403,
        code: "CONTRIBUTIONS_SUSPENDED",
        error: "Vos contributions sont suspendues.",
      };
    }
  } else {
    const gate = await assertCanPublishComment(prisma, {
      user: opts.user,
      eventId: opts.event.id,
    });
    if (!gate.ok) return gate;
    authorUserId = gate.userId;
  }

  const target = await resolveCommentTarget(prisma, {
    event: opts.event,
    context: opts.context,
    articleId: opts.articleId,
    photoId: opts.photoId,
    forWrite: true,
  });
  if (!target.ok) return target;

  /** @type {any} */
  let parent = null;
  if (parentId) {
    parent = await prisma.eventComment.findUnique({
      where: { id: parentId },
      select: {
        id: true,
        eventId: true,
        context: true,
        articleId: true,
        photoId: true,
        parentId: true,
        status: true,
      },
    });
    if (!parent || parent.eventId !== opts.event.id) {
      return {
        ok: false,
        status: 404,
        code: "PARENT_NOT_FOUND",
        error: "Commentaire parent introuvable.",
      };
    }
    if (parent.parentId) {
      return {
        ok: false,
        status: 400,
        code: "NESTING_FORBIDDEN",
        error: "Un seul niveau de réponse est autorisé.",
      };
    }
    if (parent.context !== target.context) {
      return {
        ok: false,
        status: 400,
        code: "CONTEXT_MISMATCH",
        error: "La réponse doit rester dans le même contexte.",
      };
    }
    if (
      (target.articleId || null) !== (parent.articleId || null) ||
      (target.photoId || null) !== (parent.photoId || null)
    ) {
      return {
        ok: false,
        status: 400,
        code: "TARGET_MISMATCH",
        error: "La réponse doit cibler la même discussion.",
      };
    }
    if (parent.status !== "PUBLISHED") {
      return {
        ok: false,
        status: 403,
        code: "PARENT_NOT_REPLYABLE",
        error: "Impossible de répondre à ce commentaire.",
      };
    }
  }

  const initialStatus =
    target.requirePremoderation && !asOfficial ? "PENDING" : "PUBLISHED";

  // Sérialisation multi-instances : FOR UPDATE User → re-check anti-abus → insert.
  try {
    const created = await prisma.$transaction(async (tx) => {
      await lockUserRowForCommentAbuse(tx, authorUserId);
      const abuse = await assertCommentAbuseLimits(tx, {
        userId: authorUserId,
        now,
      });
      if (!abuse.ok) {
        const err = new Error(abuse.code || "ABUSE");
        /** @type {any} */ (err).abuse = abuse;
        throw err;
      }
      const dup = assertNotDuplicateBurst({
        last: abuse.last,
        body: bodyNorm.value,
        parentId,
        eventId: opts.event.id,
        now,
      });
      if (!dup.ok) {
        const err = new Error(dup.code || "DUP");
        /** @type {any} */ (err).abuse = dup;
        throw err;
      }
      return tx.eventComment.create({
        data: {
          eventId: opts.event.id,
          context: target.context,
          articleId: target.articleId,
          photoId: target.photoId,
          authorUserId,
          authorKind,
          organizerProfileId,
          parentId,
          body: bodyNorm.value,
          status: initialStatus,
          createdAt: now,
          updatedAt: now,
        },
        include: commentPublicInclude(),
      });
    });

    return {
      ok: true,
      comment: mapCommentPublicJson(created, {
        viewerUserId: authorUserId,
        includeModeration: true,
      }),
    };
  } catch (e) {
    const abuse = /** @type {any} */ (e)?.abuse;
    if (abuse && abuse.ok === false) return abuse;
    throw e;
  }
}

/**
 * Modification auteur.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   commentId: string;
 *   user: any;
 *   event: any;
 *   body: unknown;
 *   now?: Date;
 * }} opts
 */
async function editComment(prisma, opts) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const commentId = String(opts.commentId || "").trim();
  const userId = String(opts.user?.id || "").trim();
  if (!commentId || !userId) {
    return { ok: false, status: 400, code: "BAD_REQUEST", error: "Requête invalide." };
  }

  const bodyNorm = normalizeCommentBody(opts.body);
  if (!bodyNorm.ok) return bodyNorm;

  const gate = await assertCanPublishComment(prisma, {
    user: opts.user,
    eventId: opts.event.id,
  });
  if (!gate.ok) return gate;

  const row = await prisma.eventComment.findUnique({
    where: { id: commentId },
    select: {
      id: true,
      eventId: true,
      context: true,
      articleId: true,
      photoId: true,
      authorUserId: true,
      status: true,
      deletedBy: true,
      editedAt: true,
      body: true,
    },
  });
  if (!row || row.eventId !== opts.event.id) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Commentaire introuvable." };
  }
  if (row.authorUserId !== userId) {
    return {
      ok: false,
      status: 403,
      code: "NOT_AUTHOR",
      error: "Seul l’auteur peut modifier ce commentaire.",
    };
  }
  if (row.status === "DELETED" || row.status === "HIDDEN" || row.status === "REJECTED") {
    return {
      ok: false,
      status: 403,
      code: "NOT_EDITABLE",
      error: "Ce commentaire ne peut plus être modifié.",
    };
  }
  if (row.status !== "PUBLISHED" && row.status !== "PENDING") {
    return {
      ok: false,
      status: 403,
      code: "NOT_EDITABLE",
      error: "Ce commentaire ne peut plus être modifié.",
    };
  }

  const mode = resolveExchangesModeForContext(opts.event, row.context);
  if (mode !== "OPEN") {
    return {
      ok: false,
      status: 403,
      code: "EXCHANGES_NOT_OPEN",
      error: "Modification impossible : échanges non ouverts.",
    };
  }

  // Override article/Moment fermé
  const target = await resolveCommentTarget(prisma, {
    event: opts.event,
    context: row.context,
    articleId: row.articleId,
    photoId: row.photoId,
    forWrite: true,
  });
  if (!target.ok) return target;

  if (row.editedAt) {
    const elapsed = now.getTime() - new Date(row.editedAt).getTime();
    if (elapsed < EDIT_MIN_INTERVAL_MS) {
      return {
        ok: false,
        status: 429,
        code: "EDIT_RATE_LIMIT",
        error: "Patientez avant de modifier à nouveau.",
      };
    }
  }

  const nextStatus = opts.event.exchangesRequirePremoderation
    ? "PENDING"
    : row.status === "PENDING"
      ? "PENDING"
      : "PUBLISHED";

  if (nextStatus !== row.status && !canTransitionStatus(row.status, nextStatus)) {
    // PUBLISHED → PENDING autorisé via STATUS_TRANSITIONS
    return {
      ok: false,
      status: 409,
      code: "INVALID_TRANSITION",
      error: "Transition de statut invalide.",
    };
  }

  const updated = await prisma.eventComment.update({
    where: { id: commentId },
    data: {
      body: bodyNorm.value,
      editedAt: now,
      status: nextStatus,
      // Edit retire l’éventuel pin si repasse en prémod
      pinnedAt: nextStatus === "PUBLISHED" ? undefined : null,
    },
    include: commentPublicInclude(),
  });

  return {
    ok: true,
    comment: mapCommentPublicJson(updated, {
      viewerUserId: userId,
      includeModeration: true,
    }),
  };
}

/**
 * Suppression auteur — autorisée même OFF/CLOSED/suspendu/e-mail non vérifié.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   commentId: string;
 *   userId: string;
 *   eventId: string;
 *   now?: Date;
 * }} opts
 */
async function deleteOwnComment(prisma, opts) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const commentId = String(opts.commentId || "").trim();
  const userId = String(opts.userId || "").trim();
  if (!commentId || !userId) {
    return { ok: false, status: 400, code: "BAD_REQUEST", error: "Requête invalide." };
  }

  const row = await prisma.eventComment.findUnique({
    where: { id: commentId },
    select: {
      id: true,
      eventId: true,
      authorUserId: true,
      status: true,
      deletedBy: true,
      parentId: true,
      _count: { select: { replies: { where: { status: { not: "DELETED" } } } } },
    },
  });
  if (!row || row.eventId !== opts.eventId) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Commentaire introuvable." };
  }
  if (row.authorUserId !== userId) {
    return {
      ok: false,
      status: 403,
      code: "NOT_AUTHOR",
      error: "Seul l’auteur peut supprimer ce commentaire.",
    };
  }
  if (row.status === "DELETED") {
    return { ok: true, alreadyDeleted: true };
  }

  const keepPlaceholder = !row.parentId && row._count.replies > 0;

  const updated = await prisma.eventComment.update({
    where: { id: commentId },
    data: {
      status: "DELETED",
      deletedAt: now,
      deletedBy: "AUTHOR",
      body: "",
      pinnedAt: null,
      // Placeholder public si réponses : body vide + deletedBy AUTHOR
    },
    include: commentPublicInclude(),
  });

  await prisma.eventCommentModerationLog.create({
    data: {
      eventId: opts.eventId,
      commentId,
      actorUserId: userId,
      action: "AUTHOR_DELETE",
      fromStatus: row.status,
      toStatus: "DELETED",
      meta: { keepPlaceholder },
    },
  });

  return {
    ok: true,
    keepPlaceholder,
    comment: keepPlaceholder
      ? mapCommentPublicJson(updated, { viewerUserId: userId })
      : null,
  };
}

/**
 * Journal de modération (interne).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {object} data
 */
async function writeModerationLog(prisma, data) {
  return prisma.eventCommentModerationLog.create({ data });
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   commentId: string;
 *   eventId: string;
 *   actorUserId: string;
 *   action: 'APPROVE'|'REJECT'|'HIDE'|'RESTORE'|'DELETE';
 *   reason?: string | null;
 *   isPlatformAdmin?: boolean;
 *   now?: Date;
 * }} opts
 */
async function moderateCommentStatus(prisma, opts) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const row = await prisma.eventComment.findUnique({
    where: { id: opts.commentId },
    select: {
      id: true,
      eventId: true,
      status: true,
      deletedBy: true,
      parentId: true,
      pinnedAt: true,
    },
  });
  if (!row || row.eventId !== opts.eventId) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Commentaire introuvable." };
  }

  // Jamais restaurer une suppression auteur.
  if (row.status === "DELETED" && row.deletedBy === "AUTHOR") {
    return {
      ok: false,
      status: 409,
      code: "AUTHOR_DELETE_FINAL",
      error: "Une suppression par l’auteur ne peut pas être restaurée.",
    };
  }

  /** @type {string | null} */
  let toStatus = null;
  /** @type {string} */
  let logAction = opts.action;
  /** @type {Partial<{ deletedAt: Date | null; deletedBy: string | null; pinnedAt: Date | null; body: string }>} */
  let extra = {};

  switch (opts.action) {
    case "APPROVE":
      toStatus = "PUBLISHED";
      logAction = MODERATION_ACTIONS.APPROVE;
      break;
    case "REJECT":
      toStatus = "REJECTED";
      logAction = MODERATION_ACTIONS.REJECT;
      extra = { pinnedAt: null };
      break;
    case "HIDE":
      toStatus = "HIDDEN";
      logAction = MODERATION_ACTIONS.HIDE;
      extra = { pinnedAt: null };
      break;
    case "RESTORE":
      if (row.status === "HIDDEN") toStatus = "PUBLISHED";
      else if (row.status === "REJECTED") toStatus = "PENDING";
      else if (row.status === "DELETED" && row.deletedBy !== "AUTHOR") {
        toStatus = "PUBLISHED";
        extra = { deletedAt: null, deletedBy: null };
      } else {
        return {
          ok: false,
          status: 409,
          code: "INVALID_TRANSITION",
          error: "Restauration impossible depuis cet état.",
        };
      }
      logAction = MODERATION_ACTIONS.RESTORE;
      break;
    case "DELETE":
      toStatus = "DELETED";
      logAction = MODERATION_ACTIONS.DELETE;
      extra = {
        deletedAt: now,
        deletedBy: opts.isPlatformAdmin ? "ADMIN" : "ORG",
        pinnedAt: null,
        body: "",
      };
      break;
    default:
      return { ok: false, status: 400, code: "BAD_ACTION", error: "Action inconnue." };
  }

  if (!canTransitionStatus(row.status, toStatus) && !(opts.action === "RESTORE" && row.status === "DELETED")) {
    // RESTORE depuis DELETED (ORG/ADMIN) : transition absente de la table → autorisation explicite ci-dessus
    if (!(opts.action === "RESTORE" && row.status === "DELETED" && row.deletedBy !== "AUTHOR")) {
      return {
        ok: false,
        status: 409,
        code: "INVALID_TRANSITION",
        error: `Transition ${row.status} → ${toStatus} interdite.`,
      };
    }
  }

  const updated = await prisma.eventComment.update({
    where: { id: row.id },
    data: {
      status: toStatus,
      ...extra,
    },
    include: commentPublicInclude(),
  });

  await writeModerationLog(prisma, {
    eventId: opts.eventId,
    commentId: row.id,
    actorUserId: opts.actorUserId,
    action: logAction,
    fromStatus: row.status,
    toStatus,
    reason: opts.reason || null,
  });

  return {
    ok: true,
    comment: mapCommentPublicJson(updated, {
      viewerUserId: opts.actorUserId,
      includeModeration: true,
    }),
  };
}

/**
 * Épinglage unique concurrent-safe (transaction + index partiel unique).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   commentId: string;
 *   eventId: string;
 *   actorUserId: string;
 *   pin: boolean;
 *   now?: Date;
 * }} opts
 */
async function setCommentPinned(prisma, opts) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  try {
    const result = await prisma.$transaction(async (tx) => {
      // Verrou ligne pour sérialiser pins concurrents (complète l’index unique partiel).
      await tx.$queryRaw`SELECT id FROM "EventComment" WHERE id = ${opts.commentId} FOR UPDATE`;
      const row = await tx.eventComment.findUnique({
        where: { id: opts.commentId },
        select: {
          id: true,
          eventId: true,
          context: true,
          articleId: true,
          photoId: true,
          parentId: true,
          status: true,
          pinnedAt: true,
        },
      });
      if (!row || row.eventId !== opts.eventId) {
        return { ok: false, status: 404, code: "NOT_FOUND", error: "Commentaire introuvable." };
      }
      if (row.parentId) {
        return {
          ok: false,
          status: 400,
          code: "PIN_REPLY_FORBIDDEN",
          error: "Impossible d’épingler une réponse.",
        };
      }
      if (!opts.pin) {
        const updated = await tx.eventComment.update({
          where: { id: row.id },
          data: { pinnedAt: null },
          include: commentPublicInclude(),
        });
        await tx.eventCommentModerationLog.create({
          data: {
            eventId: opts.eventId,
            commentId: row.id,
            actorUserId: opts.actorUserId,
            action: MODERATION_ACTIONS.UNPIN,
            fromStatus: row.status,
            toStatus: row.status,
          },
        });
        return { ok: true, comment: updated };
      }

      if (row.status !== "PUBLISHED") {
        return {
          ok: false,
          status: 403,
          code: "PIN_REQUIRES_PUBLISHED",
          error: "Seul un commentaire publié peut être épinglé.",
        };
      }

      // Retire les autres pins de la même discussion.
      await tx.eventComment.updateMany({
        where: {
          eventId: row.eventId,
          context: row.context,
          articleId: row.articleId,
          photoId: row.photoId,
          parentId: null,
          pinnedAt: { not: null },
          id: { not: row.id },
        },
        data: { pinnedAt: null },
      });

      const updated = await tx.eventComment.update({
        where: { id: row.id },
        data: { pinnedAt: now },
        include: commentPublicInclude(),
      });
      await tx.eventCommentModerationLog.create({
        data: {
          eventId: opts.eventId,
          commentId: row.id,
          actorUserId: opts.actorUserId,
          action: MODERATION_ACTIONS.PIN,
          fromStatus: row.status,
          toStatus: row.status,
        },
      });
      return { ok: true, comment: updated };
    });

    if (!result.ok) return result;
    return {
      ok: true,
      comment: mapCommentPublicJson(result.comment, {
        viewerUserId: opts.actorUserId,
        includeModeration: true,
      }),
    };
  } catch (e) {
    const code = /** @type {any} */ (e)?.code;
    if (code === "P2002") {
      return {
        ok: false,
        status: 409,
        code: "PIN_CONFLICT",
        error: "Conflit d’épinglage concurrent.",
      };
    }
    throw e;
  }
}

/**
 * Signalement ordinaire (auth, e-mail non requis).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   commentId: string;
 *   eventId: string;
 *   reporterUserId: string;
 *   reason: unknown;
 * }} opts
 */
async function reportComment(prisma, opts) {
  const reasonRaw = typeof opts.reason === "string" ? opts.reason.trim() : "";
  if (!reasonRaw || unicodeLength(reasonRaw) < 3) {
    return {
      ok: false,
      status: 400,
      code: "REASON_REQUIRED",
      error: "Motif de signalement requis.",
    };
  }
  if (unicodeLength(reasonRaw) > 500) {
    return {
      ok: false,
      status: 400,
      code: "REASON_TOO_LONG",
      error: "Motif trop long.",
    };
  }
  if (/[<>]/.test(reasonRaw)) {
    return {
      ok: false,
      status: 400,
      code: "REASON_INVALID",
      error: "Motif invalide.",
    };
  }

  const row = await prisma.eventComment.findUnique({
    where: { id: opts.commentId },
    select: { id: true, eventId: true, status: true },
  });
  if (!row || row.eventId !== opts.eventId) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Commentaire introuvable." };
  }
  // Accès : le commentaire doit être visible ou au moins existant publié/pending
  if (row.status === "DELETED") {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Commentaire introuvable." };
  }

  try {
    await prisma.eventCommentReport.create({
      data: {
        commentId: row.id,
        reporterUserId: opts.reporterUserId,
        reason: reasonRaw,
        status: "OPEN",
      },
    });
  } catch (e) {
    if (/** @type {any} */ (e)?.code === "P2002") {
      return {
        ok: false,
        status: 409,
        code: "ALREADY_REPORTED",
        error: "Vous avez déjà signalé ce commentaire.",
      };
    }
    throw e;
  }

  // Pas de masquage auto ; pas d’exposition du déclarant.
  return { ok: true };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId: string;
 *   userId: string;
 *   actorUserId: string;
 *   reason?: string | null;
 * }} opts
 */
async function blockUserOnEvent(prisma, opts) {
  const userId = String(opts.userId || "").trim();
  if (!userId) {
    return { ok: false, status: 400, code: "USER_REQUIRED", error: "Utilisateur requis." };
  }
  if (userId === opts.actorUserId) {
    return {
      ok: false,
      status: 400,
      code: "CANNOT_BLOCK_SELF",
      error: "Auto-blocage interdit.",
    };
  }
  const existing = await prisma.eventCommentBlock.findUnique({
    where: { eventId_userId: { eventId: opts.eventId, userId } },
  });
  if (existing && !existing.liftedAt) {
    return { ok: true, alreadyBlocked: true, block: existing };
  }
  const block = existing
    ? await prisma.eventCommentBlock.update({
        where: { id: existing.id },
        data: {
          liftedAt: null,
          reason: opts.reason || existing.reason,
          createdByUserId: opts.actorUserId,
          createdAt: new Date(),
        },
      })
    : await prisma.eventCommentBlock.create({
        data: {
          eventId: opts.eventId,
          userId,
          createdByUserId: opts.actorUserId,
          reason: opts.reason || null,
        },
      });
  await writeModerationLog(prisma, {
    eventId: opts.eventId,
    actorUserId: opts.actorUserId,
    action: MODERATION_ACTIONS.BLOCK,
    reason: opts.reason || null,
    meta: { blockedUserId: userId, blockId: block.id },
  });
  return { ok: true, block };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ eventId: string; userId: string; actorUserId: string }} opts
 */
async function unblockUserOnEvent(prisma, opts) {
  const userId = String(opts.userId || "").trim();
  const block = await prisma.eventCommentBlock.findUnique({
    where: { eventId_userId: { eventId: opts.eventId, userId } },
  });
  if (!block || block.liftedAt) {
    return { ok: true, alreadyLifted: true };
  }
  await prisma.eventCommentBlock.update({
    where: { id: block.id },
    data: { liftedAt: new Date() },
  });
  await writeModerationLog(prisma, {
    eventId: opts.eventId,
    actorUserId: opts.actorUserId,
    action: MODERATION_ACTIONS.UNBLOCK,
    meta: { blockedUserId: userId, blockId: block.id },
  });
  return { ok: true };
}

/**
 * Suspension plateforme des contributions.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   userId: string;
 *   actorUserId: string;
 *   suspend: boolean;
 *   reason?: string | null;
 *   now?: Date;
 * }} opts
 */
async function setPlatformContributionsSuspended(prisma, opts) {
  const userId = String(opts.userId || "").trim();
  const now = opts.now instanceof Date ? opts.now : new Date();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, contributionsSuspendedAt: true },
  });
  if (!user) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Compte introuvable." };
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      contributionsSuspendedAt: opts.suspend ? now : null,
    },
    select: { id: true, contributionsSuspendedAt: true },
  });
  // Traçabilité plateforme : ModerationDecision (EE.5) — pas de log EventComment
  // avec eventId factice (FK Event).
  return {
    ok: true,
    userId: updated.id,
    contributionsSuspendedAt: updated.contributionsSuspendedAt
      ? updated.contributionsSuspendedAt.toISOString()
      : null,
  };
}

/**
 * Mise à jour settings échanges (orga).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId: string;
 *   actorUserId: string;
 *   exchangesGeneralMode?: unknown;
 *   exchangesJournalMode?: unknown;
 *   exchangesRequirePremoderation?: unknown;
 *   miniSiteShowLatestExchanges?: unknown;
 * }} opts
 */
async function updateExchangesSettings(prisma, opts) {
  /** @type {Record<string, unknown>} */
  const data = {};
  if (opts.exchangesGeneralMode !== undefined) {
    const m = String(opts.exchangesGeneralMode || "").toUpperCase();
    if (!isExchangesMode(m)) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_MODE",
        error: "Mode échanges généraux invalide.",
      };
    }
    data.exchangesGeneralMode = m;
  }
  if (opts.exchangesJournalMode !== undefined) {
    const m = String(opts.exchangesJournalMode || "").toUpperCase();
    if (!isExchangesMode(m)) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_MODE",
        error: "Mode commentaires Journal invalide.",
      };
    }
    data.exchangesJournalMode = m;
  }
  if (opts.exchangesRequirePremoderation !== undefined) {
    data.exchangesRequirePremoderation = Boolean(opts.exchangesRequirePremoderation);
  }
  if (opts.miniSiteShowLatestExchanges !== undefined) {
    data.miniSiteShowLatestExchanges = Boolean(opts.miniSiteShowLatestExchanges);
  }
  if (!Object.keys(data).length) {
    return {
      ok: false,
      status: 400,
      code: "NO_CHANGES",
      error: "Aucun paramètre à mettre à jour.",
    };
  }
  const updated = await prisma.event.update({
    where: { id: opts.eventId },
    data,
    select: {
      id: true,
      exchangesGeneralMode: true,
      exchangesJournalMode: true,
      exchangesRequirePremoderation: true,
      miniSiteShowLatestExchanges: true,
      exchangesAdminRestrictedAt: true,
      exchangesAdminRestrictionScope: true,
      exchangesAdminRestrictionMode: true,
      exchangesAdminRestrictionReason: true,
      exchangesAdminRestrictionLiftedAt: true,
    },
  });
  await writeModerationLog(prisma, {
    eventId: opts.eventId,
    actorUserId: opts.actorUserId,
    action: MODERATION_ACTIONS.SETTINGS,
    meta: data,
  });
  return { ok: true, settings: mapExchangesSettingsPublic(updated) };
}

/**
 * Override commentsClosed article/Moment.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId: string;
 *   actorUserId: string;
 *   target: 'ARTICLE'|'PHOTO';
 *   targetId: string;
 *   commentsClosed: boolean;
 * }} opts
 */
async function setTargetCommentsClosed(prisma, opts) {
  if (opts.target === "ARTICLE") {
    const article = await prisma.eventArticle.findUnique({
      where: { id: opts.targetId },
      select: { id: true, eventId: true, commentsClosed: true },
    });
    if (!article || article.eventId !== opts.eventId) {
      return { ok: false, status: 404, code: "NOT_FOUND", error: "Article introuvable." };
    }
    const updated = await prisma.eventArticle.update({
      where: { id: article.id },
      data: { commentsClosed: Boolean(opts.commentsClosed) },
      select: { id: true, commentsClosed: true },
    });
    return { ok: true, article: updated };
  }
  if (opts.target === "PHOTO") {
    const photo = await prisma.eventLandingPhoto.findUnique({
      where: { id: opts.targetId },
      select: { id: true, eventId: true, commentsClosed: true },
    });
    if (!photo || photo.eventId !== opts.eventId) {
      return { ok: false, status: 404, code: "NOT_FOUND", error: "Moment introuvable." };
    }
    const updated = await prisma.eventLandingPhoto.update({
      where: { id: photo.id },
      data: { commentsClosed: Boolean(opts.commentsClosed) },
      select: { id: true, commentsClosed: true },
    });
    return { ok: true, photo: updated };
  }
  return { ok: false, status: 400, code: "INVALID_TARGET", error: "Cible invalide." };
}

/**
 * Champs settings exposables (orga / public mode sans secrets).
 * @param {any} event
 */
function mapExchangesSettingsPublic(event) {
  const adminRestrictionActive =
    Boolean(event?.exchangesAdminRestrictedAt) &&
    !event?.exchangesAdminRestrictionLiftedAt;
  return {
    exchangesGeneralMode: String(event?.exchangesGeneralMode || "OFF"),
    exchangesJournalMode: String(event?.exchangesJournalMode || "OFF"),
    exchangesRequirePremoderation: Boolean(event?.exchangesRequirePremoderation),
    miniSiteShowLatestExchanges: Boolean(event?.miniSiteShowLatestExchanges),
    /** EE.5 — préférence orga inchangée ; surcharge admin distincte. */
    adminRestriction: adminRestrictionActive
      ? {
          active: true,
          scope: event?.exchangesAdminRestrictionScope || null,
          mode:
            String(event?.exchangesAdminRestrictionMode || "CLOSED").toUpperCase() ===
            "OFF"
              ? "OFF"
              : "CLOSED",
          reason: event?.exchangesAdminRestrictionReason || null,
          restrictedAt: event?.exchangesAdminRestrictedAt
            ? new Date(event.exchangesAdminRestrictedAt).toISOString()
            : null,
        }
      : { active: false, mode: null },
  };
}

/**
 * Payload orga settings — toujours disponible (config/modération même si modes OFF).
 * @param {any} event
 */
function mapExchangesOrgaSettingsResponse(event) {
  return {
    available: true,
    settings: mapExchangesSettingsPublic(event),
  };
}

/**
 * Capacités publiques effectives pour le mini-site (EE.2 / EE.6).
 * Référence : modes OPEN/CLOSED/OFF de l’événement (et restriction admin).
 *
 * @param {any} event
 * @returns {{
 *   available: true;
 *   general: null | { status: 'open' | 'closed' };
 *   journal: null | { status: 'open' | 'closed' };
 *   homeLatest: boolean;
 * }}
 */
function mapMiniSiteExchangesPublic(event) {
  // Modes effectifs (restriction admin → CLOSED/OFF selon mode admin).
  const generalMode = resolveExchangesModeForContext(event, "EVENT");
  const journalMode = resolveExchangesModeForContext(event, "ARTICLE");
  const generalVisible = generalMode === "OPEN" || generalMode === "CLOSED";
  const journalVisible = journalMode === "OPEN" || journalMode === "CLOSED";
  const homeFlag = event?.miniSiteShowLatestExchanges === true;

  return {
    available: true,
    general: generalVisible
      ? { status: generalMode === "CLOSED" ? "closed" : "open" }
      : null,
    journal: journalVisible
      ? { status: journalMode === "CLOSED" ? "closed" : "open" }
      : null,
    homeLatest: Boolean(homeFlag && generalVisible),
  };
}

/**
 * Insère l’onglet Échanges après Journal (sinon avant À propos / en fin).
 * @param {Array<{ id?: string; path?: string; enabled?: boolean; required?: boolean; available?: boolean }>} tabs
 * @param {ReturnType<typeof mapMiniSiteExchangesPublic>} exchanges
 */
function withExchangesMiniSiteTab(tabs, exchanges) {
  const list = Array.isArray(tabs) ? tabs.slice() : [];
  if (!exchanges || (!exchanges.general && !exchanges.journal)) return list;
  if (list.some((t) => t && t.id === "echanges")) return list;
  const tab = {
    id: "echanges",
    path: "echanges",
    enabled: true,
    required: false,
    available: true,
  };
  const journalIdx = list.findIndex((t) => t && t.id === "journal");
  if (journalIdx >= 0) {
    list.splice(journalIdx + 1, 0, tab);
    return list;
  }
  const aboutIdx = list.findIndex((t) => t && t.id === "a-propos");
  if (aboutIdx >= 0) {
    list.splice(aboutIdx, 0, tab);
    return list;
  }
  list.push(tab);
  return list;
}

/**
 * Compteurs modération orga — signalés = commentaires distincts avec ≥1 OPEN.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ eventId: string }} opts
 */
async function getModerationCounters(prisma, opts) {
  const eventId = String(opts.eventId || "");
  const [total, grouped, reportedRows] = await Promise.all([
    prisma.eventComment.count({ where: { eventId } }),
    prisma.eventComment.groupBy({
      by: ["status"],
      where: { eventId },
      _count: { _all: true },
    }),
    prisma.eventCommentReport.findMany({
      where: {
        status: "OPEN",
        comment: { eventId },
      },
      select: { commentId: true },
      distinct: ["commentId"],
    }),
  ]);
  /** @type {Record<string, number>} */
  const byStatus = {
    PENDING: 0,
    PUBLISHED: 0,
    REJECTED: 0,
    HIDDEN: 0,
    DELETED: 0,
  };
  for (const row of grouped) {
    const key = String(row.status || "");
    if (Object.prototype.hasOwnProperty.call(byStatus, key)) {
      byStatus[key] = Number(row._count?._all || 0);
    }
  }
  return {
    total,
    published: byStatus.PUBLISHED,
    pending: byStatus.PENDING,
    rejected: byStatus.REJECTED,
    hidden: byStatus.HIDDEN,
    deleted: byStatus.DELETED,
    /** Commentaires concernés (dédupliqués), pas le nombre de signalements. */
    reported: reportedRows.length,
  };
}

/**
 * File modération orga : recherche, filtres, pagination serveur.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId: string;
 *   viewerUserId?: string | null;
 *   status?: string | null;
 *   context?: string | null;
 *   reported?: boolean;
 *   q?: string | null;
 *   cursor?: string | null;
 *   limit?: number;
 * }} opts
 */
async function listModerationComments(prisma, opts) {
  const eventId = String(opts.eventId || "");
  const limit = parsePageLimit(opts.limit, COMMENT_PAGE_DEFAULT, COMMENT_PAGE_MAX);
  const cursor = decodeCommentCursor(opts.cursor);
  const statusRaw = opts.status ? String(opts.status).toUpperCase() : "ALL";
  const contextRaw = opts.context ? String(opts.context).toUpperCase() : "ALL";
  const q = typeof opts.q === "string" ? opts.q.trim() : "";
  const reportedOnly = Boolean(opts.reported);

  /** @type {any} */
  const where = { eventId };

  if (statusRaw && statusRaw !== "ALL") {
    if (!COMMENT_STATUSES.includes(statusRaw)) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_STATUS",
        error: "Statut de filtre invalide.",
      };
    }
    where.status = statusRaw;
  }

  if (contextRaw && contextRaw !== "ALL") {
    if (!COMMENT_CONTEXTS.includes(contextRaw)) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_CONTEXT",
        error: "Contexte de filtre invalide.",
      };
    }
    where.context = contextRaw;
  }

  if (reportedOnly) {
    where.reports = { some: { status: "OPEN" } };
  }

  if (q) {
    where.OR = [
      { body: { contains: q, mode: "insensitive" } },
      { author: { publicDisplayName: { contains: q, mode: "insensitive" } } },
      { article: { title: { contains: q, mode: "insensitive" } } },
      { photo: { caption: { contains: q, mode: "insensitive" } } },
      {
        organizerProfile: {
          displayName: { contains: q, mode: "insensitive" },
        },
      },
    ];
  }

  const matched = await prisma.eventComment.findMany({
    where,
    select: { id: true, parentId: true },
  });
  const rootIds = [
    ...new Set(
      matched
        .map((row) => (row.parentId ? String(row.parentId) : String(row.id)))
        .filter(Boolean),
    ),
  ];
  const counters = await getModerationCounters(prisma, { eventId });
  if (rootIds.length === 0) {
    return {
      ok: true,
      items: [],
      nextCursor: null,
      limit,
      counters,
    };
  }

  /** @type {any} */
  const rootWhere = {
    eventId,
    parentId: null,
    id: { in: rootIds },
  };
  if (cursor) {
    rootWhere.AND = [
      {
        OR: [
          { createdAt: { lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { lt: cursor.id } },
        ],
      },
    ];
  }

  const rows = await prisma.eventComment.findMany({
    where: rootWhere,
    take: limit + 1,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: commentModerationInclude(),
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const pageIds = page.map((r) => r.id);
  const replyRows =
    pageIds.length === 0
      ? []
      : await prisma.eventComment.findMany({
          where: { eventId, parentId: { in: pageIds } },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          include: commentModerationInclude(),
        });

  /** @type {Record<string, any[]>} */
  const repliesByParent = {};
  for (const reply of replyRows) {
    const parentId = String(reply.parentId || "");
    if (!parentId) continue;
    const mappedReply = mapCommentPublicJson(reply, {
      viewerUserId: opts.viewerUserId,
      includeModeration: true,
    });
    if (!mappedReply) continue;
    if (typeof reply._count?.reports === "number") {
      mappedReply.openReportsCount = reply._count.reports;
    }
    if (!repliesByParent[parentId]) repliesByParent[parentId] = [];
    repliesByParent[parentId].push(mappedReply);
  }

  const matchedIds = new Set(matched.map((row) => String(row.id)));
  const items = page.map((r) => {
    const mapped = mapCommentPublicJson(r, {
      viewerUserId: opts.viewerUserId,
      includeModeration: true,
    });
    if (mapped && typeof r._count?.reports === "number") {
      mapped.openReportsCount = r._count.reports;
    }
    if (mapped) {
      const replies = repliesByParent[String(r.id)] || [];
      mapped.replies = replies;
      mapped.replyCount = replies.length;
      mapped.contextOnly = !matchedIds.has(String(r.id));
    }
    return mapped;
  });

  const last = page[page.length - 1];
  return {
    ok: true,
    items,
    nextCursor: hasMore && last ? encodeCommentCursor(last) : null,
    limit,
    counters,
  };
}

/**
 * Liste des blocages actifs d’un événement (pseudo public uniquement).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ eventId: string }} opts
 */
async function listEventCommentBlocks(prisma, opts) {
  const rows = await prisma.eventCommentBlock.findMany({
    where: { eventId: opts.eventId, liftedAt: null },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      userId: true,
      reason: true,
      createdAt: true,
      user: { select: { publicDisplayName: true } },
    },
  });
  return {
    ok: true,
    items: rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      displayName:
        typeof r.user?.publicDisplayName === "string" &&
        r.user.publicDisplayName.trim()
          ? r.user.publicDisplayName.trim()
          : null,
      reason: r.reason || null,
      createdAt:
        r.createdAt instanceof Date
          ? r.createdAt.toISOString()
          : String(r.createdAt || ""),
    })),
  };
}

/**
 * Signalements d’un commentaire (sans identité du déclarant).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ eventId: string; commentId: string }} opts
 */
async function listCommentReportsForOrga(prisma, opts) {
  const comment = await prisma.eventComment.findUnique({
    where: { id: opts.commentId },
    select: { id: true, eventId: true },
  });
  if (!comment || comment.eventId !== opts.eventId) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      error: "Commentaire introuvable.",
    };
  }
  const rows = await prisma.eventCommentReport.findMany({
    where: { commentId: comment.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      reason: true,
      status: true,
      createdAt: true,
      reviewedAt: true,
    },
  });
  return {
    ok: true,
    items: rows.map((r) => ({
      id: r.id,
      reason: r.reason,
      status: r.status,
      createdAt:
        r.createdAt instanceof Date
          ? r.createdAt.toISOString()
          : String(r.createdAt || ""),
      reviewedAt:
        r.reviewedAt instanceof Date
          ? r.reviewedAt.toISOString()
          : r.reviewedAt
            ? String(r.reviewedAt)
            : null,
    })),
  };
}

/**
 * Traite un signalement (REVIEWED | DISMISSED) — pas de masquage auto.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId: string;
 *   reportId: string;
 *   actorUserId: string;
 *   status: 'REVIEWED' | 'DISMISSED';
 * }} opts
 */
async function reviewCommentReport(prisma, opts) {
  const next = String(opts.status || "").toUpperCase();
  if (next !== "REVIEWED" && next !== "DISMISSED") {
    return {
      ok: false,
      status: 400,
      code: "INVALID_STATUS",
      error: "Statut de signalement invalide.",
    };
  }
  const report = await prisma.eventCommentReport.findUnique({
    where: { id: opts.reportId },
    select: {
      id: true,
      status: true,
      commentId: true,
      comment: { select: { eventId: true } },
    },
  });
  if (!report || report.comment?.eventId !== opts.eventId) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      error: "Signalement introuvable.",
    };
  }
  const updated = await prisma.eventCommentReport.update({
    where: { id: report.id },
    data: {
      status: next,
      reviewedAt: new Date(),
    },
    select: {
      id: true,
      status: true,
      reason: true,
      createdAt: true,
      reviewedAt: true,
      commentId: true,
    },
  });
  await writeModerationLog(prisma, {
    eventId: opts.eventId,
    commentId: report.commentId,
    actorUserId: opts.actorUserId,
    action: "REPORT_" + next,
    meta: { reportId: report.id, fromStatus: report.status, toStatus: next },
  });
  return {
    ok: true,
    report: {
      id: updated.id,
      commentId: updated.commentId,
      reason: updated.reason,
      status: updated.status,
      createdAt:
        updated.createdAt instanceof Date
          ? updated.createdAt.toISOString()
          : String(updated.createdAt || ""),
      reviewedAt:
        updated.reviewedAt instanceof Date
          ? updated.reviewedAt.toISOString()
          : updated.reviewedAt
            ? String(updated.reviewedAt)
            : null,
    },
  };
}

/**
 * Garde-fou isolation : le module ne doit jamais importer claimParticipantSlot.
 * Utilisé par les tests statiques.
 */
const EE1_ISOLATION = Object.freeze({
  forbids: Object.freeze([
    "voterSessionId",
    "claimParticipantSlot",
    "LeadCapture",
    "authorDisplayNameSnapshot",
  ]),
  note: "Aucune relation Comment ↔ Vote/LeadCapture/Stripe/packs.",
});

module.exports = {
  COMMENT_BODY_MAX,
  COMMENT_PAGE_DEFAULT,
  COMMENT_PAGE_MAX,
  REPLY_PAGE_DEFAULT,
  REPLY_PAGE_MAX,
  ABUSE_MIN_INTERVAL_MS,
  ABUSE_MAX_PER_HOUR,
  EDIT_MIN_INTERVAL_MS,
  CURRENT_CONTRIBUTION_RULES_VERSION,
  PREVIOUS_CONTRIBUTION_RULES_VERSION,
  CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
  CONTRIBUTION_RULES_TEXT,
  isContributionRulesVersionAccepted,
  EXCHANGES_MODES,
  COMMENT_CONTEXTS,
  COMMENT_STATUSES,
  AUTHOR_KINDS,
  DELETED_BY,
  AUTHOR_DELETED_PLACEHOLDER,
  STATUS_TRANSITIONS,
  MODERATION_ACTIONS,
  EE1_ISOLATION,
  lockUserRowForCommentAbuse,
  unicodeLength,
  normalizeCommentBody,
  escapePlainText,
  isExchangesMode,
  isCommentContext,
  EXCHANGES_MODE_RANK,
  mostRestrictiveExchangesMode,
  isAdminExchangesRestrictionActive,
  resolveExchangesModeForContext,
  canTransitionStatus,
  assertContributionRulesAccepted,
  acceptContributionRules,
  isContributionsSuspended,
  findActiveEventCommentBlock,
  assertCanPublishComment,
  resolveCommentTarget,
  assertCommentAbuseLimits,
  assertNotDuplicateBurst,
  parsePageLimit,
  encodeCommentCursor,
  decodeCommentCursor,
  mapCommentPublicJson,
  mapOwnContributionJson,
  listOwnContributions,
  OWN_CONTRIBUTIONS_MAX,
  rootThreadWhere,
  listRootComments,
  listAllPublicRootComments,
  getPublicCommentCounts,
  listReplies,
  createComment,
  editComment,
  deleteOwnComment,
  writeModerationLog,
  moderateCommentStatus,
  setCommentPinned,
  reportComment,
  blockUserOnEvent,
  unblockUserOnEvent,
  setPlatformContributionsSuspended,
  updateExchangesSettings,
  setTargetCommentsClosed,
  mapExchangesSettingsPublic,
  mapExchangesOrgaSettingsResponse,
  mapMiniSiteExchangesPublic,
  withExchangesMiniSiteTab,
  commentPublicInclude,
  commentModerationInclude,
  getModerationCounters,
  listModerationComments,
  listEventCommentBlocks,
  listCommentReportsForOrga,
  reviewCommentReport,
};
