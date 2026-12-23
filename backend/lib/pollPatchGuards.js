/**
 * Guards purs pour PATCH /polls/:id — soft vs sensible / options, TEST vs RÉEL.
 */

/**
 * @param {unknown} n
 * @returns {number}
 */
function asNonNegInt(n) {
  const v = Math.max(0, Math.trunc(Number(n) || 0));
  return Number.isFinite(v) ? v : 0;
}

const POLL_OPTIONS_MIN = 2;
const POLL_OPTIONS_MAX = 32;

/** Types modifiables via PATCH régie (avant 1er vote). */
const REGIE_CHANGEABLE_POLL_TYPES = Object.freeze([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "LEAD",
  "CONTEST_ENTRY",
  "QUIZ",
  "RATING",
  "RANKING",
  "OPEN_TEXT",
  "WORD_CLOUD",
]);

/**
 * @param {unknown} raw
 * @returns {string[]}
 */
function normalizePollOptionLabels(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => (typeof x === "string" ? x.trim() : String(x ?? "").trim()))
    .filter(Boolean);
}

/**
 * @param {unknown} raw
 * @returns {{ ok: boolean; error: string | null; labels: string[] }}
 */
function validatePollOptionLabels(raw, opts = {}) {
  const labels = normalizePollOptionLabels(raw);
  const maxOptions = Number.isFinite(Number(opts.maxOptions))
    ? Math.max(POLL_OPTIONS_MAX, Math.floor(Number(opts.maxOptions)))
    : POLL_OPTIONS_MAX;
  if (labels.length < POLL_OPTIONS_MIN) {
    return {
      ok: false,
      error: "Au moins 2 réponses non vides.",
      labels,
    };
  }
  if (labels.length > maxOptions) {
    return {
      ok: false,
      error:
        maxOptions > POLL_OPTIONS_MAX
          ? `Cette question historique compte déjà ${maxOptions} réponses. Vous pouvez les conserver, sans en ajouter.`
          : "Maximum 32 réponses.",
      labels,
    };
  }
  return { ok: true, error: null, labels };
}

/**
 * @param {{
 *   isLocked?: unknown;
 *   isLiveConsumed?: unknown;
 *   voteCount?: unknown;
 *   leadsCount?: unknown;
 *   quizRevealed?: unknown;
 *   wantsQuizCorrectChange?: unknown;
 *   wantsOptionsChange?: unknown;
 *   wantsTypeChange?: unknown;
 * }} [input]
 * @returns {{
 *   ok: boolean;
 *   status: number;
 *   error: string | null;
 *   blockQuizCorrect: boolean;
 *   blockOptions: boolean;
 *   softEditWithVotes: boolean;
 *   isTestMode: boolean;
 * }}
 */
function evaluatePollPatchGuards(input = {}) {
  const isLocked = Boolean(input.isLocked);
  const isLiveConsumed = input.isLiveConsumed === true;
  const isTestMode = input.isLiveConsumed === false;
  const voteCount = asNonNegInt(input.voteCount);
  const leadsCount = asNonNegInt(input.leadsCount);
  const quizRevealed = Boolean(input.quizRevealed);
  const wantsQuizCorrectChange = Boolean(input.wantsQuizCorrectChange);
  const wantsOptionsChange = Boolean(input.wantsOptionsChange);
  const wantsTypeChange = Boolean(input.wantsTypeChange);
  const softEditWithVotes = voteCount > 0;

  if (isLocked) {
    return {
      ok: false,
      status: 403,
      error: "Cet événement est terminé et ne peut plus être modifié.",
      blockQuizCorrect: true,
      blockOptions: true,
      softEditWithVotes,
      isTestMode,
    };
  }

  if (wantsTypeChange && voteCount > 0) {
    return {
      ok: false,
      status: 409,
      error:
        "Le type de question ne peut plus être modifié après le premier vote.",
      blockQuizCorrect: true,
      blockOptions: true,
      softEditWithVotes,
      isTestMode,
    };
  }

  if (wantsTypeChange && leadsCount > 0) {
    return {
      ok: false,
      status: 409,
      error:
        "Le type de question ne peut plus être modifié : des contacts ou inscriptions ont déjà été collectés.",
      blockQuizCorrect: true,
      blockOptions: true,
      softEditWithVotes,
      isTestMode,
    };
  }

  if (wantsOptionsChange && voteCount > 0) {
    return {
      ok: false,
      status: 409,
      error: isTestMode
        ? "Des votes existent en mode test. Utilisez « Rejouer cette question » avant de modifier les réponses."
        : "En mode réel, les réponses ne peuvent plus être modifiées après des votes.",
      blockQuizCorrect: true,
      blockOptions: true,
      softEditWithVotes,
      isTestMode,
    };
  }

  // Réécriture d’options (voteCount === 0) porte isCorrect ; ne pas bloquer pour révélation.
  const blockQuizCorrect =
    isLiveConsumed &&
    wantsQuizCorrectChange &&
    !wantsOptionsChange &&
    (voteCount > 0 || quizRevealed);

  if (blockQuizCorrect) {
    return {
      ok: false,
      status: 409,
      error:
        voteCount > 0
          ? "En mode réel, la bonne réponse ne peut plus être modifiée après des votes."
          : "En mode réel, la bonne réponse ne peut plus être modifiée après révélation.",
      blockQuizCorrect: true,
      blockOptions: false,
      softEditWithVotes,
      isTestMode,
    };
  }

  return {
    ok: true,
    status: 200,
    error: null,
    blockQuizCorrect: false,
    blockOptions: false,
    softEditWithVotes,
    isTestMode,
  };
}

/**
 * @param {Record<string, unknown> | null | undefined} body
 * @param {string | null | undefined} pollType
 */
function pollPatchRequestsSoftFields(body, pollType) {
  const b = body && typeof body === "object" ? body : {};
  if (typeof b.question === "string") return true;
  const type = String(pollType || "").toUpperCase();
  if (type === "CONTEST_ENTRY") {
    if (Object.prototype.hasOwnProperty.call(b, "contestPrize")) return true;
    if (Object.prototype.hasOwnProperty.call(b, "contestWinnerCount")) return true;
  }
  return false;
}

/**
 * @param {Record<string, unknown> | null | undefined} body
 * @param {string | null | undefined} pollType
 */
function pollPatchRequestsQuizCorrectChange(body, pollType) {
  if (String(pollType || "").toUpperCase() !== "QUIZ") return false;
  const b = body && typeof body === "object" ? body : {};
  return Object.prototype.hasOwnProperty.call(b, "quizCorrectOrder");
}

/**
 * @param {Record<string, unknown> | null | undefined} body
 * @param {string | null | undefined} pollType
 */
function pollPatchRequestsOptionsChange(body, pollType) {
  const type = String(pollType || "").toUpperCase();
  if (type === "CONTEST_ENTRY") return false;
  const b = body && typeof body === "object" ? body : {};
  return Array.isArray(b.options);
}

/**
 * @param {unknown} raw
 * @returns {string | null}
 */
function normalizeRegieChangeablePollType(raw) {
  const t = String(raw || "")
    .trim()
    .toUpperCase();
  return REGIE_CHANGEABLE_POLL_TYPES.includes(t) ? t : null;
}

module.exports = {
  evaluatePollPatchGuards,
  pollPatchRequestsSoftFields,
  pollPatchRequestsQuizCorrectChange,
  pollPatchRequestsOptionsChange,
  normalizePollOptionLabels,
  validatePollOptionLabels,
  normalizeRegieChangeablePollType,
  REGIE_CHANGEABLE_POLL_TYPES,
  POLL_OPTIONS_MIN,
  POLL_OPTIONS_MAX,
};
