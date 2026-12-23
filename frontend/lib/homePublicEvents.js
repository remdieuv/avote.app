/**
 * HOME.5 — sélection des événements publics pour l’accueil.
 * Réutilise le hub Discover : mêmes règles de visibilité, aucun événement inventé.
 */

import { fetchDiscoverHubForSeo } from "./discoverSeoFetch.js";
import { normalizeDiscoverCategory } from "./discoverUi.js";

export const HOME_PUBLIC_EVENTS_LIMIT = 6;

/**
 * @param {unknown} event
 * @returns {string}
 */
function eventKey(event) {
  if (!event || typeof event !== "object") return "";
  const row = /** @type {Record<string, unknown>} */ (event);
  if (typeof row.id === "string" && row.id.trim()) return row.id.trim();
  if (typeof row.slug === "string" && row.slug.trim()) return row.slug.trim();
  return "";
}

/**
 * Conserve uniquement les événements en direct puis à venir.
 * @param {{
 *   liveNow?: Array<Record<string, unknown>>;
 *   events?: Array<Record<string, unknown>>;
 * } | null | undefined} hub
 * @param {number} [limit]
 * @returns {Array<Record<string, unknown>>}
 */
export function selectHomePublicEvents(hub, limit = HOME_PUBLIC_EVENTS_LIMIT) {
  const seen = new Set();
  /** @type {Array<Record<string, unknown>>} */
  const selected = [];

  const consider = (event) => {
    const key = eventKey(event);
    if (!key || seen.has(key)) return;
    const cat = normalizeDiscoverCategory(event?.discoverCategory);
    if (cat !== "live" && cat !== "upcoming") return;
    seen.add(key);
    selected.push(event);
  };

  for (const event of Array.isArray(hub?.liveNow) ? hub.liveNow : []) {
    consider(event);
  }
  for (const event of Array.isArray(hub?.events) ? hub.events : []) {
    consider(event);
  }

  const max = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : HOME_PUBLIC_EVENTS_LIMIT;
  return selected.slice(0, max);
}

/**
 * Charge les événements publics éligibles à l’annuaire.
 * En cas d’indisponibilité API, retourne une liste vide (état vide élégant).
 * @returns {Promise<Array<Record<string, unknown>>>}
 */
export async function fetchHomePublicEvents() {
  try {
    const hub = await fetchDiscoverHubForSeo();
    return selectHomePublicEvents(hub);
  } catch {
    return [];
  }
}
