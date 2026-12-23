/**
 * GQ.1 — helpers FE description facultative (alignés backend/lib/pollDescription.js).
 */

export const POLL_DESCRIPTION_MAX_LENGTH = 1000;

export const POLL_DESCRIPTION_LABEL = "Description (facultative)";

export const POLL_DESCRIPTION_HELP =
  "Apportez des précisions ou des informations complémentaires à votre question.";

export const POLL_DESCRIPTION_VOTES_CONFIRM =
  "Cette question a déjà reçu des votes. Modifier sa description peut changer le contexte dans lequel les participants ont voté. Les votes et les résultats existants seront conservés.";

export const DESCRIPTION_OPEN_VOTE_ERROR =
  "La description ne peut pas être modifiée tant que cette question est ouverte aux votes.";

export const POLL_DESCRIPTION_CONTRIBUTIONS_CONFIRM =
  "Cette question a déjà reçu des contributions. Modifier sa description peut changer le contexte dans lequel les participants ont contribué. Les contributions existantes seront conservées.";

/**
 * @param {unknown} pollType
 */
export function pollDescriptionConfirmForType(pollType) {
  const type = String(pollType || "").toUpperCase();
  if (type === "OPEN_TEXT" || type === "WORD_CLOUD") {
    return POLL_DESCRIPTION_CONTRIBUTIONS_CONFIRM;
  }
  return POLL_DESCRIPTION_VOTES_CONFIRM;
}

/**
 * @param {unknown} raw
 * @returns {string | null}
 */
export function normalizePollDescriptionClient(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "string") return null;
  const value = raw.replace(/^\s+/, "").replace(/\s+$/, "");
  return value || null;
}

/**
 * @param {unknown} raw
 * @returns {{ ok: boolean; error: string | null; value: string | null }}
 */
export function validatePollDescriptionClient(raw) {
  if (raw === null || raw === undefined) {
    return { ok: true, error: null, value: null };
  }
  if (typeof raw !== "string") {
    return {
      ok: false,
      error: "La description doit être du texte.",
      value: null,
    };
  }
  const value = normalizePollDescriptionClient(raw);
  if (value != null && value.length > POLL_DESCRIPTION_MAX_LENGTH) {
    return {
      ok: false,
      error: `Maximum ${POLL_DESCRIPTION_MAX_LENGTH} caractères.`,
      value: null,
    };
  }
  return { ok: true, error: null, value };
}

/**
 * @param {string | null | undefined} current
 * @param {string | null | undefined} nextRaw
 */
export function isPollDescriptionUnchangedClient(current, nextRaw) {
  const cur =
    typeof current === "string" && current.length > 0 ? current : null;
  const nxt = normalizePollDescriptionClient(nextRaw);
  return cur === nxt;
}

/**
 * Live : vote OPEN + ACTIVE + antenne.
 * Libre-service : selfServiceVotable / canAccept.
 * @param {{
 *   isLocked?: unknown;
 *   consultationMode?: unknown;
 *   voteState?: unknown;
 *   activePollId?: unknown;
 *   pollId?: unknown;
 *   pollStatus?: unknown;
 *   selfServiceOpen?: unknown;
 *   selfServiceVotable?: unknown;
 * }} input
 */
export function isPollOpenForVotesClient(input = {}) {
  if (Boolean(input.isLocked)) return false;
  const mode = String(input.consultationMode || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  if (mode === "self_service") {
    if (typeof input.selfServiceVotable === "boolean") {
      return input.selfServiceVotable;
    }
    const status = String(input.pollStatus || "").toUpperCase();
    return Boolean(input.selfServiceOpen) && status === "ACTIVE";
  }
  const voteOpen =
    String(input.voteState || "").toLowerCase() === "open" ||
    String(input.voteState || "").toUpperCase() === "OPEN";
  const pollActive = String(input.pollStatus || "").toUpperCase() === "ACTIVE";
  const onAntenna =
    String(input.activePollId || "") === String(input.pollId || "") &&
    Boolean(input.pollId);
  return voteOpen && pollActive && onAntenna;
}
