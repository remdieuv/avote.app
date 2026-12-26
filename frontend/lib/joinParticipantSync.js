/**
 * PERF.4.2 / PERF.4.3 — synchronisation `/join` : participation et GET événement.
 * Aucune règle métier de vote : uniquement la déduplication côté client.
 */

/** Plafond aligné sur le backend : une requête groupée par catalogue normal. */
export const JOIN_PARTICIPATION_BATCH_MAX = 100;

/**
 * @param {unknown} polls
 * @returns {string[]}
 */
export function joinCatalogPollIds(polls) {
  if (!Array.isArray(polls)) return [];
  const ids = [];
  const seen = new Set();
  for (const poll of polls) {
    const id = typeof poll?.id === "string" ? poll.id.trim() : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

/**
 * Clé stable du catalogue : l’identité du tableau n’entre pas en compte.
 * @param {unknown} polls
 */
export function joinCatalogPollIdsKey(polls) {
  return joinCatalogPollIds(polls).slice().sort().join(",");
}

/**
 * Questions à vérifier. Les ids déjà connus ou déjà votés localement sont exclus.
 *
 * @param {{
 *   sessionId?: unknown;
 *   previousSessionId?: unknown;
 *   pollIds?: unknown;
 *   checkedPollIds?: Iterable<string> | null;
 *   failedPollIds?: Iterable<string> | null;
 *   locallyVotedPollIds?: Iterable<string> | null;
 *   invalidated?: boolean;
 * }} input
 * @returns {string[]}
 */
export function planJoinParticipationChecks(input = {}) {
  const sessionId =
    typeof input.sessionId === "string" ? input.sessionId.trim() : "";
  if (!sessionId) return [];
  const previousSessionId =
    typeof input.previousSessionId === "string"
      ? input.previousSessionId.trim()
      : "";
  const sessionChanged =
    Boolean(previousSessionId) && previousSessionId !== sessionId;
  const reset = sessionChanged || input.invalidated === true;
  const checked = reset
    ? new Set()
    : new Set(
        [...(input.checkedPollIds || [])].map((id) => String(id || "").trim()),
      );
  const failed = new Set(
    [...(input.failedPollIds || [])].map((id) => String(id || "").trim()),
  );
  const voted = new Set(
    [...(input.locallyVotedPollIds || [])].map((id) => String(id || "").trim()),
  );
  const pollIds = Array.isArray(input.pollIds)
    ? input.pollIds.map((id) => String(id || "").trim()).filter(Boolean)
    : [];
  const needed = [];
  const seen = new Set();
  for (const id of pollIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    if (voted.has(id) && !failed.has(id) && !reset) continue;
    if (checked.has(id) && !failed.has(id)) continue;
    needed.push(id);
  }
  return needed;
}

/**
 * Découpe les identifiants à vérifier sans dépasser le plafond groupé.
 * @param {unknown} pollIds
 * @param {number} [max]
 * @returns {string[][]}
 */
export function chunkJoinParticipationPollIds(
  pollIds,
  max = JOIN_PARTICIPATION_BATCH_MAX,
) {
  const size = Number(max) > 0 ? Math.trunc(Number(max)) : JOIN_PARTICIPATION_BATCH_MAX;
  const ids = Array.isArray(pollIds)
    ? pollIds.map((id) => String(id || "").trim()).filter(Boolean)
    : [];
  const chunks = [];
  for (let i = 0; i < ids.length; i += size) {
    chunks.push(ids.slice(i, i + size));
  }
  return chunks;
}

/**
 * Une réponse de participation n’est applicable que pour la génération courante.
 * @param {{ generation?: unknown; currentGeneration?: unknown }} input
 */
export function shouldApplyJoinParticipationResponse(input = {}) {
  return Number(input.generation) === Number(input.currentGeneration);
}

/**
 * Interprète une réponse groupée. Les ids demandés mais absents restent en échec.
 * @param {{
 *   requestedPollIds?: unknown;
 *   statuses?: unknown;
 * }} input
 * @returns {{
 *   participatedPollIds: string[];
 *   checkedPollIds: string[];
 *   failedPollIds: string[];
 * }}
 */
export function readJoinParticipationBatch(input = {}) {
  const requested = Array.isArray(input.requestedPollIds)
    ? input.requestedPollIds.map((id) => String(id || "").trim()).filter(Boolean)
    : [];
  const byId = new Map();
  if (Array.isArray(input.statuses)) {
    for (const row of input.statuses) {
      const pollId = typeof row?.pollId === "string" ? row.pollId.trim() : "";
      if (!pollId) continue;
      byId.set(pollId, row.participated === true);
    }
  }
  const participatedPollIds = [];
  const checkedPollIds = [];
  const failedPollIds = [];
  const seen = new Set();
  for (const pollId of requested) {
    if (seen.has(pollId)) continue;
    seen.add(pollId);
    if (!byId.has(pollId)) {
      failedPollIds.push(pollId);
      continue;
    }
    checkedPollIds.push(pollId);
    if (byId.get(pollId) === true) participatedPollIds.push(pollId);
  }
  return { participatedPollIds, checkedPollIds, failedPollIds };
}

/**
 * Une réponse GET n’est applicable que si elle appartient à la génération courante.
 * @param {{ generation?: unknown; currentGeneration?: unknown }} input
 */
export function shouldApplyJoinMetaResponse(input = {}) {
  return Number(input.generation) === Number(input.currentGeneration);
}

/**
 * Si un événement live est arrivé après le départ du GET, les axes socket restent prioritaires.
 * @param {{ fetchStartedAt?: unknown; liveTouchedAt?: unknown }} input
 */
export function shouldKeepJoinLiveAxesFromSocket(input = {}) {
  return Number(input.liveTouchedAt) > Number(input.fetchStartedAt);
}

/**
 * Le `connect` Socket.IO ne recharge pas l’événement : le snapshot `join_event` suit.
 * @returns {boolean}
 */
export function shouldJoinFetchMetaOnSocketConnect() {
  return false;
}

/**
 * Le snapshot et les `event_live_updated` restent une réconciliation catalogue / quiz.
 * @returns {boolean}
 */
export function shouldJoinFetchMetaOnLiveEvent() {
  return true;
}

/**
 * File de réconciliation : un GET à la fois, puis un suivi si un événement arrive pendant le GET.
 */
export function createJoinMetaReconcileController(runFetch) {
  let inFlight = false;
  let dirty = false;

  async function flush() {
    if (inFlight) {
      dirty = true;
      return;
    }
    inFlight = true;
    dirty = false;
    try {
      await runFetch();
    } finally {
      inFlight = false;
      if (dirty) {
        dirty = false;
        await flush();
      }
    }
  }

  return {
    schedule: () => flush(),
    isInFlight: () => inFlight,
  };
}
