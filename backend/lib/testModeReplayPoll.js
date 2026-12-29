/**
 * LOT-4 correctif — « Rejouer la question » (MODE TEST uniquement).
 * Miroir CommonJS des helpers FE (éligibilité + patch événement).
 */

function isReplayContestPoll(poll = {}) {
  return String(poll.type ?? "").toUpperCase() === "CONTEST_ENTRY";
}

function isReplayLeadPoll(poll = {}) {
  return Boolean(poll.leadEnabled) && !isReplayContestPoll(poll);
}

function isPollAlreadyPlayedForReplay(poll = {}) {
  const status = String(poll.status ?? "").toUpperCase();
  if (status === "ARCHIVED") return false;
  if (status === "CLOSED") return true;
  if (Math.max(0, Number(poll.voteCount) || 0) > 0) return true;
  if (Math.max(0, Number(poll.leadCount) || 0) > 0) return true;
  if (Math.max(0, Number(poll.contestDrawCount) || 0) > 0) return true;
  if (Math.max(0, Number(poll.rankingCount) || 0) > 0) return true;
  if (Math.max(0, Number(poll.contributionCount) || 0) > 0) return true;
  return false;
}

/**
 * @param {{
 *   isTestMode?: boolean;
 *   voteState?: string | null;
 *   eventFinished?: boolean;
 *   eventLocked?: boolean;
 *   poll?: object | null;
 *   voteCount?: number;
 *   rankingCount?: number;
 *   contributionCount?: number;
 *   leadCount?: number;
 *   contestDrawCount?: number;
 * }} input
 */
function canReplayTestPollOnServer(input = {}) {
  if (input.isTestMode !== true) {
    return { ok: false, status: 403, error: "Rejeu disponible uniquement en MODE TEST." };
  }
  if (input.eventLocked === true) {
    return { ok: false, status: 403, error: "Événement verrouillé." };
  }
  if (input.eventFinished === true) {
    return { ok: false, status: 400, error: "Événement terminé." };
  }
  if (String(input.voteState ?? "").toUpperCase() === "OPEN") {
    return {
      ok: false,
      status: 409,
      error: "Impossible de rejouer pendant qu’un vote est ouvert.",
    };
  }
  const poll = input.poll
    ? {
        ...input.poll,
        voteCount: input.voteCount ?? input.poll.voteCount,
        rankingCount: input.rankingCount ?? input.poll.rankingCount,
        contributionCount:
          input.contributionCount ?? input.poll.contributionCount,
        leadCount: input.leadCount ?? input.poll.leadCount,
        contestDrawCount:
          input.contestDrawCount ?? input.poll.contestDrawCount,
      }
    : null;
  if (!poll || !isPollAlreadyPlayedForReplay(poll)) {
    return {
      ok: false,
      status: 400,
      error: "Cette question n’a pas encore été jouée.",
    };
  }
  return { ok: true };
}

/**
 * Rejeu Libre-service : pause obligatoire, au moins une participation réelle.
 * @param {{
 *   isTestMode?: boolean;
 *   selfServiceOpen?: boolean;
 *   eventFinished?: boolean;
 *   eventLocked?: boolean;
 *   participationCount?: number;
 *   poll?: { status?: string | null } | null;
 * }} input
 */
function canReplaySelfServicePollOnServer(input = {}) {
  if (input.isTestMode !== true) {
    return { ok: false, status: 403, error: "Rejeu disponible uniquement en MODE TEST." };
  }
  if (input.eventLocked === true) {
    return { ok: false, status: 403, error: "Événement verrouillé." };
  }
  if (input.eventFinished === true) {
    return { ok: false, status: 400, error: "Événement terminé." };
  }
  if (input.selfServiceOpen === true) {
    return {
      ok: false,
      status: 409,
      error: "Mettez la consultation en pause pour rejouer cette question.",
    };
  }
  const status = String(input.poll?.status ?? "").toUpperCase();
  if (!input.poll || status === "ARCHIVED") {
    return { ok: false, status: 400, error: "Cette question n’a pas encore été jouée." };
  }
  if (Math.max(0, Number(input.participationCount) || 0) < 1) {
    return {
      ok: false,
      status: 400,
      error: "Cette question n’a pas encore été jouée.",
    };
  }
  return { ok: true };
}

function getReplayTestPollDeletionPlan(poll = {}) {
  const contest = isReplayContestPoll(poll);
  const lead = isReplayLeadPoll(poll);
  const quiz = String(poll.type ?? "").toUpperCase() === "QUIZ";
  return {
    deleteVotes: true,
    deleteLeads: lead || contest,
    deleteContestDrawsAndWinners: contest,
    deleteRankings: true,
    deleteContributions: true,
    deleteWordTerms: true,
    deleteContributionReports: true,
    resetQuizRevealed: quiz || true,
    otherPollsUntouched: true,
  };
}

/**
 * Signal public de rejeu TEST. Aucune donnée de participation ni de modération.
 * @param {unknown} pollId
 * @returns {{ participationResetPollId: string } | null}
 */
function participationResetSignal(pollId) {
  const id = typeof pollId === "string" ? pollId.trim() : "";
  if (!id) return null;
  return { participationResetPollId: id };
}

/**
 * @param {object | null | undefined} payload
 * @param {unknown} pollId
 */
function attachParticipationResetSignal(payload, pollId) {
  if (!payload || typeof payload !== "object") return payload;
  const signal = participationResetSignal(pollId);
  if (!signal) return payload;
  return { ...payload, ...signal };
}

/**
 * @param {{ pollId: string; screenDisplayState?: string | null }} input
 */
function buildReplayTestPollEventPatch(input) {
  const pollId = String(input.pollId || "").trim();
  const sds = String(input.screenDisplayState ?? "").toUpperCase();
  /** @type {Record<string, unknown>} */
  const data = {
    activePollId: pollId,
    voteState: "CLOSED",
    displayState: "WAITING",
    liveState: "WAITING",
    autoRevealShowResultsAt: null,
    questionTimerTotalSec: null,
    questionTimerAccumulatedSec: 0,
    questionTimerStartedAt: null,
    questionTimerIsPaused: true,
  };
  if (sds !== "BLACK") {
    data.screenDisplayState = null;
  }
  return data;
}

module.exports = {
  isReplayContestPoll,
  isReplayLeadPoll,
  isPollAlreadyPlayedForReplay,
  canReplayTestPollOnServer,
  canReplaySelfServicePollOnServer,
  getReplayTestPollDeletionPlan,
  buildReplayTestPollEventPatch,
  participationResetSignal,
  attachParticipationResetSignal,
};
