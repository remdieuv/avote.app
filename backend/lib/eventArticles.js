/**
 * Lot 1 — Articles Journal (socle technique).
 * Validation TipTap JSON, quotas, projections admin / futures listes publiques.
 * V1.1 Lot 2 — filtrage public des blocs questions exposables.
 */

const {
  PUBLIC_POLL_SURFACE,
  isPollPubliclyExposable,
  isPublicLeadCrmExcluded,
} = require("./publicPollVisibility");
const {
  CONSULTATION_MODE,
  normalizeConsultationMode,
} = require("./consultationMode");
const {
  isMinisiteResultsSupportedType,
  buildPublicResultPayload,
} = require("./miniSiteResults");
const { fetchPollVoteAggregates } = require("./voteAggregates");
const {
  fetchRankingRows,
  rankingResultsFromRows,
} = require("./ratingRanking");
const {
  isContributionPollType,
  loadContributionResults,
} = require("./openContribution");

const ARTICLE_STATUS = Object.freeze({
  DRAFT: "DRAFT",
  PUBLISHED: "PUBLISHED",
  HIDDEN: "HIDDEN",
});

const DEFAULT_ARTICLE_LIMIT = 10;
/** Plafond technique absolu (admin plateforme). */
const MAX_ARTICLE_LIMIT = 500;

const ARTICLE_TITLE_MAX = 200;
const ARTICLE_DEK_MAX = 500;
const ARTICLE_BODY_TEXT_MAX = 30_000;
/** Taille max du JSON sérialisé (garde-fou DoS / payload). */
const ARTICLE_BODY_DOC_JSON_MAX = 200_000;
const ARTICLE_MAX_NODES = 2_000;
const ARTICLE_MAX_DEPTH = 24;

/**
 * V1.1 Lot 1 — plafond technique de blocs questions par article.
 * Constante unique, facilement modifiable (pas de réglage admin / tarif).
 */
const ARTICLE_QUESTION_MAX = 10;
const ARTICLE_QUESTION_NODE = "articleQuestion";

const ARTICLE_POLL_UNAVAILABLE_ERROR =
  "Une question utilisée dans cet article n'est plus disponible. Retirez le bloc concerné avant d'enregistrer votre article.";

/** V1.2 Lot 1 — blocs résultats (indépendants des questions interactives). */
const ARTICLE_RESULT_MAX = 10;
const ARTICLE_RESULT_NODE = "articleResult";

/**
 * Types opérationnels pouvant être référencés dans un article.
 * LEAD = SINGLE_CHOICE + leadEnabled (pas un PollType distinct en base).
 * Évolutif : ajouter ici les types supportés ultérieurement.
 */
const ARTICLE_QUESTION_COMPATIBLE_TYPES = Object.freeze([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "QUIZ",
  "CONTEST_ENTRY",
  "YES_NO",
  "RATING",
  "RANKING",
]);

const EMPTY_TIP_TAP_DOC = Object.freeze({
  type: "doc",
  content: [{ type: "paragraph" }],
});

const ALLOWED_NODE_TYPES = new Set([
  "doc",
  "paragraph",
  "heading",
  "text",
  "bulletList",
  "orderedList",
  "listItem",
  "hardBreak",
  ARTICLE_QUESTION_NODE,
  ARTICLE_RESULT_NODE,
]);

const ALLOWED_MARK_TYPES = new Set(["bold", "italic", "link"]);

/**
 * @param {unknown} raw
 * @returns {string | null}
 */
function normalizeArticleQuestionPollId(raw) {
  if (typeof raw !== "string") return null;
  const id = raw.trim();
  if (!id || id.length > 64) return null;
  // cuid / uuid-like — pas d’espace ni de ponctuation libre.
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return null;
  return id;
}

/**
 * @param {{ type?: unknown; leadEnabled?: unknown; status?: unknown } | null | undefined} poll
 * @returns {boolean}
 */
function isArticleQuestionCompatiblePoll(poll) {
  if (!poll) return false;
  const type = String(poll.type || "").toUpperCase();
  if (!ARTICLE_QUESTION_COMPATIBLE_TYPES.includes(type)) return false;
  // ARCHIVED : non proposable ; traité comme orphelin à la validation d’appartenance.
  if (String(poll.status || "").toUpperCase() === "ARCHIVED") return false;
  return true;
}

/**
 * V1.2 — insertion résultats réservée aux événements réels définitivement terminés.
 * @param {{ liveState?: unknown; isLocked?: unknown } | null | undefined} event
 */
function canInsertArticleResults(event) {
  return (
    String(event?.liveState || "").toUpperCase() === "FINISHED" &&
    event?.isLocked === true
  );
}

/**
 * Types / exclusions alignés onglet Résultats (Lead CRM exclu, concours OK).
 * @param {{ type?: unknown; leadEnabled?: unknown; status?: unknown } | null | undefined} poll
 */
function isArticleResultCompatiblePoll(poll) {
  if (!poll) return false;
  if (String(poll.status || "").toUpperCase() === "ARCHIVED") return false;
  if (!isMinisiteResultsSupportedType(poll.type)) return false;
  if (isPublicLeadCrmExcluded(poll)) return false;
  return true;
}

/**
 * Sélecteur éditeur : compatible + exposable surface résultats (#95).
 * Indépendant de miniSiteTabResults. Respecte landingKeepResultsAfter après clôture.
 * @param {{
 *   event?: object | null;
 *   poll?: object | null;
 * }} input
 */
function isArticleResultSelectablePoll(input = {}) {
  const event = input.event && typeof input.event === "object" ? input.event : {};
  const poll = input.poll && typeof input.poll === "object" ? input.poll : null;
  if (!isArticleResultCompatiblePoll(poll)) return false;
  if (
    String(event.liveState || "").toUpperCase() === "FINISHED" &&
    event.landingKeepResultsAfter === false
  ) {
    return false;
  }
  return isPollPubliclyExposable({
    event,
    poll,
    surface: PUBLIC_POLL_SURFACE.MINISITE_RESULTS,
  });
}

/**
 * Collecte ordonnée des pollId (doublons inclus si présents).
 * @param {unknown} doc
 * @returns {string[]}
 */
function collectArticleQuestionPollIds(doc) {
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
function collectArticleResultPollIds(doc) {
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
 * Références éditoriales réelles (blocs question et résultat), structures imbriquées comprises.
 * Une occurrence uniquement textuelle n’est pas une référence.
 * @param {unknown} doc
 * @returns {string[]}
 */
function collectArticleReferencedPollIds(doc) {
  /** @type {Set<string>} */
  const ids = new Set();
  /** @param {unknown} node */
  function walk(node) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    const raw = /** @type {Record<string, unknown>} */ (node);
    if (
      raw.type === ARTICLE_QUESTION_NODE ||
      raw.type === ARTICLE_RESULT_NODE
    ) {
      const attrs =
        raw.attrs && typeof raw.attrs === "object"
          ? /** @type {Record<string, unknown>} */ (raw.attrs)
          : {};
      const id = normalizeArticleQuestionPollId(attrs.pollId);
      if (id) ids.add(id);
    }
    if (Array.isArray(raw.content)) {
      for (const child of raw.content) walk(child);
    }
    if (Array.isArray(raw.marks)) {
      for (const mark of raw.marks) walk(mark);
    }
  }
  walk(doc);
  return [...ids];
}

/**
 * @param {unknown} doc
 * @param {unknown} pollId
 * @returns {boolean}
 */
function articleDocReferencesPollId(doc, pollId) {
  const id = normalizeArticleQuestionPollId(pollId);
  if (!id) return false;
  return collectArticleReferencedPollIds(doc).includes(id);
}

/**
 * Retire tous les nœuds articleQuestion (Lot 1 : pas de fuite publique).
 * @param {unknown} doc
 * @returns {object}
 */
function stripArticleQuestionNodes(doc) {
  const empty = structuredClone
    ? structuredClone(EMPTY_TIP_TAP_DOC)
    : JSON.parse(JSON.stringify(EMPTY_TIP_TAP_DOC));
  if (!doc || typeof doc !== "object") return empty;

  /**
   * @param {unknown} node
   * @returns {object | null}
   */
  function walk(node) {
    if (!node || typeof node !== "object") return null;
    const raw = /** @type {Record<string, unknown>} */ (node);
    const type = typeof raw.type === "string" ? raw.type : "";
    // V1.2 Lot 1 : strip aussi articleResult (aucune fuite publique).
    if (type === ARTICLE_QUESTION_NODE || type === ARTICLE_RESULT_NODE) {
      return null;
    }

    /** @type {Record<string, unknown>} */
    const out = { type };
    if (type === "text") {
      out.text = typeof raw.text === "string" ? raw.text : "";
      if (Array.isArray(raw.marks)) out.marks = raw.marks;
      return out;
    }
    if (type === "heading" && raw.attrs && typeof raw.attrs === "object") {
      out.attrs = { .../** @type {object} */ (raw.attrs) };
    }
    if (Array.isArray(raw.content)) {
      const children = [];
      for (const child of raw.content) {
        const next = walk(child);
        if (next) children.push(next);
      }
      out.content = children;
    } else if (raw.content != null) {
      return null;
    }
    if (type === "doc" && !Array.isArray(out.content)) {
      out.content = [{ type: "paragraph" }];
    }
    // Doc vide après strip → paragraphe vide.
    if (
      type === "doc" &&
      Array.isArray(out.content) &&
      out.content.length === 0
    ) {
      out.content = [{ type: "paragraph" }];
    }
    return out;
  }

  const stripped = walk(doc);
  return stripped && stripped.type === "doc" ? stripped : empty;
}

/**
 * @param {Set<string> | string[] | null | undefined} raw
 * @returns {Set<string>}
 */
function toPollIdSet(raw) {
  if (raw instanceof Set) return raw;
  return new Set(
    Array.isArray(raw)
      ? raw.map((x) => normalizeArticleQuestionPollId(x)).filter(Boolean)
      : [],
  );
}

/**
 * Conserve les blocs question / résultat dont le pollId est autorisé.
 * V1.2 Lot 2 : `allowedResultPollIds` (Set) conserve les articleResult exposables ;
 * omis / vide → articleResult retirés (compat Lot 1 / V1.1).
 * @param {unknown} doc
 * @param {Set<string> | string[] | null | undefined} allowedPollIds
 * @param {Set<string> | string[] | null | undefined} [allowedResultPollIds]
 * @returns {object}
 */
function filterArticleQuestionNodesByPollIds(
  doc,
  allowedPollIds,
  allowedResultPollIds,
) {
  const allowed = toPollIdSet(allowedPollIds);
  const allowedResults =
    allowedResultPollIds === undefined
      ? null
      : toPollIdSet(allowedResultPollIds);
  if (allowed.size === 0 && (!allowedResults || allowedResults.size === 0)) {
    return stripArticleQuestionNodes(doc);
  }

  const empty = structuredClone
    ? structuredClone(EMPTY_TIP_TAP_DOC)
    : JSON.parse(JSON.stringify(EMPTY_TIP_TAP_DOC));
  if (!doc || typeof doc !== "object") return empty;

  /**
   * @param {unknown} node
   * @returns {object | null}
   */
  function walk(node) {
    if (!node || typeof node !== "object") return null;
    const raw = /** @type {Record<string, unknown>} */ (node);
    const type = typeof raw.type === "string" ? raw.type : "";
    if (type === ARTICLE_RESULT_NODE) {
      // Lot 2 : conserver uniquement les résultats exposables ; sinon strip.
      if (!allowedResults || allowedResults.size === 0) return null;
      const attrs =
        raw.attrs && typeof raw.attrs === "object"
          ? /** @type {Record<string, unknown>} */ (raw.attrs)
          : {};
      const pollId = normalizeArticleQuestionPollId(attrs.pollId);
      if (!pollId || !allowedResults.has(pollId)) return null;
      return { type: ARTICLE_RESULT_NODE, attrs: { pollId } };
    }
    if (type === ARTICLE_QUESTION_NODE) {
      const attrs =
        raw.attrs && typeof raw.attrs === "object"
          ? /** @type {Record<string, unknown>} */ (raw.attrs)
          : {};
      const pollId = normalizeArticleQuestionPollId(attrs.pollId);
      if (!pollId || !allowed.has(pollId)) return null;
      return { type: ARTICLE_QUESTION_NODE, attrs: { pollId } };
    }

    /** @type {Record<string, unknown>} */
    const out = { type };
    if (type === "text") {
      out.text = typeof raw.text === "string" ? raw.text : "";
      if (Array.isArray(raw.marks)) out.marks = raw.marks;
      return out;
    }
    if (type === "heading" && raw.attrs && typeof raw.attrs === "object") {
      out.attrs = { .../** @type {object} */ (raw.attrs) };
    }
    if (Array.isArray(raw.content)) {
      const children = [];
      for (const child of raw.content) {
        const next = walk(child);
        if (next) children.push(next);
      }
      out.content = children;
    } else if (raw.content != null) {
      return null;
    }
    if (type === "doc" && !Array.isArray(out.content)) {
      out.content = [{ type: "paragraph" }];
    }
    if (
      type === "doc" &&
      Array.isArray(out.content) &&
      out.content.length === 0
    ) {
      out.content = [{ type: "paragraph" }];
    }
    return out;
  }

  const filtered = walk(doc);
  return filtered && filtered.type === "doc" ? filtered : empty;
}

/**
 * Visibilité participation article (≠ résultats).
 * Réutilise POLL_PAGE (#95) : landingResultHidden n’applique PAS.
 * @param {{
 *   event?: object | null;
 *   poll?: object | null;
 * }} input
 * @returns {boolean}
 */
function isArticleQuestionPubliclyExposable(input = {}) {
  const poll = input.poll && typeof input.poll === "object" ? input.poll : null;
  if (!isArticleQuestionCompatiblePoll(poll)) return false;
  return isPollPubliclyExposable({
    event: input.event,
    poll,
    surface: PUBLIC_POLL_SURFACE.POLL_PAGE,
  });
}

/**
 * Résout les questions exposables d’un bodyDoc pour un événement.
 * @param {{ poll: { findMany: Function } }} db
 * @param {object} event
 * @param {unknown} bodyDoc
 * @returns {Promise<{
 *   exposablePollIds: Set<string>;
 *   participation: object | null;
 * }>}
 */
async function resolvePublicArticleInteractive(db, event, bodyDoc) {
  const eventId =
    typeof event?.id === "string" ? event.id.trim() : String(event?.id || "").trim();
  const ids = collectArticleQuestionPollIds(bodyDoc);
  /** @type {Set<string>} */
  const exposablePollIds = new Set();
  const mode = normalizeConsultationMode(event?.consultationMode);
  const isSelfService = mode === CONSULTATION_MODE.SELF_SERVICE;
  const hasStoredQuestions = ids.length > 0;
  /**
   * V1.1 Lot 4 — participation intégrée aux articles : Libre-service uniquement.
   * Live animé : bodyDoc public sans blocs questions (filtrage serveur).
   */
  const articleInlineEnabled = isSelfService;

  const participation = {
    eventId: eventId || null,
    voteState: String(event?.voteState || "").toLowerCase() || null,
    displayState: String(event?.displayState || "").toLowerCase() || null,
    liveState: String(event?.liveState || "").toLowerCase() || null,
    isLocked: Boolean(event?.isLocked),
    consultationMode: isSelfService ? "self_service" : "live",
    selfServiceOpen:
      event?.selfServiceOpen == null ? null : Boolean(event.selfServiceOpen),
    activePollId:
      typeof event?.activePollId === "string" && event.activePollId.trim()
        ? event.activePollId.trim()
        : null,
    /** Booléen : l’article admin contient des références question (sans pollId). */
    hasStoredQuestions,
    /** Participation inline autorisée (Libre-service uniquement). */
    articleInlineEnabled,
    /**
     * Socket + sync blocs : uniquement Libre-service + références stockées.
     * Live animé : false (pas de Socket.IO article).
     */
    interactiveSync: articleInlineEnabled && hasStoredQuestions,
  };

  if (!eventId || ids.length === 0 || !articleInlineEnabled) {
    return { exposablePollIds, participation };
  }

  const rows = await db.poll.findMany({
    where: { id: { in: ids }, eventId },
    select: {
      id: true,
      type: true,
      status: true,
      leadEnabled: true,
      landingResultHidden: true,
    },
  });

  for (const poll of rows) {
    if (isArticleQuestionPubliclyExposable({ event, poll })) {
      exposablePollIds.add(String(poll.id));
    }
  }

  return { exposablePollIds, participation };
}

/**
 * V1.2 Lot 2 — résout les blocs articleResult exposables + agrégats publics.
 * Indépendant de miniSiteTabResults. Même surface / règles que le sélecteur éditeur.
 * @param {{
 *   poll: { findMany: Function };
 *   $queryRaw?: Function;
 * }} db
 * @param {object} event
 * @param {unknown} bodyDoc
 * @returns {Promise<{
 *   exposableResultPollIds: Set<string>;
 *   resultsByPollId: Record<string, object>;
 * }>}
 */
async function resolvePublicArticleResults(db, event, bodyDoc) {
  /** @type {Set<string>} */
  const exposableResultPollIds = new Set();
  /** @type {Record<string, object>} */
  const resultsByPollId = {};
  const eventId =
    typeof event?.id === "string" ? event.id.trim() : String(event?.id || "").trim();
  const ids = [...new Set(collectArticleResultPollIds(bodyDoc))];
  if (!eventId || ids.length === 0) {
    return { exposableResultPollIds, resultsByPollId };
  }

  const rows = await db.poll.findMany({
    where: { id: { in: ids }, eventId },
    select: {
      id: true,
      title: true,
      question: true,
      description: true,
      type: true,
      status: true,
      order: true,
      leadEnabled: true,
      landingResultHidden: true,
      quizRevealed: true,
      ratingScale: true,
      updatedAt: true,
      createdAt: true,
      options: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          label: true,
          order: true,
          isCorrect: true,
          imageUrl: true,
        },
      },
    },
  });

  const isTestMode = event.isLiveConsumed === false;
  for (const poll of rows) {
    if (!isArticleResultSelectablePoll({ event, poll })) continue;
    const pollId = String(poll.id);
    exposableResultPollIds.add(pollId);
    const agg = await fetchPollVoteAggregates(db, poll.id);
    if (String(poll.type || "").toUpperCase() === "RANKING") {
      const rankingRows = await fetchRankingRows(db, poll.id);
      poll._rankingResults = rankingResultsFromRows(poll.options || [], rankingRows);
      agg.votersCount = poll._rankingResults.participantCount;
      agg.voteCount = poll._rankingResults.participantCount;
    }
    if (isContributionPollType(poll.type)) {
      const loaded = await loadContributionResults(db, poll, { publicView: true });
      poll._openTextResults = loaded.openTextResults;
      poll._wordCloudResults = loaded.wordCloudResults;
      const publicCount =
        loaded.openTextResults?.contributionCount ??
        loaded.wordCloudResults?.participantCount ??
        0;
      agg.votersCount = Math.max(0, Number(publicCount) || 0);
      agg.voteCount = agg.votersCount;
    }
    const payload = buildPublicResultPayload(poll, agg, { isTestMode });
    // Pas de lien forcé vers l’onglet Résultats (indépendance Lot 0 / Lot 1).
    payload.sharePath = null;
    resultsByPollId[pollId] = payload;
  }

  return { exposableResultPollIds, resultsByPollId };
}

/**
 * @param {{ articleLimit?: unknown } | null | undefined} event
 * @returns {number}
 */
function resolveArticleLimit(event) {
  const n = Number(event?.articleLimit);
  if (Number.isFinite(n) && n >= 1) {
    return Math.min(Math.floor(n), MAX_ARTICLE_LIMIT);
  }
  return DEFAULT_ARTICLE_LIMIT;
}

/**
 * @param {unknown} raw
 * @returns {{ ok: true; articleLimit: number } | { ok: false; error: string }}
 */
function parseArticleLimitInput(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1) {
    return {
      ok: false,
      error: `articleLimit doit être un entier ≥ 1 (max ${MAX_ARTICLE_LIMIT}).`,
    };
  }
  if (n > MAX_ARTICLE_LIMIT) {
    return {
      ok: false,
      error: `articleLimit max ${MAX_ARTICLE_LIMIT}.`,
    };
  }
  return { ok: true, articleLimit: n };
}

/**
 * @param {number} used
 * @param {number} limit
 * @returns {boolean}
 */
function canCreateArticle(used, limit) {
  const u = Number(used) || 0;
  const l = Number(limit) || 0;
  return u < l;
}

/**
 * Première publication fige publishedAt ; republication / masquage le conserve.
 * @param {{ publishedAt?: Date | string | null }} article
 * @param {Date} [now]
 * @returns {{ status: "PUBLISHED"; publishedAt: Date }}
 */
function nextPublishFields(article, now = new Date()) {
  const existing = article?.publishedAt
    ? article.publishedAt instanceof Date
      ? article.publishedAt
      : new Date(article.publishedAt)
    : null;
  const publishedAt =
    existing && !Number.isNaN(existing.getTime()) ? existing : now;
  return {
    status: ARTICLE_STATUS.PUBLISHED,
    publishedAt,
  };
}

/**
 * @returns {{ status: "HIDDEN" }}
 */
function nextHideFields() {
  return { status: ARTICLE_STATUS.HIDDEN };
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined} undefined = invalide ; null = vider
 */
function normalizeArticleTitleInput(raw) {
  if (raw === null) return undefined;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (!t) return undefined;
  return t.slice(0, ARTICLE_TITLE_MAX);
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined} undefined = invalide ; null = vider
 */
function normalizeArticleDekInput(raw) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (!t) return null;
  return t.slice(0, ARTICLE_DEK_MAX);
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizeCoverPublicIdInput(raw) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (!t) return null;
  if (t.length > 512) return undefined;
  if (!/^[a-zA-Z0-9_./-]+$/.test(t)) return undefined;
  return t;
}

/**
 * Vérifie qu’un publicId Cloudinary appartient au dossier de l’événement
 * (`avote/events/{eventId}/…`).
 * @param {unknown} publicId
 * @param {unknown} eventId
 * @returns {boolean}
 */
function articleCoverPublicIdBelongsToEvent(publicId, eventId) {
  const id = typeof publicId === "string" ? publicId.trim() : "";
  const eid = typeof eventId === "string" ? eventId.trim() : "";
  if (!id || !eid) return false;
  const scope = eid
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!scope) return false;
  const prefix = `avote/events/${scope}/`;
  return id.startsWith(prefix) || id.startsWith(`avote/events/${eid}/`);
}

/**
 * Couverture : URL https|/uploads|protected:// ou null.
 * @param {unknown} raw
 * @param {(raw: unknown) => string | null | undefined} [normalizeAssetUrl]
 * @returns {string | null | undefined}
 */
function normalizeArticleCoverUrlInput(raw, normalizeAssetUrl) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (!t) return null;
  if (t.length > 2048) return undefined;
  if (t.startsWith("protected://")) return t;
  if (typeof normalizeAssetUrl === "function") {
    return normalizeAssetUrl(t);
  }
  if (t.startsWith("/uploads/")) return t;
  if (/^https?:\/\//i.test(t)) return t;
  return undefined;
}

/**
 * @param {unknown} href
 * @returns {string | null}
 */
function sanitizeHttpHref(href) {
  if (typeof href !== "string") return null;
  const t = href.trim();
  if (!t || t.length > 2048) return null;
  try {
    const u = new URL(t);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * @param {unknown} marks
 * @returns {{ ok: true; marks: object[] | undefined } | { ok: false; error: string }}
 */
function sanitizeMarks(marks) {
  if (marks == null) return { ok: true, marks: undefined };
  if (!Array.isArray(marks)) {
    return { ok: false, error: "Marks invalides." };
  }
  if (marks.length > 8) {
    return { ok: false, error: "Trop de marks sur un nœud texte." };
  }
  /** @type {object[]} */
  const out = [];
  for (const m of marks) {
    if (!m || typeof m !== "object") {
      return { ok: false, error: "Mark invalide." };
    }
    const type = typeof m.type === "string" ? m.type : "";
    if (!ALLOWED_MARK_TYPES.has(type)) {
      return { ok: false, error: `Mark non autorisée : ${type || "?"}.` };
    }
    if (type === "bold" || type === "italic") {
      out.push({ type });
      continue;
    }
    // link
    const attrs =
      m.attrs && typeof m.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (m.attrs)
        : {};
    const href = sanitizeHttpHref(attrs.href);
    if (!href) {
      return { ok: false, error: "Lien invalide (HTTP/HTTPS uniquement)." };
    }
    /** @type {Record<string, string>} */
    const linkAttrs = { href };
    if (typeof attrs.target === "string" && attrs.target === "_blank") {
      linkAttrs.target = "_blank";
    }
    out.push({ type: "link", attrs: linkAttrs });
  }
  return { ok: true, marks: out.length ? out : undefined };
}

/**
 * @param {unknown} node
 * @param {{
 *   depth: number;
 *   nodeCount: { n: number };
 *   textParts: string[];
 *   questionPollIds: string[];
 *   resultPollIds: string[];
 * }} ctx
 * @returns {{ ok: true; node: object } | { ok: false; error: string; code?: string }}
 */
function sanitizeNode(node, ctx) {
  if (!node || typeof node !== "object") {
    return { ok: false, error: "Nœud JSON invalide." };
  }
  if (ctx.depth > ARTICLE_MAX_DEPTH) {
    return { ok: false, error: "Document trop profond." };
  }
  ctx.nodeCount.n += 1;
  if (ctx.nodeCount.n > ARTICLE_MAX_NODES) {
    return { ok: false, error: "Document trop volumineux (trop de nœuds)." };
  }

  const raw = /** @type {Record<string, unknown>} */ (node);
  const type = typeof raw.type === "string" ? raw.type : "";
  if (!ALLOWED_NODE_TYPES.has(type)) {
    return { ok: false, error: `Type de nœud non autorisé : ${type || "?"}.` };
  }

  /** @type {Record<string, unknown>} */
  const out = { type };

  if (type === "text") {
    if (typeof raw.text !== "string") {
      return { ok: false, error: "Nœud texte invalide." };
    }
    // La limite globale est contrôlée sur bodyText agrégé ; ici garde-fou local.
    if (raw.text.length > ARTICLE_BODY_TEXT_MAX) {
      return {
        ok: false,
        error: `Corps limité à ${ARTICLE_BODY_TEXT_MAX} caractères de texte.`,
        code: "ARTICLE_BODY_TEXT_TOO_LONG",
      };
    }
    out.text = raw.text;
    ctx.textParts.push(raw.text);
    const marks = sanitizeMarks(raw.marks);
    if (!marks.ok) return marks;
    if (marks.marks) out.marks = marks.marks;
    return { ok: true, node: out };
  }

  if (type === "hardBreak") {
    ctx.textParts.push("\n");
    return { ok: true, node: out };
  }

  if (type === ARTICLE_QUESTION_NODE) {
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const pollId = normalizeArticleQuestionPollId(attrs.pollId);
    if (!pollId) {
      return {
        ok: false,
        error: "Bloc question : pollId invalide.",
        code: "ARTICLE_QUESTION_INVALID",
      };
    }
    // Aucun autre attribut (titre / options / config interdits).
    for (const key of Object.keys(attrs)) {
      if (key !== "pollId") {
        return {
          ok: false,
          error: `Attributs non autorisés sur ${ARTICLE_QUESTION_NODE}.`,
          code: "ARTICLE_QUESTION_INVALID",
        };
      }
    }
    if (raw.content != null) {
      return {
        ok: false,
        error: "Un bloc question ne peut pas contenir de contenu enfant.",
        code: "ARTICLE_QUESTION_INVALID",
      };
    }
    if (ctx.questionPollIds.includes(pollId)) {
      return {
        ok: false,
        error: "Cette question est déjà insérée dans l’article.",
        code: "ARTICLE_QUESTION_DUPLICATE",
      };
    }
    if (ctx.questionPollIds.length >= ARTICLE_QUESTION_MAX) {
      return {
        ok: false,
        error: `Maximum ${ARTICLE_QUESTION_MAX} questions par article.`,
        code: "ARTICLE_QUESTION_LIMIT",
      };
    }
    ctx.questionPollIds.push(pollId);
    out.attrs = { pollId };
    // Pas de contribution à bodyText / excerpts.
    return { ok: true, node: out };
  }

  if (type === ARTICLE_RESULT_NODE) {
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const pollId = normalizeArticleQuestionPollId(attrs.pollId);
    if (!pollId) {
      return {
        ok: false,
        error: "Bloc résultat : pollId invalide.",
        code: "ARTICLE_RESULT_INVALID",
      };
    }
    for (const key of Object.keys(attrs)) {
      if (key !== "pollId") {
        return {
          ok: false,
          error: `Attributs non autorisés sur ${ARTICLE_RESULT_NODE}.`,
          code: "ARTICLE_RESULT_INVALID",
        };
      }
    }
    if (raw.content != null) {
      return {
        ok: false,
        error: "Un bloc résultat ne peut pas contenir de contenu enfant.",
        code: "ARTICLE_RESULT_INVALID",
      };
    }
    if (!Array.isArray(ctx.resultPollIds)) {
      return {
        ok: false,
        error: "Contexte de sanitization invalide (resultPollIds).",
        code: "ARTICLE_RESULT_INVALID",
      };
    }
    if (ctx.resultPollIds.includes(pollId)) {
      return {
        ok: false,
        error: "Cette question a déjà un bloc résultat dans l’article.",
        code: "ARTICLE_RESULT_DUPLICATE",
      };
    }
    if (ctx.resultPollIds.length >= ARTICLE_RESULT_MAX) {
      return {
        ok: false,
        error: `Maximum ${ARTICLE_RESULT_MAX} blocs résultats par article.`,
        code: "ARTICLE_RESULT_LIMIT",
      };
    }
    ctx.resultPollIds.push(pollId);
    out.attrs = { pollId };
    // Pas de contribution à bodyText / excerpts — ni duplication des résultats.
    return { ok: true, node: out };
  }

  if (type === "heading") {
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const level = Number(attrs.level);
    if (![1, 2, 3].includes(level)) {
      return { ok: false, error: "Niveau de titre invalide (1–3)." };
    }
    out.attrs = { level };
  }

  if (
    Object.prototype.hasOwnProperty.call(raw, "attrs") &&
    type !== "heading" &&
    type !== ARTICLE_QUESTION_NODE &&
    type !== ARTICLE_RESULT_NODE
  ) {
    // Aucun autre attribut autorisé hors heading / articleQuestion / articleResult.
    const attrs = raw.attrs;
    if (attrs != null && typeof attrs === "object" && Object.keys(attrs).length > 0) {
      return { ok: false, error: `Attributs non autorisés sur ${type}.` };
    }
  }

  if (Array.isArray(raw.content)) {
    /** @type {object[]} */
    const children = [];
    for (const child of raw.content) {
      const sanitized = sanitizeNode(child, {
        depth: ctx.depth + 1,
        nodeCount: ctx.nodeCount,
        textParts: ctx.textParts,
        questionPollIds: ctx.questionPollIds,
        resultPollIds: ctx.resultPollIds,
      });
      if (!sanitized.ok) return sanitized;
      if (
        (type === "bulletList" || type === "orderedList") &&
        sanitized.node.type !== "listItem"
      ) {
        return {
          ok: false,
          error: "Une liste ne peut contenir que des listItem.",
        };
      }
      if (
        type === "listItem" &&
        sanitized.node.type !== "paragraph" &&
        sanitized.node.type !== "bulletList" &&
        sanitized.node.type !== "orderedList"
      ) {
        return {
          ok: false,
          error: "listItem : paragraphe ou sous-liste uniquement.",
        };
      }
      children.push(sanitized.node);
    }
    out.content = children;
  } else if (raw.content != null) {
    return { ok: false, error: "content doit être un tableau." };
  }

  if (type === "doc" && !Array.isArray(out.content)) {
    out.content = [{ type: "paragraph" }];
  }

  // Séparateur de blocs pour bodyText.
  if (
    type === "paragraph" ||
    type === "heading" ||
    type === "listItem"
  ) {
    ctx.textParts.push("\n");
  }

  return { ok: true, node: out };
}

/**
 * Valide et normalise un document TipTap (allowlist stricte).
 * @param {unknown} raw
 * @returns {{
 *   ok: true;
 *   bodyDoc: object;
 *   bodyText: string;
 *   questionPollIds: string[];
 *   resultPollIds: string[];
 * } | {
 *   ok: false;
 *   error: string;
 *   code?: string;
 * }}
 */
function sanitizeArticleBodyDoc(raw) {
  if (raw == null) {
    return {
      ok: true,
      bodyDoc: structuredClone
        ? structuredClone(EMPTY_TIP_TAP_DOC)
        : JSON.parse(JSON.stringify(EMPTY_TIP_TAP_DOC)),
      bodyText: "",
      questionPollIds: [],
      resultPollIds: [],
    };
  }
  let serialized;
  try {
    serialized = JSON.stringify(raw);
  } catch {
    return { ok: false, error: "bodyDoc non sérialisable.", code: "ARTICLE_BODY_INVALID" };
  }
  if (serialized.length > ARTICLE_BODY_DOC_JSON_MAX) {
    return {
      ok: false,
      error: "Document JSON trop volumineux.",
      code: "ARTICLE_BODY_TOO_LARGE",
    };
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "bodyDoc invalide.", code: "ARTICLE_BODY_INVALID" };
  }
  if (/** @type {{ type?: unknown }} */ (raw).type !== "doc") {
    return {
      ok: false,
      error: "Le document doit commencer par type \"doc\".",
      code: "ARTICLE_BODY_INVALID",
    };
  }

  const textParts = /** @type {string[]} */ ([]);
  /** @type {string[]} */
  const questionPollIds = [];
  /** @type {string[]} */
  const resultPollIds = [];
  const sanitized = sanitizeNode(raw, {
    depth: 0,
    nodeCount: { n: 0 },
    textParts,
    questionPollIds,
    resultPollIds,
  });
  if (!sanitized.ok) {
    return {
      ok: false,
      error: sanitized.error,
      code: sanitized.code || "ARTICLE_BODY_INVALID",
    };
  }

  const bodyText = textParts
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (bodyText.length > ARTICLE_BODY_TEXT_MAX) {
    return {
      ok: false,
      error: `Corps limité à ${ARTICLE_BODY_TEXT_MAX} caractères de texte.`,
      code: "ARTICLE_BODY_TEXT_TOO_LONG",
    };
  }

  return {
    ok: true,
    bodyDoc: sanitized.node,
    bodyText,
    questionPollIds: [...questionPollIds],
    resultPollIds: [...resultPollIds],
  };
}

/**
 * @param {unknown} raw
 * @returns {Set<string>}
 */
function retainedOrphanPollIdSet(raw) {
  const ids = Array.isArray(raw) ? raw : [];
  return new Set(
    ids.map((id) => normalizeArticleQuestionPollId(id)).filter(Boolean),
  );
}

/**
 * Vérifie l’appartenance / type des polls référencés.
 * Une référence absente n’est conservée que si elle figurait déjà,
 * pour le même type de bloc, dans l’article enregistré.
 * Mauvais événement ou type incompatible : refus.
 *
 * @param {import("@prisma/client").PrismaClient | { poll: { findMany: Function } }} db
 * @param {string} eventId
 * @param {string[]} pollIds
 * @param {{ retainedOrphanPollIds?: unknown }} [options]
 * @returns {Promise<{
 *   ok: true;
 *   orphanPollIds: string[];
 * } | {
 *   ok: false;
 *   error: string;
 *   code: string;
 * }>}
 */
async function assertArticleQuestionPollsForEvent(db, eventId, pollIds, options = {}) {
  const eid = typeof eventId === "string" ? eventId.trim() : "";
  const ids = Array.isArray(pollIds)
    ? [...new Set(pollIds.map((x) => normalizeArticleQuestionPollId(x)).filter(Boolean))]
    : [];
  const retained = retainedOrphanPollIdSet(options?.retainedOrphanPollIds);
  if (!eid) {
    return {
      ok: false,
      error: "Événement invalide pour les blocs questions.",
      code: "ARTICLE_QUESTION_INVALID",
    };
  }
  if (ids.length === 0) {
    return { ok: true, orphanPollIds: [] };
  }

  const rows = await db.poll.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      eventId: true,
      type: true,
      leadEnabled: true,
      status: true,
    },
  });
  /** @type {Map<string, { id: string; eventId: string; type: string; leadEnabled: boolean; status: string }>} */
  const byId = new Map(rows.map((r) => [String(r.id), r]));

  /** @type {string[]} */
  const orphanPollIds = [];
  for (const id of ids) {
    const poll = byId.get(id);
    if (!poll) {
      if (retained.has(id)) {
        orphanPollIds.push(id);
        continue;
      }
      return {
        ok: false,
        error: ARTICLE_POLL_UNAVAILABLE_ERROR,
        code: "ARTICLE_QUESTION_MISSING",
      };
    }
    if (String(poll.eventId) !== eid) {
      return {
        ok: false,
        error: "Une question n’appartient pas à cet événement.",
        code: "ARTICLE_QUESTION_WRONG_EVENT",
      };
    }
    if (!isArticleQuestionCompatiblePoll(poll)) {
      return {
        ok: false,
        error: "Type de question incompatible avec les articles interactifs.",
        code: "ARTICLE_QUESTION_TYPE",
      };
    }
  }
  return { ok: true, orphanPollIds };
}

/**
 * Vérifie l’appartenance / type des polls référencés par des blocs résultats.
 * Une référence absente n’est conservée que si elle figurait déjà
 * dans un bloc résultat de l’article enregistré.
 * Mauvais événement ou type incompatible : refus.
 * La sélection exposable n’est PAS exigée à l’enregistrement (références privées conservées).
 *
 * @param {import("@prisma/client").PrismaClient | { poll: { findMany: Function } }} db
 * @param {string} eventId
 * @param {string[]} pollIds
 * @returns {Promise<{
 *   ok: true;
 *   orphanPollIds: string[];
 * } | {
 *   ok: false;
 *   error: string;
 *   code: string;
 * }>}
 */
async function assertArticleResultPollsForEvent(db, eventId, pollIds, options = {}) {
  const eid = typeof eventId === "string" ? eventId.trim() : "";
  const ids = Array.isArray(pollIds)
    ? [...new Set(pollIds.map((x) => normalizeArticleQuestionPollId(x)).filter(Boolean))]
    : [];
  const retained = retainedOrphanPollIdSet(options?.retainedOrphanPollIds);
  if (!eid) {
    return {
      ok: false,
      error: "Événement invalide pour les blocs résultats.",
      code: "ARTICLE_RESULT_INVALID",
    };
  }
  if (ids.length === 0) {
    return { ok: true, orphanPollIds: [] };
  }

  const rows = await db.poll.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      eventId: true,
      type: true,
      leadEnabled: true,
      status: true,
    },
  });
  /** @type {Map<string, { id: string; eventId: string; type: string; leadEnabled: boolean; status: string }>} */
  const byId = new Map(rows.map((r) => [String(r.id), r]));

  /** @type {string[]} */
  const orphanPollIds = [];
  for (const id of ids) {
    const poll = byId.get(id);
    if (!poll) {
      if (retained.has(id)) {
        orphanPollIds.push(id);
        continue;
      }
      return {
        ok: false,
        error: ARTICLE_POLL_UNAVAILABLE_ERROR,
        code: "ARTICLE_RESULT_MISSING",
      };
    }
    if (String(poll.eventId) !== eid) {
      return {
        ok: false,
        error: "Une question résultat n’appartient pas à cet événement.",
        code: "ARTICLE_RESULT_WRONG_EVENT",
      };
    }
    if (!isArticleResultCompatiblePoll(poll)) {
      return {
        ok: false,
        error: "Type de question incompatible avec les blocs résultats.",
        code: "ARTICLE_RESULT_TYPE",
      };
    }
  }
  return { ok: true, orphanPollIds };
}

/**
 * Excerpt court pour listes / Accueil (futur).
 * @param {string} text
 * @param {number} [maxLen]
 */
function excerptArticleText(text, maxLen = 160) {
  const raw = typeof text === "string" ? text.trim() : "";
  if (!raw) return "";
  const flat = raw.replace(/\s+/g, " ");
  if (flat.length <= maxLen) return flat;
  const cut = flat.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > 40 ? cut.slice(0, lastSpace) : cut;
  return `${base.trimEnd()}…`;
}

/**
 * @param {string} slug
 * @param {string} articleId
 */
function articleSharePath(slug, articleId) {
  const s = typeof slug === "string" ? slug.trim() : "";
  const id = typeof articleId === "string" ? articleId.trim() : "";
  if (!s || !id) return null;
  return `/e/${encodeURIComponent(s)}/journal/${encodeURIComponent(id)}`;
}

/**
 * Projection liste publique — jamais bodyDoc.
 * @param {object} article
 * @param {{
 *   slug?: string;
 *   resolveMediaUrl?: (url: string | null | undefined, publicId?: string | null) => string | null;
 * }} [opts]
 */
function mapPublicArticleListItem(article, opts = {}) {
  if (!article || article.status !== ARTICLE_STATUS.PUBLISHED) return null;
  const id = String(article.id);
  const title =
    typeof article.title === "string" && article.title.trim()
      ? article.title.trim()
      : "Article";
  const dek =
    typeof article.dek === "string" && article.dek.trim()
      ? article.dek.trim()
      : null;
  const bodyText = typeof article.bodyText === "string" ? article.bodyText : "";
  const excerpt = dek || excerptArticleText(bodyText, 160) || null;
  const rawCover =
    typeof article.coverUrl === "string" && article.coverUrl.trim()
      ? article.coverUrl.trim()
      : null;
  const coverUrl =
    rawCover && typeof opts.resolveMediaUrl === "function"
      ? opts.resolveMediaUrl(
          rawCover,
          typeof article.coverCloudinaryPublicId === "string"
            ? article.coverCloudinaryPublicId
            : null,
        )
      : rawCover;
  const publishedAt =
    article.publishedAt instanceof Date
      ? article.publishedAt.toISOString()
      : article.publishedAt
        ? new Date(article.publishedAt).toISOString()
        : null;
  if (!publishedAt) return null;
  return {
    id,
    type: "article",
    title,
    dek,
    excerpt,
    coverUrl,
    sharePath: articleSharePath(opts.slug || "", id),
    publishedAt,
    createdAt:
      article.createdAt instanceof Date
        ? article.createdAt.toISOString()
        : article.createdAt
          ? new Date(article.createdAt).toISOString()
          : null,
  };
}

/**
 * Détail public — bodyDoc inclus ; jamais pour DRAFT / HIDDEN.
 * @param {object} article
 * @param {{
 *   slug?: string;
 *   resolveMediaUrl?: (url: string | null | undefined, publicId?: string | null) => string | null;
 *   exposablePollIds?: Set<string> | string[] | null;
 *   exposableResultPollIds?: Set<string> | string[] | null;
 * }} [opts]
 */
function mapPublicArticleDetail(article, opts = {}) {
  const base = mapPublicArticleListItem(article, opts);
  if (!base) return null;
  const rawDoc = article.bodyDoc ?? EMPTY_TIP_TAP_DOC;
  const hasQuestionFilter =
    opts.exposablePollIds instanceof Set || Array.isArray(opts.exposablePollIds);
  const hasResultFilter =
    opts.exposableResultPollIds instanceof Set ||
    Array.isArray(opts.exposableResultPollIds);
  // V1.1 / V1.2 : ne conserver que les pollId exposables ; sinon strip total (défaut sûr).
  const bodyDoc =
    hasQuestionFilter || hasResultFilter
      ? filterArticleQuestionNodesByPollIds(
          rawDoc,
          hasQuestionFilter ? opts.exposablePollIds : new Set(),
          hasResultFilter ? opts.exposableResultPollIds : new Set(),
        )
      : stripArticleQuestionNodes(rawDoc);
  return {
    ...base,
    bodyDoc,
  };
}

/**
 * Select Prisma pour listes publiques futures (sans bodyDoc).
 */
const PUBLIC_ARTICLE_LIST_SELECT = Object.freeze({
  id: true,
  title: true,
  dek: true,
  bodyText: true,
  status: true,
  coverUrl: true,
  coverCloudinaryPublicId: true,
  publishedAt: true,
  createdAt: true,
});

/**
 * Select liste admin (sans bodyDoc — chargé au détail).
 */
const ADMIN_ARTICLE_LIST_SELECT = Object.freeze({
  id: true,
  eventId: true,
  title: true,
  dek: true,
  bodyText: true,
  status: true,
  coverUrl: true,
  coverCloudinaryPublicId: true,
  publishedAt: true,
  createdByUserId: true,
  createdAt: true,
  updatedAt: true,
});

/**
 * @param {object} article
 * @param {{
 *   includeBodyDoc?: boolean;
 *   resolveMediaUrl?: (url: string | null | undefined, publicId?: string | null) => string | null;
 * }} [opts]
 */
function mapArticleAdminJson(article, opts = {}) {
  const includeBodyDoc = opts.includeBodyDoc !== false;
  const rawCover =
    typeof article.coverUrl === "string" && article.coverUrl.trim()
      ? article.coverUrl.trim()
      : null;
  const coverDeliverable =
    rawCover && typeof opts.resolveMediaUrl === "function"
      ? opts.resolveMediaUrl(
          rawCover,
          typeof article.coverCloudinaryPublicId === "string"
            ? article.coverCloudinaryPublicId
            : null,
        )
      : rawCover;

  /** @type {Record<string, unknown>} */
  const out = {
    id: String(article.id),
    eventId: String(article.eventId),
    title: typeof article.title === "string" ? article.title : "",
    dek:
      typeof article.dek === "string" && article.dek.trim()
        ? article.dek.trim()
        : null,
    bodyText: typeof article.bodyText === "string" ? article.bodyText : "",
    status: String(article.status || ARTICLE_STATUS.DRAFT),
    coverUrl: coverDeliverable,
    coverUrlStored: rawCover,
    coverCloudinaryPublicId:
      typeof article.coverCloudinaryPublicId === "string" &&
      article.coverCloudinaryPublicId.trim()
        ? article.coverCloudinaryPublicId.trim()
        : null,
    publishedAt:
      article.publishedAt instanceof Date
        ? article.publishedAt.toISOString()
        : article.publishedAt
          ? new Date(article.publishedAt).toISOString()
          : null,
    createdByUserId: article.createdByUserId
      ? String(article.createdByUserId)
      : null,
    createdAt:
      article.createdAt instanceof Date
        ? article.createdAt.toISOString()
        : article.createdAt
          ? new Date(article.createdAt).toISOString()
          : null,
    updatedAt:
      article.updatedAt instanceof Date
        ? article.updatedAt.toISOString()
        : article.updatedAt
          ? new Date(article.updatedAt).toISOString()
          : null,
  };
  if (includeBodyDoc) {
    out.bodyDoc = article.bodyDoc ?? EMPTY_TIP_TAP_DOC;
  }
  return out;
}

module.exports = {
  ARTICLE_STATUS,
  DEFAULT_ARTICLE_LIMIT,
  MAX_ARTICLE_LIMIT,
  ARTICLE_TITLE_MAX,
  ARTICLE_DEK_MAX,
  ARTICLE_BODY_TEXT_MAX,
  ARTICLE_BODY_DOC_JSON_MAX,
  ARTICLE_MAX_NODES,
  ARTICLE_QUESTION_MAX,
  ARTICLE_QUESTION_NODE,
  ARTICLE_QUESTION_COMPATIBLE_TYPES,
  ARTICLE_RESULT_MAX,
  ARTICLE_RESULT_NODE,
  EMPTY_TIP_TAP_DOC,
  ALLOWED_NODE_TYPES,
  ALLOWED_MARK_TYPES,
  PUBLIC_ARTICLE_LIST_SELECT,
  ADMIN_ARTICLE_LIST_SELECT,
  resolveArticleLimit,
  parseArticleLimitInput,
  canCreateArticle,
  nextPublishFields,
  nextHideFields,
  normalizeArticleTitleInput,
  normalizeArticleDekInput,
  normalizeCoverPublicIdInput,
  normalizeArticleCoverUrlInput,
  articleCoverPublicIdBelongsToEvent,
  normalizeArticleQuestionPollId,
  isArticleQuestionCompatiblePoll,
  canInsertArticleResults,
  isArticleResultCompatiblePoll,
  isArticleResultSelectablePoll,
  collectArticleQuestionPollIds,
  collectArticleResultPollIds,
  collectArticleReferencedPollIds,
  articleDocReferencesPollId,
  ARTICLE_POLL_UNAVAILABLE_ERROR,
  stripArticleQuestionNodes,
  filterArticleQuestionNodesByPollIds,
  isArticleQuestionPubliclyExposable,
  resolvePublicArticleInteractive,
  resolvePublicArticleResults,
  sanitizeArticleBodyDoc,
  assertArticleQuestionPollsForEvent,
  assertArticleResultPollsForEvent,
  sanitizeHttpHref,
  excerptArticleText,
  articleSharePath,
  mapPublicArticleListItem,
  mapPublicArticleDetail,
  mapArticleAdminJson,
};
