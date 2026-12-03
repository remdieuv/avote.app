/**
 * Navigation croisée des espaces d’un événement (régie Lot 1).
 * Liens uniquement — n’altère pas les shells mini-site / salle live.
 */

/** @typedef {"live" | "landing" | "regie" | "analytics"} EventSpaceId */

/** @type {ReadonlyArray<{ id: EventSpaceId; label: string; icon: string; description: string }>} */
export const EVENT_SPACES = Object.freeze([
  {
    id: "live",
    label: "Salle live",
    icon: "◉",
    description: "Configuration de la salle /join",
  },
  {
    id: "landing",
    label: "Mini-site",
    icon: "⌂",
    description: "Administration du mini-site événementiel",
  },
  {
    id: "regie",
    label: "Régie",
    icon: "▶",
    description: "Pilotage et diffusion de l’événement",
  },
  {
    id: "analytics",
    label: "Statistiques",
    icon: "▤",
    description: "Statistiques de l’événement",
  },
]);

/**
 * @param {unknown} raw
 * @returns {EventSpaceId}
 */
export function parseEventSpace(raw) {
  const id = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (EVENT_SPACES.some((s) => s.id === id)) {
    return /** @type {EventSpaceId} */ (id);
  }
  return "regie";
}

/** @param {string} eventId */
export function eventSpacesLiveHref(eventId) {
  return `/admin/events/${encodeURIComponent(eventId)}/live`;
}

/** @param {string} eventId */
export function eventSpacesLandingHref(eventId) {
  return `/admin/events/${encodeURIComponent(eventId)}/landing`;
}

/** @param {string} eventId */
export function eventSpacesRegieHref(eventId) {
  return `/admin/event/${encodeURIComponent(eventId)}`;
}

/** @param {string} eventId */
export function eventSpacesAnalyticsHref(eventId) {
  return `/admin/event/${encodeURIComponent(eventId)}/analytics`;
}

export const EVENT_SPACES_EVENTS_HREF = "/admin/events";

/**
 * @param {string} eventId
 * @param {EventSpaceId | string} space
 */
export function eventSpaceHref(eventId, space) {
  const id = parseEventSpace(space);
  switch (id) {
    case "live":
      return eventSpacesLiveHref(eventId);
    case "landing":
      return eventSpacesLandingHref(eventId);
    case "analytics":
      return eventSpacesAnalyticsHref(eventId);
    case "regie":
    default:
      return eventSpacesRegieHref(eventId);
  }
}
