/**
 * V1H Lot A — échelle de notation et classement par préférence.
 * Calculs serveur, sans exposition des sessions.
 */

const RATING_SCALES = Object.freeze({
  "1_5": Object.freeze({ min: 1, max: 5 }),
  "1_10": Object.freeze({ min: 1, max: 10 }),
  "0_10": Object.freeze({ min: 0, max: 10 }),
});

const RANKING_OPTIONS_MIN = 2;
const RANKING_OPTIONS_MAX = 10;
const RATING_LABEL_MAX = 80;

function normalizePollType(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase();
}

function isRatingPollType(raw) {
  return normalizePollType(raw) === "RATING";
}

function isRankingPollType(raw) {
  return normalizePollType(raw) === "RANKING";
}

function normalizeRatingScale(raw) {
  const key = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  if (key === "1_5" || key === "15") return "1_5";
  if (key === "1_10" || key === "110") return "1_10";
  if (key === "0_10" || key === "010") return "0_10";
  return null;
}

function ratingScaleLabels(scale) {
  const spec = RATING_SCALES[scale];
  if (!spec) return [];
  const labels = [];
  for (let n = spec.min; n <= spec.max; n += 1) labels.push(String(n));
  return labels;
}

function inferRatingScaleFromLabels(labels) {
  const nums = (Array.isArray(labels) ? labels : [])
    .map((label) => String(label ?? "").trim())
    .filter(Boolean);
  for (const scale of Object.keys(RATING_SCALES)) {
    const expected = ratingScaleLabels(scale);
    if (
      nums.length === expected.length &&
      nums.every((label, i) => label === expected[i])
    ) {
      return scale;
    }
  }
  return null;
}

function normalizeRatingEndLabel(raw) {
  if (raw == null) return null;
  const value = String(raw).trim();
  if (!value) return null;
  if (value.length > RATING_LABEL_MAX) return null;
  return value;
}

/**
 * @param {{ ratingScale?: unknown; options?: Array<{ label?: unknown }> | unknown }} poll
 */
function resolveRatingScale(poll) {
  const stored = normalizeRatingScale(poll?.ratingScale);
  if (stored) return stored;
  const labels = Array.isArray(poll?.options)
    ? poll.options.map((opt) =>
        opt && typeof opt === "object" ? opt.label : opt,
      )
    : [];
  return inferRatingScaleFromLabels(labels);
}

function prepareRatingCreate(body = {}) {
  const scale = normalizeRatingScale(body.ratingScale) || "1_5";
  const minLabel = normalizeRatingEndLabel(body.ratingMinLabel);
  const maxLabel = normalizeRatingEndLabel(body.ratingMaxLabel);
  if (
    (body.ratingMinLabel != null &&
      String(body.ratingMinLabel).trim() &&
      !minLabel) ||
    (body.ratingMaxLabel != null &&
      String(body.ratingMaxLabel).trim() &&
      !maxLabel)
  ) {
    return { ok: false, error: "Les libellés d’extrémité sont limités à 80 caractères." };
  }
  return {
    ok: true,
    scale,
    labels: ratingScaleLabels(scale),
    ratingMinLabel: minLabel,
    ratingMaxLabel: maxLabel,
  };
}

function normalizeRankingShuffle(raw) {
  if (raw === false || raw === "false" || raw === 0) return false;
  return true;
}

/**
 * Libellés persistés à la création. RATING ignore les valeurs client.
 * @param {unknown} type
 * @param {Record<string, unknown>} body
 * @param {string[]} labels
 */
function resolveLotACreateFields(type, body, labels) {
  const t = normalizePollType(type);
  if (t === "RATING") {
    const prepared = prepareRatingCreate(body || {});
    if (!prepared.ok) return prepared;
    return {
      ok: true,
      labels: prepared.labels,
      data: {
        ratingScale: prepared.scale,
        ratingMinLabel: prepared.ratingMinLabel,
        ratingMaxLabel: prepared.ratingMaxLabel,
      },
    };
  }
  if (t === "RANKING") {
    const checked = validateRankingLabels(labels);
    if (!checked.ok) return checked;
    return {
      ok: true,
      labels,
      data: {
        rankingShuffle: normalizeRankingShuffle(body?.rankingShuffle),
      },
    };
  }
  return { ok: true, labels, data: {} };
}

async function fetchRankingRows(db, pollId) {
  const id = String(pollId || "").trim();
  if (!id || !db?.pollRanking?.findMany) return [];
  return db.pollRanking.findMany({
    where: { pollId: id },
    select: { optionId: true, voterSessionId: true, position: true },
  });
}

/**
 * Lignes de classement d’un événement, pour les agrégats régie.
 * Les identifiants de session restent côté serveur.
 * @param {{ $queryRaw: Function }} db
 * @param {string} eventId
 */
async function fetchEventRankingRows(db, eventId) {
  const id = String(eventId || "").trim();
  if (!id) return [];
  const rows = await db.$queryRaw`
    SELECT r."pollId" AS "pollId",
           r."optionId" AS "optionId",
           r."voterSessionId" AS "voterSessionId",
           r."position" AS "position"
    FROM "PollRanking" r
    INNER JOIN "Poll" p ON p."id" = r."pollId"
    WHERE p."eventId" = ${id}
  `;
  return Array.isArray(rows) ? rows : [];
}

/**
 * @param {Array<{ id: string; type?: string | null; options?: Array<{ id: string; label?: string | null }> }>} polls
 * @param {Array<{ pollId?: string; optionId?: string; voterSessionId?: string; position?: number }>} rows
 * @returns {Map<string, ReturnType<typeof rankingResultsFromRows>>}
 */
function rankingResultsByPollId(polls, rows) {
  /** @type {Map<string, Array<{ optionId: string; voterSessionId: string; position: number }>>} */
  const grouped = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    const pollId = row?.pollId != null ? String(row.pollId) : "";
    if (!pollId) continue;
    if (!grouped.has(pollId)) grouped.set(pollId, []);
    grouped.get(pollId).push({
      optionId: String(row.optionId || ""),
      voterSessionId: String(row.voterSessionId || ""),
      position: Number(row.position) || 0,
    });
  }
  /** @type {Map<string, ReturnType<typeof rankingResultsFromRows>>} */
  const out = new Map();
  for (const poll of Array.isArray(polls) ? polls : []) {
    if (!isRankingPollType(poll?.type)) continue;
    const pollId = String(poll.id || "");
    out.set(pollId, rankingResultsFromRows(poll.options || [], grouped.get(pollId) || []));
  }
  return out;
}

async function countPollRankingParticipants(db, pollId) {
  const id = String(pollId || "").trim();
  if (!id) return 0;
  const rows = await db.$queryRaw`
    SELECT COUNT(DISTINCT "voterSessionId")::int AS "count"
    FROM "PollRanking"
    WHERE "pollId" = ${id}
  `;
  const n = Array.isArray(rows) ? Number(rows[0]?.count) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function validateRankingLabels(labels) {
  const list = Array.isArray(labels) ? labels : [];
  if (list.length < RANKING_OPTIONS_MIN) {
    return { ok: false, error: "Un classement demande au moins 2 propositions." };
  }
  if (list.length > RANKING_OPTIONS_MAX) {
    return { ok: false, error: "Un classement accepte au maximum 10 propositions." };
  }
  return { ok: true, error: null };
}

/**
 * @param {Array<{ id: string }>} options
 * @param {unknown} orderedOptionIds
 */
function validateRankingSubmission(options, orderedOptionIds) {
  const allowed = (Array.isArray(options) ? options : []).map((opt) =>
    String(opt?.id || ""),
  );
  if (allowed.length < RANKING_OPTIONS_MIN || allowed.some((id) => !id)) {
    return { ok: false, error: "Ce classement n’est pas disponible." };
  }
  if (!Array.isArray(orderedOptionIds)) {
    return { ok: false, error: "Le classement complet est requis." };
  }
  const cleaned = orderedOptionIds.map((id) => String(id || "").trim());
  if (cleaned.length !== allowed.length) {
    return { ok: false, error: "Le classement doit contenir toutes les propositions." };
  }
  const seen = new Set();
  const allowedSet = new Set(allowed);
  for (const id of cleaned) {
    if (!id || !allowedSet.has(id)) {
      return { ok: false, error: "Une proposition n’appartient pas à cette question." };
    }
    if (seen.has(id)) {
      return { ok: false, error: "Le classement ne peut pas contenir de doublon." };
    }
    seen.add(id);
  }
  return { ok: true, orderedOptionIds: cleaned };
}

/**
 * Médiane. Nombre pair : moyenne des deux valeurs centrales.
 * @param {number[]} values valeurs déjà développées, ou utiliser ratingStatsFromCounts
 */
function medianOfSorted(values) {
  const list = Array.isArray(values) ? values : [];
  if (list.length === 0) return null;
  const mid = Math.floor(list.length / 2);
  if (list.length % 2 === 1) return list[mid];
  return (list[mid - 1] + list[mid]) / 2;
}

/**
 * @param {Array<{ value: number; count: number }>} rows
 */
function ratingStatsFromCounts(rows) {
  const distribution = (Array.isArray(rows) ? rows : [])
    .map((row) => ({
      value: Number(row.value),
      count: Math.max(0, Math.floor(Number(row.count) || 0)),
    }))
    .filter((row) => Number.isFinite(row.value))
    .sort((a, b) => a.value - b.value);
  const total = distribution.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) {
    return {
      responseCount: 0,
      mean: null,
      median: null,
      distribution: distribution.map((row) => ({ ...row, percent: 0 })),
    };
  }
  let weighted = 0;
  const expanded = [];
  for (const row of distribution) {
    weighted += row.value * row.count;
    for (let i = 0; i < row.count; i += 1) expanded.push(row.value);
  }
  return {
    responseCount: total,
    mean: weighted / total,
    median: medianOfSorted(expanded),
    distribution: distribution.map((row) => ({
      ...row,
      percent: (row.count / total) * 100,
    })),
  };
}

function ratingStatsFromPoll(poll) {
  const options = Array.isArray(poll?.options) ? poll.options : [];
  const labels = options.map((opt) => String(opt?.label ?? "").trim());
  const scale = resolveRatingScale(poll);
  const numeric = labels.every((label) => label !== "" && Number.isFinite(Number(label)));
  if (!scale && !numeric) {
    const distribution = options.map((opt) => ({
      value: String(opt?.label ?? ""),
      count: Math.max(0, Math.floor(Number(opt?.voteCount ?? opt?.votes ?? 0) || 0)),
    }));
    const total = distribution.reduce((sum, row) => sum + row.count, 0);
    return {
      responseCount: total,
      mean: null,
      median: null,
      historical: true,
      distribution: distribution.map((row) => ({
        ...row,
        percent: total > 0 ? (row.count / total) * 100 : 0,
      })),
    };
  }
  const rows = options.map((opt, index) => {
    const parsed = Number(String(opt?.label ?? "").trim());
    const value = Number.isFinite(parsed) ? parsed : index + 1;
    const count = Number(opt?.voteCount ?? opt?.votes ?? 0) || 0;
    return { value, count };
  });
  return { ...ratingStatsFromCounts(rows), historical: !scale };
}

/**
 * Borda : N points pour la première position.
 * @param {Array<{ id: string; label?: string }>} options
 * @param {Array<{ voterSessionId: string; optionId: string; position: number }>} rows
 */
function rankingResultsFromRows(options, rows) {
  const opts = Array.isArray(options) ? options : [];
  const n = opts.length;
  const byOption = new Map(
    opts.map((opt) => [
      String(opt.id),
      {
        optionId: String(opt.id),
        label: String(opt.label ?? ""),
        points: 0,
        rankSum: 0,
        positionCounts: Array.from({ length: n }, () => 0),
      },
    ]),
  );
  const sessions = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    const optionId = String(row?.optionId || "");
    const bucket = byOption.get(optionId);
    const position = Math.floor(Number(row?.position));
    if (!bucket || !Number.isFinite(position) || position < 1 || position > n) {
      continue;
    }
    bucket.points += n - position + 1;
    bucket.rankSum += position;
    bucket.positionCounts[position - 1] += 1;
    if (row?.voterSessionId) sessions.add(String(row.voterSessionId));
  }
  const participantCount = sessions.size;
  const ranked = [...byOption.values()].map((bucket) => ({
    optionId: bucket.optionId,
    label: bucket.label,
    points: bucket.points,
    averageRank:
      participantCount > 0 ? bucket.rankSum / participantCount : null,
    positionCounts: bucket.positionCounts,
    positionPercents: bucket.positionCounts.map((count) =>
      participantCount > 0 ? (count / participantCount) * 100 : 0,
    ),
  }));
  ranked.sort((a, b) => b.points - a.points || a.label.localeCompare(b.label, "fr"));
  let previousPoints = null;
  let previousRank = 0;
  ranked.forEach((row, index) => {
    if (previousPoints != null && row.points === previousPoints) {
      row.rank = previousRank;
      row.tied = true;
    } else {
      row.rank = index + 1;
      row.tied = false;
      previousRank = row.rank;
      previousPoints = row.points;
    }
  });
  for (let i = 0; i < ranked.length; i += 1) {
    if (ranked[i].tied) continue;
    if (ranked[i + 1] && ranked[i + 1].points === ranked[i].points) {
      ranked[i].tied = true;
    }
  }
  return { participantCount, ranking: ranked };
}

module.exports = {
  RATING_SCALES,
  RANKING_OPTIONS_MIN,
  RANKING_OPTIONS_MAX,
  isRatingPollType,
  isRankingPollType,
  normalizeRatingScale,
  ratingScaleLabels,
  inferRatingScaleFromLabels,
  resolveRatingScale,
  prepareRatingCreate,
  normalizeRankingShuffle,
  validateRankingLabels,
  validateRankingSubmission,
  ratingStatsFromCounts,
  ratingStatsFromPoll,
  rankingResultsFromRows,
  fetchEventRankingRows,
  rankingResultsByPollId,
  medianOfSorted,
  resolveLotACreateFields,
  fetchRankingRows,
  countPollRankingParticipants,
};
