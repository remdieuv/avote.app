/**
 * HOME.8 — mini-Discover de l’accueil.
 * Réutilise le hub et les catégories Discover : aucun événement inventé.
 */

import { fetchDiscoverHubForSeo } from "./discoverSeoFetch.js";
import {
  normalizeDiscoverCategory,
  sortDiscoverEventsForAll,
} from "./discoverUi.js";

export const HOME_MINI_DISCOVER_LIMIT = 3;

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
 * Identifie un événement de démonstration publié dans l’annuaire.
 * @param {unknown} event
 * @returns {boolean}
 */
export function isDiscoverDemoEvent(event) {
  if (!event || typeof event !== "object") return false;
  const row = /** @type {Record<string, unknown>} */ (event);
  const slug = String(row.slug || "")
    .trim()
    .toLowerCase();
  const title = String(row.title || "")
    .trim()
    .toLowerCase();
  return (
    slug.includes("demo") ||
    title.includes("démonstration") ||
    title.includes("demonstration")
  );
}

/**
 * @param {unknown} list
 * @returns {Array<Record<string, unknown>>}
 */
function asEventList(list) {
  return Array.isArray(list) ? list.filter((row) => row && typeof row === "object") : [];
}

/**
 * Sélection condensée : 3 cartes max, priorité au direct.
 * @param {{
 *   liveNow?: Array<Record<string, unknown>>;
 *   events?: Array<Record<string, unknown>>;
 * } | null | undefined} hub
 * @param {{
 *   category?: "all"|"upcoming"|"live"|"finished";
 *   limit?: number;
 * }} [options]
 * @returns {Array<Record<string, unknown>>}
 */
export function selectHomeMiniDiscoverEvents(hub, options = {}) {
  const category = options.category || "all";
  const limit =
    Number.isFinite(options.limit) && options.limit > 0
      ? Math.floor(options.limit)
      : HOME_MINI_DISCOVER_LIMIT;

  const liveNow = asEventList(hub?.liveNow);
  const rest = asEventList(hub?.events);
  /** @type {Array<Record<string, unknown>>} */
  const pool = [];
  const seen = new Set();

  const consider = (event) => {
    const key = eventKey(event);
    if (!key || seen.has(key)) return;
    const cat = normalizeDiscoverCategory(event?.discoverCategory);
    if (!cat) return;
    if (category !== "all" && cat !== category) return;
    seen.add(key);
    pool.push(event);
  };

  if (category === "all" || category === "live") {
    for (const event of liveNow) consider(event);
  }
  for (const event of rest) consider(event);
  if (category === "live") {
    for (const event of liveNow) consider(event);
  }

  const ordered =
    category === "all" ? sortDiscoverEventsForAll(pool) : pool;
  return ordered.slice(0, limit);
}

/**
 * Charge le hub Discover pour le mini-annuaire d’accueil.
 * @returns {Promise<{
 *   liveNow: Array<Record<string, unknown>>;
 *   events: Array<Record<string, unknown>>;
 * }>}
 */
export async function fetchHomeDiscoverHub() {
  try {
    const hub = await fetchDiscoverHubForSeo();
    return {
      liveNow: Array.isArray(hub?.liveNow) ? hub.liveNow : [],
      events: Array.isArray(hub?.events) ? hub.events : [],
    };
  } catch {
    return { liveNow: [], events: [] };
  }
}
