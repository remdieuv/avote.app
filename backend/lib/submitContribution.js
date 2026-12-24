/**
 * V1H Lot B — enregistrement atomique d’une contribution.
 */

const {
  lockParticipantSession,
  claimParticipantSlot,
  releaseParticipantSlot,
  syncParticipantsUsedFromVotes,
} = require("./participantCapacity");
const { lockPollRowForVote } = require("./pollVoteCoordination");
const {
  CONSULTATION_MODE,
  normalizeConsultationMode,
  canAcceptSelfServiceVote,
} = require("./consultationMode");
const {
  isContributionPollType,
  isWordCloudPollType,
  validateContributionText,
} = require("./openContribution");

const CONTRIBUTION_POLL_INCLUDE = {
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
 * Ouverture, fermeture, mode et capacité. Indépendant des options de vote.
 * @param {object | null | undefined} poll
 */
function evaluateContributionAcceptance(poll) {
  if (!poll) return { ok: false, message: "Sondage introuvable." };
  const eventId = String(poll.eventId || "").trim();
  if (!eventId || !poll.event) {
    return { ok: false, message: "Événement introuvable." };
  }
  if (Boolean(poll.event.isLocked)) {
    return {
      ok: false,
      locked: true,
      message: "Cet événement est terminé et ne peut plus accepter de contributions.",
    };
  }
  const consultationMode = normalizeConsultationMode(poll.event.consultationMode);
  if (consultationMode === CONSULTATION_MODE.SELF_SERVICE) {
    const ss = canAcceptSelfServiceVote({
      mode: poll.event.consultationMode,
      selfServiceOpen: poll.event.selfServiceOpen,
      isLocked: poll.event.isLocked,
      pollStatus: poll.status,
      pollType: poll.type,
      pollId: poll.id,
      selectedPollIds: poll.event.selfServiceSelectedPollIds,
    });
    if (!ss.ok) {
      return {
        ok: false,
        consultationClosed: ss.code === "CONSULTATION_CLOSED",
        message: ss.message,
      };
    }
  } else {
    if (String(poll.event.voteState).toUpperCase() !== "OPEN") {
      return { ok: false, message: "La participation n’est pas ouverte." };
    }
    if (poll.status !== "ACTIVE") {
      return { ok: false, message: "Cette question n’est pas ouverte." };
    }
  }
  return { ok: true, eventId };
}

async function participantExistsOnEvent(tx, eventId, voterSessionId) {
  const vote = await tx.vote.findFirst({
    where: { voterSessionId, poll: { eventId } },
    select: { id: true },
  });
  if (vote) return true;
  const ranking = await tx.pollRanking.findFirst({
    where: { voterSessionId, poll: { eventId } },
    select: { id: true },
  });
  if (ranking) return true;
  const contribution = await tx.pollContribution.findFirst({
    where: { voterSessionId, poll: { eventId } },
    select: { id: true },
  });
  if (contribution) return true;
  const attempt = await tx.advancedQuizAttempt.findFirst({
    where: { voterSessionId, quiz: { eventId } },
    select: { id: true },
  });
  return Boolean(attempt);
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ pollId: string; text: unknown; voterSessionId: string }} input
 */
async function submitContribution(prisma, input) {
  return prisma.$transaction(async (tx) => {
    const poll = await tx.poll.findUnique({
      where: { id: input.pollId },
      include: CONTRIBUTION_POLL_INCLUDE,
    });
    if (!poll || !isContributionPollType(poll.type)) {
      return { ok: false, message: "Cette question n’accepte pas de contribution." };
    }
    const open = evaluateContributionAcceptance(poll);
    if (!open.ok) return open;
    const checked = validateContributionText(poll.type, input.text);
    if (!checked.ok) return checked;

    const eventId = String(poll.eventId);
    await lockParticipantSession(tx, eventId, input.voterSessionId);

    const existing = await tx.pollContribution.findFirst({
      where: { pollId: input.pollId, voterSessionId: input.voterSessionId },
      select: { id: true },
    });
    if (existing) {
      return {
        ok: false,
        alreadyVoted: true,
        message: "Vous avez déjà envoyé une contribution pour cette question.",
      };
    }

    let claimedSlot = false;
    if (!(await participantExistsOnEvent(tx, eventId, input.voterSessionId))) {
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
      include: CONTRIBUTION_POLL_INCLUDE,
    });
    if (!freshPoll || !isContributionPollType(freshPoll.type)) {
      await releaseClaimIfNeeded();
      return { ok: false, message: "Cette question n’accepte pas de contribution." };
    }
    const freshOpen = evaluateContributionAcceptance(freshPoll);
    if (!freshOpen.ok) {
      await releaseClaimIfNeeded();
      return freshOpen;
    }
    const freshChecked = validateContributionText(freshPoll.type, input.text);
    if (!freshChecked.ok) {
      await releaseClaimIfNeeded();
      return freshChecked;
    }
    const freshExisting = await tx.pollContribution.findFirst({
      where: { pollId: input.pollId, voterSessionId: input.voterSessionId },
      select: { id: true },
    });
    if (freshExisting) {
      await releaseClaimIfNeeded();
      return {
        ok: false,
        alreadyVoted: true,
        message: "Vous avez déjà envoyé une contribution pour cette question.",
      };
    }

    let status = "PENDING";
    if (isWordCloudPollType(freshPoll.type)) {
      const term = await tx.pollWordTerm.upsert({
        where: {
          pollId_normalizedTerm: {
            pollId: input.pollId,
            normalizedTerm: freshChecked.normalizedTerm,
          },
        },
        create: {
          pollId: input.pollId,
          normalizedTerm: freshChecked.normalizedTerm,
          displayText: freshChecked.text,
          status: "PENDING",
        },
        update: {},
      });
      status = term.status;
    }

    try {
      await tx.pollContribution.create({
        data: {
          pollId: input.pollId,
          voterSessionId: input.voterSessionId,
          text: freshChecked.text,
          normalizedTerm: freshChecked.normalizedTerm,
          status,
        },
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
          message: "Vous avez déjà envoyé une contribution pour cette question.",
        };
      }
      await releaseClaimIfNeeded();
      throw err;
    }

    return { ok: true, text: freshChecked.text };
  });
}

module.exports = {
  submitContribution,
  evaluateContributionAcceptance,
  participantExistsOnEvent,
};
