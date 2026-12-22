/** Constantes / helpers Lot 2 — articles admin (alignés API Lot 1). */

export const ARTICLE_TITLE_MAX = 200;
export const ARTICLE_DEK_MAX = 500;
export const ARTICLE_BODY_TEXT_MAX = 30_000;

/** V1.1 Lot 1 — plafond technique (modifiable ici uniquement). */
export const ARTICLE_QUESTION_MAX = 10;
export const ARTICLE_QUESTION_NODE = "articleQuestion";

/** V1.2 Lot 1 — blocs résultats (indépendants des questions). */
export const ARTICLE_RESULT_MAX = 10;
export const ARTICLE_RESULT_NODE = "articleResult";

/** Types opérationnels (LEAD = SINGLE_CHOICE + leadEnabled). */
export const ARTICLE_QUESTION_COMPATIBLE_TYPES = Object.freeze([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "QUIZ",
  "CONTEST_ENTRY",
  "YES_NO",
  "RATING",
  "RANKING",
]);

/** Aligné onglet Résultats / miniSiteResults. */
export const ARTICLE_RESULT_COMPATIBLE_TYPES = Object.freeze([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "YES_NO",
  "RATING",
  "RANKING",
  "QUIZ",
  "CONTEST_ENTRY",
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
 * @param {unknown} doc
 * @returns {string[]}
 */
export function collectArticleResultPollIds(doc) {
  /** @type {string[]} */
  const ids = [];
  /** @param {unknown} node */
  function walk(node) {
    if (!node || typeof node !== "object") return;
    const raw = /** @type {Record<string, unknown>} */ (node);
    if (raw.type === ARTICLE_RESULT_NODE) {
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
 * Insertion résultats : événement réel définitivement terminé.
 * @param {{ liveState?: unknown; isLocked?: unknown } | null | undefined} event
 */
export function canInsertArticleResults(event) {
  return (
    String(event?.liveState || "").toUpperCase() === "FINISHED" &&
    event?.isLocked === true
  );
}

/**
 * Message explicatif du bouton verrouillé (pas d’action de clôture).
 * @param {{
 *   liveState?: unknown;
 *   isLocked?: unknown;
 *   isLiveConsumed?: unknown;
 * } | null | undefined} event
 */
export function articleResultInsertLockMessage(event) {
  const live = String(event?.liveState || "").toUpperCase();
  const locked = event?.isLocked === true;
  const isTest = event?.isLiveConsumed === false;
  if (isTest) {
    return "Les blocs résultats sont réservés aux événements réels définitivement terminés.";
  }
  if (live === "FINISHED" && !locked) {
    return "Verrouillez définitivement votre événement pour intégrer les résultats dans vos articles.";
  }
  if (live === "FINISHED" && locked) {
    return null;
  }
  return "Terminez votre événement pour intégrer les résultats définitifs dans vos articles.";
}

/**
 * Types / exclusions alignés onglet Résultats (Lead CRM exclu, concours OK).
 * @param {{ type?: unknown; leadEnabled?: unknown; status?: unknown } | null | undefined} poll
 */
export function isArticleResultCompatiblePoll(poll) {
  if (!poll) return false;
  if (String(poll.status || "").toUpperCase() === "ARCHIVED") return false;
  const type = String(poll.type || "").toUpperCase();
  if (!ARTICLE_RESULT_COMPATIBLE_TYPES.includes(type)) return false;
  // Lead CRM pur exclu ; CONTEST_ENTRY autorisé même avec leadEnabled.
  if (type !== "CONTEST_ENTRY" && Boolean(poll.leadEnabled)) return false;
  return true;
}

/**
 * V1.2 Lot 2 — vue résultats pour aperçu privé à partir des agrégats régie.
 * Aligné `buildPublicResultPayload` (backend) sans I/O.
 * @param {object | null | undefined} poll
 * @param {{ isTestMode?: boolean }} [meta]
 * @returns {object | null}
 */
export function buildArticleResultViewModelFromPoll(poll, meta = {}) {
  if (!poll || typeof poll !== "object") return null;
  if (!isArticleResultCompatiblePoll(poll)) return null;
  const type = String(poll.type || "").toUpperCase();
  const optionsRaw = Array.isArray(poll.options) ? poll.options : [];
  const answers = optionsRaw.reduce((sum, opt) => {
    const n = Number(opt?.votes ?? opt?.voteCount ?? opt?.answers) || 0;
    return sum + Math.max(0, n);
  }, 0);
  const votersRaw = Number(poll.votersCount);
  const respondents =
    Number.isFinite(votersRaw) && votersRaw > 0
      ? votersRaw
      : Math.max(0, Number(poll.voteCount) || answers);
  const pctBase =
    type === "MULTIPLE_CHOICE" ? respondents || answers : answers || respondents;
  const quizRevealed = Boolean(poll.quizRevealed);
  const options = optionsRaw
    .map((opt, index) => {
      const id =
        typeof opt?.id === "string" && opt.id.trim()
          ? opt.id.trim()
          : `opt_${index}`;
      const votes = Math.max(
        0,
        Number(opt?.votes ?? opt?.voteCount ?? opt?.answers) || 0,
      );
      const percent =
        !pctBase || pctBase <= 0 ? 0 : Math.round((votes / pctBase) * 1000) / 10;
      /** @type {Record<string, unknown>} */
      const row = {
        id,
        label: String(opt?.label || ""),
        order: typeof opt?.order === "number" ? opt.order : index,
        answers: votes,
        percent,
      };
      if (quizRevealed) row.isCorrect = Boolean(opt?.isCorrect);
      return row;
    })
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  const question =
    (typeof poll.question === "string" && poll.question.trim()) ||
    (typeof poll.title === "string" && poll.title.trim()) ||
    "Question";

  return {
    pollId: String(poll.id || ""),
    question,
    type,
    status: String(poll.status || "").toUpperCase(),
    respondents: respondents || answers,
    answers,
    percentBase: type === "MULTIPLE_CHOICE" ? "respondents" : "answers",
    percentMayExceed100: type === "MULTIPLE_CHOICE",
    quizRevealed,
    options,
    isTestMode: meta.isTestMode === true,
  };
}

/**
 * Sélecteur éditeur : compatible + exposable surface résultats (#95).
 * Indépendant de miniSiteTabResults. Respecte landingKeepResultsAfter après clôture.
 * @param {{
 *   event?: {
 *     liveState?: unknown;
 *     landingKeepResultsAfter?: unknown;
 *     consultationMode?: unknown;
 *     selfServiceSelectedPollIds?: unknown;
 *   } | null;
 *   poll?: {
 *     id?: unknown;
 *     type?: unknown;
 *     status?: unknown;
 *     leadEnabled?: unknown;
 *     landingResultHidden?: unknown;
 *   } | null;
 * }} input
 */
export function isArticleResultSelectablePoll(input = {}) {
  const event = input.event && typeof input.event === "object" ? input.event : {};
  const poll = input.poll && typeof input.poll === "object" ? input.poll : null;
  if (!isArticleResultCompatiblePoll(poll)) return false;
  if (
    String(event.liveState || "").toUpperCase() === "FINISHED" &&
    event.landingKeepResultsAfter === false
  ) {
    return false;
  }
  const pollId =
    typeof poll?.id === "string" ? poll.id.trim() : String(poll?.id || "").trim();
  if (!pollId) return false;
  const type = String(poll?.type || "").toUpperCase();
  const status = String(poll?.status || "").toUpperCase();
  if (!status || status === "DRAFT" || status === "SCHEDULED" || status === "ARCHIVED") {
    return false;
  }
  if (poll?.landingResultHidden === true) return false;

  const mode = String(event.consultationMode || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  const isSelfService = mode === "self_service" || mode === "selfservice";

  if (isSelfService) {
    if (status !== "CLOSED" && status !== "ACTIVE") return false;
    // Aligné isSelfServiceCatalogType (#95) — Concours / types avancés hors catalogue SS.
    const ssExcluded = new Set([
      "CONTEST_ENTRY",
      "OPEN_TEXT",
      "WORD_CLOUD",
    ]);
    if (ssExcluded.has(type)) return false;
    const selected = Array.isArray(event.selfServiceSelectedPollIds)
      ? event.selfServiceSelectedPollIds
          .map((x) => String(x || "").trim())
          .filter(Boolean)
      : [];
    return selected.includes(pollId);
  }

  // Live : résultats publiés = CLOSED uniquement.
  return status === "CLOSED";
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

  if (type === ARTICLE_QUESTION_NODE || type === ARTICLE_RESULT_NODE) {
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
