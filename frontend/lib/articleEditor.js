/** Constantes / helpers Lot 2 — articles admin (alignés API Lot 1). */

export const ARTICLE_TITLE_MAX = 200;
export const ARTICLE_DEK_MAX = 500;
export const ARTICLE_BODY_TEXT_MAX = 30_000;

export const ARTICLE_STATUS = Object.freeze({
  DRAFT: "DRAFT",
  PUBLISHED: "PUBLISHED",
  HIDDEN: "HIDDEN",
});

export const EMPTY_ARTICLE_DOC = Object.freeze({
  type: "doc",
  content: [{ type: "paragraph" }],
});

/**
 * @param {unknown} status
 * @returns {string}
 */
export function articleStatusLabel(status) {
  const s = String(status || "").toUpperCase();
  if (s === ARTICLE_STATUS.PUBLISHED) return "Publié";
  if (s === ARTICLE_STATUS.HIDDEN) return "Masqué";
  return "Brouillon";
}

/**
 * Compte approximatif des caractères texte d’un doc TipTap.
 * @param {unknown} doc
 * @returns {number}
 */
export function countTipTapTextChars(doc) {
  if (!doc || typeof doc !== "object") return 0;
  let n = 0;
  /** @param {unknown} node */
  function walk(node) {
    if (!node || typeof node !== "object") return;
    const raw = /** @type {Record<string, unknown>} */ (node);
    if (typeof raw.text === "string") n += raw.text.length;
    if (Array.isArray(raw.content)) {
      for (const child of raw.content) walk(child);
    }
  }
  walk(doc);
  return n;
}

/**
 * Clone JSON sûr pour comparaison / snapshot.
 * @param {unknown} value
 */
export function cloneJson(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}

/**
 * @param {{
 *   title: string;
 *   dek: string;
 *   bodyDoc: unknown;
 *   coverUrl: string | null;
 * }} current
 * @param {{
 *   title: string;
 *   dek: string;
 *   bodyDoc: unknown;
 *   coverUrl: string | null;
 * }} baseline
 */
export function articleEditorIsDirty(current, baseline) {
  if (current.title !== baseline.title) return true;
  if (current.dek !== baseline.dek) return true;
  if ((current.coverUrl || null) !== (baseline.coverUrl || null)) return true;
  return (
    JSON.stringify(current.bodyDoc ?? null) !==
    JSON.stringify(baseline.bodyDoc ?? null)
  );
}
