/**
 * Régie — guards UI playlist (↑↓ / supprimer), miroir backend.
 */

import { isSelfServiceCatalogType } from "./consultationMode.js";

export const ARTICLE_REFERENCE_DELETE_ERROR =
  "Cette question est utilisée dans un article de votre événement. Retirez-la de l'article avant de pouvoir la supprimer.";

export const OPEN_VOTE_DELETE_ERROR =
  "Impossible de supprimer une question ouverte au vote.";

/**
 * @param {unknown} n
 * @returns {number}
 */
function asNonNegInt(n) {
  const v = Math.max(0, Math.trunc(Number(n) || 0));
  return Number.isFinite(v) ? v : 0;
}

/**
 * @param {{
 *   status?: unknown;
 *   voteCount?: unknown;
 *   leadsCount?: unknown;
 *   contestDrawsCount?: unknown;
 *   contestWinnersCount?: unknown;
 *   quizRevealed?: unknown;
 * }} [input]
 */
export function pollHasDiffusionHistory(input = {}) {
  const status = String(input.status || "").toUpperCase();
  if (status === "ACTIVE" || status === "CLOSED" || status === "ARCHIVED") {
    return true;
  }
  if (Boolean(input.quizRevealed)) return true;
  if (asNonNegInt(input.voteCount) > 0) return true;
  if (asNonNegInt(input.leadsCount) > 0) return true;
  if (asNonNegInt(input.contestDrawsCount) > 0) return true;
  if (asNonNegInt(input.contestWinnersCount) > 0) return true;
  return false;
}

/**
 * @param {{
 *   voteCount?: unknown;
 *   leadsCount?: unknown;
 *   contestDrawsCount?: unknown;
 *   contestWinnersCount?: unknown;
 *   quizRevealed?: unknown;
 * }} [input]
 */
export function pollHasTestWipeData(input = {}) {
  return (
    asNonNegInt(input.voteCount) > 0 ||
    asNonNegInt(input.leadsCount) > 0 ||
    asNonNegInt(input.contestDrawsCount) > 0 ||
    asNonNegInt(input.contestWinnersCount) > 0 ||
    Boolean(input.quizRevealed)
  );
}

/**
 * @param {{
 *   voteCount?: unknown;
 *   leadsCount?: unknown;
 *   contestDrawsCount?: unknown;
 *   contestWinnersCount?: unknown;
 *   quizRevealed?: unknown;
 * }} [input]
 */
export function buildTestWipeConfirmMessage(input = {}) {
  const parts = [];
  const votes = asNonNegInt(input.voteCount);
  const leads = asNonNegInt(input.leadsCount);
  const draws = asNonNegInt(input.contestDrawsCount);
  const winners = asNonNegInt(input.contestWinnersCount);
  if (votes > 0) parts.push(votes === 1 ? "1 vote" : `${votes} votes`);
  if (leads > 0) {
    parts.push(
      leads === 1 ? "1 contact ou inscription" : `${leads} contacts ou inscriptions`,
    );
  }
  if (draws > 0) {
    parts.push(draws === 1 ? "1 tirage au sort" : `${draws} tirages au sort`);
  }
  if (winners > 0) parts.push(winners === 1 ? "1 gagnant" : `${winners} gagnants`);
  if (Boolean(input.quizRevealed)) parts.push("la bonne réponse du quiz révélée");
  const detail = parts.length > 0 ? parts.join(", ") : "des données de test";
  return `Cette question contient ${detail}. La suppression est définitive et effacera ces données de test. Confirmer ?`;
}

/**
 * Miroir de isPollOpenForVotes / canAcceptSelfServiceVote.
 * @param {{
 *   isLocked?: unknown;
 *   consultationMode?: unknown;
 *   voteState?: unknown;
 *   activePollId?: unknown;
 *   pollId?: unknown;
 *   pollStatus?: unknown;
 *   pollType?: unknown;
 *   selfServiceOpen?: unknown;
 *   selectedPollIds?: unknown;
 * }} [input]
 */
export function isRegiePollOpenForVotes(input = {}) {
  if (Boolean(input.isLocked)) return false;
  const mode = String(input.consultationMode || "")
    .trim()
    .toUpperCase()
    .replace(/-/g, "_");
  if (mode === "SELF_SERVICE" || mode === "SELFSERVICE") {
    if (!Boolean(input.selfServiceOpen)) return false;
    const status = String(input.pollStatus || "").toUpperCase();
    if (status !== "ACTIVE" || status === "ARCHIVED") return false;
    if (!isSelfServiceCatalogType(input.pollType)) return false;
    const pollId = String(input.pollId || "").trim();
    const selected = Array.isArray(input.selectedPollIds)
      ? input.selectedPollIds.map((id) => String(id || "").trim())
      : [];
    return Boolean(pollId) && selected.includes(pollId);
  }
  const voteOpen = String(input.voteState || "").toUpperCase() === "OPEN";
  const pollActive = String(input.pollStatus || "").toUpperCase() === "ACTIVE";
  const onAntenna =
    String(input.activePollId || "") === String(input.pollId || "") &&
    Boolean(input.pollId);
  return voteOpen && pollActive && onAntenna;
}

/**
 * @param {{
 *   isLocked?: unknown;
 *   isLiveConsumed?: unknown;
 *   isActivePoll?: unknown;
 *   pollOpenForVotes?: unknown;
 *   articleReferenced?: unknown;
 *   consultationMode?: unknown;
 *   voteState?: unknown;
 *   activePollId?: unknown;
 *   pollId?: unknown;
 *   pollStatus?: unknown;
 *   pollType?: unknown;
 *   selfServiceOpen?: unknown;
 *   selectedPollIds?: unknown;
 *   indexZeroBased?: unknown;
 *   totalPolls?: unknown;
 *   voteCount?: unknown;
 *   status?: unknown;
 *   leadsCount?: unknown;
 *   contestDrawsCount?: unknown;
 *   contestWinnersCount?: unknown;
 *   quizRevealed?: unknown;
 * }} [input]
 */
export function getRegiePlaylistActionState(input = {}) {
  const eventLocked = Boolean(input.isLocked);
  const inTestMode = input.isLiveConsumed === false;
  const inRealMode = input.isLiveConsumed === true;
  const isActivePoll = Boolean(input.isActivePoll);
  const pollOpenForVotes =
    input.pollOpenForVotes === true ||
    isRegiePollOpenForVotes({
      isLocked: input.isLocked,
      consultationMode: input.consultationMode,
      voteState: input.voteState,
      activePollId: input.activePollId,
      pollId: input.pollId,
      pollStatus: input.pollStatus ?? input.status,
      pollType: input.pollType,
      selfServiceOpen: input.selfServiceOpen,
      selectedPollIds: input.selectedPollIds,
    });
  const articleReferenced = Boolean(input.articleReferenced);
  const index = Math.max(0, Math.trunc(Number(input.indexZeroBased) || 0));
  const total = Math.max(0, Math.trunc(Number(input.totalPolls) || 0));
  const voteCount = asNonNegInt(input.voteCount);
  const hasVotes = voteCount > 0;
  const hasDiffusionHistory = pollHasDiffusionHistory({
    status: input.status,
    voteCount,
    leadsCount: input.leadsCount,
    contestDrawsCount: input.contestDrawsCount,
    contestWinnersCount: input.contestWinnersCount,
    quizRevealed: input.quizRevealed,
  });
  const hasTestWipeData = pollHasTestWipeData({
    voteCount,
    leadsCount: input.leadsCount,
    contestDrawsCount: input.contestDrawsCount,
    contestWinnersCount: input.contestWinnersCount,
    quizRevealed: input.quizRevealed,
  });

  const reorderBlockedReason = eventLocked
    ? "Événement verrouillé : la playlist ne peut plus être modifiée."
    : null;
  const canReorderPlaylist = !eventLocked;
  const canMoveUp = canReorderPlaylist && total > 1 && index > 0;
  const canMoveDown = canReorderPlaylist && total > 1 && index < total - 1;

  /** @type {string | null} */
  let deleteBlockedReason = null;
  let canDelete = true;
  let requiresWipeConfirm = false;

  if (eventLocked) {
    canDelete = false;
    deleteBlockedReason =
      "Événement verrouillé : aucune suppression n’est possible.";
  } else if (isActivePoll) {
    canDelete = false;
    deleteBlockedReason =
      "Impossible de supprimer la question à l’antenne. Passez d’abord à une autre question.";
  } else if (pollOpenForVotes) {
    canDelete = false;
    deleteBlockedReason = OPEN_VOTE_DELETE_ERROR;
  } else if (articleReferenced) {
    canDelete = false;
    deleteBlockedReason = ARTICLE_REFERENCE_DELETE_ERROR;
  } else if (inTestMode && hasTestWipeData) {
    canDelete = true;
    requiresWipeConfirm = true;
  } else if (inRealMode && hasVotes) {
    canDelete = false;
    deleteBlockedReason =
      "Mode réel : une question ayant reçu des votes ne peut pas être supprimée.";
  } else if (inRealMode && hasDiffusionHistory) {
    canDelete = false;
    deleteBlockedReason =
      "Mode réel : une question déjà diffusée ne peut pas être supprimée.";
  }

  /** @type {string | null} */
  let deleteConfirmMessage = null;
  if (canDelete) {
    if (requiresWipeConfirm) {
      deleteConfirmMessage = buildTestWipeConfirmMessage({
        voteCount,
        leadsCount: input.leadsCount,
        contestDrawsCount: input.contestDrawsCount,
        contestWinnersCount: input.contestWinnersCount,
        quizRevealed: input.quizRevealed,
      });
    } else {
      deleteConfirmMessage =
        "Supprimer cette question de la playlist ? Cette action est irréversible.";
    }
  }

  return {
    eventLocked,
    inTestMode,
    inRealMode,
    isActivePoll,
    canReorderPlaylist,
    canMoveUp,
    canMoveDown,
    canDelete,
    requiresWipeConfirm,
    deleteBlockedReason,
    reorderBlockedReason,
    deleteConfirmMessage,
  };
}

/**
 * Calcule l’ordre local après ↑/↓ (pour tests / preview).
 * @param {Array<{ id?: string }>} pollsOrdered
 * @param {string} pollId
 * @param {"up"|"down"} direction
 */
export function previewPlaylistReorder(pollsOrdered, pollId, direction) {
  const list = Array.isArray(pollsOrdered) ? [...pollsOrdered] : [];
  const ids = list.map((p) => String(p?.id || ""));
  const i = ids.indexOf(String(pollId || ""));
  if (i < 0) return list;
  const j = direction === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  const tmp = next[i];
  next[i] = next[j];
  next[j] = tmp;
  return next;
}
