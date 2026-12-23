/**
 * Lot 2B — charge le dataset d’export (réutilise agrégats Lot 1 / 2A).
 * Pas de 2e logique divergente : même pipeline que GET /analytics/v2.
 */

const {
  fetchAnalyticsParticipantsByPoll,
  fetchAnalyticsVoteTimelineMinutes,
} = require("./voteAggregates");
const { loadContributionExportRows } = require("./openContribution");
const {
  fetchAnsweredQuestionsHistogram,
  fetchOptionVoteCountsByPoll,
  buildLot2aAnalyticsPayload,
  isProposedQuestion,
} = require("./eventAnalyticsLot2a");
const {
  pctRespondents,
  pctSelections,
  describeExportScope,
  buildChronologyRows,
  parseThresholdPct,
} = require("./eventAnalyticsExportShared");

function normalizeQuestionType(poll) {
  const t = String(poll?.type || "").toUpperCase();
  if (t === "CONTEST_ENTRY") return "contest";
  if (t === "QUIZ") return "quiz";
  if (Boolean(poll?.leadEnabled)) return "lead";
  if (t === "MULTIPLE_CHOICE") return "multiple";
  if (t === "RATING") return "rating";
  if (t === "RANKING") return "ranking";
  if (t === "OPEN_TEXT") return "open_text";
  if (t === "WORD_CLOUD") return "word_cloud";
  return "single";
}

/**
 * Parse les query filters export (aligné analytics/v2).
 * @param {Record<string, unknown>} query
 */
function parseAnalyticsExportFilters(query = {}) {
  const fromRaw = typeof query.from === "string" ? query.from.trim() : "";
  const toRaw = typeof query.to === "string" ? query.to.trim() : "";
  const pollId = typeof query.pollId === "string" ? query.pollId.trim() : "";
  const typeFilter =
    typeof query.type === "string" ? query.type.trim().toUpperCase() : "";
  const statusFilter =
    typeof query.status === "string" ? query.status.trim().toUpperCase() : "";
  const liveStateFilter =
    typeof query.liveState === "string"
      ? query.liveState.trim().toUpperCase()
      : "";
  // Lot 2B bis : Number("") === 0 faisait passer les seuils à 0
  // → faux « Sélection actuelle » (underThresholdPct=0|topThresholdPct=0).
  const underThresholdPct = parseThresholdPct(query.underThresholdPct, 30);
  const topThresholdPct = parseThresholdPct(query.topThresholdPct, 60);
  const from = fromRaw ? new Date(fromRaw) : null;
  const to = toRaw ? new Date(toRaw) : null;
  return {
    fromRaw,
    toRaw,
    from,
    to,
    pollId,
    typeFilter,
    statusFilter,
    liveStateFilter,
    underThresholdPct,
    topThresholdPct,
  };
}

/**
 * @param {{ $queryRaw: Function; event: { findUnique: Function } }} prisma
 * @param {string} eventId
 * @param {Record<string, unknown>} query
 * @param {{ forceComplete?: boolean }} [opts]
 */
async function loadEventAnalyticsExportDataset(prisma, eventId, query = {}, opts = {}) {
  const parsed = parseAnalyticsExportFilters(opts.forceComplete ? {} : query);
  if (parsed.from && Number.isNaN(parsed.from.getTime())) {
    const err = new Error("Paramètre from invalide.");
    err.status = 400;
    throw err;
  }
  if (parsed.to && Number.isNaN(parsed.to.getTime())) {
    const err = new Error("Paramètre to invalide.");
    err.status = 400;
    throw err;
  }
  if (parsed.from && parsed.to && parsed.from > parsed.to) {
    const err = new Error("La période est invalide (from > to).");
    err.status = 400;
    throw err;
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      title: true,
      liveState: true,
      status: true,
      city: true,
      startsAt: true,
      landingVenue: true,
      slug: true,
      isLiveConsumed: true,
      landingCoverUrl: true,
      mediaProtectionEnabled: true,
      organizerProfile: { select: { displayName: true } },
      polls: {
        where: { advancedQuizQuestion: { is: null } },
        orderBy: { order: "asc" },
        select: {
          id: true,
          order: true,
          title: true,
          question: true,
          type: true,
          status: true,
          leadEnabled: true,
          options: {
            orderBy: { order: "asc" },
            select: { id: true, label: true, order: true, isCorrect: true },
          },
        },
      },
    },
  });
  if (!event) {
    const err = new Error("Événement introuvable.");
    err.status = 404;
    throw err;
  }

  const liveStateNow = String(event.liveState || "").toUpperCase();
  /** @type {Record<string, string>} */
  const questionLabelById = {};
  for (let i = 0; i < event.polls.length; i += 1) {
    const p = event.polls[i];
    const label =
      (typeof p.question === "string" && p.question.trim()) ||
      (typeof p.title === "string" && p.title.trim()) ||
      `Question ${i + 1}`;
    questionLabelById[p.id] = label;
  }
  const filtersPayload = {
    from: parsed.fromRaw || null,
    to: parsed.toRaw || null,
    pollId: parsed.pollId || null,
    type: parsed.typeFilter || null,
    status: parsed.statusFilter || null,
    liveState: parsed.liveStateFilter || null,
    underThresholdPct: parsed.underThresholdPct,
    topThresholdPct: parsed.topThresholdPct,
  };
  const scopeInfo = describeExportScope(filtersPayload, { questionLabelById });

  const emptyPayload = (extra = {}) => ({
    event: {
      id: event.id,
      title: event.title,
      liveState: liveStateNow,
      status: String(event.status || ""),
      city: event.city || null,
      startsAt: event.startsAt ? event.startsAt.toISOString() : null,
      venue: event.landingVenue || null,
      organizerName: event.organizerProfile?.displayName || null,
      slug: event.slug || null,
      landingCoverUrl: event.landingCoverUrl || null,
      mediaProtectionEnabled: Boolean(event.mediaProtectionEnabled),
    },
    filters: filtersPayload,
    scope: scopeInfo,
    generatedAt: new Date(),
    timeline: { bucketMinutes: 1, series: [] },
    chronology: buildChronologyRows([], 1),
    funnel: [],
    segments: [],
    insights: { underperforming: [], topEngagement: [] },
    lot2a: buildLot2aAnalyticsPayload({ emptySelection: true }),
    questionsDetailed: [],
    contributionExports: [],
    participantsUnique: 0,
    ...extra,
  });

  if (
    parsed.liveStateFilter &&
    parsed.liveStateFilter !== "ALL" &&
    parsed.liveStateFilter !== liveStateNow
  ) {
    return emptyPayload({ emptySelection: true });
  }

  const filteredPolls = event.polls.filter((p) => {
    const normalizedType = normalizeQuestionType(p);
    const s = String(p.status || "").toUpperCase();
    if (parsed.pollId && p.id !== parsed.pollId) return false;
    if (
      parsed.typeFilter &&
      parsed.typeFilter !== "ALL" &&
      normalizedType.toUpperCase() !== parsed.typeFilter
    ) {
      return false;
    }
    if (
      parsed.statusFilter &&
      parsed.statusFilter !== "ALL" &&
      s !== parsed.statusFilter
    ) {
      return false;
    }
    return true;
  });
  const filteredPollIds = filteredPolls.map((p) => p.id);

  if (!filteredPollIds.length) {
    return emptyPayload({ emptySelection: true });
  }

  const range = { from: parsed.from, to: parsed.to };
  const [
    { participantsUnique, byPoll: pollAgg },
    minuteBuckets,
    optionCountsByPoll,
  ] = await Promise.all([
    fetchAnalyticsParticipantsByPoll(prisma, filteredPollIds, range),
    fetchAnalyticsVoteTimelineMinutes(prisma, filteredPollIds, range),
    fetchOptionVoteCountsByPoll(prisma, filteredPollIds, range),
  ]);

  const proposedPollIds = filteredPolls
    .filter((p) => {
      const agg = pollAgg.get(p.id);
      return isProposedQuestion({
        status: p.status,
        voteCount: agg?.voteCount || 0,
        participants: agg?.participants || 0,
      });
    })
    .map((p) => p.id);

  const needProposedParticipants =
    proposedPollIds.length > 0 &&
    proposedPollIds.length !== filteredPollIds.length;
  const [answeredHistogram, proposedParticipantsAgg] = await Promise.all([
    fetchAnsweredQuestionsHistogram(prisma, proposedPollIds, range),
    needProposedParticipants
      ? fetchAnalyticsParticipantsByPoll(prisma, proposedPollIds, range)
      : Promise.resolve({ participantsUnique, byPoll: pollAgg }),
  ]);
  const engagementParticipantsUnique =
    proposedPollIds.length === 0
      ? 0
      : (proposedParticipantsAgg?.participantsUnique ?? participantsUnique);

  const firstVoteAt = minuteBuckets[0]?.bucketStart ?? null;
  const lastVoteAt =
    minuteBuckets.length > 0
      ? minuteBuckets[minuteBuckets.length - 1].bucketStart
      : null;
  let bucketMin = 1;
  if (firstVoteAt && lastVoteAt) {
    const mins = Math.max(
      1,
      Math.ceil((lastVoteAt.getTime() - firstVoteAt.getTime()) / 60000),
    );
    if (mins > 180) bucketMin = 5;
    if (mins > 600) bucketMin = 15;
  }

  /** @type {Map<string, number>} */
  const timelineMap = new Map();
  const bucketStartIso = (date) => {
    const d = new Date(date);
    d.setSeconds(0, 0);
    const m = d.getMinutes();
    d.setMinutes(Math.floor(m / bucketMin) * bucketMin);
    return d.toISOString();
  };
  for (const row of minuteBuckets) {
    const k = bucketStartIso(row.bucketStart);
    timelineMap.set(k, (timelineMap.get(k) || 0) + row.voteCount);
  }
  const timelineSeries = [...timelineMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([iso, voteCount]) => ({ bucketStart: iso, voteCount }));

  const questionRows = filteredPolls.map((p, i) => {
    const label =
      (typeof p.question === "string" && p.question.trim()) ||
      (typeof p.title === "string" && p.title.trim()) ||
      `Question ${i + 1}`;
    const agg = pollAgg.get(p.id);
    const participants = agg?.participants ?? 0;
    const voteCount = agg?.voteCount || 0;
    const responseRatePct =
      participantsUnique > 0
        ? Math.round((participants / participantsUnique) * 1000) / 10
        : 0;
    const optMap = optionCountsByPoll.get(p.id) || new Map();
    const options = (Array.isArray(p.options) ? p.options : []).map((o, oi) => {
      const selections = optMap.get(String(o.id)) || 0;
      return {
        id: o.id,
        label: o.label,
        order: typeof o.order === "number" ? o.order : oi,
        voteCount: selections,
        selections,
        pctRespondents: pctRespondents(selections, participants),
        pctSelections: pctSelections(selections, voteCount),
        votePct: pctSelections(selections, voteCount),
        isCorrect: Boolean(o.isCorrect),
      };
    });
    return {
      id: p.id,
      order: typeof p.order === "number" ? p.order : i,
      label,
      type: normalizeQuestionType(p),
      status: String(p.status || "").toUpperCase(),
      voteCount,
      participants,
      responseRatePct,
      options,
      // Forms / concours : agrégats only (pas de contenu réponses libres)
      aggregateOnly: ["lead", "contest"].includes(normalizeQuestionType(p)),
    };
  });

  const funnel = [...questionRows]
    .sort((a, b) => a.order - b.order)
    .map((q, i, arr) => {
      const prev = i > 0 ? arr[i - 1].participants : q.participants;
      const dropOffPct =
        i > 0 && prev > 0
          ? Math.round(((prev - q.participants) / prev) * 1000) / 10
          : 0;
      return {
        questionId: q.id,
        order: q.order,
        label: q.label,
        type: q.type,
        status: q.status,
        participants: q.participants,
        voteCount: q.voteCount,
        responseRatePct: q.responseRatePct,
        dropOffPct: dropOffPct < 0 ? 0 : dropOffPct,
      };
    });

  const segmentBase = new Map();
  for (const q of questionRows) {
    const key = q.type;
    const item = segmentBase.get(key) || {
      type: key,
      questions: 0,
      voteCount: 0,
      participantsTotal: 0,
      responseRateTotal: 0,
    };
    item.questions += 1;
    item.voteCount += q.voteCount;
    item.participantsTotal += q.participants;
    item.responseRateTotal += q.responseRatePct;
    segmentBase.set(key, item);
  }
  const segments = [...segmentBase.values()].map((s) => ({
    type: s.type,
    questions: s.questions,
    voteCount: s.voteCount,
    avgParticipants:
      s.questions > 0
        ? Math.round((s.participantsTotal / s.questions) * 10) / 10
        : 0,
    avgResponseRatePct:
      s.questions > 0
        ? Math.round((s.responseRateTotal / s.questions) * 10) / 10
        : 0,
  }));

  const sortedByRate = [...questionRows].sort(
    (a, b) => a.responseRatePct - b.responseRatePct,
  );
  const underperforming = sortedByRate
    .filter((q) => q.responseRatePct <= parsed.underThresholdPct)
    .slice(0, 5);
  const topEngagement = [...sortedByRate]
    .reverse()
    .filter((q) => q.responseRatePct >= parsed.topThresholdPct)
    .slice(0, 5);

  const lot2a = buildLot2aAnalyticsPayload({
    polls: filteredPolls,
    questionRows,
    participantsUnique: engagementParticipantsUnique,
    synthesisParticipantsUnique: participantsUnique,
    answeredHistogram,
    optionCountsByPoll,
    emptySelection: false,
  });

  return {
    event: {
      id: event.id,
      title: event.title,
      liveState: liveStateNow,
      status: String(event.status || ""),
      city: event.city || null,
      startsAt: event.startsAt ? event.startsAt.toISOString() : null,
      venue: event.landingVenue || null,
      organizerName: event.organizerProfile?.displayName || null,
      slug: event.slug || null,
      landingCoverUrl: event.landingCoverUrl || null,
      mediaProtectionEnabled: Boolean(event.mediaProtectionEnabled),
    },
    filters: filtersPayload,
    scope: scopeInfo,
    generatedAt: new Date(),
    timeline: { bucketMinutes: bucketMin, series: timelineSeries },
    chronology: buildChronologyRows(timelineSeries, bucketMin),
    funnel,
    segments,
    insights: { underperforming, topEngagement },
    lot2a,
    questionsDetailed: questionRows,
    contributionExports: await loadContributionExportRows(prisma, filteredPolls),
    participantsUnique,
    emptySelection: false,
  };
}

module.exports = {
  normalizeQuestionType,
  parseAnalyticsExportFilters,
  loadEventAnalyticsExportDataset,
};
