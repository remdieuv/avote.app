/**
 * V1B Lot 2 — participations compte.
 * Enregistre uniquement le fait d’avoir voté en étant connecté.
 * La preuve d’un vote accepté lit Vote par pollId + voterSessionId, sans optionId.
 * EventParticipation n’écrit ni voterSessionId ni choix. Pas de backfill.
 */

const { resolveDiscoverCategory } = require("./discoverEvents");

/**
 * Preuve encore présente après un éventuel wipe TEST → RÉEL.
 * @param {any} tx
 * @param {{
 *   pollId?: unknown;
 *   voterSessionId?: unknown;
 *   kind?: unknown;
 * }} proof
 * @param {string} eventId
 */
async function participationProofStillPresent(tx, proof, eventId) {
  const pollId = typeof proof?.pollId === "string" ? proof.pollId.trim() : "";
  const voterSessionId =
    typeof proof?.voterSessionId === "string" ? proof.voterSessionId.trim() : "";
  const kind = String(proof?.kind || "vote").trim().toLowerCase();
  if (!pollId || !voterSessionId) return false;
  if (kind === "ranking") {
    const row = await tx.pollRanking.findFirst({
      where: { pollId, voterSessionId, poll: { eventId } },
      select: { id: true },
    });
    return Boolean(row);
  }
  if (kind === "contribution") {
    const row = await tx.pollContribution.findFirst({
      where: { pollId, voterSessionId, poll: { eventId } },
      select: { id: true },
    });
    return Boolean(row);
  }
  const row = await tx.vote.findFirst({
    where: { pollId, voterSessionId, poll: { eventId } },
    select: { id: true },
  });
  return Boolean(row);
}

/**
 * Enregistre la participation compte seulement si la preuve de répétition
 * ou de vote réel existe encore. Le verrou Event FOR SHARE sérialise avec
 * le start-real (FOR UPDATE) : une écriture TEST retardée ne peut pas
 * recréer la ligne après le wipe.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {unknown} userId
 * @param {unknown} eventId
 * @param {{
 *   pollId?: unknown;
 *   voterSessionId?: unknown;
 *   kind?: unknown;
 * } | null} [proof]
 */
async function recordAccountEventParticipation(
  prisma,
  userId,
  eventId,
  proof = null,
) {
  const uid = typeof userId === "string" ? userId.trim() : "";
  const eid = typeof eventId === "string" ? eventId.trim() : "";
  if (!uid || !eid) return null;
  if (!proof || typeof proof !== "object") return null;

  const run = async (tx) => {
    if (typeof tx.$executeRaw === "function") {
      await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${eid} FOR SHARE`;
    }
    const present = await participationProofStillPresent(tx, proof, eid);
    if (!present) return null;
    return tx.eventParticipation.upsert({
      where: { userId_eventId: { userId: uid, eventId: eid } },
      create: { userId: uid, eventId: eid },
      update: {},
    });
  };

  if (typeof prisma.$transaction === "function") {
    return prisma.$transaction((tx) => run(tx));
  }
  return run(prisma);
}

/**
 * Preuve serveur d’un vote déjà accepté.
 * Sélectionne uniquement l’événement du sondage, jamais le choix.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {unknown} pollId
 * @param {unknown} voterSessionId
 * @returns {Promise<string | null>}
 */
async function findAcceptedVoteEventId(prisma, pollId, voterSessionId) {
  const pid = typeof pollId === "string" ? pollId.trim() : "";
  const sid = typeof voterSessionId === "string" ? voterSessionId.trim() : "";
  if (!pid || !sid) return null;
  const row = await prisma.vote.findFirst({
    where: { pollId: pid, voterSessionId: sid },
    select: {
      poll: { select: { eventId: true } },
    },
  });
  const eventId =
    row && row.poll && typeof row.poll.eventId === "string"
      ? row.poll.eventId.trim()
      : "";
  return eventId || null;
}

/**
 * Enregistre la participation seulement si un vote accepté existe.
 * N’associe pas le compte au voterSessionId dans le stockage.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {unknown} userId
 * @param {unknown} pollId
 * @param {unknown} voterSessionId
 */
async function recordAccountParticipationFromAcceptedVote(
  prisma,
  userId,
  pollId,
  voterSessionId,
) {
  const eventId = await findAcceptedVoteEventId(prisma, pollId, voterSessionId);
  if (!eventId) return null;
  return recordAccountEventParticipation(prisma, userId, eventId, {
    pollId,
    voterSessionId,
    kind: "vote",
  });
}

/**
 * @param {unknown} liveState
 */
function participationStatusLabel(liveState, discoverCategory) {
  if (discoverCategory === "finished") return "Terminée";
  if (discoverCategory === "live") return "En cours";
  const live = String(liveState || "")
    .trim()
    .toLowerCase();
  if (live === "finished") return "Terminée";
  return "En cours";
}

/**
 * @param {unknown} filter
 * @returns {"all"|"ongoing"|"finished"}
 */
function parseParticipationFilter(filter) {
  const v = String(filter || "")
    .trim()
    .toLowerCase();
  if (v === "ongoing" || v === "en-cours" || v === "encours") return "ongoing";
  if (v === "finished" || v === "terminees" || v === "terminées") return "finished";
  return "all";
}

/**
 * @param {Record<string, any>} event
 * @param {(url: string|null|undefined) => string|null} [absolutize]
 */
function mapParticipationEventCard(event, absolutize) {
  if (!event || typeof event.id !== "string") return null;
  const abs = typeof absolutize === "function" ? absolutize : (u) => u ?? null;
  const cat = resolveDiscoverCategory(event) || null;
  const finished = cat === "finished";
  const landingEnabled = Boolean(event.landingEnabled);
  const slug = typeof event.slug === "string" ? event.slug : "";
  const landingPath = landingEnabled && slug ? `/e/${slug}` : null;
  const joinAllowed = event.isLiveConsumed !== false && !finished && Boolean(slug);
  const resultsAllowed =
    landingEnabled && Boolean(event.miniSiteTabResults) && Boolean(slug);
  const org =
    event.organizerProfile &&
    event.organizerProfile.isPublic &&
    !event.organizerProfile.publicVisibilityRestrictedAt
      ? {
          displayName: event.organizerProfile.displayName || null,
          slug: event.organizerProfile.slug || null,
          profilePath: event.organizerProfile.slug
            ? `/organizers/${event.organizerProfile.slug}`
            : null,
        }
      : null;
  return {
    id: event.id,
    title: event.title || "Événement",
    slug,
    startsAt:
      event.startsAt instanceof Date
        ? event.startsAt.toISOString()
        : event.startsAt
          ? new Date(event.startsAt).toISOString()
          : null,
    liveState: String(event.liveState || "").toLowerCase(),
    discoverCategory: cat,
    statusLabel: participationStatusLabel(event.liveState, cat),
    landingEnabled,
    landingPath,
    landingCoverUrl: abs(event.landingCoverUrl),
    joinPath: joinAllowed ? `/join/${slug}` : null,
    resultsPath: resultsAllowed ? `/e/${slug}/resultats` : null,
    organizer: org,
    isLiveConsumed: Boolean(event.isLiveConsumed),
  };
}

/**
 * @param {Array<{ statusLabel?: string; discoverCategory?: string | null }>} rows
 * @param {unknown} filter
 */
function filterParticipations(rows, filter) {
  const list = Array.isArray(rows) ? rows : [];
  const id = parseParticipationFilter(filter);
  if (id === "all") return list;
  if (id === "finished") {
    return list.filter(
      (r) => r.discoverCategory === "finished" || r.statusLabel === "Terminée",
    );
  }
  return list.filter(
    (r) => r.discoverCategory !== "finished" && r.statusLabel !== "Terminée",
  );
}

module.exports = {
  recordAccountEventParticipation,
  findAcceptedVoteEventId,
  recordAccountParticipationFromAcceptedVote,
  participationProofStillPresent,
  mapParticipationEventCard,
  parseParticipationFilter,
  filterParticipations,
  participationStatusLabel,
};
