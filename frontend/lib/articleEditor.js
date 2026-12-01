/** Constantes / helpers Lot 2 — articles admin (alignés API Lot 1). */

export const ARTICLE_TITLE_MAX = 200;
export const ARTICLE_DEK_MAX = 500;
export const ARTICLE_BODY_TEXT_MAX = 30_000;

/** V1.1 Lot 1 — plafond technique (modifiable ici uniquement). */
export const ARTICLE_QUESTION_MAX = 10;
export const ARTICLE_QUESTION_NODE = "articleQuestion";

/** Types opérationnels (LEAD = SINGLE_CHOICE + leadEnabled). */
export const ARTICLE_QUESTION_COMPATIBLE_TYPES = Object.freeze([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "QUIZ",
  "CONTEST_ENTRY",
  "YES_NO",
  "RATING",
]);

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
 * @param {unknown} raw
 * @returns {string | null}
 */
export function normalizeArticleQuestionPollId(raw) {
  if (typeof raw !== "string") return null;
  const id = raw.trim();
  if (!id || id.length > 64) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return null;
  return id;
}

/**
 * @param {{ type?: unknown; status?: unknown; leadEnabled?: unknown } | null | undefined} poll
 */
export function isArticleQuestionCompatiblePoll(poll) {
  if (!poll) return false;
  const type = String(poll.type || "").toUpperCase();
  if (!ARTICLE_QUESTION_COMPATIBLE_TYPES.includes(type)) return false;
  if (String(poll.status || "").toUpperCase() === "ARCHIVED") return false;
  return true;
}

/**
 * @param {unknown} doc
 * @returns {string[]}
 */
export function collectArticleQuestionPollIds(doc) {
  /** @type {string[]} */
  const ids = [];
  /** @param {unknown} node */
  function walk(node) {
    if (!node || typeof node !== "object") return;
    const raw = /** @type {Record<string, unknown>} */ (node);
    if (raw.type === ARTICLE_QUESTION_NODE) {
      const attrs =
        raw.attrs && typeof raw.attrs === "object"
          ? /** @type {Record<string, unknown>} */ (raw.attrs)
          : {};
      const id = normalizeArticleQuestionPollId(attrs.pollId);
      if (id) ids.push(id);
      return;
    }
    if (Array.isArray(raw.content)) {
      for (const child of raw.content) walk(child);
    }
  }
  walk(doc);
  return ids;
}

/**
 * Libellé affichable d’une question (Lead inclus).
 * @param {{ question?: unknown; title?: unknown; type?: unknown; leadEnabled?: unknown } | null | undefined} poll
 */
export function articleQuestionDisplayTitle(poll) {
  if (!poll) return "Question introuvable";
  const q =
    typeof poll.question === "string" && poll.question.trim()
      ? poll.question.trim()
      : typeof poll.title === "string" && poll.title.trim()
        ? poll.title.trim()
        : "";
  if (q) return q;
  if (Boolean(poll.leadEnabled)) return "Question Lead";
  const type = String(poll.type || "").toUpperCase();
  if (type === "CONTEST_ENTRY") return "Concours";
  if (type === "QUIZ") return "Quiz";
  return "Question";
}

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

  if (type === ARTICLE_QUESTION_NODE) {
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const pollId = normalizeArticleQuestionPollId(attrs.pollId);
    if (!pollId) return null;
    out.attrs = { pollId };
    return out;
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
