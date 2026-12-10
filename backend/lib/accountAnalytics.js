/**
 * Tableau de bord organisateur (compte) — Lot 1.
 * Calculs isolés, exclusion mode TEST, période sur activité (Europe/Paris).
 */

const ACCOUNT_ANALYTICS_TZ = "Europe/Paris";

const TYPE_LABELS_FR = Object.freeze({
  single: "Choix unique",
  multiple: "Choix multiples",
  quiz: "Quiz",
  lead: "Formulaire",
  contest: "Concours",
});

/**
 * @param {unknown} poll
 * @returns {"single"|"multiple"|"quiz"|"lead"|"contest"}
 */
function normalizeQuestionType(poll) {
  const t = String(poll?.type || "").toUpperCase();
  if (t === "CONTEST_ENTRY") return "contest";
  if (t === "QUIZ") return "quiz";
  if (Boolean(poll?.leadEnabled)) return "lead";
  if (t === "MULTIPLE_CHOICE") return "multiple";
  return "single";
}

/**
 * @param {string} type
 * @returns {string}
 */
function questionTypeLabelFr(type) {
  const key = String(type || "").toLowerCase();
  return TYPE_LABELS_FR[key] || (type ? String(type) : "Question");
}

/**
 * @param {Date} date
 * @returns {{ year:number, month:number, day:number, hour:number, minute:number, second:number }}
 */
function parisParts(date) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: ACCOUNT_ANALYTICS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = fmt.formatToParts(date);
  const get = (type) => {
    const p = parts.find((x) => x.type === type);
    return p ? Number(p.value) : 0;
  };
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/**
 * Instant UTC correspondant à une date/heure civile Europe/Paris.
 * @param {number} year
 * @param {number} month 1-12
 * @param {number} day
 * @param {number} [hour=0]
 * @param {number} [minute=0]
 * @param {number} [second=0]
 * @param {number} [ms=0]
 * @returns {Date}
 */
function parisLocalToUtc(year, month, day, hour = 0, minute = 0, second = 0, ms = 0) {
  let utc = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  for (let i = 0; i < 4; i += 1) {
    const p = parisParts(new Date(utc));
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
    const desired = Date.UTC(year, month - 1, day, hour, minute, second, 0);
    const delta = desired - asUtc;
    if (delta === 0) break;
    utc += delta;
  }
  return new Date(utc + ms);
}

/**
 * @param {string} ymd YYYY-MM-DD
 * @returns {Date|null}
 */
function parseParisDayStart(ymd) {
  if (!ymd || typeof ymd !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = parisLocalToUtc(year, month, day, 0, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * @param {string} ymd YYYY-MM-DD
 * @returns {Date|null}
 */
function parseParisDayEnd(ymd) {
  if (!ymd || typeof ymd !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Début du jour suivant (Paris) − 1 ms → fin inclusive fiable (évite dérive ms DST).
  const next = new Date(Date.UTC(year, month - 1, day));
  next.setUTCDate(next.getUTCDate() + 1);
  const nextStart = parisLocalToUtc(
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
    0,
    0,
    0,
    0,
  );
  if (Number.isNaN(nextStart.getTime())) return null;
  return new Date(nextStart.getTime() - 1);
}

/**
 * Accepte YYYY-MM-DD (Paris) ou ISO complet.
 * @param {string} raw
 * @param {"start"|"end"} bound
 * @returns {Date|null}
 */
function parseAccountAnalyticsBound(raw, bound) {
  if (!raw || typeof raw !== "string") return null;
  const t = raw.trim();
  if (!t) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
    return bound === "end" ? parseParisDayEnd(t) : parseParisDayStart(t);
  }
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * @param {Date} date
 * @returns {string} YYYY-MM (Europe/Paris)
 */
function parisMonthKey(date) {
  const p = parisParts(date);
  return `${p.year}-${String(p.month).padStart(2, "0")}`;
}

/**
 * @param {Date} [now]
 * @returns {{ from: Date, to: Date, fromYmd: string, toYmd: string }}
 */
function currentParisMonthRange(now = new Date()) {
  const p = parisParts(now);
  const fromYmd = `${p.year}-${String(p.month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
  const toYmd = `${p.year}-${String(p.month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return {
    from: parseParisDayStart(fromYmd),
    to: parseParisDayEnd(toYmd),
    fromYmd,
    toYmd,
  };
}

/**
 * @param {number} days
 * @param {Date} [now]
 */
function lastNDaysParisRange(days, now = new Date()) {
  const endParts = parisParts(now);
  const toYmd = `${endParts.year}-${String(endParts.month).padStart(2, "0")}-${String(endParts.day).padStart(2, "0")}`;
  const to = parseParisDayEnd(toYmd);
  const startUtc = new Date(to.getTime() - (Math.max(1, days) - 1) * 24 * 60 * 60 * 1000);
  const startParts = parisParts(startUtc);
  const fromYmd = `${startParts.year}-${String(startParts.month).padStart(2, "0")}-${String(startParts.day).padStart(2, "0")}`;
  return {
    from: parseParisDayStart(fromYmd),
    to,
    fromYmd,
    toYmd,
  };
}

/**
 * @param {Date} [now]
 */
function currentParisYearRange(now = new Date()) {
  const p = parisParts(now);
  const fromYmd = `${p.year}-01-01`;
  const toYmd = `${p.year}-12-31`;
  return {
    from: parseParisDayStart(fromYmd),
    to: parseParisDayEnd(toYmd),
    fromYmd,
    toYmd,
  };
}

/**
 * @param {string|null|undefined} preset
 * @param {string|null|undefined} fromRaw
 * @param {string|null|undefined} toRaw
 * @param {Date} [now]
 */
function resolveAccountAnalyticsRange(preset, fromRaw, toRaw, now = new Date()) {
  const p = String(preset || "").trim().toLowerCase();
  if (p === "7d") return { ...lastNDaysParisRange(7, now), preset: "7d" };
  if (p === "30d") return { ...lastNDaysParisRange(30, now), preset: "30d" };
  if (p === "month") return { ...currentParisMonthRange(now), preset: "month" };
  if (p === "year") return { ...currentParisYearRange(now), preset: "year" };

  const from = parseAccountAnalyticsBound(fromRaw || "", "start");
  const to = parseAccountAnalyticsBound(toRaw || "", "end");
  return {
    from,
    to,
    fromYmd: typeof fromRaw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fromRaw.trim()) ? fromRaw.trim() : null,
    toYmd: typeof toRaw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(toRaw.trim()) ? toRaw.trim() : null,
    preset: p === "all" || !p ? "all" : "custom",
  };
}

/**
 * Taux moyen de participation d'un événement = moyenne des taux par question,
 * chaque taux = participantsQuestion / participantsUniquesEvent * 100
 * (aligné Stats événement).
 *
 * @param {Array<{ participants: number }>} pollStats
 * @param {number} participantsUnique
 * @returns {number}
 */
function averageParticipationPct(pollStats, participantsUnique) {
  const polls = Array.isArray(pollStats) ? pollStats : [];
  if (polls.length === 0) return 0;
  const denom = Math.max(0, Number(participantsUnique) || 0);
  const sum = polls.reduce((acc, p) => {
    const part = Math.max(0, Number(p.participants) || 0);
    const rate = denom > 0 ? (part / denom) * 100 : 0;
    return acc + rate;
  }, 0);
  return Math.round((sum / polls.length) * 10) / 10;
}

/**
 * Taux de collecte = sessions distinctes avec collecte /
 * union des sessions ayant voté OU collecté (même période / event).
 * Numérateur ⊆ dénominateur. Pas de dédup e-mail/tél. Pas de plafond 100 %.
 *
 * @param {number} contactParticipants distinct sessions avec ≥1 collecte
 * @param {number} collectionScope |voteSessions ∪ leadSessions|
 * @returns {number}
 */
function contactCollectionPct(contactParticipants, collectionScope) {
  const c = Math.max(0, Number(contactParticipants) || 0);
  const scope = Math.max(0, Number(collectionScope) || 0);
  if (scope <= 0) return 0;
  return Math.round((c / scope) * 1000) / 10;
}

/**
 * Agrège le payload dashboard à partir de données déjà chargées (testable).
 *
 * @param {{
 *   events: Array<{
 *     id: string,
 *     title: string,
 *     createdAt: Date|string,
 *     polls: Array<{ id: string, type?: string, leadEnabled?: boolean }>,
 *   }>,
 *   votes: Array<{ pollId: string, voterSessionId: string, createdAt: Date|string }>,
 *   leads: Array<{ eventId: string, voterSessionId: string, createdAt: Date|string }>,
 *   eventOptions?: Array<{ id: string, title: string, createdAt: Date|string }>,
 * }} input
 */
function computeAccountAnalyticsPayload(input) {
  const events = Array.isArray(input?.events) ? input.events : [];
  const votes = Array.isArray(input?.votes) ? input.votes : [];
  const leads = Array.isArray(input?.leads) ? input.leads : [];

  /** @type {Map<string, string>} */
  const pollToEvent = new Map();
  /** @type {Map<string, string>} */
  const pollToType = new Map();
  for (const ev of events) {
    for (const p of ev.polls || []) {
      pollToEvent.set(p.id, ev.id);
      pollToType.set(p.id, normalizeQuestionType(p));
    }
  }

  /** @type {Map<string, number>} */
  const votesByEvent = new Map();
  /** @type {Map<string, Set<string>>} */
  const participantsByEvent = new Map();
  /** @type {Map<string, Map<string, Set<string>>>} */
  const participantsByEventPoll = new Map();
  /** @type {Map<string, { votes: number, participants: Set<string>, questions: Set<string> }>} */
  const byType = new Map();
  /** @type {Map<string, { participants: Set<string>, votes: number, contacts: number }>} */
  const monthly = new Map();

  for (const ev of events) {
    participantsByEvent.set(ev.id, new Set());
    participantsByEventPoll.set(ev.id, new Map());
    for (const p of ev.polls || []) {
      participantsByEventPoll.get(ev.id).set(p.id, new Set());
      const type = normalizeQuestionType(p);
      if (!byType.has(type)) {
        byType.set(type, { votes: 0, participants: new Set(), questions: new Set() });
      }
      byType.get(type).questions.add(p.id);
    }
  }

  for (const v of votes) {
    const eid = pollToEvent.get(v.pollId);
    if (!eid) continue;
    votesByEvent.set(eid, (votesByEvent.get(eid) || 0) + 1);
    participantsByEvent.get(eid)?.add(v.voterSessionId);
    participantsByEventPoll.get(eid)?.get(v.pollId)?.add(v.voterSessionId);

    const type = pollToType.get(v.pollId) || "single";
    const bucket = byType.get(type) || { votes: 0, participants: new Set(), questions: new Set() };
    bucket.votes += 1;
    bucket.participants.add(v.voterSessionId);
    byType.set(type, bucket);

    const month = parisMonthKey(new Date(v.createdAt));
    const m = monthly.get(month) || {
      participants: new Set(),
      votes: 0,
      contacts: 0,
    };
    m.votes += 1;
    m.participants.add(`${eid}:${v.voterSessionId}`);
    monthly.set(month, m);
  }

  /** @type {Map<string, number>} */
  const leadsByEvent = new Map();
  /** @type {Map<string, Set<string>>} */
  const contactParticipantsByEvent = new Map();
  for (const ev of events) contactParticipantsByEvent.set(ev.id, new Set());
  for (const lead of leads) {
    const eid = String(lead.eventId || "");
    if (!eid) continue;
    leadsByEvent.set(eid, (leadsByEvent.get(eid) || 0) + 1);
    const sid = String(lead.voterSessionId || "").trim();
    if (sid) contactParticipantsByEvent.get(eid)?.add(sid);
    const month = parisMonthKey(new Date(lead.createdAt));
    const m = monthly.get(month) || {
      participants: new Set(),
      votes: 0,
      contacts: 0,
    };
    m.contacts += 1;
    monthly.set(month, m);
  }

  const eventRows = events.map((ev) => {
    const voteSessions = participantsByEvent.get(ev.id) || new Set();
    const leadSessions = contactParticipantsByEvent.get(ev.id) || new Set();
    const participants = voteSessions.size;
    const voteCount = votesByEvent.get(ev.id) || 0;
    const contactsCount = leadsByEvent.get(ev.id) || 0;
    const contactParticipants = leadSessions.size;
    /** Union vote ∪ collecte — dénominateur du taux de collecte. */
    const collectionScope = new Set([...voteSessions, ...leadSessions]).size;
    const pollMap = participantsByEventPoll.get(ev.id) || new Map();
    const pollStats = (ev.polls || []).map((p) => ({
      id: p.id,
      participants: pollMap.get(p.id)?.size || 0,
    }));
    const participationPct = averageParticipationPct(pollStats, participants);
    const collectionPct = contactCollectionPct(contactParticipants, collectionScope);
    return {
      id: ev.id,
      title: ev.title,
      createdAt: ev.createdAt instanceof Date ? ev.createdAt.toISOString() : String(ev.createdAt),
      pollCount: (ev.polls || []).length,
      participants,
      voteCount,
      contactsCount,
      contactParticipants,
      collectionScope,
      participationPct,
      collectionPct,
    };
  });

  const totalEvents = eventRows.length;
  const totalVotes = eventRows.reduce((s, e) => s + e.voteCount, 0);
  const totalParticipants = eventRows.reduce((s, e) => s + e.participants, 0);
  const totalContacts = eventRows.reduce((s, e) => s + e.contactsCount, 0);
  const totalContactParticipants = eventRows.reduce(
    (s, e) => s + (e.contactParticipants || 0),
    0,
  );
  const totalCollectionScope = eventRows.reduce(
    (s, e) => s + (e.collectionScope || 0),
    0,
  );

  const eventsWithQuestions = eventRows.filter((e) => e.pollCount > 0);
  const avgParticipationPct =
    eventsWithQuestions.length > 0
      ? Math.round(
          (eventsWithQuestions.reduce((s, e) => s + e.participationPct, 0) /
            eventsWithQuestions.length) *
            10,
        ) / 10
      : 0;
  const avgCollectionPct = contactCollectionPct(
    totalContactParticipants,
    totalCollectionScope,
  );

  const activityEvolution = [...monthly.entries()]
    .map(([month, x]) => ({
      month,
      participants: x.participants.size,
      votes: x.votes,
      contacts: x.contacts,
    }))
    .sort((a, b) => a.month.localeCompare(b.month));

  // Dénominateur type = participants uniques sur l'ensemble des events (somme sessions
  // distinctes par event déjà dans totalParticipants n'est pas le bon dénominateur pour
  // un type transverse). Alignement Stats event segments : moyenne des taux question
  // du type vs participants uniques de l'event — ici on approxime par
  // participantsType / max(participantsType,1) n'a pas de sens. On utilise :
  // avgParticipationPct = moyenne (participants sur questions du type / participants
  // event) pour chaque question du type, agrégé.
  /** @type {Map<string, number[]>} */
  const typeRates = new Map();
  for (const ev of events) {
    const eventParticipants = participantsByEvent.get(ev.id)?.size || 0;
    const pollMap = participantsByEventPoll.get(ev.id) || new Map();
    for (const p of ev.polls || []) {
      const type = normalizeQuestionType(p);
      const part = pollMap.get(p.id)?.size || 0;
      const rate = eventParticipants > 0 ? (part / eventParticipants) * 100 : 0;
      const arr = typeRates.get(type) || [];
      arr.push(rate);
      typeRates.set(type, arr);
    }
  }

  const questionTypeAnalysis = ["single", "multiple", "quiz", "lead", "contest"]
    .filter((type) => byType.has(type) || typeRates.has(type))
    .map((type) => {
      const meta = byType.get(type) || { votes: 0, participants: new Set(), questions: new Set() };
      const rates = typeRates.get(type) || [];
      const avgPct =
        rates.length > 0
          ? Math.round((rates.reduce((a, b) => a + b, 0) / rates.length) * 10) / 10
          : 0;
      return {
        type,
        label: questionTypeLabelFr(type),
        questionsCount: meta.questions.size || rates.length,
        participants: meta.participants.size,
        votes: meta.votes,
        avgParticipationPct: avgPct,
      };
    });

  const sortedEvents = [...eventRows].sort(
    (a, b) => (b.participationPct || 0) - (a.participationPct || 0),
  );

  const eventOptions = Array.isArray(input?.eventOptions)
    ? input.eventOptions.map((e) => ({
        id: e.id,
        title: e.title,
        createdAt:
          e.createdAt instanceof Date ? e.createdAt.toISOString() : String(e.createdAt || ""),
      }))
    : eventRows.map((e) => ({
        id: e.id,
        title: e.title,
        createdAt: e.createdAt,
      }));

  return {
    summary: {
      totalEvents,
      totalParticipants,
      totalVotes,
      totalContacts,
      avgParticipationPct,
      avgCollectionPct,
    },
    activityEvolution,
    questionTypeAnalysis,
    events: sortedEvents,
    eventOptions,
  };
}

/**
 * @param {import('@prisma/client').PrismaClient} prisma
 * @param {string} userId
 * @param {{ from?: Date|null, to?: Date|null, eventId?: string|null }} [filters]
 */
async function buildAccountAnalyticsPayload(prisma, userId, filters = {}) {
  const from = filters.from instanceof Date && !Number.isNaN(filters.from.getTime()) ? filters.from : null;
  const to = filters.to instanceof Date && !Number.isNaN(filters.to.getTime()) ? filters.to : null;
  const eventId =
    typeof filters.eventId === "string" && filters.eventId.trim()
      ? filters.eventId.trim()
      : null;

  const eventOptions = await prisma.event.findMany({
    where: {
      userId,
      isLiveConsumed: true,
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, createdAt: true },
  });

  if (eventId) {
    const allowed = eventOptions.some((e) => e.id === eventId);
    if (!allowed) {
      const err = new Error("Événement introuvable.");
      err.status = 404;
      throw err;
    }
  }

  const events = await prisma.event.findMany({
    where: {
      userId,
      isLiveConsumed: true,
      ...(eventId ? { id: eventId } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      polls: {
        select: {
          id: true,
          type: true,
          leadEnabled: true,
        },
      },
    },
  });

  const pollIds = events.flatMap((e) => e.polls.map((p) => p.id));
  const eventIds = events.map((e) => e.id);

  const voteWhere = {
    pollId: { in: pollIds },
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
      : {}),
  };
  const leadWhere = {
    eventId: { in: eventIds },
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
      : {}),
  };

  const [votes, leads] = await Promise.all([
    pollIds.length
      ? prisma.vote.findMany({
          where: voteWhere,
          select: { pollId: true, voterSessionId: true, createdAt: true },
        })
      : Promise.resolve([]),
    eventIds.length
      ? prisma.leadCapture.findMany({
          where: leadWhere,
          select: { eventId: true, voterSessionId: true, createdAt: true },
        })
      : Promise.resolve([]),
  ]);

  return computeAccountAnalyticsPayload({
    events,
    votes,
    leads,
    eventOptions,
  });
}

/**
 * CSV compte — mêmes métriques que le dashboard (séparateur `;`, BOM géré par l'appelant).
 * @param {ReturnType<typeof computeAccountAnalyticsPayload>} payload
 * @returns {string}
 */
function buildAccountAnalyticsCsv(payload) {
  const events = Array.isArray(payload?.events) ? payload.events : [];
  const esc = (v) => {
    const s = String(v ?? "");
    if (/[;"\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const rows = [];
  rows.push(
    [
      "event_id",
      "event_title",
      "created_at",
      "questions",
      "participants",
      "votes",
      "contacts",
      "contact_participants",
      "collection_scope",
      "participation_pct",
      "collection_pct",
    ].join(";"),
  );
  for (const ev of events) {
    rows.push(
      [
        esc(ev.id),
        esc(ev.title),
        esc(ev.createdAt),
        String(ev.pollCount ?? 0),
        String(ev.participants ?? 0),
        String(ev.voteCount ?? 0),
        String(ev.contactsCount ?? 0),
        String(ev.contactParticipants ?? 0),
        String(ev.collectionScope ?? 0),
        String(ev.participationPct ?? 0),
        String(ev.collectionPct ?? 0),
      ].join(";"),
    );
  }
  return rows.join("\n");
}

/**
 * Payload readonly public : agrégats uniquement (pas de PII).
 * @param {ReturnType<typeof computeAccountAnalyticsPayload>} payload
 */
function toReadonlyAccountAnalyticsPayload(payload) {
  const summary = payload?.summary || {};
  return {
    summary: {
      totalEvents: summary.totalEvents ?? 0,
      totalParticipants: summary.totalParticipants ?? 0,
      totalVotes: summary.totalVotes ?? 0,
      totalContacts: summary.totalContacts ?? 0,
      avgParticipationPct: summary.avgParticipationPct ?? 0,
      avgCollectionPct: summary.avgCollectionPct ?? 0,
    },
    activityEvolution: Array.isArray(payload?.activityEvolution)
      ? payload.activityEvolution.map((r) => ({
          month: r.month,
          participants: r.participants,
          votes: r.votes,
          contacts: r.contacts,
        }))
      : [],
    questionTypeAnalysis: Array.isArray(payload?.questionTypeAnalysis)
      ? payload.questionTypeAnalysis.map((r) => ({
          type: r.type,
          label: r.label,
          questionsCount: r.questionsCount,
          participants: r.participants,
          votes: r.votes,
          avgParticipationPct: r.avgParticipationPct,
        }))
      : [],
    events: Array.isArray(payload?.events)
      ? payload.events.map((e) => ({
          id: e.id,
          title: e.title,
          createdAt: e.createdAt,
          pollCount: e.pollCount,
          participants: e.participants,
          voteCount: e.voteCount,
          contactsCount: e.contactsCount,
          contactParticipants: e.contactParticipants,
          collectionScope: e.collectionScope,
          participationPct: e.participationPct,
          collectionPct: e.collectionPct,
        }))
      : [],
  };
}

module.exports = {
  ACCOUNT_ANALYTICS_TZ,
  TYPE_LABELS_FR,
  normalizeQuestionType,
  questionTypeLabelFr,
  parisParts,
  parisLocalToUtc,
  parseParisDayStart,
  parseParisDayEnd,
  parseAccountAnalyticsBound,
  parisMonthKey,
  currentParisMonthRange,
  lastNDaysParisRange,
  currentParisYearRange,
  resolveAccountAnalyticsRange,
  averageParticipationPct,
  contactCollectionPct,
  computeAccountAnalyticsPayload,
  buildAccountAnalyticsPayload,
  buildAccountAnalyticsCsv,
  toReadonlyAccountAnalyticsPayload,
};
