/**
 * Persistence URL des filtres Découvrir (Lot 5 + Lot A onglet Tous + Lot B favoris).
 * Params : category | q | city | theme | favorites — category omise = Tous ;
 * favorites=1 uniquement si actif.
 */

import {
  normalizeDiscoverCategory,
  normalizeDiscoverTab,
} from "./discoverUi.js";

/**
 * @param {unknown} raw
 * @returns {boolean}
 */
export function parseDiscoverFavoritesFlag(raw) {
  if (raw === true || raw === 1) return true;
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

/**
 * @param {URLSearchParams | { get?: (k: string) => string | null } | null | undefined} sp
 * @returns {{
 *   category: "all"|"upcoming"|"live"|"finished";
 *   q: string;
 *   city: string;
 *   theme: string;
 *   favorites: boolean;
 * }}
 */
export function parseDiscoverSearchParams(sp) {
  const get = (k) => {
    if (!sp) return "";
    if (typeof sp.get === "function") return String(sp.get(k) || "");
    return "";
  };
  const rawCat = get("category").trim();
  const cat = rawCat ? normalizeDiscoverTab(rawCat) : "all";
  return {
    category: cat,
    q: get("q").trim(),
    city: get("city").trim(),
    theme: get("theme").trim(),
    favorites: parseDiscoverFavoritesFlag(get("favorites")),
  };
}

/**
 * @param {{
 *   category?: unknown;
 *   q?: unknown;
 *   city?: unknown;
 *   theme?: unknown;
 *   favorites?: unknown;
 * }} state
 * @returns {URLSearchParams}
 */
export function buildDiscoverSearchParams(state = {}) {
  const params = new URLSearchParams();
  const tab = normalizeDiscoverTab(state.category);
  // Tous = URL propre sans category (défaut Lot A).
  if (tab !== "all") {
    const cat = normalizeDiscoverCategory(tab);
    if (cat) params.set("category", cat);
  }
  const q = String(state.q || "").trim();
  const city = String(state.city || "").trim();
  const theme = String(state.theme || "").trim();
  if (q) params.set("q", q);
  if (city) params.set("city", city);
  if (theme) params.set("theme", theme);
  if (parseDiscoverFavoritesFlag(state.favorites)) {
    params.set("favorites", "1");
  }
  return params;
}

/**
 * @param {ReturnType<typeof buildDiscoverSearchParams>} params
 * @returns {string}
 */
export function discoverHrefFromParams(params) {
  const qs = params?.toString?.() || "";
  return qs ? `/discover?${qs}` : "/discover";
}

/**
 * Filtre « actif » pour afficher le reset (hors défaut Tous sans critère).
 * @param {{
 *   category?: unknown;
 *   q?: unknown;
 *   city?: unknown;
 *   theme?: unknown;
 *   favorites?: unknown;
 * }} state
 */
export function hasActiveDiscoverFilters(state = {}) {
  const tab = normalizeDiscoverTab(state.category);
  if (tab !== "all") return true;
  if (String(state.q || "").trim()) return true;
  if (String(state.city || "").trim()) return true;
  if (String(state.theme || "").trim()) return true;
  if (parseDiscoverFavoritesFlag(state.favorites)) return true;
  return false;
}
