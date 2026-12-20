/**
 * V1C.3.01A — socle du journal administratif.
 * Append-only. Ne remplace pas les journaux de modération ni ActivationLedger.
 * N’enregistre jamais de secret, jeton, mot de passe, donnée bancaire ou choix de vote.
 */

const ACTION_MAX = 80;
const TARGET_TYPE_MAX = 40;
const TARGET_ID_MAX = 80;
const VALUE_MAX = 240;
const REASON_MAX = 240;
const TECH_REF_MAX = 80;
const ACTOR_MAX = 80;
const PAGE_SIZE_DEFAULT = 20;
const PAGE_SIZE_MAX = 50;

const RESULTS = new Set(["SUCCESS", "FAILURE"]);

const FORBIDDEN_KEY =
  /pass(word)?|secret|token|authorization|cookie|jwt|card|iban|cvv|pan|voterSession|optionId|choice/i;

/**
 * @param {unknown} value
 * @param {number} max
 */
function clip(value, max) {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.length > max ? text.slice(0, max) : text;
}

/**
 * @param {unknown} value
 */
function looksSensitive(value) {
  if (value == null) return false;
  const text = String(value);
  return /^(Bearer\s+|eyJ)/i.test(text);
}

/**
 * Normalise une entrée avant écriture. Refuse les clés sensibles.
 * @param {Record<string, unknown>} input
 */
function normalizeAdminJournalEntry(input) {
  const src = input && typeof input === "object" ? input : {};
  for (const key of Object.keys(src)) {
    if (FORBIDDEN_KEY.test(key)) {
      const err = new Error("ADMIN_JOURNAL_FORBIDDEN_FIELD");
      err.code = "ADMIN_JOURNAL_FORBIDDEN_FIELD";
      throw err;
    }
  }

  const actorUserId = clip(src.actorUserId, ACTOR_MAX);
  const action = clip(src.action, ACTION_MAX);
  const targetType = clip(src.targetType, TARGET_TYPE_MAX);
  const resultRaw = clip(src.result, 16);
  const result = resultRaw && RESULTS.has(resultRaw) ? resultRaw : null;

  if (!actorUserId || !action || !targetType || !result) {
    const err = new Error("ADMIN_JOURNAL_INVALID");
    err.code = "ADMIN_JOURNAL_INVALID";
    throw err;
  }

  const previousValue = clip(src.previousValue, VALUE_MAX);
  const newValue = clip(src.newValue, VALUE_MAX);
  const reason = clip(src.reason, REASON_MAX);
  const technicalRef = clip(src.technicalRef, TECH_REF_MAX);
  const targetId = clip(src.targetId, TARGET_ID_MAX);

  for (const value of [previousValue, newValue, reason, technicalRef]) {
    if (looksSensitive(value)) {
      const err = new Error("ADMIN_JOURNAL_FORBIDDEN_VALUE");
      err.code = "ADMIN_JOURNAL_FORBIDDEN_VALUE";
      throw err;
    }
  }

  return {
    actorUserId,
    action,
    targetType,
    targetId,
    previousValue,
    newValue,
    reason,
    result,
    technicalRef,
  };
}

/**
 * Écrit une entrée. Aucune API de modification ou de suppression.
 * @param {{ adminJournalEntry: { create: Function } }} db
 * @param {Record<string, unknown>} input
 */
async function recordAdminJournal(db, input) {
  const data = normalizeAdminJournalEntry(input);
  return db.adminJournalEntry.create({ data });
}

/**
 * @param {unknown} value
 */
function parseDate(value) {
  if (value == null || value === "") return null;
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

/**
 * @param {Record<string, unknown>} query
 */
function parseAdminJournalQuery(query) {
  const q = query && typeof query === "object" ? query : {};
  const pageRaw = Number(q.page);
  const sizeRaw = Number(q.pageSize);
  const page = Number.isFinite(pageRaw) ? Math.max(1, Math.floor(pageRaw)) : 1;
  const pageSize = Number.isFinite(sizeRaw)
    ? Math.min(PAGE_SIZE_MAX, Math.max(1, Math.floor(sizeRaw)))
    : PAGE_SIZE_DEFAULT;

  const search = clip(q.q, 80);
  const action = clip(q.action, ACTION_MAX);
  const resultRaw = clip(q.result, 16);
  const result = resultRaw && RESULTS.has(resultRaw) ? resultRaw : null;
  const targetType = clip(q.targetType, TARGET_TYPE_MAX);

  return {
    page,
    pageSize,
    search,
    action,
    result,
    targetType,
    from: parseDate(q.from),
    to: parseDate(q.to),
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {Record<string, unknown>} query
 */
async function listAdminJournal(prisma, query) {
  const parsed = parseAdminJournalQuery(query);
  /** @type {Record<string, unknown>} */
  const where = {};
  if (parsed.action) where.action = parsed.action;
  if (parsed.result) where.result = parsed.result;
  if (parsed.targetType) where.targetType = parsed.targetType;
  if (parsed.from || parsed.to) {
    where.createdAt = {};
    if (parsed.from) where.createdAt.gte = parsed.from;
    if (parsed.to) where.createdAt.lte = parsed.to;
  }
  if (parsed.search) {
    const matchedActors = await prisma.user.findMany({
      where: { email: { contains: parsed.search, mode: "insensitive" } },
      select: { id: true },
      take: 20,
    });
    where.OR = [
      { action: { contains: parsed.search, mode: "insensitive" } },
      { targetType: { contains: parsed.search, mode: "insensitive" } },
      { targetId: { contains: parsed.search, mode: "insensitive" } },
      { reason: { contains: parsed.search, mode: "insensitive" } },
      { actorUserId: { contains: parsed.search, mode: "insensitive" } },
      { technicalRef: { contains: parsed.search, mode: "insensitive" } },
    ];
    if (matchedActors.length) {
      where.OR.push({ actorUserId: { in: matchedActors.map((u) => u.id) } });
    }
  }

  const skip = (parsed.page - 1) * parsed.pageSize;
  const [total, rows] = await Promise.all([
    prisma.adminJournalEntry.count({ where }),
    prisma.adminJournalEntry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: parsed.pageSize,
    }),
  ]);

  const actorIds = [...new Set(rows.map((r) => r.actorUserId).filter(Boolean))];
  const actors = actorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, email: true },
      })
    : [];
  const emailById = new Map(actors.map((u) => [u.id, u.email]));

  return {
    page: parsed.page,
    pageSize: parsed.pageSize,
    total,
    entries: rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      actorUserId: row.actorUserId,
      actorEmail: emailById.get(row.actorUserId) || null,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      previousValue: row.previousValue,
      newValue: row.newValue,
      reason: row.reason,
      result: row.result,
      technicalRef: row.technicalRef,
    })),
  };
}

module.exports = {
  normalizeAdminJournalEntry,
  recordAdminJournal,
  parseAdminJournalQuery,
  listAdminJournal,
  ADMIN_JOURNAL_PAGE_SIZE_MAX: PAGE_SIZE_MAX,
};
