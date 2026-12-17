/**
 * GQ.1 — description facultative d’une question (Poll.description).
 * Texte simple multiligne, max 1000 car., normalisation null / vide cohérente.
 */

const POLL_DESCRIPTION_MAX_LENGTH = 1000;

const DESCRIPTION_OPEN_VOTE_ERROR =
  "La description ne peut pas être modifiée tant que cette question est ouverte aux votes.";

/**
 * Normalise une valeur saisie vers string|null (sans valider la longueur).
 * Conserve les retours à la ligne internes ; trim des extrémités.
 * Chaîne vide / espaces seuls → null.
 * @param {unknown} raw
 * @returns {{ ok: true; value: string | null } | { ok: false; error: string }}
 */
function parsePollDescriptionInput(raw) {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw !== "string") {
    return {
      ok: false,
      error: "description doit être une chaîne de caractères ou null.",
    };
  }
  const value = raw.replace(/^\s+/, "").replace(/\s+$/, "");
  if (!value) {
    return { ok: true, value: null };
  }
  return { ok: true, value };
}

/**
 * Valide + normalise. Rejette si > max (pas de troncature).
 * @param {unknown} raw
 * @returns {{ ok: true; value: string | null } | { ok: false; error: string; status: number }}
 */
function normalizePollDescription(raw) {
  const parsed = parsePollDescriptionInput(raw);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error, status: 400 };
  }
  if (parsed.value != null && parsed.value.length > POLL_DESCRIPTION_MAX_LENGTH) {
    return {
      ok: false,
      error: `description : maximum ${POLL_DESCRIPTION_MAX_LENGTH} caractères.`,
      status: 400,
    };
  }
  return { ok: true, value: parsed.value };
}

/**
 * Pour PATCH : champ absent → no-op ; présent → normaliser.
 * @param {Record<string, unknown> | null | undefined} body
 */
function resolvePollDescriptionPatch(body) {
  const b = body && typeof body === "object" ? body : {};
  if (!Object.prototype.hasOwnProperty.call(b, "description")) {
    return {
      present: false,
      ok: true,
      value: null,
      error: null,
      status: 200,
    };
  }
  const norm = normalizePollDescription(b.description);
  if (!norm.ok) {
    return {
      present: true,
      ok: false,
      value: null,
      error: norm.error,
      status: norm.status || 400,
    };
  }
  return {
    present: true,
    ok: true,
    value: norm.value,
    error: null,
    status: 200,
  };
}

/**
 * Égalité après normalisation (détecte no-op PATCH).
 * @param {string | null | undefined} current
 * @param {string | null} next
 */
function isPollDescriptionUnchanged(current, next) {
  const cur =
    typeof current === "string" && current.length > 0 ? current : null;
  const nxt = next == null || next === "" ? null : next;
  return cur === nxt;
}

/**
 * Question actuellement ouverte aux votes ?
 * Live : voteState OPEN + poll ACTIVE + antenne (activePollId).
 * Libre-service : canAcceptSelfServiceVote.
 *
 * @param {{
 *   consultationMode?: unknown;
 *   voteState?: unknown;
 *   activePollId?: unknown;
 *   pollId?: unknown;
 *   pollStatus?: unknown;
 *   pollType?: unknown;
 *   selfServiceOpen?: unknown;
 *   selectedPollIds?: unknown;
 *   isLocked?: unknown;
 *   canAcceptSelfServiceVote?: (input: Record<string, unknown>) => { ok: boolean };
 * }} input
 */
function isPollOpenForVotes(input = {}) {
  if (Boolean(input.isLocked)) return false;

  const mode = String(input.consultationMode || "")
    .trim()
    .toUpperCase()
    .replace(/-/g, "_");
  const isSelfService = mode === "SELF_SERVICE";

  if (isSelfService) {
    const fn = input.canAcceptSelfServiceVote;
    if (typeof fn !== "function") return false;
    return Boolean(
      fn({
        mode: input.consultationMode,
        selfServiceOpen: input.selfServiceOpen,
        isLocked: input.isLocked,
        pollStatus: input.pollStatus,
        pollType: input.pollType,
        pollId: input.pollId,
        selectedPollIds: input.selectedPollIds,
      })?.ok,
    );
  }

  const voteOpen = String(input.voteState || "").toUpperCase() === "OPEN";
  const pollActive = String(input.pollStatus || "").toUpperCase() === "ACTIVE";
  const onAntenna =
    String(input.activePollId || "") === String(input.pollId || "") &&
    Boolean(input.pollId);
  return voteOpen && pollActive && onAntenna;
}

/**
 * Guard dédié changement de description.
 * @param {{
 *   isLocked?: unknown;
 *   descriptionChanging?: unknown;
 *   pollOpenForVotes?: unknown;
 * }} input
 */
function evaluatePollDescriptionChangeGuards(input = {}) {
  if (!Boolean(input.descriptionChanging)) {
    return { ok: true, status: 200, error: null };
  }
  if (Boolean(input.isLocked)) {
    return {
      ok: false,
      status: 403,
      error: "Cet événement est terminé et ne peut plus être modifié.",
    };
  }
  if (Boolean(input.pollOpenForVotes)) {
    return {
      ok: false,
      status: 409,
      error: DESCRIPTION_OPEN_VOTE_ERROR,
    };
  }
  return { ok: true, status: 200, error: null };
}

module.exports = {
  POLL_DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_OPEN_VOTE_ERROR,
  parsePollDescriptionInput,
  normalizePollDescription,
  resolvePollDescriptionPatch,
  isPollDescriptionUnchanged,
  isPollOpenForVotes,
  evaluatePollDescriptionChangeGuards,
};
