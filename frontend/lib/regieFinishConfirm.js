/**
 * Messages de confirmation « Terminer l’événement » (régie / télécommande).
 * Pure : aucun effet de bord. Ne change pas la logique métier de clôture.
 */

/** Incitation V1.2 — affichée dans les confirms de clôture définitive uniquement. */
export const REGIE_FINISH_ARTICLES_HINT =
  "Une fois votre événement définitivement terminé, vous pourrez intégrer les graphiques de résultats directement dans vos articles de restitution.";

/**
 * Ajoute l’incitation articles sous le message de confirmation existant.
 * @param {string} message
 * @returns {string}
 */
export function withFinishArticlesHint(message) {
  const base = typeof message === "string" ? message.trim() : "";
  if (!base) return REGIE_FINISH_ARTICLES_HINT;
  if (base.includes(REGIE_FINISH_ARTICLES_HINT)) return base;
  return `${base}\n\n${REGIE_FINISH_ARTICLES_HINT}`;
}
