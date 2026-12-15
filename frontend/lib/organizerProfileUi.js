/**
 * Lot 2 bis — constantes / helpers UI profils organisateurs (pas de règles métier).
 * Catégorie Discover : fournie par l’API via resolveDiscoverCategory (backend).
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
 * Adapte un événement public organisateur pour `DiscoverEventCard`.
 * S’appuie sur `discoverCategory` + `isLiveConsumed` du payload (logique Découvrir serveur).
 * @param {Record<string, any>} event
 * @returns {Record<string, any>}
 */
export function mapOrganizerEventForDiscoverCard(event) {
  const cat = normalizeDiscoverCategory(event?.discoverCategory);
  return {
    ...event,
    discoverCategory: cat,
    /** Explicit boolean : MODE TEST → false (pas de Participer « live » inventé). */
    isLiveConsumed: event?.isLiveConsumed === true,
  };
}
