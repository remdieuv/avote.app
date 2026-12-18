/**
 * V1B Lot 2 — participations compte.
 * Enregistre uniquement le fait d’avoir voté en étant connecté.
 * Ne lit ni n’écrit Vote.voterSessionId. Pas de backfill.
 */

const { resolveDiscoverCategory } = require("./discoverEvents");

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {unknown} userId
 * @param {unknown} eventId
 */
async function recordAccountEventParticipation(prisma, userId, eventId) {
  const uid = typeof userId === "string" ? userId.trim() : "";
  const eid = typeof eventId === "string" ? eventId.trim() : "";
  if (!uid || !eid) return null;
  return prisma.eventParticipation.upsert({
    where: { userId_eventId: { userId: uid, eventId: eid } },
    create: { userId: uid, eventId: eid },
    update: {},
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
    event.organizerProfile && event.organizerProfile.isPublic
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
  mapParticipationEventCard,
  parseParticipationFilter,
  filterParticipations,
  participationStatusLabel,
};
