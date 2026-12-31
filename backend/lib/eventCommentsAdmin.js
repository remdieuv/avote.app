/**
 * EE.5 — Administration AVOTE, modération globale et préparation RGPD.
 * Réutilise EventComment* / User.contributionsSuspendedAt — pas de 2e système.
 * EE.6 — plus de verrou global : modes événementiels + droits admin.
 */
const crypto = require("crypto");
const {
  isAdminExchangesRestrictionActive,
  moderateCommentStatus,
  setPlatformContributionsSuspended,
  writeModerationLog,
  MODERATION_ACTIONS,
  COMMENT_CONTEXTS,
  COMMENT_STATUSES,
  parsePageLimit,
  commentModerationInclude,
  mapCommentPublicJson,
  AUTHOR_DELETED_PLACEHOLDER,
} = require("./eventComments");
const { sendMail } = require("./mail");

const ILLICIT_EXPLANATION_MAX = 4000;
const ILLICIT_ADDITIONAL_MAX = 2000;
const ILLICIT_LOCATOR_MAX = 1000;
const ILLICIT_CONTACT_NAME_MAX = 120;
const ILLICIT_REASON_MIN = 20;
const APPEAL_MOTIVE_MAX = 4000;
const DECISION_REASON_MAX = 4000;
const ADMIN_PAGE_DEFAULT = 20;
const ADMIN_PAGE_MAX = 50;

/** Hypothèses de travail conservation (NON validées juridiquement). */
const RETENTION_HYPOTHESES = Object.freeze({
  rejectedCommentsDays: 30,
  treatedReportsAndLogsMonths: 12,
  note:
    "Durées hypothétiques de conception — pas une politique juridiquement validée. Aucune purge automatique.",
});

const ADMIN_RESTRICTION_SCOPES = Object.freeze(["GENERAL", "JOURNAL", "ALL"]);
const ILLICIT_STATUSES = Object.freeze([
  "RECEIVED",
  "UNDER_REVIEW",
  "DECIDED",
  "CLOSED",
]);
const APPEAL_STATUSES = Object.freeze([
  "OPEN",
  "UNDER_REVIEW",
  "UPHELD",
  "OVERTURNED",
  "CLOSED",
]);

const PLATFORM_MOD_ACTIONS = Object.freeze({
  ...MODERATION_ACTIONS,
  ADMIN_RESTRICT: "ADMIN_RESTRICT_EXCHANGES",
  ADMIN_LIFT_RESTRICT: "ADMIN_LIFT_EXCHANGES_RESTRICTION",
  ILLICIT_RECEIVE: "ILLICIT_REPORT_RECEIVE",
  ILLICIT_DECIDE: "ILLICIT_REPORT_DECIDE",
  APPEAL_FILE: "APPEAL_FILE",
  APPEAL_DECIDE: "APPEAL_DECIDE",
  DECISION: "MODERATION_DECISION",
});

/**
 * @param {string} prefix
 */
function makeReference(prefix) {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

/**
 * @param {string} value
 */
function sha256Hex(value) {
  return crypto.createHash("sha256").update(String(value || ""), "utf8").digest("hex");
}

/**
 * @param {string | null | undefined} email
 */
function emailHint(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e || !e.includes("@")) return null;
  const [local, domain] = e.split("@");
  const masked =
    local.length <= 2
      ? `${local[0] || "*"}*`
      : `${local.slice(0, 2)}***`;
  return `${masked}@${domain}`;
}

/**
 * Payload restriction pour orga / admin (sans e-mail admin).
 * @param {any} event
 */
function mapAdminRestrictionPublic(event) {
  const active =
    Boolean(event?.exchangesAdminRestrictedAt) &&
    !event?.exchangesAdminRestrictionLiftedAt;
  if (!active && !event?.exchangesAdminRestrictedAt) {
    return { active: false, mode: null };
  }
  const modeRaw = String(event?.exchangesAdminRestrictionMode || "CLOSED").toUpperCase();
  return {
    active,
    scope: event?.exchangesAdminRestrictionScope || null,
    mode: active ? (modeRaw === "OFF" ? "OFF" : "CLOSED") : null,
    reason: active ? event?.exchangesAdminRestrictionReason || null : null,
    restrictedAt: event?.exchangesAdminRestrictedAt
      ? new Date(event.exchangesAdminRestrictedAt).toISOString()
      : null,
    liftedAt: event?.exchangesAdminRestrictionLiftedAt
      ? new Date(event.exchangesAdminRestrictionLiftedAt).toISOString()
      : null,
  };
}

/**
 * Disponibilité rubrique Modération (EE.6 — toujours disponible selon droits admin).
 * - available : true (plus de verrou global).
 * - dossierContinuity / showModerationNav : traitement dossiers + nav.
 */
function mapModerationAdminAvailability() {
  return {
    available: true,
    dossierContinuity: true,
    /** Nav super-admin : toujours visible pour les admins plateforme. */
    showModerationNav: true,
  };
}

/**
 * Compteurs plateforme (serveur) — distingue signalements vs commentaires.
 * @param {import("@prisma/client").PrismaClient} prisma
 */
async function getPlatformModerationCounters(prisma) {
  const [
    openReportsCount,
    reportedCommentsDistinct,
    illicitPending,
    appealsPending,
    suspendedUsers,
  ] = await Promise.all([
    prisma.eventCommentReport.count({ where: { status: "OPEN" } }),
    prisma.eventCommentReport.findMany({
      where: { status: "OPEN" },
      select: { commentId: true },
      distinct: ["commentId"],
    }),
    prisma.eventIllicitContentReport.count({
      where: { status: { in: ["RECEIVED", "UNDER_REVIEW"] } },
    }),
    prisma.moderationAppeal.count({
      where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
    }),
    prisma.user.count({
      where: { contributionsSuspendedAt: { not: null } },
    }),
  ]);

  return {
    openOrdinaryReports: openReportsCount,
    reportedCommentsNeedingReview: reportedCommentsDistinct.length,
    illicitReportsPending: illicitPending,
    appealsPending,
    suspendedContributionAccounts: suspendedUsers,
  };
}

/**
 * Recherche globale commentaires (pagination offset serveur).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId?: string;
 *   organizerUserId?: string;
 *   context?: string;
 *   status?: string;
 *   publicDisplayName?: string;
 *   reportedOnly?: boolean;
 *   createdFrom?: string;
 *   createdTo?: string;
 *   page?: unknown;
 *   limit?: unknown;
 * }} opts
 */
async function listPlatformComments(prisma, opts = {}) {
  const limit = parsePageLimit(opts.limit, ADMIN_PAGE_DEFAULT, ADMIN_PAGE_MAX);
  const page = Math.max(1, Number(opts.page) || 1);
  const skip = (page - 1) * limit;

  /** @type {Record<string, unknown>} */
  const where = {};
  if (opts.eventId) where.eventId = String(opts.eventId);
  if (opts.context && COMMENT_CONTEXTS.includes(String(opts.context).toUpperCase())) {
    where.context = String(opts.context).toUpperCase();
  }
  if (opts.status && COMMENT_STATUSES.includes(String(opts.status).toUpperCase())) {
    where.status = String(opts.status).toUpperCase();
  }
  if (opts.organizerUserId) {
    where.event = { userId: String(opts.organizerUserId) };
  }
  if (opts.publicDisplayName) {
    const q = String(opts.publicDisplayName).trim();
    if (q) {
      where.author = {
        publicDisplayName: { contains: q, mode: "insensitive" },
      };
    }
  }
  if (opts.reportedOnly) {
    where.reports = { some: { status: "OPEN" } };
  }
  if (opts.createdFrom || opts.createdTo) {
    /** @type {Record<string, Date>} */
    const createdAt = {};
    if (opts.createdFrom) {
      const d = new Date(opts.createdFrom);
      if (!Number.isNaN(d.getTime())) createdAt.gte = d;
    }
    if (opts.createdTo) {
      const d = new Date(opts.createdTo);
      if (!Number.isNaN(d.getTime())) createdAt.lte = d;
    }
    if (Object.keys(createdAt).length) where.createdAt = createdAt;
  }

  const [total, rows] = await Promise.all([
    prisma.eventComment.count({ where }),
    prisma.eventComment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: commentModerationInclude(),
    }),
  ]);

  const comments = rows.map((r) => {
    const mapped = mapCommentPublicJson(r, {
      includeModeration: true,
    });
    if (!mapped) return null;
    // Ne jamais réafficher le corps d’une suppression définitive.
    if (r.status === "DELETED") {
      mapped.body = "";
      mapped.placeholder =
        r.deletedBy === "AUTHOR"
          ? AUTHOR_DELETED_PLACEHOLDER
          : "Commentaire supprimé par modération";
    }
    return {
      ...mapped,
      eventId: r.eventId,
      openReportsCount:
        typeof r._count?.reports === "number" ? r._count.reports : 0,
    };
  }).filter(Boolean);

  return {
    ok: true,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    comments,
  };
}

/**
 * Liste signalements ordinaires plateforme.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ status?: string; page?: unknown; limit?: unknown }} opts
 */
async function listPlatformOrdinaryReports(prisma, opts = {}) {
  const limit = parsePageLimit(opts.limit, ADMIN_PAGE_DEFAULT, ADMIN_PAGE_MAX);
  const page = Math.max(1, Number(opts.page) || 1);
  const skip = (page - 1) * limit;
  /** @type {Record<string, unknown>} */
  const where = {};
  if (opts.status) {
    const s = String(opts.status).toUpperCase();
    if (["OPEN", "REVIEWED", "DISMISSED"].includes(s)) where.status = s;
  }
  const [total, rows] = await Promise.all([
    prisma.eventCommentReport.count({ where }),
    prisma.eventCommentReport.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        comment: {
          select: {
            id: true,
            eventId: true,
            context: true,
            status: true,
            body: true,
            deletedBy: true,
            authorUserId: true,
            createdAt: true,
          },
        },
      },
    }),
  ]);

  return {
    ok: true,
    page,
    limit,
    total,
    reports: rows.map((r) => ({
      id: r.id,
      status: r.status,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
      // Confidentialité déclarant : pas d’e-mail / identité privée exposée.
      hasReporter: Boolean(r.reporterUserId),
      comment: r.comment
        ? {
            id: r.comment.id,
            eventId: r.comment.eventId,
            context: r.comment.context,
            status: r.comment.status,
            body:
              r.comment.status === "DELETED"
                ? ""
                : String(r.comment.body || "").slice(0, 500),
            deletedBy: r.comment.deletedBy,
            createdAt: r.comment.createdAt.toISOString(),
          }
        : null,
    })),
  };
}

/**
 * Crée une décision motivée + log.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {object} opts
 */
async function createModerationDecision(prisma, opts) {
  const reason = String(opts.reason || "").trim().slice(0, DECISION_REASON_MAX);
  if (!reason) {
    return {
      ok: false,
      status: 400,
      code: "REASON_REQUIRED",
      error: "Un motif est requis pour cette décision.",
    };
  }
  const reference = makeReference("DEC");
  const row = await prisma.moderationDecision.create({
    data: {
      reference,
      authority: opts.authority === "ORGANIZER" ? "ORGANIZER" : "PLATFORM",
      actorUserId: opts.actorUserId || null,
      targetType: String(opts.targetType || "COMMENT"),
      targetId: String(opts.targetId || ""),
      eventId: opts.eventId || null,
      commentId: opts.commentId || null,
      subjectUserId: opts.subjectUserId || null,
      illicitReportId: opts.illicitReportId || null,
      nature: String(opts.nature || "OTHER"),
      reason,
      foundationNote: opts.foundationNote
        ? String(opts.foundationNote).slice(0, 2000)
        : "Manquement aux CGU et/ou contenu potentiellement illicite, selon le cas.",
      scope: opts.scope ? String(opts.scope).slice(0, 500) : null,
      durationNote: opts.durationNote
        ? String(opts.durationNote).slice(0, 500)
        : null,
      contestationNote:
        opts.contestationNote ||
        "Vous pouvez écrire à contact@avote.app et exercer les recours légaux. Les titulaires de compte peuvent aussi utiliser le parcours de recours de leur espace.",
      meta: opts.meta || undefined,
    },
  });

  if (opts.eventId) {
    await writeModerationLog(prisma, {
      eventId: opts.eventId,
      commentId: opts.commentId || null,
      actorUserId: opts.actorUserId || null,
      action: PLATFORM_MOD_ACTIONS.DECISION,
      reason,
      meta: {
        decisionId: row.id,
        decisionReference: row.reference,
        nature: row.nature,
        authority: row.authority,
      },
    });
  }

  return { ok: true, decision: mapDecisionJson(row) };
}

/**
 * @param {any} row
 */
function mapDecisionJson(row) {
  if (!row) return null;
  return {
    id: row.id,
    reference: row.reference,
    authority: row.authority,
    targetType: row.targetType,
    targetId: row.targetId,
    eventId: row.eventId || null,
    commentId: row.commentId || null,
    subjectUserId: row.subjectUserId || null,
    illicitReportId: row.illicitReportId || null,
    nature: row.nature,
    reason: row.reason,
    foundationNote: row.foundationNote,
    scope: row.scope,
    durationNote: row.durationNote,
    contestationNote: row.contestationNote,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : row.createdAt,
  };
}

/**
 * Intervention admin sur commentaire + décision.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   commentId: string;
 *   actorUserId: string;
 *   action: 'HIDE'|'RESTORE'|'DELETE';
 *   reason?: string;
 *   notify?: boolean;
 * }} opts
 */
async function platformModerateComment(prisma, opts) {
  const comment = await prisma.eventComment.findUnique({
    where: { id: String(opts.commentId || "") },
    select: {
      id: true,
      eventId: true,
      status: true,
      deletedBy: true,
      authorUserId: true,
    },
  });
  if (!comment) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Commentaire introuvable." };
  }
  const action = String(opts.action || "").toUpperCase();
  if (!["HIDE", "RESTORE", "DELETE"].includes(action)) {
    return { ok: false, status: 400, code: "BAD_ACTION", error: "Action non autorisée." };
  }
  if ((action === "HIDE" || action === "DELETE") && !String(opts.reason || "").trim()) {
    return {
      ok: false,
      status: 400,
      code: "REASON_REQUIRED",
      error: "Un motif est requis pour cette action restrictive.",
    };
  }

  const result = await moderateCommentStatus(prisma, {
    commentId: comment.id,
    eventId: comment.eventId,
    actorUserId: opts.actorUserId,
    action,
    reason: opts.reason || null,
    isPlatformAdmin: true,
  });
  if (!result.ok) return result;

  const decision = await createModerationDecision(prisma, {
    authority: "PLATFORM",
    actorUserId: opts.actorUserId,
    targetType: "COMMENT",
    targetId: comment.id,
    eventId: comment.eventId,
    commentId: comment.id,
    subjectUserId: comment.authorUserId,
    nature: action,
    reason: opts.reason || `Action plateforme ${action}`,
  });

  let communication = null;
  if (opts.notify !== false && decision.ok) {
    communication = await communicateDecision(prisma, {
      decisionId: decision.decision.id,
      templateKey: `comment_${action.toLowerCase()}`,
      recipientUserId: comment.authorUserId,
    });
  }

  return {
    ok: true,
    comment: result.comment,
    decision: decision.ok ? decision.decision : null,
    communication,
  };
}

/**
 * Suspension / rétablissement avec motif + décision + journal.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   userId: string;
 *   actorUserId: string;
 *   suspend: boolean;
 *   reason?: string;
 *   notify?: boolean;
 * }} opts
 */
async function platformSetContributionsSuspended(prisma, opts) {
  if (opts.suspend && !String(opts.reason || "").trim()) {
    return {
      ok: false,
      status: 400,
      code: "REASON_REQUIRED",
      error: "Un motif est requis pour suspendre les contributions.",
    };
  }
  const userId = String(opts.userId || "").trim();
  if (!userId) {
    return { ok: false, status: 400, code: "BAD_REQUEST", error: "Identifiant compte requis." };
  }

  const before = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      contributionsSuspendedAt: true,
      email: true,
    },
  });
  if (!before) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Compte introuvable." };
  }

  const result = await setPlatformContributionsSuspended(prisma, {
    userId,
    actorUserId: opts.actorUserId,
    suspend: Boolean(opts.suspend),
  });
  if (!result.ok) return result;

  // Journal sans eventId dédié : on crée un log technique via décision + meta.
  const decision = await createModerationDecision(prisma, {
    authority: "PLATFORM",
    actorUserId: opts.actorUserId,
    targetType: "USER_CONTRIBUTIONS",
    targetId: userId,
    subjectUserId: userId,
    nature: opts.suspend ? "SUSPEND_CONTRIBUTIONS" : "UNSUSPEND_CONTRIBUTIONS",
    reason:
      opts.reason ||
      (opts.suspend
        ? "Suspension globale des contributions"
        : "Rétablissement des droits de contribution"),
    scope: "platform",
    meta: {
      previousSuspendedAt: before.contributionsSuspendedAt
        ? before.contributionsSuspendedAt.toISOString()
        : null,
      nextSuspendedAt: result.contributionsSuspendedAt,
    },
  });

  let communication = null;
  if (opts.notify !== false && decision.ok) {
    communication = await communicateDecision(prisma, {
      decisionId: decision.decision.id,
      templateKey: opts.suspend
        ? "contributions_suspended"
        : "contributions_unsuspended",
      recipientUserId: userId,
    });
  }

  return {
    ok: true,
    ...result,
    decision: decision.ok ? decision.decision : null,
    communication,
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ page?: unknown; limit?: unknown }} opts
 */
async function listSuspendedContributionUsers(prisma, opts = {}) {
  const limit = parsePageLimit(opts.limit, ADMIN_PAGE_DEFAULT, ADMIN_PAGE_MAX);
  const page = Math.max(1, Number(opts.page) || 1);
  const skip = (page - 1) * limit;
  const where = { contributionsSuspendedAt: { not: null } };
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { contributionsSuspendedAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        email: true,
        publicDisplayName: true,
        contributionsSuspendedAt: true,
        createdAt: true,
      },
    }),
  ]);

  // Motifs via dernière décision SUSPEND.
  const ids = rows.map((r) => r.id);
  const decisions = ids.length
    ? await prisma.moderationDecision.findMany({
        where: {
          subjectUserId: { in: ids },
          nature: "SUSPEND_CONTRIBUTIONS",
        },
        orderBy: { createdAt: "desc" },
      })
    : [];
  /** @type {Map<string, any>} */
  const latestByUser = new Map();
  for (const d of decisions) {
    if (d.subjectUserId && !latestByUser.has(d.subjectUserId)) {
      latestByUser.set(d.subjectUserId, d);
    }
  }

  return {
    ok: true,
    page,
    limit,
    total,
    users: rows.map((u) => ({
      id: u.id,
      email: u.email,
      publicDisplayName: u.publicDisplayName || null,
      contributionsSuspendedAt: u.contributionsSuspendedAt
        ? u.contributionsSuspendedAt.toISOString()
        : null,
      suspensionReason: latestByUser.get(u.id)?.reason || null,
      decisionReference: latestByUser.get(u.id)?.reference || null,
    })),
  };
}

/**
 * Restriction administrative prioritaire.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId: string;
 *   actorUserId: string;
 *   scope: string;
 *   mode?: 'CLOSED'|'OFF';
 *   reason: string;
 *   notifyOrganizer?: boolean;
 * }} opts
 */
async function setEventExchangesAdminRestriction(prisma, opts) {
  const scope = String(opts.scope || "ALL").toUpperCase();
  if (!ADMIN_RESTRICTION_SCOPES.includes(scope)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_SCOPE",
      error: "Périmètre de restriction invalide.",
    };
  }
  const modeRaw = String(opts.mode || "CLOSED").toUpperCase();
  if (modeRaw !== "CLOSED" && modeRaw !== "OFF") {
    return {
      ok: false,
      status: 400,
      code: "INVALID_MODE",
      error: "Mode de restriction invalide (CLOSED ou OFF).",
    };
  }
  const mode = modeRaw;
  const reason = String(opts.reason || "").trim();
  if (!reason) {
    return {
      ok: false,
      status: 400,
      code: "REASON_REQUIRED",
      error: "Un motif est requis.",
    };
  }
  const event = await prisma.event.findUnique({
    where: { id: String(opts.eventId || "") },
    select: {
      id: true,
      userId: true,
      exchangesGeneralMode: true,
      exchangesJournalMode: true,
      exchangesAdminRestrictedAt: true,
      exchangesAdminRestrictionLiftedAt: true,
    },
  });
  if (!event) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Événement introuvable." };
  }
  const now = new Date();
  const updated = await prisma.event.update({
    where: { id: event.id },
    data: {
      exchangesAdminRestrictedAt: now,
      exchangesAdminRestrictionScope: scope,
      exchangesAdminRestrictionMode: mode,
      exchangesAdminRestrictionReason: reason.slice(0, 2000),
      exchangesAdminRestrictedByUserId: opts.actorUserId,
      exchangesAdminRestrictionLiftedAt: null,
    },
    select: {
      id: true,
      exchangesGeneralMode: true,
      exchangesJournalMode: true,
      exchangesAdminRestrictedAt: true,
      exchangesAdminRestrictionScope: true,
      exchangesAdminRestrictionMode: true,
      exchangesAdminRestrictionReason: true,
      exchangesAdminRestrictionLiftedAt: true,
    },
  });

  await writeModerationLog(prisma, {
    eventId: event.id,
    actorUserId: opts.actorUserId,
    action: PLATFORM_MOD_ACTIONS.ADMIN_RESTRICT,
    reason,
    meta: {
      scope,
      mode,
      preservedGeneralMode: event.exchangesGeneralMode,
      preservedJournalMode: event.exchangesJournalMode,
    },
  });

  const decision = await createModerationDecision(prisma, {
    authority: "PLATFORM",
    actorUserId: opts.actorUserId,
    targetType: "EVENT_EXCHANGES",
    targetId: event.id,
    eventId: event.id,
    subjectUserId: event.userId,
    nature: "ADMIN_RESTRICT_EXCHANGES",
    reason,
    scope: `${scope}:${mode}`,
  });

  let communication = null;
  if (opts.notifyOrganizer !== false && decision.ok) {
    communication = await communicateDecision(prisma, {
      decisionId: decision.decision.id,
      templateKey: "event_exchanges_restricted",
      recipientUserId: event.userId,
    });
  }

  return {
    ok: true,
    eventId: updated.id,
    adminRestriction: mapAdminRestrictionPublic(updated),
    preservedSettings: {
      exchangesGeneralMode: updated.exchangesGeneralMode,
      exchangesJournalMode: updated.exchangesJournalMode,
    },
    decision: decision.ok ? decision.decision : null,
    communication,
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ eventId: string; actorUserId: string; reason?: string; notifyOrganizer?: boolean }} opts
 */
async function liftEventExchangesAdminRestriction(prisma, opts) {
  const event = await prisma.event.findUnique({
    where: { id: String(opts.eventId || "") },
    select: {
      id: true,
      userId: true,
      exchangesGeneralMode: true,
      exchangesJournalMode: true,
      exchangesAdminRestrictedAt: true,
      exchangesAdminRestrictionLiftedAt: true,
      exchangesAdminRestrictionScope: true,
      exchangesAdminRestrictionMode: true,
    },
  });
  if (!event) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Événement introuvable." };
  }
  if (!event.exchangesAdminRestrictedAt || event.exchangesAdminRestrictionLiftedAt) {
    return {
      ok: false,
      status: 409,
      code: "NO_ACTIVE_RESTRICTION",
      error: "Aucune restriction administrative active.",
    };
  }
  const now = new Date();
  const reason = String(opts.reason || "Levée de la restriction administrative").trim();
  const updated = await prisma.event.update({
    where: { id: event.id },
    data: { exchangesAdminRestrictionLiftedAt: now },
    select: {
      id: true,
      exchangesGeneralMode: true,
      exchangesJournalMode: true,
      exchangesAdminRestrictedAt: true,
      exchangesAdminRestrictionScope: true,
      exchangesAdminRestrictionMode: true,
      exchangesAdminRestrictionReason: true,
      exchangesAdminRestrictionLiftedAt: true,
    },
  });

  await writeModerationLog(prisma, {
    eventId: event.id,
    actorUserId: opts.actorUserId,
    action: PLATFORM_MOD_ACTIONS.ADMIN_LIFT_RESTRICT,
    reason,
    meta: { previousScope: event.exchangesAdminRestrictionScope },
  });

  const decision = await createModerationDecision(prisma, {
    authority: "PLATFORM",
    actorUserId: opts.actorUserId,
    targetType: "EVENT_EXCHANGES",
    targetId: event.id,
    eventId: event.id,
    subjectUserId: event.userId,
    nature: "ADMIN_LIFT_EXCHANGES_RESTRICTION",
    reason,
  });

  let communication = null;
  if (opts.notifyOrganizer !== false && decision.ok) {
    communication = await communicateDecision(prisma, {
      decisionId: decision.decision.id,
      templateKey: "event_exchanges_restriction_lifted",
      recipientUserId: event.userId,
    });
  }

  return {
    ok: true,
    eventId: updated.id,
    adminRestriction: mapAdminRestrictionPublic(updated),
    restoredEffectiveModes: {
      exchangesGeneralMode: updated.exchangesGeneralMode,
      exchangesJournalMode: updated.exchangesJournalMode,
    },
    decision: decision.ok ? decision.decision : null,
    communication,
  };
}

/**
 * Soumission signalement contenu potentiellement illicite (sans compte).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   commentId?: string;
 *   eventId?: string;
 *   contentContext?: string;
 *   contentLocator?: string;
 *   explanation: unknown;
 *   additionalInfo?: unknown;
 *   contactEmail?: unknown;
 *   contactName?: unknown;
 *   minorAbuseException?: unknown;
 *   declareGoodFaith?: unknown;
 *   honeypot?: unknown;
 *   ip?: string | null;
 *   userAgent?: string | null;
 * }} opts
 */
async function submitIllicitContentReport(prisma, opts) {
  // Honeypot : accepter silencieusement sans créer de dossier réel exploitable.
  if (String(opts.honeypot || "").trim()) {
    return {
      ok: true,
      accepted: true,
      reference: makeReference("ILL"),
      message:
        "Votre signalement a été enregistré. Conservez la référence communiquée.",
      honeypot: true,
    };
  }

  const explanation = String(opts.explanation || "").trim();
  if (explanation.length < ILLICIT_REASON_MIN) {
    return {
      ok: false,
      status: 400,
      code: "EXPLANATION_TOO_SHORT",
      error: `Expliquez le caractère potentiellement illicite (au moins ${ILLICIT_REASON_MIN} caractères).`,
    };
  }
  if (explanation.length > ILLICIT_EXPLANATION_MAX) {
    return {
      ok: false,
      status: 400,
      code: "EXPLANATION_TOO_LONG",
      error: "Explication trop longue.",
    };
  }

  const declareGoodFaith = Boolean(opts.declareGoodFaith);
  if (!declareGoodFaith) {
    return {
      ok: false,
      status: 400,
      code: "GOOD_FAITH_REQUIRED",
      error: "La déclaration de bonne foi est requise.",
    };
  }

  let commentId = opts.commentId ? String(opts.commentId).trim() : "";
  let eventId = opts.eventId ? String(opts.eventId).trim() : "";
  let contentContext = opts.contentContext
    ? String(opts.contentContext).toUpperCase()
    : null;
  const contentLocator = opts.contentLocator
    ? String(opts.contentLocator).trim().slice(0, ILLICIT_LOCATOR_MAX)
    : null;

  /** @type {any} */
  let comment = null;
  if (commentId) {
    comment = await prisma.eventComment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        eventId: true,
        context: true,
        status: true,
      },
    });
    if (!comment) {
      return {
        ok: false,
        status: 404,
        code: "COMMENT_NOT_FOUND",
        error: "Contenu introuvable.",
      };
    }
    eventId = comment.eventId;
    contentContext = comment.context;
  }

  if (!commentId && !contentLocator) {
    return {
      ok: false,
      status: 400,
      code: "CONTENT_REF_REQUIRED",
      error:
        "Indiquez le commentaire concerné ou une localisation précise du contenu.",
    };
  }

  const contactEmailRaw = String(opts.contactEmail || "").trim().toLowerCase();
  const contactEmail = contactEmailRaw
    ? contactEmailRaw.slice(0, 320)
    : null;
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_EMAIL",
      error: "Adresse e-mail de contact invalide.",
    };
  }
  const contactName = opts.contactName
    ? String(opts.contactName).trim().slice(0, ILLICIT_CONTACT_NAME_MAX)
    : null;
  const minorAbuseException = opts.minorAbuseException === true;
  if (!minorAbuseException) {
    if (!contactName) {
      return {
        ok: false,
        status: 400,
        code: "CONTACT_NAME_REQUIRED",
        error: "Indiquez votre nom pour permettre le suivi du signalement.",
      };
    }
    if (!contactEmail) {
      return {
        ok: false,
        status: 400,
        code: "CONTACT_EMAIL_REQUIRED",
        error:
          "Indiquez votre e-mail pour recevoir l’accusé de réception et la décision.",
      };
    }
  }
  const additionalInfo = opts.additionalInfo
    ? String(opts.additionalInfo).trim().slice(0, ILLICIT_ADDITIONAL_MAX)
    : null;

  const ipHash = opts.ip ? sha256Hex(`illicit-ip:${opts.ip}`) : null;
  const ua = opts.userAgent
    ? String(opts.userAgent).slice(0, 512)
    : null;
  const fingerprint = sha256Hex(
    [
      commentId || "",
      eventId || "",
      contentLocator || "",
      explanation.slice(0, 200),
      contactEmail || "",
      ipHash || "",
    ].join("|"),
  );

  // Doublon manifeste récent (24 h).
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const dup = await prisma.eventIllicitContentReport.findFirst({
    where: {
      submitFingerprint: fingerprint,
      createdAt: { gte: since },
    },
    select: { id: true, reference: true },
  });
  if (dup) {
    return {
      ok: true,
      accepted: true,
      duplicate: true,
      reference: dup.reference,
      message:
        "Un signalement équivalent a déjà été enregistré. Conservez cette référence.",
    };
  }

  // Rate-limit soft par IP hash (10 / heure).
  if (ipHash) {
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recent = await prisma.eventIllicitContentReport.count({
      where: { submitterIpHash: ipHash, createdAt: { gte: hourAgo } },
    });
    if (recent >= 10) {
      return {
        ok: false,
        status: 429,
        code: "RATE_LIMITED",
        error: "Trop de signalements. Réessayez plus tard.",
      };
    }
  }

  const reference = makeReference("ILL");
  const row = await prisma.eventIllicitContentReport.create({
    data: {
      reference,
      commentId: commentId || null,
      eventId: eventId || null,
      contentContext,
      contentLocator,
      explanation,
      additionalInfo,
      contactEmail,
      contactName,
      declareGoodFaith: true,
      status: "RECEIVED",
      submitterIpHash: ipHash,
      submitterUserAgent: ua,
      submitFingerprint: fingerprint,
    },
  });

  if (eventId) {
    await writeModerationLog(prisma, {
      eventId,
      commentId: commentId || null,
      action: PLATFORM_MOD_ACTIONS.ILLICIT_RECEIVE,
      meta: { illicitReportId: row.id, reference: row.reference },
    });
  }

  let ack = null;
  if (contactEmail) {
    ack = await sendIllicitAcknowledgement(prisma, {
      illicitReportId: row.id,
      reference: row.reference,
      contactEmail,
    });
  }

  return {
    ok: true,
    accepted: true,
    reference: row.reference,
    message:
      "Votre signalement a été enregistré. Conservez la référence communiquée. Aucune décision automatique n’est prise à la réception.",
    acknowledgement: ack,
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ illicitReportId: string; reference: string; contactEmail: string }} opts
 */
async function sendIllicitAcknowledgement(prisma, opts) {
  const subject = `[AVOTE] Accusé de réception — ${opts.reference}`;
  const text = [
    "Nous avons bien reçu votre signalement de contenu potentiellement illicite.",
    `Référence de dossier : ${opts.reference}`,
    "",
    "Votre signalement sera examiné. Aucun délai de traitement juridiquement garanti n’est promis à ce stade.",
    "Nous pourrons vous communiquer une décision lorsque applicable, à l’adresse fournie.",
    "",
    "Ce message ne constitue pas une qualification juridique du contenu signalé.",
  ].join("\n");
  const html = `<p>Nous avons bien reçu votre signalement de contenu potentiellement illicite.</p>
<p><strong>Référence de dossier :</strong> ${escapeHtml(opts.reference)}</p>
<p>Votre signalement sera examiné. Aucun délai de traitement juridiquement garanti n’est promis à ce stade.</p>
<p>Ce message ne constitue pas une qualification juridique du contenu signalé.</p>`;

  const sent = await sendMail({
    to: opts.contactEmail,
    subject,
    text,
    html,
  });

  const log = await prisma.moderationCommunicationLog.create({
    data: {
      illicitReportId: opts.illicitReportId,
      channel: "EMAIL",
      templateKey: "illicit_ack",
      recipientHint: emailHint(opts.contactEmail),
      status: sent.ok ? "SENT" : "FAILED",
      errorMessage: sent.ok ? null : String(sent.error || "send_failed").slice(0, 500),
    },
  });

  return {
    status: log.status,
    communicationId: log.id,
  };
}

/**
 * @param {string} s
 */
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ status?: string; page?: unknown; limit?: unknown }} opts
 */
async function listIllicitContentReports(prisma, opts = {}) {
  const limit = parsePageLimit(opts.limit, ADMIN_PAGE_DEFAULT, ADMIN_PAGE_MAX);
  const page = Math.max(1, Number(opts.page) || 1);
  const skip = (page - 1) * limit;
  /** @type {Record<string, unknown>} */
  const where = {};
  if (opts.status && ILLICIT_STATUSES.includes(String(opts.status).toUpperCase())) {
    where.status = String(opts.status).toUpperCase();
  }
  const [total, rows] = await Promise.all([
    prisma.eventIllicitContentReport.count({ where }),
    prisma.eventIllicitContentReport.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        comment: {
          select: {
            id: true,
            status: true,
            body: true,
            context: true,
            eventId: true,
            deletedBy: true,
          },
        },
      },
    }),
  ]);

  return {
    ok: true,
    page,
    limit,
    total,
    reports: rows.map((r) => mapIllicitReportAdminJson(r)),
  };
}

/**
 * @param {any} r
 * @param {{ includeContact?: boolean }} [opts]
 */
function mapIllicitReportAdminJson(r, opts = {}) {
  const includeContact = opts.includeContact === true;
  return {
    id: r.id,
    reference: r.reference,
    status: r.status,
    contentContext: r.contentContext,
    contentLocator: r.contentLocator,
    explanation: r.explanation,
    additionalInfo: r.additionalInfo,
    declareGoodFaith: r.declareGoodFaith,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    decidedAt: r.decidedAt
      ? r.decidedAt instanceof Date
        ? r.decidedAt.toISOString()
        : r.decidedAt
      : null,
    decisionNotes: r.decisionNotes || null,
    closedAt: r.closedAt
      ? r.closedAt instanceof Date
        ? r.closedAt.toISOString()
        : r.closedAt
      : null,
    eventId: r.eventId || r.comment?.eventId || null,
    comment: r.comment
      ? {
          id: r.comment.id,
          status: r.comment.status,
          context: r.comment.context,
          eventId: r.comment.eventId,
          body:
            r.comment.status === "DELETED"
              ? ""
              : String(r.comment.body || "").slice(0, 500),
        }
      : null,
    contact: includeContact
      ? {
          email: r.contactEmail || null,
          name: r.contactName || null,
          hint: emailHint(r.contactEmail),
        }
      : {
          hasContact: Boolean(r.contactEmail),
          hint: emailHint(r.contactEmail),
        },
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ reportId: string; actorUserId: string }} opts
 */
async function getIllicitContentReport(prisma, opts) {
  const row = await prisma.eventIllicitContentReport.findUnique({
    where: { id: String(opts.reportId || "") },
    include: {
      comment: {
        select: {
          id: true,
          status: true,
          body: true,
          context: true,
          eventId: true,
          deletedBy: true,
          authorUserId: true,
        },
      },
      decisions: { orderBy: { createdAt: "desc" }, take: 10 },
      communications: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!row) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Dossier introuvable." };
  }
  return {
    ok: true,
    report: mapIllicitReportAdminJson(row, { includeContact: true }),
    decisions: (row.decisions || []).map(mapDecisionJson),
    communications: (row.communications || []).map((c) => ({
      id: c.id,
      templateKey: c.templateKey,
      status: c.status,
      recipientHint: c.recipientHint,
      createdAt: c.createdAt.toISOString(),
    })),
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   reportId: string;
 *   actorUserId: string;
 *   status: string;
 *   decisionNotes?: string;
 *   notifyReporter?: boolean;
 * }} opts
 */
async function updateIllicitContentReport(prisma, opts) {
  const next = String(opts.status || "").toUpperCase();
  if (!ILLICIT_STATUSES.includes(next)) {
    return { ok: false, status: 400, code: "INVALID_STATUS", error: "Statut invalide." };
  }
  const row = await prisma.eventIllicitContentReport.findUnique({
    where: { id: String(opts.reportId || "") },
  });
  if (!row) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Dossier introuvable." };
  }

  const now = new Date();
  /** @type {Record<string, unknown>} */
  const data = { status: next };
  if (next === "DECIDED" || next === "CLOSED") {
    data.decisionNotes = String(opts.decisionNotes || "").trim().slice(0, 4000) || row.decisionNotes;
    data.decidedAt = row.decidedAt || now;
    data.decidedByUserId = opts.actorUserId;
  }
  if (next === "CLOSED") {
    data.closedAt = now;
  }

  if ((next === "DECIDED" || next === "CLOSED") && !String(data.decisionNotes || "").trim()) {
    return {
      ok: false,
      status: 400,
      code: "DECISION_NOTES_REQUIRED",
      error: "Documentez une décision motivée avant de clôturer.",
    };
  }

  const updated = await prisma.eventIllicitContentReport.update({
    where: { id: row.id },
    data,
  });

  let decision = null;
  if (next === "DECIDED" || next === "CLOSED") {
    decision = await createModerationDecision(prisma, {
      authority: "PLATFORM",
      actorUserId: opts.actorUserId,
      targetType: "ILLICIT_REPORT",
      targetId: row.id,
      eventId: row.eventId,
      commentId: row.commentId,
      illicitReportId: row.id,
      nature: `ILLICIT_${next}`,
      reason: String(data.decisionNotes || ""),
    });
    if (row.eventId) {
      await writeModerationLog(prisma, {
        eventId: row.eventId,
        commentId: row.commentId,
        actorUserId: opts.actorUserId,
        action: PLATFORM_MOD_ACTIONS.ILLICIT_DECIDE,
        reason: String(data.decisionNotes || ""),
        meta: { illicitReportId: row.id, status: next },
      });
    }
  }

  let communication = null;
  if (
    opts.notifyReporter !== false &&
    row.contactEmail &&
    decision?.ok &&
    (next === "DECIDED" || next === "CLOSED")
  ) {
    communication = await communicateIllicitDecision(prisma, {
      illicitReportId: row.id,
      decisionId: decision.decision.id,
      reference: row.reference,
      contactEmail: row.contactEmail,
      status: next,
    });
  }

  return {
    ok: true,
    report: mapIllicitReportAdminJson(updated, { includeContact: true }),
    decision: decision?.ok ? decision.decision : null,
    communication,
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {object} opts
 */
async function communicateIllicitDecision(prisma, opts) {
  const subject = `[AVOTE] Décision — dossier ${opts.reference}`;
  const text = [
    `Concernant votre signalement ${opts.reference}, une décision a été prise (statut : ${opts.status}).`,
    "Pour des raisons de confidentialité, les informations privées de l’auteur du contenu ne sont pas communiquées.",
    "Vous pouvez écrire à contact@avote.app et exercer les recours juridictionnels.",
  ].join("\n");
  const sent = await sendMail({
    to: opts.contactEmail,
    subject,
    text,
    html: `<p>${escapeHtml(text)}</p>`,
  });
  const log = await prisma.moderationCommunicationLog.create({
    data: {
      illicitReportId: opts.illicitReportId,
      decisionId: opts.decisionId,
      channel: "EMAIL",
      templateKey: "illicit_decision",
      recipientHint: emailHint(opts.contactEmail),
      status: sent.ok ? "SENT" : "FAILED",
      errorMessage: sent.ok ? null : String(sent.error || "send_failed").slice(0, 500),
    },
  });
  return { status: log.status, communicationId: log.id };
}

/**
 * Communication d’une décision à un utilisateur compte.
 * Échec d’envoi ≠ annulation de la décision.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   decisionId: string;
 *   templateKey: string;
 *   recipientUserId: string;
 * }} opts
 */
async function communicateDecision(prisma, opts) {
  const decision = await prisma.moderationDecision.findUnique({
    where: { id: String(opts.decisionId || "") },
  });
  if (!decision) {
    return { status: "SKIPPED", error: "decision_not_found" };
  }
  const user = await prisma.user.findUnique({
    where: { id: String(opts.recipientUserId || "") },
    select: { id: true, email: true },
  });
  if (!user?.email) {
    const log = await prisma.moderationCommunicationLog.create({
      data: {
        decisionId: decision.id,
        channel: "EMAIL",
        templateKey: opts.templateKey,
        recipientUserId: opts.recipientUserId || null,
        status: "SKIPPED",
        errorMessage: "no_email",
      },
    });
    return { status: "SKIPPED", communicationId: log.id };
  }

  const subject = `[AVOTE] Décision de modération — ${decision.reference}`;
  const text = [
    "Une décision de modération vous concernant a été enregistrée.",
    `Référence : ${decision.reference}`,
    `Nature : ${decision.nature}`,
    `Motif : ${decision.reason}`,
    decision.scope ? `Portée : ${decision.scope}` : null,
    decision.durationNote ? `Durée : ${decision.durationNote}` : null,
    "",
    decision.contestationNote || "",
    "",
    "L’identité privée d’éventuels déclarants n’est pas communiquée.",
    "Vous pouvez écrire à contact@avote.app et exercer les recours légaux. Les titulaires de compte peuvent aussi utiliser le parcours de recours de leur espace.",
  ]
    .filter(Boolean)
    .join("\n");

  const sent = await sendMail({
    to: user.email,
    subject,
    text,
    html: `<pre style="font-family:inherit;white-space:pre-wrap">${escapeHtml(text)}</pre>`,
  });

  const log = await prisma.moderationCommunicationLog.create({
    data: {
      decisionId: decision.id,
      channel: "EMAIL",
      templateKey: opts.templateKey,
      recipientUserId: user.id,
      recipientHint: emailHint(user.email),
      status: sent.ok ? "SENT" : "FAILED",
      errorMessage: sent.ok ? null : String(sent.error || "send_failed").slice(0, 500),
    },
  });

  return { status: log.status, communicationId: log.id };
}

/**
 * Dépôt d’un recours (utilisateur concerné uniquement).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ decisionId: string; appellantUserId: string; motive: unknown }} opts
 */
async function fileModerationAppeal(prisma, opts) {
  const motive = String(opts.motive || "").trim();
  if (motive.length < 10) {
    return {
      ok: false,
      status: 400,
      code: "MOTIVE_TOO_SHORT",
      error: "Précisez le motif de contestation.",
    };
  }
  if (motive.length > APPEAL_MOTIVE_MAX) {
    return {
      ok: false,
      status: 400,
      code: "MOTIVE_TOO_LONG",
      error: "Motif trop long.",
    };
  }

  const decision = await prisma.moderationDecision.findUnique({
    where: { id: String(opts.decisionId || "") },
  });
  if (!decision) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Décision introuvable." };
  }
  if (
    decision.subjectUserId &&
    decision.subjectUserId !== opts.appellantUserId
  ) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      error: "Vous n’êtes pas autorisé à contester cette décision.",
    };
  }
  if (!decision.subjectUserId) {
    return {
      ok: false,
      status: 403,
      code: "NOT_CONTESTABLE",
      error: "Cette décision n’est pas contestable via ce mécanisme.",
    };
  }

  const existing = await prisma.moderationAppeal.findFirst({
    where: {
      decisionId: decision.id,
      appellantUserId: opts.appellantUserId,
      status: { in: ["OPEN", "UNDER_REVIEW"] },
    },
  });
  if (existing) {
    return {
      ok: true,
      alreadyOpen: true,
      appeal: mapAppealJson(existing),
    };
  }

  const row = await prisma.moderationAppeal.create({
    data: {
      reference: makeReference("APL"),
      decisionId: decision.id,
      appellantUserId: opts.appellantUserId,
      motive: motive.slice(0, APPEAL_MOTIVE_MAX),
      status: "OPEN",
    },
  });

  if (decision.eventId) {
    await writeModerationLog(prisma, {
      eventId: decision.eventId,
      commentId: decision.commentId,
      actorUserId: opts.appellantUserId,
      action: PLATFORM_MOD_ACTIONS.APPEAL_FILE,
      reason: motive.slice(0, 500),
      meta: { appealId: row.id, decisionId: decision.id },
    });
  }

  return { ok: true, appeal: mapAppealJson(row) };
}

/**
 * @param {any} row
 */
function mapAppealJson(row) {
  if (!row) return null;
  return {
    id: row.id,
    reference: row.reference,
    decisionId: row.decisionId,
    status: row.status,
    motive: row.motive,
    finalDecisionNote: row.finalDecisionNote || null,
    reviewedAt: row.reviewedAt
      ? row.reviewedAt instanceof Date
        ? row.reviewedAt.toISOString()
        : row.reviewedAt
      : null,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : row.createdAt,
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ status?: string; page?: unknown; limit?: unknown }} opts
 */
async function listModerationAppeals(prisma, opts = {}) {
  const limit = parsePageLimit(opts.limit, ADMIN_PAGE_DEFAULT, ADMIN_PAGE_MAX);
  const page = Math.max(1, Number(opts.page) || 1);
  const skip = (page - 1) * limit;
  /** @type {Record<string, unknown>} */
  const where = {};
  if (opts.status && APPEAL_STATUSES.includes(String(opts.status).toUpperCase())) {
    where.status = String(opts.status).toUpperCase();
  }
  const [total, rows] = await Promise.all([
    prisma.moderationAppeal.count({ where }),
    prisma.moderationAppeal.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        decision: true,
      },
    }),
  ]);
  return {
    ok: true,
    page,
    limit,
    total,
    appeals: rows.map((a) => ({
      ...mapAppealJson(a),
      decision: mapDecisionJson(a.decision),
    })),
  };
}

/**
 * Traitement recours — n’auto-restaure rien sauf applyRemediation explicite.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   appealId: string;
 *   actorUserId: string;
 *   status: string;
 *   finalDecisionNote: string;
 *   notify?: boolean;
 *   applyRemediation?: boolean;
 * }} opts
 */
async function reviewModerationAppeal(prisma, opts) {
  const next = String(opts.status || "").toUpperCase();
  if (!["UNDER_REVIEW", "UPHELD", "OVERTURNED", "CLOSED"].includes(next)) {
    return { ok: false, status: 400, code: "INVALID_STATUS", error: "Statut invalide." };
  }
  const note = String(opts.finalDecisionNote || "").trim();
  if (["UPHELD", "OVERTURNED", "CLOSED"].includes(next) && note.length < 5) {
    return {
      ok: false,
      status: 400,
      code: "NOTE_REQUIRED",
      error: "Motivez la décision finale.",
    };
  }

  const appeal = await prisma.moderationAppeal.findUnique({
    where: { id: String(opts.appealId || "") },
    include: { decision: true },
  });
  if (!appeal) {
    return { ok: false, status: 404, code: "NOT_FOUND", error: "Recours introuvable." };
  }

  const now = new Date();
  const updated = await prisma.moderationAppeal.update({
    where: { id: appeal.id },
    data: {
      status: next,
      finalDecisionNote: note || appeal.finalDecisionNote,
      reviewedByUserId: opts.actorUserId,
      reviewedAt: now,
    },
  });

  /** @type {object | null} */
  let remediation = null;
  if (next === "OVERTURNED" && opts.applyRemediation === true && appeal.decision) {
    remediation = await applyAppealRemediation(prisma, {
      decision: appeal.decision,
      actorUserId: opts.actorUserId,
    });
  }

  // Historique préservé : nouvelle décision liée, sans effacer l’ancienne.
  const decision = await createModerationDecision(prisma, {
    authority: "PLATFORM",
    actorUserId: opts.actorUserId,
    targetType: "APPEAL",
    targetId: appeal.id,
    eventId: appeal.decision?.eventId,
    commentId: appeal.decision?.commentId,
    subjectUserId: appeal.appellantUserId,
    nature: `APPEAL_${next}`,
    reason: note || `Recours ${next}`,
    meta: {
      previousDecisionId: appeal.decisionId,
      previousDecisionReference: appeal.decision?.reference,
      autoRestore: false,
      applyRemediation: Boolean(opts.applyRemediation),
      remediation,
    },
  });

  if (appeal.decision?.eventId) {
    await writeModerationLog(prisma, {
      eventId: appeal.decision.eventId,
      commentId: appeal.decision.commentId,
      actorUserId: opts.actorUserId,
      action: PLATFORM_MOD_ACTIONS.APPEAL_DECIDE,
      reason: note || next,
      meta: {
        appealId: appeal.id,
        status: next,
        autoRestore: false,
        applyRemediation: Boolean(opts.applyRemediation),
      },
    });
  }

  let communication = null;
  if (opts.notify !== false && decision.ok) {
    communication = await communicateDecision(prisma, {
      decisionId: decision.decision.id,
      templateKey: `appeal_${next.toLowerCase()}`,
      recipientUserId: appeal.appellantUserId,
    });
  }

  return {
    ok: true,
    appeal: mapAppealJson(updated),
    decision: decision.ok ? decision.decision : null,
    communication,
    remediation,
    note: opts.applyRemediation
      ? "Infirmation enregistrée ; remediation explicite tentée si autorisée."
      : "Aucune restauration automatique de commentaire ni levée automatique de suspension.",
  };
}

/**
 * Exécution explicite d’une infirmation (jamais implicite).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ decision: any; actorUserId: string }} opts
 */
async function applyAppealRemediation(prisma, opts) {
  const d = opts.decision;
  const nature = String(d.nature || "");
  /** @type {Record<string, unknown>} */
  const out = { nature, applied: [] };

  if (nature === "SUSPEND_CONTRIBUTIONS" && d.subjectUserId) {
    const r = await setPlatformContributionsSuspended(prisma, {
      userId: d.subjectUserId,
      actorUserId: opts.actorUserId,
      suspend: false,
    });
    out.applied.push({ type: "UNSUSPEND", ok: r.ok });
  }

  if (
    (nature === "HIDE" || nature === "DELETE" || nature === "REJECT") &&
    d.commentId &&
    d.eventId
  ) {
    const r = await moderateCommentStatus(prisma, {
      commentId: d.commentId,
      eventId: d.eventId,
      actorUserId: opts.actorUserId,
      action: "RESTORE",
      reason: "Remediation explicite suite à recours infirmé",
      isPlatformAdmin: true,
    });
    out.applied.push({ type: "RESTORE_COMMENT", ok: r.ok, code: r.code || null });
  }

  if (nature === "ADMIN_RESTRICT_EXCHANGES" && d.eventId) {
    const r = await liftEventExchangesAdminRestriction(prisma, {
      eventId: d.eventId,
      actorUserId: opts.actorUserId,
      reason: "Remediation explicite suite à recours infirmé",
      notifyOrganizer: false,
    });
    out.applied.push({ type: "LIFT_ADMIN_RESTRICTION", ok: r.ok });
  }

  if (nature === "EVENT_COMMENT_BLOCK" && d.eventId && d.subjectUserId) {
    const {
      unblockUserOnEvent,
    } = require("./eventComments");
    const r = await unblockUserOnEvent(prisma, {
      eventId: d.eventId,
      userId: d.subjectUserId,
      actorUserId: opts.actorUserId,
    });
    out.applied.push({ type: "UNBLOCK_EVENT", ok: Boolean(r.ok !== false) });
  }

  return out;
}

/**
 * Décision organisateur (EE.4) → ModerationDecision + communication optionnelle.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   actorUserId: string;
 *   eventId: string;
 *   commentId?: string | null;
 *   subjectUserId?: string | null;
 *   nature: string;
 *   reason?: string | null;
 *   targetType?: string;
 *   targetId?: string;
 *   notify?: boolean;
 * }} opts
 */
async function recordOrganizerRestrictiveDecision(prisma, opts) {
  const reason =
    String(opts.reason || "").trim() ||
    `Décision de modération organisateur (${opts.nature})`;
  const decision = await createModerationDecision(prisma, {
    authority: "ORGANIZER",
    actorUserId: opts.actorUserId,
    targetType: opts.targetType || "COMMENT",
    targetId: opts.targetId || opts.commentId || opts.eventId,
    eventId: opts.eventId,
    commentId: opts.commentId || null,
    subjectUserId: opts.subjectUserId || null,
    nature: opts.nature,
    reason,
    foundationNote:
      "Manquement aux règles de contribution et aux CGU, selon le motif indiqué.",
  });
  let communication = null;
  if (opts.notify !== false && decision.ok && opts.subjectUserId) {
    communication = await communicateDecision(prisma, {
      decisionId: decision.decision.id,
      templateKey: `orga_${String(opts.nature).toLowerCase()}`,
      recipientUserId: opts.subjectUserId,
    });
  }
  return { decision: decision.ok ? decision.decision : null, communication };
}

/**
 * Décisions concernant l’utilisateur connecté (pour dépôt de recours).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ userId: string }} opts
 */
async function listMyModerationDecisions(prisma, opts) {
  const rows = await prisma.moderationDecision.findMany({
    where: { subjectUserId: String(opts.userId || "") },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return { ok: true, decisions: rows.map(mapDecisionJson) };
}

/**
 * Simulation non destructive des échéances de conservation.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ now?: Date }} [opts]
 */
async function simulateRetentionPurge(prisma, opts = {}) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const rejectedBefore = new Date(
    now.getTime() - RETENTION_HYPOTHESES.rejectedCommentsDays * 86400000,
  );
  const logsBefore = new Date(
    now.getTime() -
      RETENTION_HYPOTHESES.treatedReportsAndLogsMonths * 30 * 86400000,
  );

  const [rejectedCount, reviewedReports, logsCount, illicitClosed] =
    await Promise.all([
      prisma.eventComment.count({
        where: { status: "REJECTED", updatedAt: { lt: rejectedBefore } },
      }),
      prisma.eventCommentReport.count({
        where: {
          status: { in: ["REVIEWED", "DISMISSED"] },
          reviewedAt: { lt: logsBefore },
        },
      }),
      prisma.eventCommentModerationLog.count({
        where: { createdAt: { lt: logsBefore } },
      }),
      prisma.eventIllicitContentReport.count({
        where: {
          status: "CLOSED",
          closedAt: { lt: logsBefore },
        },
      }),
    ]);

  return {
    ok: true,
    destructive: false,
    automaticPurgeEnabled: false,
    hypotheses: RETENTION_HYPOTHESES,
    asOf: now.toISOString(),
    candidates: {
      rejectedComments: rejectedCount,
      treatedOrdinaryReports: reviewedReports,
      moderationLogs: logsCount,
      closedIllicitReports: illicitClosed,
    },
    note:
      "Simulation uniquement. Aucune suppression effectuée. Activation future soumise à validation des durées.",
  };
}

/** Phrase obligatoire pour toute exécution destructive (placeholders). */
const EXCHANGES_DELETION_CONFIRM_PHRASE = "appliquer placeholders echanges";

/**
 * Prépare / exécute le traitement échanges d’une suppression de compte (manuel).
 * dryRun=true par défaut — aucune écriture.
 * Exécution destructive : requireAdmin + confirmPhrase exacte + dryRun:false.
 * Ne supprime pas le compte ; ne touche pas aux votes ; préserve réponses tiers.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   userId: string;
 *   dryRun?: boolean;
 *   actorUserId?: string;
 *   confirmPhrase?: string;
 * }} opts
 */
async function prepareAccountExchangesDeletion(prisma, opts) {
  const userId = String(opts.userId || "").trim();
  const dryRun = opts.dryRun !== false;
  if (!userId) {
    return { ok: false, status: 400, code: "BAD_REQUEST", error: "userId requis." };
  }

  const comments = await prisma.eventComment.findMany({
    where: { authorUserId: userId },
    select: {
      id: true,
      eventId: true,
      status: true,
      parentId: true,
      body: true,
      deletedBy: true,
    },
  });

  const plan = {
    commentsToPlaceholder: comments.filter((c) => c.status !== "DELETED").length,
    alreadyDeleted: comments.filter((c) => c.status === "DELETED").length,
    preserveThirdPartyReplies: true,
    clearPublicIdentity: true,
    dryRun,
    integratedWithAccountDeletionRequest: true,
    triggeredByUserDeletionRequestAlone: false,
  };

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      plan,
      confirmPhraseRequired: EXCHANGES_DELETION_CONFIRM_PHRASE,
      note:
        "Aucune écriture. Le traitement réel reste manuel / administratif — pas de suppression auto de compte. Une simple demande utilisateur ne déclenche pas cette opération.",
    };
  }

  const phrase = String(opts.confirmPhrase || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  const expected = EXCHANGES_DELETION_CONFIRM_PHRASE.normalize("NFD").replace(
    /\p{M}/gu,
    "",
  );
  if (phrase !== expected) {
    return {
      ok: false,
      status: 400,
      code: "CONFIRM_REQUIRED",
      error: `Exécution refusée. Saisissez exactement : « ${EXCHANGES_DELETION_CONFIRM_PHRASE} ».`,
    };
  }

  // Traitement manuel explicite : placeholders, sans toucher aux réponses tiers.
  const now = new Date();
  for (const c of comments) {
    if (c.status === "DELETED" && c.deletedBy === "AUTHOR") continue;
    await prisma.eventComment.update({
      where: { id: c.id },
      data: {
        body: "",
        status: "DELETED",
        deletedAt: now,
        deletedBy: "ADMIN",
        pinnedAt: null,
      },
    });
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      publicDisplayName: null,
      publicDisplayNameUpdatedAt: now,
    },
  });

  return {
    ok: true,
    dryRun: false,
    plan: { ...plan, dryRun: false },
    processedComments: comments.length,
    note: "Placeholders appliqués ; réponses de tiers préservées. Compte non supprimé automatiquement. Aucun rapprochement avec les votes.",
  };
}

/**
 * Données échanges pour export RGPD (complément Lot 6.2 / EE.1).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} userId
 */
async function collectExchangesPersonalData(prisma, userId) {
  const [reportsFiled, decisions, appeals, blocks] = await Promise.all([
    prisma.eventCommentReport.findMany({
      where: { reporterUserId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        commentId: true,
        reason: true,
        status: true,
        createdAt: true,
        reviewedAt: true,
      },
    }),
    prisma.moderationDecision.findMany({
      where: { subjectUserId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        reference: true,
        nature: true,
        reason: true,
        authority: true,
        scope: true,
        createdAt: true,
      },
    }),
    prisma.moderationAppeal.findMany({
      where: { appellantUserId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        reference: true,
        decisionId: true,
        motive: true,
        status: true,
        finalDecisionNote: true,
        createdAt: true,
        reviewedAt: true,
      },
    }),
    prisma.eventCommentBlock.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        eventId: true,
        reason: true,
        createdAt: true,
        liftedAt: true,
      },
    }),
  ]);

  return {
    signalementsEffectues: reportsFiled.map((r) => ({
      id: r.id,
      commentId: r.commentId,
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    })),
    decisionsMeConcernant: decisions.map((d) => ({
      id: d.id,
      reference: d.reference,
      nature: d.nature,
      reason: d.reason,
      authority: d.authority,
      scope: d.scope,
      createdAt: d.createdAt.toISOString(),
    })),
    recours: appeals.map((a) => ({
      id: a.id,
      reference: a.reference,
      decisionId: a.decisionId,
      motive: a.motive,
      status: a.status,
      finalDecisionNote: a.finalDecisionNote,
      createdAt: a.createdAt.toISOString(),
      reviewedAt: a.reviewedAt ? a.reviewedAt.toISOString() : null,
    })),
    blocagesEvenement: blocks.map((b) => ({
      id: b.id,
      eventId: b.eventId,
      reason: b.reason,
      createdAt: b.createdAt.toISOString(),
      liftedAt: b.liftedAt ? b.liftedAt.toISOString() : null,
    })),
  };
}

module.exports = {
  RETENTION_HYPOTHESES,
  ADMIN_RESTRICTION_SCOPES,
  ILLICIT_STATUSES,
  APPEAL_STATUSES,
  PLATFORM_MOD_ACTIONS,
  ILLICIT_EXPLANATION_MAX,
  ILLICIT_REASON_MIN,
  makeReference,
  sha256Hex,
  emailHint,
  isAdminExchangesRestrictionActive,
  mapAdminRestrictionPublic,
  mapModerationAdminAvailability,
  getPlatformModerationCounters,
  listPlatformComments,
  listPlatformOrdinaryReports,
  createModerationDecision,
  mapDecisionJson,
  platformModerateComment,
  platformSetContributionsSuspended,
  listSuspendedContributionUsers,
  setEventExchangesAdminRestriction,
  liftEventExchangesAdminRestriction,
  submitIllicitContentReport,
  listIllicitContentReports,
  getIllicitContentReport,
  updateIllicitContentReport,
  communicateDecision,
  fileModerationAppeal,
  listModerationAppeals,
  reviewModerationAppeal,
  applyAppealRemediation,
  recordOrganizerRestrictiveDecision,
  listMyModerationDecisions,
  mapAppealJson,
  simulateRetentionPurge,
  prepareAccountExchangesDeletion,
  EXCHANGES_DELETION_CONFIRM_PHRASE,
  collectExchangesPersonalData,
};
