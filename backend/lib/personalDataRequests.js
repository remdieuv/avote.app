/**
 * JUR.4.2 — file administrative des demandes d’exercice des droits.
 * Délai légal : 1 mois calendaire à compter de la réception.
 * Aucune autre durée n’est inventée.
 */

const REQUEST_STATUS = Object.freeze({
  TO_PROCESS: "TO_PROCESS",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  REFUSED: "REFUSED",
  /** Anciens statuts encore lisibles. */
  PENDING: "PENDING",
  CANCELLED: "CANCELLED",
  PROCESSED: "PROCESSED",
});

const OPEN_STATUSES = Object.freeze(["PENDING", "TO_PROCESS", "IN_PROGRESS"]);

const REQUEST_KIND = Object.freeze({
  ACCOUNT_DELETION: "ACCOUNT_DELETION",
  ACCESS: "ACCESS",
  RECTIFICATION: "RECTIFICATION",
  OPPOSITION: "OPPOSITION",
  RESTRICTION: "RESTRICTION",
  PORTABILITY: "PORTABILITY",
  OTHER: "OTHER",
});

const STATUS_LABELS = Object.freeze({
  PENDING: "À traiter",
  TO_PROCESS: "À traiter",
  IN_PROGRESS: "En cours",
  COMPLETED: "Traitée",
  PROCESSED: "Traitée",
  REFUSED: "Refusée",
  CANCELLED: "Annulée",
});

const KIND_LABELS = Object.freeze({
  ACCOUNT_DELETION: "Suppression du compte",
  ACCESS: "Accès",
  RECTIFICATION: "Rectification",
  OPPOSITION: "Opposition",
  RESTRICTION: "Limitation",
  PORTABILITY: "Portabilité",
  OTHER: "Autre",
});

const PAGE_SIZES = new Set([25, 50, 100]);

/**
 * Ajoute un mois calendaire (UTC). Le 31 janvier → 28/29 février.
 * @param {Date} receivedAt
 */
function addCalendarMonth(receivedAt) {
  const src = receivedAt instanceof Date ? receivedAt : new Date(receivedAt);
  const year = src.getUTCFullYear();
  const month = src.getUTCMonth();
  const day = src.getUTCDate();
  const hours = src.getUTCHours();
  const minutes = src.getUTCMinutes();
  const seconds = src.getUTCSeconds();
  const ms = src.getUTCMilliseconds();
  const targetMonth = month + 1;
  const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, targetMonth, Math.min(day, lastDay), hours, minutes, seconds, ms));
}

/**
 * @param {unknown} status
 */
function normalizeStatus(status) {
  const raw = String(status || "").trim().toUpperCase();
  if (raw === "PENDING") return REQUEST_STATUS.TO_PROCESS;
  if (raw === "PROCESSED") return REQUEST_STATUS.COMPLETED;
  if (
    raw === REQUEST_STATUS.TO_PROCESS ||
    raw === REQUEST_STATUS.IN_PROGRESS ||
    raw === REQUEST_STATUS.COMPLETED ||
    raw === REQUEST_STATUS.REFUSED ||
    raw === REQUEST_STATUS.CANCELLED
  ) {
    return raw;
  }
  return null;
}

/**
 * @param {unknown} kind
 */
function normalizeKind(kind) {
  const raw = String(kind || "").trim().toUpperCase();
  return REQUEST_KIND[raw] || null;
}

function clip(value, max) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function parsePage(query) {
  const src = query && typeof query === "object" ? query : {};
  const pageRaw = Number(src.page);
  const sizeRaw = Number(src.pageSize);
  const page = Number.isFinite(pageRaw) ? Math.max(1, Math.floor(pageRaw)) : 1;
  const pageSize = PAGE_SIZES.has(sizeRaw) ? sizeRaw : 25;
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function effectiveDueAt(row) {
  return row.extendedDueAt || row.dueAt || null;
}

function appendAction(existing, entry) {
  const list = Array.isArray(existing) ? existing.slice() : [];
  list.push({
    at: new Date().toISOString(),
    ...entry,
  });
  return list.slice(-80);
}

function mapRequest(row) {
  if (!row) return null;
  const status = normalizeStatus(row.status) || row.status;
  const due = effectiveDueAt(row);
  return {
    id: row.id,
    userId: row.userId || null,
    status,
    statusLabel: STATUS_LABELS[row.status] || STATUS_LABELS[status] || status,
    requestKind: row.requestKind || REQUEST_KIND.ACCOUNT_DELETION,
    requestKindLabel: KIND_LABELS[row.requestKind] || row.requestKind,
    requesterEmail: row.requesterEmail || row.user?.email || null,
    requesterName:
      row.requesterName ||
      [row.user?.firstName, row.user?.lastName].filter(Boolean).join(" ").trim() ||
      row.user?.publicDisplayName ||
      null,
    receivedAt: (row.receivedAt || row.createdAt)?.toISOString?.() || row.receivedAt || row.createdAt,
    dueAt: row.dueAt ? row.dueAt.toISOString() : null,
    extendedDueAt: row.extendedDueAt ? row.extendedDueAt.toISOString() : null,
    effectiveDueAt: due ? due.toISOString() : null,
    extensionReason: row.extensionReason || null,
    note: row.note || null,
    internalNote: row.internalNote || null,
    refusalReason: row.refusalReason || null,
    identityVerifiedAt: row.identityVerifiedAt ? row.identityVerifiedAt.toISOString() : null,
    actionLog: Array.isArray(row.actionLog) ? row.actionLog : [],
    createdAt: row.createdAt?.toISOString?.() || row.createdAt,
    updatedAt: row.updatedAt?.toISOString?.() || row.updatedAt,
    processedAt: row.processedAt ? row.processedAt.toISOString() : null,
    overdue: Boolean(due && OPEN_STATUSES.includes(row.status) && due.getTime() < Date.now()),
  };
}

const requestInclude = {
  user: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      publicDisplayName: true,
      accountDeletedAt: true,
    },
  },
};

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {Record<string, unknown>} query
 */
async function listPersonalDataRequests(prisma, query) {
  const parsed = parsePage(query);
  const src = query && typeof query === "object" ? query : {};
  /** @type {Record<string, unknown>} */
  const where = {};
  const status = normalizeStatus(src.status);
  if (status) {
    if (status === REQUEST_STATUS.TO_PROCESS) {
      where.status = { in: ["TO_PROCESS", "PENDING"] };
    } else if (status === REQUEST_STATUS.COMPLETED) {
      where.status = { in: ["COMPLETED", "PROCESSED"] };
    } else {
      where.status = status;
    }
  }
  const kind = normalizeKind(src.requestKind);
  if (kind) where.requestKind = kind;
  const q = clip(src.q, 80);
  if (q) {
    where.OR = [
      { requesterEmail: { contains: q, mode: "insensitive" } },
      { requesterName: { contains: q, mode: "insensitive" } },
      { user: { email: { contains: q, mode: "insensitive" } } },
    ];
  }
  const [total, rows] = await Promise.all([
    prisma.accountDeletionRequest.count({ where }),
    prisma.accountDeletionRequest.findMany({
      where,
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      skip: parsed.skip,
      take: parsed.pageSize,
      include: requestInclude,
    }),
  ]);
  return {
    page: parsed.page,
    pageSize: parsed.pageSize,
    total,
    requests: rows.map(mapRequest),
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} id
 */
async function getPersonalDataRequest(prisma, id) {
  const row = await prisma.accountDeletionRequest.findUnique({
    where: { id: String(id || "") },
    include: requestInclude,
  });
  return mapRequest(row);
}

/**
 * Création manuelle admin (e-mail, autre droit, etc.).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   actorUserId: string;
 *   requestKind: string;
 *   requesterEmail?: string;
 *   requesterName?: string;
 *   userId?: string;
 *   receivedAt?: string;
 *   note?: string;
 *   reason: string;
 * }} input
 */
async function createManualPersonalDataRequest(prisma, input) {
  const kind = normalizeKind(input.requestKind) || REQUEST_KIND.OTHER;
  const email = clip(input.requesterEmail, 320).toLowerCase();
  const name = clip(input.requesterName, 160) || null;
  const note = clip(input.note, 1000) || null;
  let userId = clip(input.userId, 80) || null;
  if (!email && !userId) {
    const err = new Error("Indiquez l’e-mail du demandeur ou un compte rattaché.");
    err.status = 400;
    err.code = "REQUESTER_REQUIRED";
    throw err;
  }
  if (userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, firstName: true, lastName: true },
    });
    if (!user) {
      const err = new Error("Compte rattaché introuvable.");
      err.status = 404;
      err.code = "NOT_FOUND";
      throw err;
    }
  } else if (email) {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (user) userId = user.id;
  }
  const receivedAt = input.receivedAt ? new Date(input.receivedAt) : new Date();
  if (Number.isNaN(receivedAt.getTime())) {
    const err = new Error("Date de réception invalide.");
    err.status = 400;
    err.code = "INVALID_RECEIVED_AT";
    throw err;
  }
  const dueAt = addCalendarMonth(receivedAt);
  const row = await prisma.accountDeletionRequest.create({
    data: {
      userId,
      status: REQUEST_STATUS.TO_PROCESS,
      requestKind: kind,
      requesterEmail: email || null,
      requesterName: name,
      receivedAt,
      dueAt,
      note,
      actionLog: appendAction([], {
        actorUserId: input.actorUserId,
        action: "CREATED_MANUAL",
        reason: input.reason,
      }),
    },
    include: requestInclude,
  });
  return mapRequest(row);
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   id: string;
 *   actorUserId: string;
 *   reason: string;
 *   status?: string;
 *   internalNote?: string;
 *   refusalReason?: string;
 *   extendDueAt?: string;
 *   extensionReason?: string;
 *   identityVerified?: boolean;
 * }} input
 */
async function updatePersonalDataRequest(prisma, input) {
  const id = String(input.id || "");
  const current = await prisma.accountDeletionRequest.findUnique({ where: { id } });
  if (!current) {
    const err = new Error("Demande introuvable.");
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }
  /** @type {Record<string, unknown>} */
  const data = {};
  const actions = [];

  if (typeof input.internalNote === "string") {
    data.internalNote = clip(input.internalNote, 2000) || null;
    actions.push({ action: "INTERNAL_NOTE", reason: input.reason });
  }

  if (input.identityVerified === true && !current.identityVerifiedAt) {
    data.identityVerifiedAt = new Date();
    actions.push({ action: "IDENTITY_VERIFIED", reason: input.reason });
  }

  if (input.extendDueAt) {
    const nextDue = new Date(input.extendDueAt);
    if (Number.isNaN(nextDue.getTime())) {
      const err = new Error("Date de prolongation invalide.");
      err.status = 400;
      err.code = "INVALID_EXTENSION";
      throw err;
    }
    const extensionReason = clip(input.extensionReason, 500);
    if (extensionReason.length < 3) {
      const err = new Error("Motif de prolongation obligatoire.");
      err.status = 400;
      err.code = "EXTENSION_REASON_REQUIRED";
      throw err;
    }
    const baseline = current.extendedDueAt || current.dueAt || current.receivedAt || current.createdAt;
    if (baseline && nextDue.getTime() <= new Date(baseline).getTime()) {
      const err = new Error("La prolongation doit être postérieure à l’échéance actuelle.");
      err.status = 400;
      err.code = "EXTENSION_NOT_LATER";
      throw err;
    }
    data.extendedDueAt = nextDue;
    data.extensionReason = extensionReason;
    actions.push({ action: "EXTENDED", reason: extensionReason });
  }

  if (input.status) {
    const next = normalizeStatus(input.status);
    if (!next || next === REQUEST_STATUS.CANCELLED) {
      const err = new Error("Statut invalide.");
      err.status = 400;
      err.code = "INVALID_STATUS";
      throw err;
    }
    if (next === REQUEST_STATUS.REFUSED) {
      const refusalReason = clip(input.refusalReason, 1000);
      if (refusalReason.length < 3) {
        const err = new Error("Justification de refus obligatoire.");
        err.status = 400;
        err.code = "REFUSAL_REASON_REQUIRED";
        throw err;
      }
      data.refusalReason = refusalReason;
      data.processedAt = new Date();
    }
    if (next === REQUEST_STATUS.COMPLETED) {
      data.processedAt = new Date();
    }
    data.status = next;
    actions.push({ action: "STATUS", from: current.status, to: next, reason: input.reason });
  }

  if (!Object.keys(data).length) {
    const err = new Error("Aucune modification.");
    err.status = 400;
    err.code = "EMPTY_PATCH";
    throw err;
  }

  let log = current.actionLog;
  for (const entry of actions) {
    log = appendAction(log, { actorUserId: input.actorUserId, ...entry });
  }
  data.actionLog = log;

  const row = await prisma.accountDeletionRequest.update({
    where: { id },
    data,
    include: requestInclude,
  });
  return mapRequest(row);
}

module.exports = {
  REQUEST_STATUS,
  OPEN_STATUSES,
  REQUEST_KIND,
  STATUS_LABELS,
  KIND_LABELS,
  addCalendarMonth,
  normalizeStatus,
  normalizeKind,
  effectiveDueAt,
  mapRequest,
  listPersonalDataRequests,
  getPersonalDataRequest,
  createManualPersonalDataRequest,
  updatePersonalDataRequest,
};
