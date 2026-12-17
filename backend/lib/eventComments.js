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
 * Version courante des règles de contribution (mécanisme serveur).
 * `ee1-v1-draft` = provisoire : PAS une acceptation juridiquement effective
 * (pas de texte juridique validé). Une future version définitive devra porter
 * un nouvel identifiant → nouvelle acceptation explicite obligatoire.
 * Parcours UI / textes → EE.3.
 */
const CURRENT_CONTRIBUTION_RULES_VERSION = "ee1-v1-draft";
/** false tant que le texte juridique n’est pas validé (EE.3+). */
const CONTRIBUTION_RULES_LEGALLY_EFFECTIVE = false;

/**
 * Verrou global anti-activation / exploitation publique prématurée.
 * Défaut OFF (env absent ou autre que true/1/yes).
 * Tests isolés : AVOTE_EE1_EXCHANGES_ENABLED=true
 * Absence d’UI ≠ protection : sans ce flag, OPEN en base reste inexploitable
 * publiquement et l’API orga ne peut pas activer OPEN/CLOSED.
 */
function isExchangesRuntimeEnabled(env = process.env) {
  const v = String(env.AVOTE_EE1_EXCHANGES_ENABLED || "")
    .trim()
    .toLowerCase();
  return v === "1" || v === "true" || v === "yes";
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

/**
 * Mode d’échanges applicable au contexte.
 * @param {{ exchangesGeneralMode?: string; exchangesJournalMode?: string }} event
 * @param {'EVENT'|'ARTICLE'|'PHOTO'} context
 */
function resolveExchangesModeForContext(event, context) {
  if (context === "EVENT") {
    return String(event?.exchangesGeneralMode || "OFF");
  }
  return String(event?.exchangesJournalMode || "OFF");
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
  if (!accepted || accepted !== required) {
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
    note: CONTRIBUTION_RULES_LEGALLY_EFFECTIVE
      ? null
      : "Acceptation technique d’une version provisoire sans texte juridique validé — non juridiquement effective. Une version définitive ultérieure exigera une nouvelle acceptation explicite.",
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
      },
    });
    if (!photo || photo.eventId !== eventId) {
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
 * }} [opts]
 */
function mapCommentPublicJson(row, opts = {}) {
  const viewerUserId = opts.viewerUserId || null;
  const isOwn = Boolean(viewerUserId && row.authorUserId === viewerUserId);
  const status = String(row.status || "");
  const deletedByAuthor =
    status === "DELETED" && String(row.deletedBy || "") === "AUTHOR";

  /** Placeholder public si suppression auteur avec réponses conservées. */
  if (deletedByAuthor) {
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
      // Profil orga supprimé : pas de fausse attribution (EE.4 tranchera l’UX).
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

  return {
    id: row.id,
    context: row.context,
    articleId: row.articleId ?? null,
    photoId: row.photoId ?? null,
    parentId: row.parentId ?? null,
    status: opts.includeModeration || isOwn ? status : "PUBLISHED",
    body: typeof row.body === "string" ? row.body : "",
    placeholder: null,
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
  };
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
  const runtime = assertExchangesRuntimeEnabled();
  if (!runtime.ok) return runtime;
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
    .map((r) => mapCommentPublicJson(r, { viewerUserId: opts.viewerUserId }))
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
  const runtime = assertExchangesRuntimeEnabled();
  if (!runtime.ok) return runtime;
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

  const runtime = assertExchangesRuntimeEnabled();
  if (!runtime.ok) return runtime;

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
 * Verrou runtime : sans AVOTE_EE1_EXCHANGES_ENABLED, pas d’exploitation publique
 * ni d’activation OPEN/CLOSED (défaut sûr avant EE.2/EE.3/EE.4).
 */
function assertExchangesRuntimeEnabled() {
  if (isExchangesRuntimeEnabled()) return { ok: true };
  return {
    ok: false,
    status: 403,
    code: "EXCHANGES_RUNTIME_DISABLED",
    error:
      "Les échanges événementiels ne sont pas encore activables publiquement.",
  };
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
  const runtime = assertExchangesRuntimeEnabled();
  if (!runtime.ok) return runtime;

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
 * @param {{ userId: string; actorUserId: string; suspend: boolean; now?: Date }} opts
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
  if (!Object.keys(data).length) {
    return {
      ok: false,
      status: 400,
      code: "NO_CHANGES",
      error: "Aucun paramètre à mettre à jour.",
    };
  }
  // Anti-activation prématurée : sans runtime flag, seul le maintien/retour OFF
  // (et prémod=false) est autorisé — l’API orga ne contourne pas le verrou.
  if (!isExchangesRuntimeEnabled()) {
    const activating =
      (data.exchangesGeneralMode && data.exchangesGeneralMode !== "OFF") ||
      (data.exchangesJournalMode && data.exchangesJournalMode !== "OFF") ||
      data.exchangesRequirePremoderation === true;
    if (activating) {
      return {
        ok: false,
        status: 403,
        code: "EXCHANGES_RUNTIME_DISABLED",
        error:
          "Activation des échanges bloquée tant que AVOTE_EE1_EXCHANGES_ENABLED n’est pas activé (verrou anti-activation prématurée).",
      };
    }
  }
  const updated = await prisma.event.update({
    where: { id: opts.eventId },
    data,
    select: {
      id: true,
      exchangesGeneralMode: true,
      exchangesJournalMode: true,
      exchangesRequirePremoderation: true,
    },
  });
  await writeModerationLog(prisma, {
    eventId: opts.eventId,
    actorUserId: opts.actorUserId,
    action: MODERATION_ACTIONS.SETTINGS,
    meta: data,
  });
  return { ok: true, settings: updated };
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
  return {
    exchangesGeneralMode: String(event?.exchangesGeneralMode || "OFF"),
    exchangesJournalMode: String(event?.exchangesJournalMode || "OFF"),
    exchangesRequirePremoderation: Boolean(event?.exchangesRequirePremoderation),
  };
}

/**
 * Capacités publiques effectives pour le mini-site (EE.2).
 * Ne révèle jamais le nom de variable d’environnement ni un message technique
 * de verrou. Si runtime OFF → null (le landing omet le champ `exchanges`).
 *
 * @param {any} event
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {null | {
 *   available: true;
 *   general: null | { status: 'open' | 'closed' };
 *   journal: null | { status: 'open' | 'closed' };
 *   homeLatest: boolean;
 * }}
 */
function mapMiniSiteExchangesPublic(event, env = process.env) {
  if (!isExchangesRuntimeEnabled(env)) return null;

  const generalMode = String(event?.exchangesGeneralMode || "OFF").toUpperCase();
  const journalMode = String(event?.exchangesJournalMode || "OFF").toUpperCase();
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
  if (!exchanges || !exchanges.general) return list;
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
  CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
  EXCHANGES_MODES,
  COMMENT_CONTEXTS,
  COMMENT_STATUSES,
  AUTHOR_KINDS,
  DELETED_BY,
  AUTHOR_DELETED_PLACEHOLDER,
  STATUS_TRANSITIONS,
  MODERATION_ACTIONS,
  EE1_ISOLATION,
  isExchangesRuntimeEnabled,
  assertExchangesRuntimeEnabled,
  lockUserRowForCommentAbuse,
  unicodeLength,
  normalizeCommentBody,
  escapePlainText,
  isExchangesMode,
  isCommentContext,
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
  rootThreadWhere,
  listRootComments,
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
  mapMiniSiteExchangesPublic,
  withExchangesMiniSiteTab,
  commentPublicInclude,
};
