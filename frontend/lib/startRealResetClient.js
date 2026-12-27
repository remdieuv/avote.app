/**
 * Passage TEST → RÉEL — confirmation organisateur + clear marqueurs participant.
 */

const START_REAL_WIPE_FOOTER =
  `Toutes les données de répétition seront supprimées définitivement : ` +
  `votes, résultats, leads, participations et tirages de concours, ` +
  `historique des réponses.\n\n` +
  `L’événement reviendra à la question 1, en attente d’ouverture. ` +
  `Les questions, bonnes réponses Quiz, ordre, configuration et liens (QR) sont conservés.`;

/**
 * Confirmation start-real offre gratuite (10 participants).
 * @returns {string}
 */
export function getStartRealFreeConfirmMessage() {
  return (
    `Passer en live réel gratuit (10 participants) ?\n\n` +
    `Aucun paiement ni pack ne sera consommé. Vous pourrez recharger la capacité à tout moment.\n\n` +
    START_REAL_WIPE_FOOTER
  );
}

/**
 * @param {number | string} packOrPlan
 * @returns {string}
 */
export function getStartRealConfirmMessage(packOrPlan) {
  const n = Number(packOrPlan);
  const packLabel = Number.isFinite(n) && n > 0
    ? `${Math.trunc(n)} participants`
    : String(packOrPlan || "sélectionné");
  return (
    `Passer en live réel avec le pack ${packLabel} ?\n\n` +
    `1 activation sera consommée (${packLabel}).\n\n` +
    START_REAL_WIPE_FOOTER
  );
}

/** @param {string} pollId */
export function votedPollLocalStorageKey(pollId) {
  return `avote_voted_poll_${String(pollId || "").trim()}`;
}

/** @param {string} eventId */
export function eventModeStorageKey(eventId) {
  return `avote_event_mode_${String(eventId || "").trim()}`;
}

/**
 * @param {string} eventId
 * @param {Storage | null | undefined} localStorage
 * @returns {"test" | "real" | null}
 */
export function readStoredEventMode(eventId, localStorage) {
  const id = String(eventId || "").trim();
  if (!id || !localStorage) return null;
  try {
    const raw = localStorage.getItem(eventModeStorageKey(id));
    if (raw === "test" || raw === "real") return raw;
  } catch {
    // ignore
  }
  return null;
}

/**
 * @param {string} eventId
 * @param {boolean} isLiveConsumed
 * @param {Storage | null | undefined} localStorage
 */
export function writeStoredEventMode(eventId, isLiveConsumed, localStorage) {
  const id = String(eventId || "").trim();
  if (!id || !localStorage) return;
  try {
    localStorage.setItem(eventModeStorageKey(id), isLiveConsumed ? "real" : "test");
  } catch {
    // ignore
  }
}

/** @param {string} pollId */
export function votedOptionsLocalStorageKey(pollId) {
  return `avote_voted_options_poll_${String(pollId || "").trim()}`;
}

/**
 * Clear marqueurs locaux uniquement au passage TEST → RÉEL (pas au refresh RÉEL).
 * @param {{ wasTestMode?: boolean | null; isLiveConsumedNow?: boolean | null }} input
 */
export function shouldClearParticipantMarkersOnStartReal(input = {}) {
  return input.wasTestMode === true && input.isLiveConsumedNow === true;
}

/**
 * Clear si la page a vu le TEST, ou si cet événement était mémorisé en TEST
 * et qu’il est maintenant RÉEL. Un chargement déjà RÉEL sans mémoire TEST
 * ne doit pas effacer des participations réelles.
 * @param {{
 *   wasTestMode?: boolean | null;
 *   storedMode?: "test" | "real" | null;
 *   isLiveConsumedNow?: boolean | null;
 * }} input
 */
export function shouldClearParticipantMarkersAfterEventMode(input = {}) {
  if (input.isLiveConsumedNow !== true) return false;
  if (input.wasTestMode === true) return true;
  return input.storedMode === "test";
}

/**
 * Ancien marqueur local sans clé de mode, ou MODE TEST : le lot serveur
 * doit pouvoir corriger un statut local. Un RÉEL déjà mémorisé n’est pas
 * réinterrogé question par question.
 * @param {{
 *   isLiveConsumedNow?: boolean | null;
 *   storedMode?: "test" | "real" | null;
 * }} input
 */
export function shouldReconcileLocalMarkersWithServer(input = {}) {
  if (input.isLiveConsumedNow !== true) return false;
  return input.storedMode !== "real";
}

/**
 * Catalogue libre-service : en TEST, le lot serveur peut corriger un marqueur
 * local après rejeu. En RÉEL déjà mémorisé, PERF.4.2 reste inchangé.
 * @param {{
 *   isLiveConsumedNow?: boolean | null;
 *   storedMode?: "test" | "real" | null;
 * }} input
 */
export function shouldReconcileSelfServiceMarkersWithServer(input = {}) {
  if (input.isLiveConsumedNow === false) return true;
  return shouldReconcileLocalMarkersWithServer(input);
}

/**
 * Signal explicite de rejeu TEST, porté par les payloads live existants.
 * @param {unknown} payload
 * @returns {string}
 */
export function readParticipationResetPollId(payload) {
  if (!payload || typeof payload !== "object") return "";
  const raw = /** @type {{ participationResetPollId?: unknown }} */ (payload)
    .participationResetPollId;
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * Rejeu TEST fiable : la même question avait des participations, puis le
 * compteur serveur retombe à zéro. Une fermeture, un affichage de résultats
 * ou une modération ne remet pas ce compteur à zéro.
 * @param {{
 *   isTestMode?: boolean | null;
 *   previousPollId?: unknown;
 *   nextPollId?: unknown;
 *   previousVotersCount?: unknown;
 *   nextVotersCount?: unknown;
 * }} input
 */
export function didTestPollParticipationWipe(input = {}) {
  if (input.isTestMode !== true) return false;
  const previousPollId =
    typeof input.previousPollId === "string" ? input.previousPollId.trim() : "";
  const nextPollId =
    typeof input.nextPollId === "string" ? input.nextPollId.trim() : "";
  if (!previousPollId || previousPollId !== nextPollId) return false;
  const previous = Math.max(0, Number(input.previousVotersCount) || 0);
  const next = Math.max(0, Number(input.nextVotersCount) || 0);
  return previous > 0 && next === 0;
}

/**
 * @param {{
 *   catalogPolls?: Array<{ id?: unknown }> | null;
 *   pastPolls?: Array<{ id?: unknown }> | null;
 *   extraIds?: unknown;
 * }} input
 * @returns {string[]}
 */
export function collectStartRealPollIds(input = {}) {
  const ids = [];
  const seen = new Set();
  const push = (value) => {
    const id = typeof value === "string" ? value.trim() : "";
    if (!id || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  };
  for (const poll of Array.isArray(input.catalogPolls) ? input.catalogPolls : []) {
    push(poll?.id);
  }
  for (const poll of Array.isArray(input.pastPolls) ? input.pastPolls : []) {
    push(poll?.id);
  }
  const extra = Array.isArray(input.extraIds) ? input.extraIds : [];
  for (const id of extra) push(id);
  return ids;
}

/**
 * @param {{
 *   pollIds?: string[] | null;
 *   voterSessionId?: string | null;
 *   localStorage?: Storage | null;
 *   sessionStorage?: Storage | null;
 *   leadDraftKeyFn?: (pollId: string, voterSessionId: string) => string;
 *   leadSubmittedKeyFn?: (pollId: string, voterSessionId: string) => string;
 * }} input
 * @returns {{ clearedVoteKeys: number; clearedLeadKeys: number }}
 */
export function clearParticipantRepetitionMarkers(input = {}) {
  const pollIds = Array.isArray(input.pollIds)
    ? [
        ...new Set(
          input.pollIds.map((x) => String(x || "").trim()).filter(Boolean),
        ),
      ]
    : [];
  const ls = input.localStorage ?? null;
  const ss = input.sessionStorage ?? null;
  const voterSessionId = String(input.voterSessionId || "").trim();
  let clearedVoteKeys = 0;
  let clearedLeadKeys = 0;
  for (const pollId of pollIds) {
    if (ls) {
      try {
        ls.removeItem(votedPollLocalStorageKey(pollId));
        ls.removeItem(votedOptionsLocalStorageKey(pollId));
        clearedVoteKeys += 2;
      } catch {
        // navigation privée
      }
    }
    if (ss && voterSessionId) {
      try {
        const draftFn = input.leadDraftKeyFn;
        const submittedFn = input.leadSubmittedKeyFn;
        if (typeof draftFn === "function") {
          ss.removeItem(draftFn(pollId, voterSessionId));
          clearedLeadKeys += 1;
        }
        if (typeof submittedFn === "function") {
          ss.removeItem(submittedFn(pollId, voterSessionId));
          clearedLeadKeys += 1;
        }
      } catch {
        // ignore
      }
    }
  }
  return { clearedVoteKeys, clearedLeadKeys };
}
