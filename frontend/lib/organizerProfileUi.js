/**
 * Lot 2 bis — constantes / helpers UI profils organisateurs (pas de règles métier).
 */

import { normalizeDiscoverCategory } from "./discoverUi.js";

/** Violet AVOTE (aligné création d’événement / compte). */
export const AVOTE_ACCENT = "#7c3aed";
export const AVOTE_ACCENT_DEEP = "#6d28d9";
export const AVOTE_GRADIENT = "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)";

/**
 * URL publique complète d’un profil (slug canonique).
 * @param {string | null | undefined} slug
 * @param {{ origin?: string } | null} [opts]
 */
export function organizerPublicProfileUrl(slug, opts) {
  const s = String(slug || "")
    .trim()
    .toLowerCase();
  if (!s) return "";
  const path = `/organizers/${encodeURIComponent(s)}`;
  const origin =
    typeof opts?.origin === "string" && opts.origin.trim()
      ? opts.origin.trim().replace(/\/$/, "")
      : typeof window !== "undefined" && window.location?.origin
        ? String(window.location.origin).replace(/\/$/, "")
        : "";
  return origin ? `${origin}${path}` : path;
}

/**
 * Catégorie Discover approximée depuis le payload public organisateur
 * (liveState + startsAt uniquement — pas d’invention de stats).
 * @param {{ liveState?: unknown; startsAt?: unknown }} event
 * @param {Date} [now]
 * @returns {"upcoming"|"live"|"finished"|null}
 */
export function discoverCategoryFromOrganizerPublicEvent(event, now = new Date()) {
  const ls = String(event?.liveState || "")
    .trim()
    .toUpperCase();
  if (ls === "FINISHED") return "finished";

  const startsAt = event?.startsAt ? new Date(event.startsAt) : null;
  if (!startsAt || Number.isNaN(startsAt.getTime())) return null;
  if (startsAt.getTime() > now.getTime()) return "upcoming";
  // Passé sans FINISHED : pas de « live » sans isLiveConsumed → pas de badge inventé.
  return null;
}

/**
 * Adapte un événement public organisateur pour `DiscoverEventCard`.
 * @param {Record<string, any>} event
 * @returns {Record<string, any>}
 */
export function mapOrganizerEventForDiscoverCard(event) {
  const cat =
    normalizeDiscoverCategory(event?.discoverCategory) ||
    discoverCategoryFromOrganizerPublicEvent(event);
  return {
    ...event,
    discoverCategory: cat,
  };
}
