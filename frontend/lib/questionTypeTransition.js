/**
 * Transitions impliquant RATING ou RANKING.
 * Les notes générées ne deviennent jamais des propositions.
 * Les cinq anciens types conservent leurs règles propres hors de ces cas.
 */

import { inferRatingScaleFromLabels } from "./ratingRanking.js";

/**
 * @param {unknown} type
 * @returns {string}
 */
function upperType(type) {
  return String(type || "").trim().toUpperCase();
}

/**
 * @param {unknown} options
 * @returns {string[]}
 */
function filledLabels(options) {
  if (!Array.isArray(options)) return [];
  return options.map((item) => String(item ?? "").trim()).filter(Boolean);
}

/**
 * Notes générées par une échelle, pas des propositions saisies.
 * @param {unknown} type
 * @param {unknown} options
 */
export function isGeneratedRatingOptions(type, options) {
  if (upperType(type) !== "RATING") return false;
  const labels = filledLabels(options);
  if (labels.length < 2) return false;
  return Boolean(inferRatingScaleFromLabels(labels));
}

/**
 * @param {{ type?: unknown; options?: unknown }} draft
 * @returns {boolean}
 */
export function hasOrganizerPropositions(draft) {
  if (isGeneratedRatingOptions(draft?.type, draft?.options)) return false;
  const type = upperType(draft?.type);
  if (type === "RATING" || type === "CONTEST_ENTRY") return false;
  return filledLabels(draft?.options).length > 0;
}

/**
 * @param {unknown} currentType
 * @param {unknown} nextType
 */
export function lotATypeTransitionInvolved(currentType, nextType) {
  const current = upperType(currentType);
  const next = upperType(nextType);
  return (
    current === "RATING" ||
    current === "RANKING" ||
    next === "RATING" ||
    next === "RANKING"
  );
}

/**
 * @param {{ type?: unknown; options?: unknown; stashedPropositionOptions?: unknown }} draft
 * @param {unknown} nextType
 * @returns {string | null}
 */
export function lotATypeChangeWarning(draft, nextType) {
  const current = upperType(draft?.type);
  const next = upperType(nextType);
  if (!next || next === current) return null;
  if (!lotATypeTransitionInvolved(current, next)) return null;

  if (next === "RATING" && hasOrganizerPropositions(draft)) {
    return "Les propositions saisies seront remplacées par l’échelle de notation. Continuer ?";
  }
  if (
    next === "RANKING" &&
    current !== "RATING" &&
    filledLabels(draft?.options).length > 10
  ) {
    return "Le classement accepte 10 propositions au maximum. Les propositions au-delà seront retirées. Continuer ?";
  }
  if (
    current === "RANKING" &&
    (next === "RATING" || next === "LEAD" || next === "CONTEST_ENTRY") &&
    hasOrganizerPropositions(draft)
  ) {
    return "Les propositions saisies ne seront pas conservées avec ce type. Continuer ?";
  }
  return null;
}

/**
 * Options à présenter au gestionnaire de type existant.
 * @param {{ type?: unknown; options?: unknown; stashedPropositionOptions?: string[] }} draft
 * @param {unknown} nextType
 */
export function draftOptionsForTypeChange(draft, nextType) {
  const current = upperType(draft?.type);
  const next = upperType(nextType);
  const stash = Array.isArray(draft?.stashedPropositionOptions)
    ? draft.stashedPropositionOptions
    : null;

  if (current === "RATING" && next !== "RATING") {
    const restored =
      stash && filledLabels(stash).length >= 2 ? [...stash] : ["", ""];
    return next === "RANKING" ? restored.slice(0, 10) : restored;
  }

  const options = Array.isArray(draft?.options) ? [...draft.options] : ["", ""];
  if (next === "RANKING" && options.length > 10) return options.slice(0, 10);
  return options;
}

/**
 * Mémorise les propositions avant le passage à une échelle.
 * @param {{ type?: unknown; options?: unknown; stashedPropositionOptions?: string[] }} draft
 * @param {unknown} nextType
 * @returns {string[] | undefined}
 */
export function stashPropositionsForTypeChange(draft, nextType) {
  const next = upperType(nextType);
  if (next !== "RATING") return draft?.stashedPropositionOptions;
  if (!hasOrganizerPropositions(draft)) return draft?.stashedPropositionOptions;
  return Array.isArray(draft?.options) ? [...draft.options] : undefined;
}
