/**
 * Enregistrement d’un vote.
 * Le verrou partagé Poll est pris après le claim de capacité éventuel,
 * puis l’état d’ouverture et les identifiants de réponses sont relus.
 */

const {
  CONSULTATION_MODE,
  normalizeConsultationMode,
  canAcceptSelfServiceVote,
} = require("./consultationMode");
const {
  lockParticipantSession,
  claimParticipantSlot,
  releaseParticipantSlot,
  syncParticipantsUsedFromVotes,
} = require("./participantCapacity");
const { lockPollRowForVote } = require("./pollVoteCoordination");

/**
 * Décision d’acceptation d’un vote, sur un état déjà relu.
 * @param {object | null | undefined} poll
 * @param {string[]} optionIds
 */
function evaluateVoteAcceptance(poll, optionIds) {
  if (!poll) {
    return { ok: false, message: "Sondage introuvable." };
  }
  const eventId = String(poll.eventId || "").trim();
  if (!eventId) {
    return { ok: false, message: "Événement introuvable." };
  }
  const event = poll.event;
  if (!event) {
    return { ok: false, message: "Événement introuvable." };
  }
  if (Boolean(event.isLocked)) {
    return {
      ok: false,
      locked: true,
      message: "Cet événement est terminé et ne peut plus accepter de votes.",
    };
  }

  const consultationMode = normalizeConsultationMode(event.consultationMode);
  if (consultationMode === CONSULTATION_MODE.SELF_SERVICE) {
    const ss = canAcceptSelfServiceVote({
      mode: event.consultationMode,
      selfServiceOpen: event.selfServiceOpen,
      isLocked: event.isLocked,
      pollStatus: poll.status,
      pollType: poll.type,
      pollId: poll.id,
      selectedPollIds: event.selfServiceSelectedPollIds,
    });
    if (!ss.ok) {
      return {
        ok: false,
        consultationClosed: ss.code === "CONSULTATION_CLOSED",
        message: ss.message,
      };
    }
  } else {
    if (String(event.voteState).toUpperCase() !== "OPEN") {
      return {
        ok: false,
        message: "Le vote n'est pas ouvert pour cet événement.",
      };
    }
    if (poll.status !== "ACTIVE") {
      return { ok: false, message: "Ce sondage n'est pas ouvert au vote." };
    }
  }

  const allowed = new Set((poll.options || []).map((option) => option.id));
  const cleaned = [...new Set(optionIds)].filter((id) => allowed.has(id));
  if (cleaned.length === 0) {
    return {
      ok: false,
      message: "Aucune réponse valide sélectionnée.",
    };
  }
  if (poll.type !== "MULTIPLE_CHOICE" && cleaned.length > 1) {
    return {
      ok: false,
      message: "Une seule réponse est autorisée pour ce sondage.",
    };
  }
  return { ok: true, eventId, cleaned };
}

const VOTE_POLL_INCLUDE = {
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
 * @param {{ pollId: string; optionIds: string[]; voterSessionId: string }} input
 */
async function submitVote(prisma, input) {
  return prisma.$transaction(async (tx) => {
    const poll = await tx.poll.findUnique({
      where: { id: input.pollId },
      include: VOTE_POLL_INCLUDE,
    });

    if (String(poll?.type || "").toUpperCase() === "RANKING") {
      return { ok: false, message: "Ce sondage attend un classement complet." };
    }
    if (poll?.id) {
      const member = await tx.advancedQuizQuestion.findUnique({
        where: { pollId: poll.id },
        select: { id: true },
      });
      if (member) {
        return {
          ok: false,
          message: "Cette question appartient à un quiz avancé et n’est pas jouable ici.",
        };
      }
    }

    const initial = evaluateVoteAcceptance(poll, input.optionIds);
    if (!initial.ok) return initial;

    const eventId = initial.eventId;

    // Sérialise uniquement cette session (pas tout l’événement).
    await lockParticipantSession(tx, eventId, input.voterSessionId);

    const existingVotes = await tx.vote.findMany({
      where: {
        pollId: input.pollId,
        voterSessionId: input.voterSessionId,
      },
      select: { id: true, optionId: true },
    });
    const hasExistingVote = existingVotes.length > 0;
    /**
     * Lead / Concours : permettre de remplacer un NON (ou autre) par OUI tant que
     * le vote est OPEN — une seule réponse active par session, pas de doublon.
     */
    const canReplaceLeadContestVote =
      hasExistingVote &&
      poll.type !== "MULTIPLE_CHOICE" &&
      (Boolean(poll.leadEnabled) ||
        String(poll.type || "").toUpperCase() === "CONTEST_ENTRY");

    if (hasExistingVote && !canReplaceLeadContestVote) {
      return {
        ok: false,
        alreadyVoted: true,
        message: "Vous avez déjà voté pour ce sondage.",
      };
    }

    const sameAsExisting =
      hasExistingVote &&
      existingVotes.length === initial.cleaned.length &&
      initial.cleaned.every((id) =>
        existingVotes.some((v) => v.optionId === id),
      );
    if (sameAsExisting) {
      return { ok: true, unchanged: true };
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
        // Saturation ≠ clôture : ne pas poser isLocked (réservé à Terminer).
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

    // Après le claim Event éventuel : verrou partagé de cette question seulement.
    const pollStillThere = await lockPollRowForVote(tx, input.pollId);
    if (!pollStillThere) {
      await releaseClaimIfNeeded();
      return { ok: false, message: "Sondage introuvable." };
    }

    const freshPoll = await tx.poll.findUnique({
      where: { id: input.pollId },
      include: VOTE_POLL_INCLUDE,
    });
    const fresh = evaluateVoteAcceptance(freshPoll, input.optionIds);
    if (!fresh.ok) {
      await releaseClaimIfNeeded();
      return fresh;
    }

    const freshExistingVotes = await tx.vote.findMany({
      where: {
        pollId: input.pollId,
        voterSessionId: input.voterSessionId,
      },
      select: { id: true, optionId: true },
    });
    const freshHasExistingVote = freshExistingVotes.length > 0;
    const freshCanReplace =
      freshHasExistingVote &&
      freshPoll.type !== "MULTIPLE_CHOICE" &&
      (Boolean(freshPoll.leadEnabled) ||
        String(freshPoll.type || "").toUpperCase() === "CONTEST_ENTRY");
    if (freshHasExistingVote && !freshCanReplace) {
      await releaseClaimIfNeeded();
      return {
        ok: false,
        alreadyVoted: true,
        message: "Vous avez déjà voté pour ce sondage.",
      };
    }
    const freshSameAsExisting =
      freshHasExistingVote &&
      freshExistingVotes.length === fresh.cleaned.length &&
      fresh.cleaned.every((id) =>
        freshExistingVotes.some((v) => v.optionId === id),
      );
    if (freshSameAsExisting) {
      await releaseClaimIfNeeded();
      return { ok: true, unchanged: true };
    }

    try {
      if (freshCanReplace) {
        await tx.vote.deleteMany({
          where: {
            pollId: input.pollId,
            voterSessionId: input.voterSessionId,
          },
        });
      }
      await tx.vote.createMany({
        data: fresh.cleaned.map((optionId) => ({
          pollId: input.pollId,
          optionId,
          voterSessionId: input.voterSessionId,
        })),
      });
      // OUI → NON (ou hors déclencheur) : retirer le lead pour garder l’éligibilité cohérente.
      if (
        Boolean(freshPoll.leadEnabled) &&
        typeof freshPoll.leadTriggerOptionId === "string" &&
        freshPoll.leadTriggerOptionId &&
        !fresh.cleaned.includes(freshPoll.leadTriggerOptionId)
      ) {
        await tx.leadCapture.deleteMany({
          where: {
            pollId: input.pollId,
            voterSessionId: input.voterSessionId,
          },
        });
      }
    } catch (err) {
      if (err?.code === "P2002") {
        // Unique DB : la session a un vote — resync compteur si on avait claimé.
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
          message: "Vous avez déjà voté pour ce sondage.",
        };
      }
      if (err?.code === "P2003" || err?.code === "P2025") {
        await releaseClaimIfNeeded();
        return {
          ok: false,
          message: "Aucune réponse valide sélectionnée.",
        };
      }
      await releaseClaimIfNeeded();
      throw err;
    }

    return { ok: true, replaced: freshCanReplace };
  });
}

module.exports = {
  evaluateVoteAcceptance,
  submitVote,
};
