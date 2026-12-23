/**
 * Persiste un nouvel ordre de playlist (orders contigus 0..n-1).
 * Ne touche jamais à activePollId.
 * La permutation est validée après verrouillage de l’événement.
 */

const {
  buildContiguousOrderUpdates,
  validateFullPollOrder,
  computeReorderByDirection,
  evaluatePlaylistReorderGuards,
} = require("./playlistPollGuards");

const OBSOLETE_REORDER_ERROR =
  "L’ordre de la playlist a changé. Rechargez puis réessayez.";

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   eventId: string;
 *   pollIdsOrdered?: unknown;
 *   pollId?: unknown;
 *   direction?: unknown;
 * }} input
 * @returns {Promise<{
 *   ok: boolean;
 *   status: number;
 *   error: string | null;
 *   activePollId: string | null;
 *   polls: { id: string; order: number }[];
 * }>}
 */
async function applyEventPollsReorder(prisma, input) {
  const eventId = String(input.eventId || "").trim();
  if (!eventId) {
    return {
      ok: false,
      status: 400,
      error: "eventId requis.",
      activePollId: null,
      polls: [],
    };
  }

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw`
      SELECT "id", "activePollId", "isLocked"
      FROM "Event"
      WHERE "id" = ${eventId}
      FOR UPDATE
    `;
    const event = Array.isArray(locked) ? locked[0] : null;
    if (!event) {
      return {
        ok: false,
        status: 404,
        error: "Événement introuvable.",
        activePollId: null,
        polls: [],
      };
    }

    const reorderGuard = evaluatePlaylistReorderGuards({
      isLocked: event.isLocked,
    });
    if (!reorderGuard.ok) {
      return {
        ok: false,
        status: reorderGuard.status,
        error: reorderGuard.error,
        activePollId: event.activePollId ?? null,
        polls: [],
      };
    }

    const existing = await tx.poll.findMany({
      where: { eventId, advancedQuizQuestion: { is: null } },
      orderBy: { order: "asc" },
      select: { id: true, order: true },
    });
    const currentIds = existing.map((p) => p.id);
    const activePollId = event.activePollId ?? null;

    /** @type {string[]} */
    let nextIds;
    if (Array.isArray(input.pollIdsOrdered)) {
      const validated = validateFullPollOrder(currentIds, input.pollIdsOrdered);
      if (!validated.ok) {
        const proposed = input.pollIdsOrdered
          .map((id) => String(id ?? "").trim())
          .filter(Boolean);
        const currentSet = new Set(currentIds);
        const obsolete =
          proposed.length !== currentIds.length ||
          proposed.some((id) => !currentSet.has(id));
        return {
          ok: false,
          status: obsolete ? 409 : 400,
          error: obsolete ? OBSOLETE_REORDER_ERROR : validated.error,
          activePollId,
          polls: existing,
        };
      }
      nextIds = validated.pollIds;
    } else if (typeof input.pollId === "string" && input.direction != null) {
      const moved = computeReorderByDirection(
        currentIds,
        input.pollId,
        input.direction,
      );
      if (!moved.ok) {
        return {
          ok: false,
          status: 400,
          error: moved.error,
          activePollId,
          polls: existing,
        };
      }
      nextIds = moved.pollIds;
    } else {
      return {
        ok: false,
        status: 400,
        error:
          'Fournis "pollIds" (tableau) ou "pollId" + "direction" ("up"|"down").',
        activePollId,
        polls: existing,
      };
    }

    const quizCount = await tx.advancedQuiz.count({ where: { eventId } });
    const updates =
      quizCount > 0
        ? nextIds.map((id, index) => ({
            id,
            order: existing
              .map((poll) => poll.order)
              .slice()
              .sort((a, b) => a - b)[index],
          }))
        : buildContiguousOrderUpdates(nextIds);
    const unchanged =
      updates.length === existing.length &&
      updates.every(
        (u, i) => u.id === existing[i].id && u.order === existing[i].order,
      );
    if (unchanged) {
      return {
        ok: true,
        status: 200,
        error: null,
        activePollId,
        polls: existing,
      };
    }

    // Deux passes pour éviter les collisions d’unicité implicite sur (eventId, order)
    // si un index unique existait / pour rester sûr avec des orders temporaires.
    const tempBase = existing.length + 1000;
    for (let i = 0; i < updates.length; i++) {
      await tx.poll.update({
        where: { id: updates[i].id },
        data: { order: tempBase + i },
      });
    }
    for (const u of updates) {
      await tx.poll.update({
        where: { id: u.id },
        data: { order: u.order },
      });
    }

    const polls = await tx.poll.findMany({
      where: { eventId, advancedQuizQuestion: { is: null } },
      orderBy: { order: "asc" },
      select: { id: true, order: true },
    });

    return {
      ok: true,
      status: 200,
      error: null,
      activePollId,
      polls,
    };
  });
}

module.exports = {
  applyEventPollsReorder,
  OBSOLETE_REORDER_ERROR,
};
