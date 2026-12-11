/**
 * Persistence URL des filtres Découvrir (Lot 5 + Lot A onglet Tous).
 * Params : category | q | city | theme — category omise = Tous.
 */

import {
  normalizeDiscoverCategory,
  normalizeDiscoverTab,
} from "./discoverUi.js";

/**
 * @param {URLSearchParams | { get?: (k: string) => string | null } | null | undefined} sp
 * @returns {{
 *   category: "all"|"upcoming"|"live"|"finished";
 *   q: string;
 *   city: string;
 *   theme: string;
 * }}
 */
export function parseDiscoverSearchParams(sp) {
  const get = (k) => {
    if (!sp) return "";
    if (typeof sp.get === "function") return String(sp.get(k) || "");
    return "";
  };
  const rawCat = get("category").trim();
  const cat = rawCat
    ? normalizeDiscoverTab(rawCat)
    : "all";
  return {
    category: cat,
    q: get("q").trim(),
    city: get("city").trim(),
    theme: get("theme").trim(),
  };
}

/**
 * @param {{
 *   category?: unknown;
 *   q?: unknown;
 *   city?: unknown;
 *   theme?: unknown;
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
