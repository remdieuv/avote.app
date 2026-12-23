/**
 * GQ.3.3 — réorganisation de la liste Gestion des questions.
 * Helpers purs : ordre, disponibilité, permutation. Aucune requête.
 */

import { orderedLandingQuestions } from "./landingQuestions.js";

export const LANDING_QUESTIONS_SEARCH_REORDER_HINT =
  "Effacez la recherche pour réorganiser les questions.";

export const LANDING_QUESTIONS_FILTER_REORDER_HINT =
  "Réinitialisez la recherche et les filtres pour réorganiser les questions.";

export const LANDING_QUESTIONS_LOCKED_REORDER_HINT =
  "Cet événement est terminé et ne peut plus être modifié.";

/**
 * @param {unknown} polls
 * @returns {string[]}
 */
export function landingQuestionOrderIds(polls) {
  return orderedLandingQuestions(polls)
    .map((poll) => String(poll?.id || "").trim())
    .filter(Boolean);
}

/**
 * @param {unknown} left
 * @param {unknown} right
 */
export function sameLandingQuestionOrder(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right)) return false;
  if (left.length !== right.length) return false;
  return left.every((id, index) => String(id) === String(right[index]));
}

/**
 * @param {string[]} ids
 * @param {number} fromIndex
 * @param {number} toIndex
 * @returns {string[] | null}
 */
export function moveLandingQuestionIds(ids, fromIndex, toIndex) {
  if (!Array.isArray(ids)) return null;
  const from = Number(fromIndex);
  const to = Number(toIndex);
  if (!Number.isInteger(from) || !Number.isInteger(to)) return null;
  if (from < 0 || to < 0 || from >= ids.length || to >= ids.length) return null;
  if (from === to) return ids.slice();
  const next = ids.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/**
 * @param {{
 *   locked?: unknown;
 *   searchActive?: unknown;
 *   filterActive?: unknown;
 *   count?: unknown;
 *   busy?: unknown;
 * }} [input]
 */
export function landingQuestionReorderAvailability(input = {}) {
  const count = Math.max(0, Math.trunc(Number(input.count) || 0));
  if (Boolean(input.locked)) {
    return {
      enabled: false,
      canMove: false,
      reason: LANDING_QUESTIONS_LOCKED_REORDER_HINT,
    };
  }
  if (Boolean(input.filterActive)) {
    return {
      enabled: false,
      canMove: false,
      reason: LANDING_QUESTIONS_FILTER_REORDER_HINT,
    };
  }
  if (Boolean(input.searchActive)) {
    return {
      enabled: false,
      canMove: false,
      reason: LANDING_QUESTIONS_SEARCH_REORDER_HINT,
    };
  }
  if (count < 2) {
    return { enabled: false, canMove: false, reason: null };
  }
  if (Boolean(input.busy)) {
    return { enabled: true, canMove: false, reason: null };
  }
  return { enabled: true, canMove: true, reason: null };
}

/**
 * @param {string[]} ids
 * @param {string} pollId
 * @param {"up"|"down"} direction
 */
export function landingQuestionDirectionState(ids, pollId, direction) {
  const list = Array.isArray(ids) ? ids : [];
  const index = list.findIndex((id) => String(id) === String(pollId));
  if (index < 0) return { index: -1, allowed: false };
  if (direction === "up") return { index, allowed: index > 0 };
  if (direction === "down") return { index, allowed: index < list.length - 1 };
  return { index, allowed: false };
}

/**
 * Une permutation complète n’est envoyée que si la liste de référence
 * est encore exactement celle affichée au début du déplacement.
 * @param {unknown} referenceIds
 * @param {unknown} currentIds
 * @param {unknown} proposedIds
 */
export function validateLandingQuestionPermutation(
  referenceIds,
  currentIds,
  proposedIds,
) {
  if (!sameLandingQuestionOrder(referenceIds, currentIds)) {
    return {
      ok: false,
      error: "L’ordre de la playlist a changé. Rechargez puis réessayez.",
    };
  }
  if (!Array.isArray(proposedIds) || proposedIds.length !== currentIds.length) {
    return { ok: false, error: "Permutation incomplète." };
  }
  const current = new Set(currentIds.map((id) => String(id)));
  const seen = new Set();
  for (const raw of proposedIds) {
    const id = String(raw || "");
    if (!current.has(id) || seen.has(id)) {
      return { ok: false, error: "Permutation incomplète." };
    }
    seen.add(id);
  }
  if (seen.size !== current.size) {
    return { ok: false, error: "Permutation incomplète." };
  }
  return { ok: true, pollIds: proposedIds.map((id) => String(id)) };
}
