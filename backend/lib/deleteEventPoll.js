/**
 * Suppression d’une question + renumérotation contiguë des `order`.
 * Les gardes sont réévaluées dans la transaction, après verrouillage.
 * Ne touche jamais à activePollId (bloqué si antenne).
 */

const { evaluatePlaylistDeleteGuards } = require("./playlistPollGuards");
const { isPollOpenForVotes } = require("./pollDescription");
const { canAcceptSelfServiceVote } = require("./consultationMode");
const { articleDocReferencesPollId } = require("./eventArticles");

/**
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {string} eventId
 * @param {string} pollId
 */
async function loadDeleteGuardSnapshot(tx, eventId, pollId) {
  const poll = await tx.poll.findUnique({
    where: { id: pollId },
    select: {
      id: true,
      eventId: true,
      status: true,
      type: true,
      quizRevealed: true,
      event: {
        select: {
          id: true,
          isLocked: true,
          isLiveConsumed: true,
          activePollId: true,
          consultationMode: true,
          voteState: true,
          selfServiceOpen: true,
          selfServiceSelectedPollIds: true,
        },
      },
      _count: {
        select: {
          votes: true,
          leads: true,
          contestDraws: true,
          contestWinners: true,
        },
      },
    },
  });
  if (!poll || !poll.event || String(poll.eventId) !== String(eventId)) {
    return null;
  }

  const articles = await tx.eventArticle.findMany({
    where: { eventId },
    select: { bodyDoc: true },
  });
  const articleReferenced = articles.some((article) =>
    articleDocReferencesPollId(article.bodyDoc, poll.id),
  );
  const pollOpenForVotes = isPollOpenForVotes({
    consultationMode: poll.event.consultationMode,
    voteState: poll.event.voteState,
    activePollId: poll.event.activePollId,
    pollId: poll.id,
    pollStatus: poll.status,
    pollType: poll.type,
    selfServiceOpen: poll.event.selfServiceOpen,
    selectedPollIds: poll.event.selfServiceSelectedPollIds,
    isLocked: poll.event.isLocked,
    canAcceptSelfServiceVote,
  });

  return { poll, articleReferenced, pollOpenForVotes };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId: string;
 *   pollId: string;
 *   confirmWipeTestData?: unknown;
 * }} input
 * @returns {Promise<{
 *   ok: boolean;
 *   status: number;
 *   error: string | null;
 *   code?: string | null;
 *   requiresWipeConfirm?: boolean;
 *   deletedPollId: string | null;
 *   activePollId: string | null;
 *   polls: { id: string; order: number }[];
 * }>}
 */
async function applyEventPollDelete(prisma, input) {
  const eventId = String(input.eventId || "").trim();
  const pollId = String(input.pollId || "").trim();
  if (!eventId || !pollId) {
    return {
      ok: false,
      status: 400,
      error: "eventId et pollId requis.",
      deletedPollId: null,
      activePollId: null,
      polls: [],
    };
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
    await tx.$executeRaw`SELECT 1 FROM "Poll" WHERE "id" = ${pollId} AND "eventId" = ${eventId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "EventArticle" WHERE "eventId" = ${eventId} FOR UPDATE`;

    const snapshot = await loadDeleteGuardSnapshot(tx, eventId, pollId);
    if (!snapshot) {
      return {
        ok: false,
        status: 404,
        error: "Sondage introuvable.",
        deletedPollId: null,
        activePollId: null,
        polls: [],
      };
    }

    const { poll, articleReferenced, pollOpenForVotes } = snapshot;
    const member = await tx.advancedQuizQuestion.findUnique({
      where: { pollId: poll.id },
      select: { id: true },
    });
    if (member) {
      return {
        ok: false,
        status: 409,
        error: "Cette question appartient à un quiz avancé.",
        deletedPollId: null,
        activePollId: poll.event.activePollId ?? null,
        polls: [],
      };
    }
    const deleteGuard = evaluatePlaylistDeleteGuards({
      isLocked: poll.event.isLocked,
      isLiveConsumed: poll.event.isLiveConsumed,
      isActivePoll: String(poll.event.activePollId || "") === String(poll.id),
      pollOpenForVotes,
      articleReferenced,
      voteCount: poll._count?.votes ?? 0,
      status: poll.status,
      leadsCount: poll._count?.leads ?? 0,
      contestDrawsCount: poll._count?.contestDraws ?? 0,
      contestWinnersCount: poll._count?.contestWinners ?? 0,
      quizRevealed: poll.quizRevealed,
      confirmWipeTestData: input.confirmWipeTestData === true,
    });
    if (!deleteGuard.ok) {
      return {
        ok: false,
        status: deleteGuard.status,
        error: deleteGuard.error,
        code: deleteGuard.code || null,
        requiresWipeConfirm: deleteGuard.requiresWipeConfirm,
        deletedPollId: null,
        activePollId: poll.event.activePollId ?? null,
        polls: [],
      };
    }

    const activePollId = poll.event.activePollId ?? null;
    await tx.poll.delete({ where: { id: pollId } });
    const remaining = await tx.poll.findMany({
      where: { eventId, advancedQuizQuestion: { is: null } },
      orderBy: { order: "asc" },
      select: { id: true },
    });
    const tempBase = remaining.length + 1000;
    for (let i = 0; i < remaining.length; i++) {
      await tx.poll.update({
        where: { id: remaining[i].id },
        data: { order: tempBase + i },
      });
    }
    for (let i = 0; i < remaining.length; i++) {
      await tx.poll.update({
        where: { id: remaining[i].id },
        data: { order: i },
      });
    }

    const polls = await tx.poll.findMany({
      where: { eventId, advancedQuizQuestion: { is: null } },
      orderBy: { order: "asc" },
      select: { id: true, order: true },
    });
    const eventAfter = await tx.event.findUnique({
      where: { id: eventId },
      select: { activePollId: true },
    });

    return {
      ok: true,
      status: 200,
      error: null,
      deletedPollId: pollId,
      activePollId: eventAfter?.activePollId ?? activePollId,
      polls,
    };
  });
}

module.exports = {
  applyEventPollDelete,
};
