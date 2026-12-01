/**
 * Lot 1 — Articles Journal (socle technique).
 * Validation TipTap JSON, quotas, projections admin / futures listes publiques.
 */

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
]);

const ALLOWED_MARK_TYPES = new Set(["bold", "italic", "link"]);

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
 * @param {{ depth: number; nodeCount: { n: number }; textParts: string[] }} ctx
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

  if (Object.prototype.hasOwnProperty.call(raw, "attrs") && type !== "heading") {
    // Aucun autre attribut autorisé en V1.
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
  const sanitized = sanitizeNode(raw, {
    depth: 0,
    nodeCount: { n: 0 },
    textParts,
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

  return { ok: true, bodyDoc: sanitized.node, bodyText };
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
 * }} [opts]
 */
function mapPublicArticleDetail(article, opts = {}) {
  const base = mapPublicArticleListItem(article, opts);
  if (!base) return null;
  return {
    ...base,
    bodyDoc: article.bodyDoc ?? EMPTY_TIP_TAP_DOC,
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
  sanitizeArticleBodyDoc,
  sanitizeHttpHref,
  excerptArticleText,
  articleSharePath,
  mapPublicArticleListItem,
  mapPublicArticleDetail,
  mapArticleAdminJson,
};
