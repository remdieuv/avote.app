/**
 * GQ.2.0.1 — représentation fonctionnelle vs persistée des 5 types de questions.
 * LEAD n’est pas une valeur Prisma : type=SINGLE_CHOICE + leadEnabled=true.
 * CONTEST_ENTRY : type=CONTEST_ENTRY + leadEnabled=true (aligné create / live-add).
 */

const { normalizeRegieChangeablePollType } = require("./pollPatchGuards");

const PRISMA_POLL_TYPES = Object.freeze([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "CONTEST_ENTRY",
  "QUIZ",
  "RATING",
  "RANKING",
  "OPEN_TEXT",
  "WORD_CLOUD",
]);

/**
 * @param {{ type?: unknown; leadEnabled?: unknown } | null | undefined} poll
 * @returns {string}
 */
function pollLogicalType(poll) {
  const stored = String(poll?.type || "")
    .trim()
    .toUpperCase();
  if (stored === "CONTEST_ENTRY") return "CONTEST_ENTRY";
  if (stored === "LEAD" || Boolean(poll?.leadEnabled)) return "LEAD";
  if (
    stored === "MULTIPLE_CHOICE" ||
    stored === "QUIZ" ||
    stored === "SINGLE_CHOICE" ||
    stored === "RATING" ||
    stored === "RANKING" ||
    stored === "OPEN_TEXT" ||
    stored === "WORD_CLOUD"
  ) {
    return stored;
  }
  return stored || "SINGLE_CHOICE";
}

/**
 * @param {unknown} logicalType
 * @returns {{ prismaType: string; leadEnabled: boolean } | null}
 */
function persistPollLogicalType(logicalType) {
  const t = normalizeRegieChangeablePollType(logicalType);
  if (!t) return null;
  if (t === "LEAD") {
    return { prismaType: "SINGLE_CHOICE", leadEnabled: true };
  }
  if (t === "CONTEST_ENTRY") {
    return { prismaType: "CONTEST_ENTRY", leadEnabled: true };
  }
  return { prismaType: t, leadEnabled: false };
}

/**
 * @param {{
 *   poll?: { type?: unknown; leadEnabled?: unknown } | null;
 *   bodyType?: unknown;
 *   bodyHasType?: boolean;
 * }} input
 * @returns {{
 *   ok: boolean;
 *   status: number;
 *   error: string | null;
 *   currentLogicalType: string;
 *   nextLogicalType: string;
 *   wantsTypeChange: boolean;
 *   prismaType: string | null;
 *   leadEnabled: boolean | null;
 * }}
 */
function resolvePatchPollTypeChange(input = {}) {
  const currentLogicalType = pollLogicalType(input.poll);
  const currentPersist = persistPollLogicalType(currentLogicalType) || {
    prismaType: String(input.poll?.type || "SINGLE_CHOICE").toUpperCase(),
    leadEnabled: Boolean(input.poll?.leadEnabled),
  };

  if (!input.bodyHasType) {
    return {
      ok: true,
      status: 200,
      error: null,
      currentLogicalType,
      nextLogicalType: currentLogicalType,
      wantsTypeChange: false,
      prismaType: currentPersist.prismaType,
      leadEnabled: currentPersist.leadEnabled,
    };
  }

  const requested = normalizeRegieChangeablePollType(input.bodyType);
  if (!requested) {
    return {
      ok: false,
      status: 400,
      error: "Type de question non supporté.",
      currentLogicalType,
      nextLogicalType: currentLogicalType,
      wantsTypeChange: false,
      prismaType: null,
      leadEnabled: null,
    };
  }

  const persist = persistPollLogicalType(requested);
  const wantsTypeChange = requested !== currentLogicalType;
  return {
    ok: true,
    status: 200,
    error: null,
    currentLogicalType,
    nextLogicalType: requested,
    wantsTypeChange,
    prismaType: persist.prismaType,
    leadEnabled: persist.leadEnabled,
  };
}

/**
 * Effets persistés d’un changement de type (hors options / form body).
 * @param {string} nextLogicalType
 */
function typeChangePersistencePatch(nextLogicalType) {
  const persist = persistPollLogicalType(nextLogicalType);
  if (!persist) return null;
  /** @type {Record<string, unknown>} */
  const data = {
    type: persist.prismaType,
    leadEnabled: persist.leadEnabled,
  };
  if (nextLogicalType !== "CONTEST_ENTRY") {
    data.contestPrize = null;
    data.contestWinnerCount = 1;
  }
  if (nextLogicalType !== "QUIZ") {
    data.quizRevealed = false;
  }
  if (nextLogicalType !== "LEAD" && nextLogicalType !== "CONTEST_ENTRY") {
    data.formDefinition = null;
    data.formTemplateKey = null;
  }
  if (nextLogicalType !== "OPEN_TEXT") {
    data.openTextPublic = false;
  }
  return data;
}

module.exports = {
  PRISMA_POLL_TYPES,
  pollLogicalType,
  persistPollLogicalType,
  resolvePatchPollTypeChange,
  typeChangePersistencePatch,
};
