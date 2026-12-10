/**
 * Lot 1 Contacts — helpers partagés GET /me/leads + /events/:eventId/leads.
 * Pagination, filtres, KPI sur périmètre filtré, garde TEST export.
 */

const PAGE_SIZES = Object.freeze([25, 50, 100]);
const DEFAULT_PAGE_SIZE = 50;
const EXPORT_MAX = 5000;

/**
 * @param {unknown} raw
 * @returns {number|null}
 */
function parseQueryDateStart(raw) {
  if (!raw || typeof raw !== "string") return null;
  const t = raw.trim();
  if (!t) return null;
  const d = t.length === 10 ? new Date(`${t}T00:00:00.000Z`) : new Date(t);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * @param {unknown} raw
 * @returns {number|null}
 */
function parseQueryDateEnd(raw) {
  if (!raw || typeof raw !== "string") return null;
  const t = raw.trim();
  if (!t) return null;
  const d = t.length === 10 ? new Date(`${t}T23:59:59.999Z`) : new Date(t);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * @param {Record<string, unknown>} query
 */
function parseLeadsListQuery(query) {
  const q = query && typeof query === "object" ? query : {};
  const sourceFilterRaw =
    typeof q.source === "string" ? q.source.trim().toLowerCase() : "";
  const sourceFilter =
    sourceFilterRaw === "lead" || sourceFilterRaw === "contest"
      ? sourceFilterRaw
      : null;
  const consentRaw =
    typeof q.consent === "string" ? q.consent.trim().toLowerCase() : "";
  /** accepted | refused | not_collected (+ alias not_accepted → refused+absent côté where) */
  const consentFilter =
    consentRaw === "accepted" ||
    consentRaw === "refused" ||
    consentRaw === "not_collected" ||
    consentRaw === "not_accepted" ||
    consentRaw === "unknown"
      ? consentRaw
      : null;
  const qRaw = typeof q.q === "string" ? q.q.trim() : "";
  const questionId =
    typeof q.questionId === "string" && q.questionId.trim()
      ? q.questionId.trim()
      : null;
  const eventIdFilter =
    typeof q.eventId === "string" && q.eventId.trim()
      ? q.eventId.trim()
      : null;
  const fromDate = parseQueryDateStart(typeof q.from === "string" ? q.from : "");
  const toDate = parseQueryDateEnd(typeof q.to === "string" ? q.to : "");
  const exportMode =
    q.export === "1" ||
    q.export === "true" ||
    q.forExport === "1" ||
    q.forExport === "true";
  /** Charge jusqu’à EXPORT_MAX sans garde export TEST (consultation / soft-lock). */
  const allMode =
    !exportMode && (q.all === "1" || q.all === "true");

  const pageRaw = Number(q.page ?? 1);
  const page = Math.max(1, Number.isFinite(pageRaw) ? Math.floor(pageRaw) : 1);
  const limitRaw = Number(q.limit ?? DEFAULT_PAGE_SIZE);
  let limit = Number.isFinite(limitRaw) ? Math.floor(limitRaw) : DEFAULT_PAGE_SIZE;
  if (!PAGE_SIZES.includes(limit)) {
    limit = DEFAULT_PAGE_SIZE;
  }
  if (allMode || exportMode) {
    limit = EXPORT_MAX;
  }

  return {
    sourceFilter,
    consentFilter,
    qRaw,
    questionId,
    eventIdFilter,
    fromDate,
    toDate,
    exportMode,
    allMode,
    page,
    limit,
  };
}

/**
 * Filtre JSON : consentement marketing accepté explicitement.
 * @returns {import("@prisma/client").Prisma.LeadCaptureWhereInput}
 */
function marketingAcceptedWhere() {
  return {
    consents: {
      path: ["marketing", "accepted"],
      equals: true,
    },
  };
}

/**
 * @param {{
 *   eventId?: string | null;
 *   userId?: string | null;
 *   eventIdFilter?: string | null;
 *   excludeTestEvents?: boolean;
 *   onlyTestEvents?: boolean;
 *   sourceFilter?: "lead"|"contest"|null;
 *   consentFilter?: "accepted"|"not_accepted"|"unknown"|null;
 *   qRaw?: string;
 *   questionId?: string | null;
 *   fromDate?: Date | null;
 *   toDate?: Date | null;
 * }} opts
 * @returns {import("@prisma/client").Prisma.LeadCaptureWhereInput}
 */
function buildLeadsWhere(opts = {}) {
  /** @type {import("@prisma/client").Prisma.LeadCaptureWhereInput} */
  const where = {};

  if (opts.eventId) {
    where.eventId = opts.eventId;
  } else if (opts.userId) {
    /** @type {Record<string, unknown>} */
    const eventClause = { userId: opts.userId };
    if (opts.excludeTestEvents) eventClause.isLiveConsumed = true;
    if (opts.onlyTestEvents) eventClause.isLiveConsumed = false;
    if (opts.eventIdFilter) eventClause.id = opts.eventIdFilter;
    where.event = eventClause;
  }

  /** @type {import("@prisma/client").Prisma.LeadCaptureWhereInput[]} */
  const andParts = [];

  if (opts.qRaw) {
    andParts.push({
      OR: [
        { firstName: { contains: opts.qRaw, mode: "insensitive" } },
        { lastName: { contains: opts.qRaw, mode: "insensitive" } },
        { phone: { contains: opts.qRaw, mode: "insensitive" } },
        { email: { contains: opts.qRaw, mode: "insensitive" } },
        { poll: { question: { contains: opts.qRaw, mode: "insensitive" } } },
      ],
    });
  }

  if (opts.fromDate || opts.toDate) {
    andParts.push({
      createdAt: {
        ...(opts.fromDate ? { gte: opts.fromDate } : {}),
        ...(opts.toDate ? { lte: opts.toDate } : {}),
      },
    });
  }

  if (opts.sourceFilter === "lead") {
    andParts.push({ poll: { NOT: { type: "CONTEST_ENTRY" } } });
  } else if (opts.sourceFilter === "contest") {
    andParts.push({ poll: { type: "CONTEST_ENTRY" } });
  }

  if (opts.questionId) {
    andParts.push({ pollId: opts.questionId });
  }

  if (opts.consentFilter === "accepted") {
    andParts.push(marketingAcceptedWhere());
  } else if (opts.consentFilter === "refused") {
    andParts.push({
      consents: { path: ["marketing", "accepted"], equals: false },
    });
  } else if (
    opts.consentFilter === "not_collected" ||
    opts.consentFilter === "unknown"
  ) {
    // Pas de preuve marketing (null ou objet sans acceptation true/false exploitable).
    andParts.push({
      NOT: {
        OR: [
          marketingAcceptedWhere(),
          { consents: { path: ["marketing", "accepted"], equals: false } },
        ],
      },
    });
  } else if (opts.consentFilter === "not_accepted") {
    // Alias historique : tout sauf accord explicite.
    andParts.push({ NOT: marketingAcceptedWhere() });
  }

  if (andParts.length) {
    where.AND = andParts;
  }

  return where;
}

/**
 * Where « périmètre » sans filtres organisateur (hors TEST pour global).
 * @param {{
 *   eventId?: string | null;
 *   userId?: string | null;
 *   excludeTestEvents?: boolean;
 * }} opts
 */
function buildLeadsScopeWhere(opts = {}) {
  return buildLeadsWhere({
    eventId: opts.eventId || null,
    userId: opts.userId || null,
    excludeTestEvents: Boolean(opts.excludeTestEvents),
  });
}

/**
 * KPI sur le where filtré (pas la page).
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {import("@prisma/client").Prisma.LeadCaptureWhereInput} where
 * @param {"global"|"event"} scope
 */
async function computeLeadsKpis(prisma, where, scope) {
  const emailWhere = {
    AND: [
      where,
      { email: { not: null } },
      { NOT: { email: "" } },
    ],
  };
  const phoneWhere = {
    AND: [
      where,
      { phone: { not: null } },
      { NOT: { phone: "" } },
    ],
  };
  const marketingWhere = {
    AND: [where, marketingAcceptedWhere()],
  };

  const [collected, withEmail, withPhone, marketingAccepted, eventGroups] =
    await Promise.all([
      prisma.leadCapture.count({ where }),
      prisma.leadCapture.count({ where: emailWhere }),
      prisma.leadCapture.count({ where: phoneWhere }),
      prisma.leadCapture.count({ where: marketingWhere }),
      scope === "global"
        ? prisma.leadCapture.groupBy({
            by: ["eventId"],
            where,
            _count: { _all: true },
          })
        : Promise.resolve([]),
    ]);

  const pct = (n, d) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);

  /** @type {Record<string, number>} */
  const kpis = {
    collected,
    withEmail,
    withEmailPct: pct(withEmail, collected),
    withPhone,
    withPhonePct: pct(withPhone, collected),
  };

  if (scope === "global") {
    kpis.eventsTouched = Array.isArray(eventGroups) ? eventGroups.length : 0;
  } else {
    kpis.marketingAccepted = marketingAccepted;
    kpis.marketingAcceptedPct = pct(marketingAccepted, collected);
  }

  return kpis;
}

/**
 * @param {object} x — leadCapture + poll (+ event?)
 * @param {(poll: object) => object|null} resolvePollFormDefinition
 * @param {(def: object|null, answers: unknown) => unknown[]} resolveAnswersForDisplay
 * @param {{ includeEvent?: boolean; eventTitle?: string }} [opts]
 */
function mapLeadRow(x, resolvePollFormDefinition, resolveAnswersForDisplay, opts = {}) {
  const formDefinition = resolvePollFormDefinition(x.poll);
  const answers = x.answers ?? null;
  /** @type {Record<string, unknown>} */
  const row = {
    id: x.id,
    pollId: x.pollId,
    pollOrder: x.poll?.order ?? null,
    pollQuestion: x.poll?.question ?? "",
    pollType: x.poll?.type ?? null,
    firstName: x.firstName,
    lastName: x.lastName ?? null,
    phone: x.phone,
    email: x.email,
    answers,
    answersDisplay: resolveAnswersForDisplay(formDefinition, answers),
    formDefinition,
    formTemplateKey: x.poll?.formTemplateKey ?? formDefinition?.templateKey ?? null,
    schemaVersion: x.schemaVersion ?? null,
    consents: x.consents ?? null,
    marketingConsentAccepted:
      x.consents &&
      typeof x.consents === "object" &&
      /** @type {{ marketing?: { accepted?: boolean } }} */ (x.consents).marketing
        ?.accepted === true,
    marketingConsentStatus: (() => {
      const c = x.consents;
      if (!c || typeof c !== "object") return "not_collected";
      const m = /** @type {{ marketing?: { accepted?: boolean } }} */ (c).marketing;
      if (!m || typeof m !== "object") return "not_collected";
      if (m.accepted === true) return "accepted";
      if (m.accepted === false) return "refused";
      return "not_collected";
    })(),
    createdAt:
      x.createdAt instanceof Date
        ? x.createdAt.toISOString()
        : String(x.createdAt || ""),
  };
  if (opts.includeEvent) {
    row.eventId = x.eventId;
    row.eventTitle = x.event?.title ?? "";
  } else if (typeof opts.eventTitle === "string") {
    row.eventId = x.eventId;
    row.eventTitle = opts.eventTitle;
  }
  return row;
}

const LEAD_POLL_SELECT = {
  id: true,
  question: true,
  order: true,
  type: true,
  leadEnabled: true,
  formDefinition: true,
  formTemplateKey: true,
};

module.exports = {
  PAGE_SIZES,
  DEFAULT_PAGE_SIZE,
  EXPORT_MAX,
  parseQueryDateStart,
  parseQueryDateEnd,
  parseLeadsListQuery,
  marketingAcceptedWhere,
  buildLeadsWhere,
  buildLeadsScopeWhere,
  computeLeadsKpis,
  mapLeadRow,
  LEAD_POLL_SELECT,
};
