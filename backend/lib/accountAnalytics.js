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
 * @param {Date} date
 * @returns {string} YYYY-MM-DD (Europe/Paris)
 */
function parisDayKey(date) {
  const p = parisParts(date);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * Granularité auto : jour pour ≤ 31 j (7/30 j), mois sinon.
 * @param {Date|null|undefined} from
 * @param {Date|null|undefined} to
 * @returns {"day"|"month"}
 */
function resolveActivityGranularity(from, to) {
  if (!(from instanceof Date) || Number.isNaN(from.getTime())) return "month";
  if (!(to instanceof Date) || Number.isNaN(to.getTime())) return "month";
  const ms = Math.max(0, to.getTime() - from.getTime());
  const days = Math.floor(ms / (24 * 60 * 60 * 1000)) + 1;
  return days <= 31 ? "day" : "month";
}

/**
 * Enumère les buckets jour ou mois inclusifs (Europe/Paris).
 * @param {Date} from
 * @param {Date} to
 * @param {"day"|"month"} granularity
 * @returns {string[]}
 */
function enumerateActivityBuckets(from, to, granularity) {
  if (!(from instanceof Date) || !(to instanceof Date)) return [];
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return [];
  /** @type {string[]} */
  const keys = [];
  if (granularity === "day") {
    let cursor = parisDayKey(from);
    const end = parisDayKey(to);
    let guard = 0;
    while (cursor <= end && guard < 400) {
      keys.push(cursor);
      const [y, m, d] = cursor.split("-").map(Number);
      const next = new Date(Date.UTC(y, m - 1, d + 1));
      cursor = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
      guard += 1;
    }
    return keys;
  }
  let cursor = parisMonthKey(from);
  const end = parisMonthKey(to);
  let guard = 0;
  while (cursor <= end && guard < 240) {
    keys.push(cursor);
    const [y, m] = cursor.split("-").map(Number);
    const nextMonth = m === 12 ? 1 : m + 1;
    const nextYear = m === 12 ? y + 1 : y;
    cursor = `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
    guard += 1;
  }
  return keys;
}

/**
 * Libellé FR de période pour UI / rapport partagé.
 * @param {string|null|undefined} preset
 * @param {string|null|undefined} fromYmd
 * @param {string|null|undefined} toYmd
 */
function accountPeriodLabelFr(preset, fromYmd, toYmd) {
  const p = String(preset || "all").trim().toLowerCase();
  if (p === "7d") return "7 derniers jours";
  if (p === "30d") return "30 derniers jours";
  if (p === "month") return "Mois en cours";
  if (p === "year") return "Année en cours";
  if (p === "all" || !p) return "Toutes les périodes";
  if (fromYmd && toYmd) {
    const fmt = (ymd) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd));
      if (!m) return String(ymd);
      return `${m[3]}/${m[2]}/${m[1]}`;
    };
    return `Du ${fmt(fromYmd)} au ${fmt(toYmd)}`;
  }
  if (fromYmd) return `Depuis le ${fromYmd}`;
  if (toYmd) return `Jusqu’au ${toYmd}`;
  return "Période personnalisée";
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
 *   range?: {
 *     from?: Date|null,
 *     to?: Date|null,
 *     fromYmd?: string|null,
 *     toYmd?: string|null,
 *     preset?: string|null,
 *   },
 *   requireActivityInPeriod?: boolean,
 * }} input
 */
function computeAccountAnalyticsPayload(input) {
  const allEvents = Array.isArray(input?.events) ? input.events : [];
  const votesIn = Array.isArray(input?.votes) ? input.votes : [];
  const leadsIn = Array.isArray(input?.leads) ? input.leads : [];
  const range = input?.range && typeof input.range === "object" ? input.range : {};
  const rangeFrom =
    range.from instanceof Date && !Number.isNaN(range.from.getTime()) ? range.from : null;
  const rangeTo =
    range.to instanceof Date && !Number.isNaN(range.to.getTime()) ? range.to : null;
  const periodActive = Boolean(
    input?.requireActivityInPeriod === true || rangeFrom || rangeTo,
  );

  /** @type {Map<string, string>} */
  const pollToEventAll = new Map();
  for (const ev of allEvents) {
    for (const p of ev.polls || []) pollToEventAll.set(p.id, ev.id);
  }

  /** Events avec ≥1 vote OU ≥1 collecte dans le jeu filtré (période déjà appliquée côté caller). */
  /** @type {Set<string>} */
  const activeEventIds = new Set();
  for (const v of votesIn) {
    const eid = pollToEventAll.get(v.pollId);
    if (eid) activeEventIds.add(eid);
  }
  for (const lead of leadsIn) {
    const eid = String(lead.eventId || "");
    if (eid) activeEventIds.add(eid);
  }

  const events = periodActive
    ? allEvents.filter((ev) => activeEventIds.has(ev.id))
    : allEvents;
  /** @type {Set<string>} */
  const eventIdSet = new Set(events.map((e) => e.id));
  const votes = votesIn.filter((v) => eventIdSet.has(pollToEventAll.get(v.pollId) || ""));
  const leads = leadsIn.filter((l) => eventIdSet.has(String(l.eventId || "")));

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
  const activityBuckets = new Map();
  const activityGranularity = resolveActivityGranularity(rangeFrom, rangeTo);
  const activityKeyFn = activityGranularity === "day" ? parisDayKey : parisMonthKey;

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
    // Cumul participants uniques **par événement et par type** (pas de dédup transverse).
    bucket.participants.add(`${eid}:${v.voterSessionId}`);
    byType.set(type, bucket);

    const period = activityKeyFn(new Date(v.createdAt));
    const m = activityBuckets.get(period) || {
      participants: new Set(),
      votes: 0,
      contacts: 0,
    };
    m.votes += 1;
    m.participants.add(`${eid}:${v.voterSessionId}`);
    activityBuckets.set(period, m);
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
    const period = activityKeyFn(new Date(lead.createdAt));
    const m = activityBuckets.get(period) || {
      participants: new Set(),
      votes: 0,
      contacts: 0,
    };
    m.contacts += 1;
    activityBuckets.set(period, m);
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

  /** Remplit les périodes sans activité pour ne pas déformer le timeline. */
  let bucketKeys = [...activityBuckets.keys()].sort((a, b) => a.localeCompare(b));
  if (rangeFrom && rangeTo) {
    bucketKeys = enumerateActivityBuckets(rangeFrom, rangeTo, activityGranularity);
  } else if (bucketKeys.length >= 2) {
    const first = bucketKeys[0];
    const last = bucketKeys[bucketKeys.length - 1];
    const synFrom =
      activityGranularity === "day"
        ? parseParisDayStart(first)
        : parseParisDayStart(`${first}-01`);
    let synTo = null;
    if (activityGranularity === "day") {
      synTo = parseParisDayEnd(last);
    } else {
      const [y, m] = last.split("-").map(Number);
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      synTo = parseParisDayEnd(
        `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
      );
    }
    if (synFrom && synTo) {
      bucketKeys = enumerateActivityBuckets(synFrom, synTo, activityGranularity);
    }
  }

  const activityEvolution = bucketKeys.map((period) => {
    const x = activityBuckets.get(period) || {
      participants: new Set(),
      votes: 0,
      contacts: 0,
    };
    return {
      period,
      /** Compat lecture ancienne (mois). */
      month: period,
      participants: x.participants instanceof Set ? x.participants.size : 0,
      votes: x.votes,
      contacts: x.contacts,
    };
  });

  // Alignement Stats event : moyenne des taux question du type vs participants event.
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
    : allEvents.map((e) => ({
        id: e.id,
        title: e.title,
        createdAt:
          e.createdAt instanceof Date ? e.createdAt.toISOString() : String(e.createdAt || ""),
      }));

  const preset = typeof range.preset === "string" ? range.preset : periodActive ? "custom" : "all";
  const fromYmd = typeof range.fromYmd === "string" ? range.fromYmd : null;
  const toYmd = typeof range.toYmd === "string" ? range.toYmd : null;

  return {
    summary: {
      totalEvents,
      totalParticipants,
      totalVotes,
      totalContacts,
      avgParticipationPct,
      avgCollectionPct,
    },
    activityGranularity,
    activityEvolution,
    questionTypeAnalysis,
    events: sortedEvents,
    eventOptions,
    scope: {
      periodActive,
      periodLabel: accountPeriodLabelFr(preset, fromYmd, toYmd),
      preset,
      from: fromYmd,
      to: toYmd,
    },
  };
}

/**
 * @param {import('@prisma/client').PrismaClient} prisma
 * @param {string} userId
 * @param {{
 *   from?: Date|null,
 *   to?: Date|null,
 *   eventId?: string|null,
 *   preset?: string|null,
 *   fromYmd?: string|null,
 *   toYmd?: string|null,
 * }} [filters]
 */
async function buildAccountAnalyticsPayload(prisma, userId, filters = {}) {
  const from = filters.from instanceof Date && !Number.isNaN(filters.from.getTime()) ? filters.from : null;
  const to = filters.to instanceof Date && !Number.isNaN(filters.to.getTime()) ? filters.to : null;
  const eventId =
    typeof filters.eventId === "string" && filters.eventId.trim()
      ? filters.eventId.trim()
      : null;
  const periodActive = Boolean(from || to);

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

  const payload = computeAccountAnalyticsPayload({
    events,
    votes,
    leads,
    eventOptions,
    requireActivityInPeriod: periodActive,
    range: {
      from,
      to,
      fromYmd:
        typeof filters.fromYmd === "string" && filters.fromYmd
          ? filters.fromYmd
          : null,
      toYmd: typeof filters.toYmd === "string" && filters.toYmd ? filters.toYmd : null,
      preset: typeof filters.preset === "string" ? filters.preset : periodActive ? "custom" : "all",
    },
  });

  const eventTitle = eventId
    ? eventOptions.find((e) => e.id === eventId)?.title ||
      payload.events.find((e) => e.id === eventId)?.title ||
      null
    : null;
  payload.scope = {
    ...(payload.scope || {}),
    eventId: eventId || null,
    eventTitle,
    eventLabel: eventTitle || "Tous les événements",
  };
  return payload;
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
  const scope = payload?.scope && typeof payload.scope === "object" ? payload.scope : {};
  return {
    summary: {
      totalEvents: summary.totalEvents ?? 0,
      totalParticipants: summary.totalParticipants ?? 0,
      totalVotes: summary.totalVotes ?? 0,
      totalContacts: summary.totalContacts ?? 0,
      avgParticipationPct: summary.avgParticipationPct ?? 0,
      avgCollectionPct: summary.avgCollectionPct ?? 0,
    },
    activityGranularity:
      payload?.activityGranularity === "day" || payload?.activityGranularity === "month"
        ? payload.activityGranularity
        : "month",
    activityEvolution: Array.isArray(payload?.activityEvolution)
      ? payload.activityEvolution.map((r) => ({
          period: r.period || r.month,
          month: r.month || r.period,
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
    scope: {
      periodActive: Boolean(scope.periodActive),
      periodLabel: typeof scope.periodLabel === "string" ? scope.periodLabel : "Toutes les périodes",
      preset: typeof scope.preset === "string" ? scope.preset : "all",
      from: scope.from || null,
      to: scope.to || null,
      eventId: scope.eventId || null,
      eventTitle: scope.eventTitle || null,
      eventLabel:
        typeof scope.eventLabel === "string" ? scope.eventLabel : "Tous les événements",
    },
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
  parisDayKey,
  resolveActivityGranularity,
  enumerateActivityBuckets,
  accountPeriodLabelFr,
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
