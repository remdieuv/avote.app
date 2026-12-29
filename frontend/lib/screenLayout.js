/**
 * SCREEN.1.2.B — règles de mise en page des projections (affichage uniquement).
 */

/**
 * Unité de base d’une scène : 19,2 px en 1920×1080, 38,4 px en 4K.
 * Le second terme garde des textes lisibles sur un écran en portrait.
 * Toutes les tailles des scènes sont exprimées en `em` à partir de cette valeur.
 */
export const SCREEN_UNIT = "max(min(1vw, 1.7778vh), min(2.4vw, 1.1vh), 7px)";

/** @param {Array<{ label?: unknown }> | null | undefined} options */
export function longestLabelLength(options) {
  return (Array.isArray(options) ? options : []).reduce(
    (max, opt) => Math.max(max, String(opt?.label ?? "").trim().length),
    0,
  );
}

/**
 * Taille (em) du titre de question selon sa longueur.
 * @param {unknown} text
 */
export function getScreenTitleEm(text) {
  const length = String(text ?? "").trim().length;
  if (length <= 40) return 4.6;
  if (length <= 90) return 3.8;
  if (length <= 160) return 3.1;
  return 2.5;
}

/**
 * Grille des propositions pendant le vote, selon leur nombre et leur longueur.
 * @param {{ count: number; longest: number }} input
 * @returns {{ columns: number; fontEm: number }}
 */
export function getScreenOptionsLayout({ count, longest }) {
  const n = Math.max(0, Math.floor(Number(count)) || 0);
  const len = Math.max(0, Math.floor(Number(longest)) || 0);
  let columns;
  if (n <= 2) columns = len > 40 ? 1 : 2;
  else if (n === 3) columns = len > 18 ? 1 : 3;
  else if (n <= 5) columns = len > 60 ? 1 : 2;
  else if (n <= 8) columns = 2;
  else if (n <= 14) columns = len <= 24 ? 3 : 2;
  else columns = len <= 16 ? 4 : 3;
  const fontEm = n <= 4 ? 2.8 : n <= 8 ? 2.4 : 2.1;
  return { columns, fontEm };
}

/**
 * Deux colonnes de résultats dès que la liste est longue (lecture de haut en bas).
 * @param {{ count: number; longest: number }} input
 * @returns {{ columns: number; rows: number; fontEm: number }}
 */
export function getScreenResultsLayout({ count, longest }) {
  const n = Math.max(0, Math.floor(Number(count)) || 0);
  const len = Math.max(0, Math.floor(Number(longest)) || 0);
  const columns = n >= 7 && len <= 60 ? 2 : 1;
  const rows = Math.max(1, Math.ceil(n / columns));
  const fontEm = n <= 4 ? 2.6 : n <= 6 ? 2.3 : 2;
  return { columns, rows, fontEm };
}

/** Nombre de cases par ligne d’une échelle de notation. */
export function getScreenRatingColumns(count) {
  const n = Math.max(1, Math.floor(Number(count)) || 1);
  return n <= 11 ? n : Math.ceil(n / 2);
}

/**
 * Contributions affichées : un projecteur ne défile pas, le surplus est compté.
 * @template {{ text?: unknown }} T
 * @param {T[] | null | undefined} items
 * @param {{ maxItems?: number; maxChars?: number }} [limits]
 * @returns {{ shown: T[]; hidden: number }}
 */
export function limitScreenContributions(items, limits = {}) {
  const list = Array.isArray(items) ? items : [];
  const maxItems = limits.maxItems ?? 12;
  const maxChars = limits.maxChars ?? 1400;
  const shown = [];
  let chars = 0;
  for (const item of list) {
    const length = String(item?.text ?? "").length;
    if (shown.length >= maxItems) break;
    if (shown.length > 0 && chars + length > maxChars) break;
    shown.push(item);
    chars += length;
  }
  return { shown, hidden: list.length - shown.length };
}
