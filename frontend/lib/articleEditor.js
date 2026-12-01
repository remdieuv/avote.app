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
 * Forme canonique d’un doc TipTap pour dirty-check.
 * TipTap (Link HTMLAttributes, content: [] omis, etc.) réémet souvent un JSON
 * structurellement différent du bodyDoc serveur sans édition utilisateur.
 * @param {unknown} doc
 * @returns {unknown}
 */
export function canonicalizeTipTapDocForCompare(doc) {
  if (!doc || typeof doc !== "object") return null;
  return canonicalizeNode(doc);
}

/**
 * @param {unknown} node
 * @returns {unknown}
 */
function canonicalizeNode(node) {
  if (!node || typeof node !== "object") return null;
  const raw = /** @type {Record<string, unknown>} */ (node);
  const type = typeof raw.type === "string" ? raw.type : "";
  if (!type) return null;

  /** @type {Record<string, unknown>} */
  const out = { type };

  if (type === "text") {
    out.text = typeof raw.text === "string" ? raw.text : "";
    const marks = Array.isArray(raw.marks)
      ? raw.marks
          .map((m) => canonicalizeMark(m))
          .filter(Boolean)
          .sort((a, b) =>
            String(/** @type {{ type?: string }} */ (a).type).localeCompare(
              String(/** @type {{ type?: string }} */ (b).type),
            ),
          )
      : [];
    if (marks.length) out.marks = marks;
    return out;
  }

  if (type === "hardBreak") {
    return out;
  }

  if (type === "heading") {
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const level = Number(attrs.level);
    out.attrs = { level: level === 3 ? 3 : 2 };
  }

  if (Array.isArray(raw.content)) {
    const children = raw.content
      .map((c) => canonicalizeNode(c))
      .filter((c) => c != null);
    // Harmonise paragraphes / titres vides : pas de content vs [].
    if (children.length > 0) out.content = children;
  }

  return out;
}

/**
 * @param {unknown} mark
 * @returns {object | null}
 */
function canonicalizeMark(mark) {
  if (!mark || typeof mark !== "object") return null;
  const raw = /** @type {Record<string, unknown>} */ (mark);
  const type = typeof raw.type === "string" ? raw.type : "";
  if (type === "bold" || type === "italic") return { type };
  if (type === "link") {
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const href = typeof attrs.href === "string" ? attrs.href.trim() : "";
    if (!href) return null;
    // TipTap HTMLAttributes (target/rel/class) ne sont pas une édition utilisateur.
    return { type: "link", attrs: { href } };
  }
  return null;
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
    JSON.stringify(canonicalizeTipTapDocForCompare(current.bodyDoc)) !==
    JSON.stringify(canonicalizeTipTapDocForCompare(baseline.bodyDoc))
  );
}
