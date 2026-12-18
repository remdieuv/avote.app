/**
 * Libellé public d’un compteur de commentaires.
 * @param {number} count
 * @param {{ open: boolean; emptyLabel: string }} opts
 * @returns {string | null}
 */
export function exchangesCountLabel(count, opts) {
  const n = Number(count) || 0;
  if (n <= 0) return opts.open ? opts.emptyLabel : null;
  if (n === 1) return "1 commentaire";
  return `${n} commentaires`;
}
