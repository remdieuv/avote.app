/**
 * V1H Lot A — enregistrement atomique d’un classement complet.
 */

const {
  lockParticipantSession,
  claimParticipantSlot,
  releaseParticipantSlot,
  syncParticipantsUsedFromVotes,
} = require("./participantCapacity");
const { lockPollRowForVote } = require("./pollVoteCoordination");
const { evaluateVoteAcceptance } = require("./submitVote");
const { validateRankingSubmission } = require("./ratingRanking");

const RANKING_POLL_INCLUDE = {
  options: true,
  event: {
    select: {
      id: true,
      isLocked: true,
      participantsLimit: true,
      participantsUsed: true,
      voteState: true,
      consultationMode: true,
      selfServiceOpen: true,
      selfServiceSelectedPollIds: true,
    },
  },
};

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ pollId: string; orderedOptionIds: string[]; voterSessionId: string }} input
 */
async function submitRanking(prisma, input) {
  return prisma.$transaction(async (tx) => {
    const poll = await tx.poll.findUnique({
      where: { id: input.pollId },
      include: RANKING_POLL_INCLUDE,
    });
    if (!poll || String(poll.type || "").toUpperCase() !== "RANKING") {
      return { ok: false, message: "Ce sondage n’accepte pas de classement." };
    }

    const open = evaluateVoteAcceptance(
      poll,
      poll.options[0] ? [poll.options[0].id] : [],
    );
    if (!open.ok) return open;

    const checked = validateRankingSubmission(poll.options, input.orderedOptionIds);
    if (!checked.ok) return checked;

    const eventId = String(poll.eventId);
    await lockParticipantSession(tx, eventId, input.voterSessionId);

    const existing = await tx.pollRanking.findFirst({
      where: { pollId: input.pollId, voterSessionId: input.voterSessionId },
      select: { id: true },
    });
    if (existing) {
      return {
        ok: false,
        alreadyVoted: true,
        message: "Vous avez déjà classé cette question.",
      };
    }

    const participantExistsOnEvent =
      (await tx.vote.findFirst({
        where: {
          voterSessionId: input.voterSessionId,
          poll: { eventId },
        },
        select: { id: true },
      })) ||
      (await tx.pollRanking.findFirst({
        where: {
          voterSessionId: input.voterSessionId,
          poll: { eventId },
        },
        select: { id: true },
      })) ||
      (await tx.pollContribution.findFirst({
        where: {
          voterSessionId: input.voterSessionId,
          poll: { eventId },
        },
        select: { id: true },
      })) ||
      (await tx.advancedQuizAttempt.findFirst({
        where: {
          voterSessionId: input.voterSessionId,
          quiz: { eventId },
        },
        select: { id: true },
      }));

    let claimedSlot = false;
    if (!participantExistsOnEvent) {
      const claim = await claimParticipantSlot(tx, eventId);
      if (!claim.ok) {
        return {
          ok: false,
          limitReached: true,
          message: "Limite de participants atteinte",
        };
      }
      claimedSlot = true;
    }

    const releaseClaimIfNeeded = async () => {
      if (!claimedSlot) return;
      try {
        await releaseParticipantSlot(tx, eventId);
      } catch (releaseErr) {
        console.error("releaseParticipantSlot", releaseErr);
      }
      claimedSlot = false;
    };

    const pollStillThere = await lockPollRowForVote(tx, input.pollId);
    if (!pollStillThere) {
      await releaseClaimIfNeeded();
      return { ok: false, message: "Sondage introuvable." };
    }

    const freshPoll = await tx.poll.findUnique({
      where: { id: input.pollId },
      include: RANKING_POLL_INCLUDE,
    });
    if (!freshPoll || String(freshPoll.type || "").toUpperCase() !== "RANKING") {
      await releaseClaimIfNeeded();
      return { ok: false, message: "Ce sondage n’accepte pas de classement." };
    }
    const freshOpen = evaluateVoteAcceptance(
      freshPoll,
      freshPoll.options[0] ? [freshPoll.options[0].id] : [],
    );
    if (!freshOpen.ok) {
      await releaseClaimIfNeeded();
      return freshOpen;
    }
    const freshChecked = validateRankingSubmission(
      freshPoll.options,
      input.orderedOptionIds,
    );
    if (!freshChecked.ok) {
      await releaseClaimIfNeeded();
      return freshChecked;
    }

    const freshExisting = await tx.pollRanking.findFirst({
      where: { pollId: input.pollId, voterSessionId: input.voterSessionId },
      select: { id: true },
    });
    if (freshExisting) {
      await releaseClaimIfNeeded();
      return {
        ok: false,
        alreadyVoted: true,
        message: "Vous avez déjà classé cette question.",
      };
    }

    try {
      await tx.pollRanking.createMany({
        data: freshChecked.orderedOptionIds.map((optionId, index) => ({
          pollId: input.pollId,
          optionId,
          voterSessionId: input.voterSessionId,
          position: index + 1,
        })),
      });
    } catch (err) {
      if (err?.code === "P2002") {
        if (claimedSlot) {
          try {
            await syncParticipantsUsedFromVotes(tx, eventId);
          } catch (syncErr) {
            console.error("syncParticipantsUsedFromVotes", syncErr);
          }
        }
        return {
          ok: false,
          alreadyVoted: true,
          message: "Vous avez déjà classé cette question.",
        };
      }
      await releaseClaimIfNeeded();
      throw err;
    }

    return { ok: true };
  });
}

module.exports = { submitRanking };
