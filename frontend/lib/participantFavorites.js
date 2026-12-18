/**
 * V1B Lot 1 — filtres Mes favoris (catégories Discover existantes).
 * Pas de second système de favoris ni de moteur de recherche.
 */

import { normalizeDiscoverCategory } from "./discoverUi.js";

/** @typedef {"all"|"upcoming"|"live"|"finished"} ParticipantFavoriteFilter */

export const PARTICIPANT_FAVORITE_FILTERS = Object.freeze([
  { id: "all", label: "Tous" },
  { id: "upcoming", label: "À venir" },
  { id: "live", label: "En direct" },
  { id: "finished", label: "Terminés" },
]);

/**
 * @param {unknown} raw
 * @returns {ParticipantFavoriteFilter}
 */
export function normalizeParticipantFavoriteFilter(raw) {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "upcoming" || v === "live" || v === "finished") return v;
  return "all";
}

/**
 * @param {Array<Record<string, any>>} events
 * @param {unknown} filter
 */
export function filterParticipantFavorites(events, filter) {
  const list = Array.isArray(events) ? events : [];
  const id = normalizeParticipantFavoriteFilter(filter);
  if (id === "all") return list;
  return list.filter(
    (ev) => normalizeDiscoverCategory(ev?.discoverCategory) === id,
  );
}

/**
 * Favoris à venir encore accessibles (API /me/favorites = PUBLIC uniquement).
 * @param {Array<Record<string, any>>} events
 */
export function upcomingAccessibleFavorites(events) {
  return filterParticipantFavorites(events, "upcoming");
}
