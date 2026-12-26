/**
 * Remise à zéro runtime au passage TEST → RÉEL (première activation).
 * Helpers purs — la TX Prisma vit dans server.js start-real.
 */

/**
 * Première question jouable (order asc), ignore ARCHIVED.
 * @param {Array<{ id?: string | null; order?: number | null; status?: string | null }>} polls
 * @returns {string | null}
 */
function resolveFirstPlayablePollId(polls) {
  if (!Array.isArray(polls) || polls.length < 1) return null;
  const playable = polls
    .filter((p) => p && String(p.status || "").toUpperCase() !== "ARCHIVED")
    .slice()
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
  const first = playable[0];
  if (!first || typeof first.id !== "string" || !first.id.trim()) return null;
  return first.id.trim();
}

/**
 * Patch Event : axes PRÉPARÉ Q1 + chrono réarmé (totalSec conservé).
 * @param {{
 *   firstPollId?: string | null;
 *   screenDisplayState?: string | null;
 *   questionTimerTotalSec?: number | null;
 * }} input
 */
function buildStartRealEventResetPatch(input = {}) {
  const firstPollId =
    typeof input.firstPollId === "string" && input.firstPollId.trim()
      ? input.firstPollId.trim()
      : null;
  const totalRaw = input.questionTimerTotalSec;
  const totalSec =
    totalRaw == null || totalRaw === ""
      ? null
      : Number.isFinite(Number(totalRaw))
        ? Math.max(0, Math.trunc(Number(totalRaw)))
        : null;
  const sds = String(input.screenDisplayState ?? "").toUpperCase();
  /** @type {Record<string, unknown>} */
  const data = {
    activePollId: firstPollId,
    voteState: "CLOSED",
    displayState: "WAITING",
    liveState: "WAITING",
    autoRevealShowResultsAt: null,
    questionTimerTotalSec: totalSec,
    questionTimerAccumulatedSec: 0,
    questionTimerStartedAt: null,
    questionTimerIsPaused: true,
    /** Wipe votes start-real → compteur capacité à zéro. */
    participantsUsed: 0,
  };
  if (sds !== "BLACK") {
    data.screenDisplayState = null;
  }
  return data;
}

/**
 * Status polls après reset : Q1 ACTIVE, autres non-ARCHIVED → DRAFT.
 * @param {Array<{ id?: string | null; status?: string | null }>} polls
 * @param {string | null} firstPollId
 * @returns {Array<{ id: string; status: "ACTIVE" | "DRAFT" }>}
 */
function buildStartRealPollStatusUpdates(polls, firstPollId) {
  if (!Array.isArray(polls)) return [];
  const first = firstPollId ? String(firstPollId) : "";
  /** @type {Array<{ id: string; status: "ACTIVE" | "DRAFT" }>} */
  const out = [];
  for (const p of polls) {
    if (!p || typeof p.id !== "string" || !p.id.trim()) continue;
    if (String(p.status || "").toUpperCase() === "ARCHIVED") continue;
    const id = p.id.trim();
    out.push({
      id,
      status: first && id === first ? "ACTIVE" : "DRAFT",
    });
  }
  return out;
}

/**
 * Périmètre deletes — toujours borné à un eventId / ses pollIds.
 * @param {{ eventId?: string | null; pollIds?: string[] | null }} input
 */
function getStartRealDeletionScope(input = {}) {
  const eventId =
    typeof input.eventId === "string" && input.eventId.trim()
      ? input.eventId.trim()
      : null;
  const pollIds = Array.isArray(input.pollIds)
    ? [
        ...new Set(
          input.pollIds
            .map((x) => String(x || "").trim())
            .filter(Boolean),
        ),
      ]
    : [];
  return {
    eventId,
    pollIds,
    deleteContestWinnersWhere: pollIds.length
      ? { pollId: { in: pollIds } }
      : null,
    deleteContestDrawsWhere: eventId ? { eventId } : null,
    deleteLeadsWhere: eventId ? { eventId } : null,
    deleteVotesWhere: pollIds.length ? { pollId: { in: pollIds } } : null,
    deleteContributionReportsWhere: pollIds.length
      ? { pollId: { in: pollIds } }
      : null,
    deleteContributionsWhere: pollIds.length
      ? { pollId: { in: pollIds } }
      : null,
    deleteWordTermsWhere: pollIds.length ? { pollId: { in: pollIds } } : null,
    deleteRankingsWhere: pollIds.length ? { pollId: { in: pollIds } } : null,
    /** Au start-real, isLiveConsumed est encore false : tout EventParticipation de l’événement est TEST. */
    deleteEventParticipationsWhere: eventId ? { eventId } : null,
    /**
     * Ordre FK :
     * reports → contributions → word terms → rankings → winners → draws → leads → votes → participations compte
     */
    deletionOrder: [
      "pollContributionReport",
      "pollContribution",
      "pollWordTerm",
      "pollRanking",
      "contestDrawWinner",
      "contestDraw",
      "leadCapture",
      "vote",
      "eventParticipation",
    ],
  };
}

/**
 * Purge les participations TEST d’un événement. À appeler dans la transaction start-real,
 * après verrouillage Event + Poll.
 * @param {any} tx
 * @param {{ eventId?: string | null; pollIds?: string[] | null }} input
 */
async function wipeStartRealParticipationData(tx, input = {}) {
  const scope = getStartRealDeletionScope(input);
  const deleted = {
    contributionReports: 0,
    contributions: 0,
    wordTerms: 0,
    rankings: 0,
    contestWinners: 0,
    contestDraws: 0,
    leads: 0,
    votes: 0,
    eventParticipations: 0,
  };
  if (scope.deleteContributionReportsWhere) {
    deleted.contributionReports = (
      await tx.pollContributionReport.deleteMany({
        where: scope.deleteContributionReportsWhere,
      })
    ).count;
  }
  if (scope.deleteContributionsWhere) {
    deleted.contributions = (
      await tx.pollContribution.deleteMany({
        where: scope.deleteContributionsWhere,
      })
    ).count;
  }
  if (scope.deleteWordTermsWhere) {
    deleted.wordTerms = (
      await tx.pollWordTerm.deleteMany({
        where: scope.deleteWordTermsWhere,
      })
    ).count;
  }
  if (scope.deleteRankingsWhere) {
    deleted.rankings = (
      await tx.pollRanking.deleteMany({
        where: scope.deleteRankingsWhere,
      })
    ).count;
  }
  if (scope.deleteContestWinnersWhere) {
    deleted.contestWinners = (
      await tx.contestDrawWinner.deleteMany({
        where: scope.deleteContestWinnersWhere,
      })
    ).count;
  }
  if (scope.deleteContestDrawsWhere) {
    deleted.contestDraws = (
      await tx.contestDraw.deleteMany({
        where: scope.deleteContestDrawsWhere,
      })
    ).count;
  }
  if (scope.deleteLeadsWhere) {
    deleted.leads = (
      await tx.leadCapture.deleteMany({
        where: scope.deleteLeadsWhere,
      })
    ).count;
  }
  if (scope.deleteVotesWhere) {
    deleted.votes = (
      await tx.vote.deleteMany({
        where: scope.deleteVotesWhere,
      })
    ).count;
  }
  if (scope.deleteEventParticipationsWhere) {
    deleted.eventParticipations = (
      await tx.eventParticipation.deleteMany({
        where: scope.deleteEventParticipationsWhere,
      })
    ).count;
  }
  return { scope, deleted };
}

/**
 * Rejeu TEST : purge ranking + contributions de la seule question concernée.
 * @param {any} tx
 * @param {string} pollId
 */
async function wipeReplayTestPollParticipation(tx, pollId) {
  const id = String(pollId || "").trim();
  if (!id) {
    return { rankings: 0, contributionReports: 0, contributions: 0, wordTerms: 0 };
  }
  const contributionReports = (
    await tx.pollContributionReport.deleteMany({ where: { pollId: id } })
  ).count;
  const contributions = (
    await tx.pollContribution.deleteMany({ where: { pollId: id } })
  ).count;
  const wordTerms = (
    await tx.pollWordTerm.deleteMany({ where: { pollId: id } })
  ).count;
  const rankings = (
    await tx.pollRanking.deleteMany({ where: { pollId: id } })
  ).count;
  return { rankings, contributionReports, contributions, wordTerms };
}

/**
 * Wipe runtime uniquement lors du passage false → true.
 * @param {{ isLiveConsumed?: boolean | null }} input
 */
function shouldPerformStartRealRuntimeReset(input = {}) {
  return input.isLiveConsumed === false;
}

/**
 * Tous les packs (et legacy FUN/EVENT) partagent le même reset runtime.
 * @param {string | null | undefined} planType
 */
function startRealResetAppliesToPlan(planType) {
  const p = String(planType || "").trim().toUpperCase();
  return (
    p === "PACK" ||
    p === "FREE" ||
    p === "P50" ||
    p === "P100" ||
    p === "P250" ||
    p === "P500" ||
    p === "P1000" ||
    p === "FUN" ||
    p === "EVENT"
  );
}

module.exports = {
  resolveFirstPlayablePollId,
  buildStartRealEventResetPatch,
  buildStartRealPollStatusUpdates,
  getStartRealDeletionScope,
  wipeStartRealParticipationData,
  wipeReplayTestPollParticipation,
  shouldPerformStartRealRuntimeReset,
  startRealResetAppliesToPlan,
};
