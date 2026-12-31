/**
 * Lot 3 — Journal mini-site (actualités manuelles + articles + auto fiables).
 * Réutilise publicPollVisibility / landingFeed / eventArticles — pas d’architecture parallèle.
 */

const {
  PUBLIC_POLL_SURFACE,
  isPollPubliclyExposable,
} = require("./publicPollVisibility");
const { landingResultCardFromPoll } = require("./landingFeed");
const {
  ARTICLE_STATUS,
  PUBLIC_ARTICLE_LIST_SELECT,
  mapPublicArticleListItem,
  mapPublicArticleDetail,
  resolvePublicArticleInteractive,
  resolvePublicArticleResults,
} = require("./eventArticles");

const JOURNAL_TITLE_MAX = 120;
const JOURNAL_BODY_MAX = 500;

/**
 * @param {unknown} type
 */
function isJournalSupportedPollType(type) {
  const t = String(type || "").toUpperCase();
  return [
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "YES_NO",
    "RATING",
    "RANKING",
    "QUIZ",
    "CONTEST_ENTRY",
  ].includes(t);
}

/**
 * @param {string} slug
 * @param {string} messageId
 */
function journalNewsSharePath(slug, messageId) {
  const s = typeof slug === "string" ? slug.trim() : "";
  const id = typeof messageId === "string" ? messageId.trim() : "";
  if (!s || !id) return null;
  return `/e/${encodeURIComponent(s)}/journal/${encodeURIComponent(id)}`;
}

/**
 * @param {object} message
 * @param {{
 *   resolveMediaUrl?: (url: string | null | undefined) => string | null;
 *   slug?: string;
 * }} [opts]
 */
function mapPublicJournalNews(message, opts = {}) {
  const id = String(message.id);
  const title =
    typeof message.title === "string" && message.title.trim()
      ? message.title.trim()
      : null;
  const body = typeof message.body === "string" ? message.body : "";
  const rawImage =
    typeof message.imageUrl === "string" && message.imageUrl.trim()
      ? message.imageUrl.trim()
      : null;
  const imageUrl =
    rawImage && typeof opts.resolveMediaUrl === "function"
      ? opts.resolveMediaUrl(rawImage)
      : rawImage;
  const sharePath = journalNewsSharePath(opts.slug || "", id);
  return {
    id,
    title: title || "Actualité",
    body,
    imageUrl,
    sharePath,
    createdAt:
      message.createdAt instanceof Date
        ? message.createdAt.toISOString()
        : message.createdAt
          ? new Date(message.createdAt).toISOString()
          : null,
  };
}

/**
 * Auto-événements datés de façon fiable uniquement :
 * - nouvelle question publique (poll.createdAt)
 * - résultat publié (poll.updatedAt / createdAt) via JOURNAL_AUTO_RESULT
 * Ouverture/clôture participation : omises (pas de journal d’audit fiable).
 *
 * @param {{ poll: { findMany: Function } }} db
 * @param {object} event
 */
async function loadJournalAutoItems(db, event) {
  if (!event?.id) return [];

  const candidates = await db.poll.findMany({
    where: {
      eventId: event.id,
      status: { in: ["ACTIVE", "CLOSED"] },
      advancedQuizQuestion: { is: null },
    },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      question: true,
      description: true,
      type: true,
      status: true,
      leadEnabled: true,
      landingResultHidden: true,
      quizRevealed: true,
      createdAt: true,
      updatedAt: true,
      options: {
        orderBy: { order: "asc" },
        select: { id: true, label: true, order: true, isCorrect: true },
      },
      votes: { select: { optionId: true, voterSessionId: true } },
    },
  });

  /** @type {{ type: string; id: string; occurredAt: string; auto: object; result?: object }[]} */
  const items = [];
  const seenQuestion = new Set();
  const seenResult = new Set();

  for (const poll of candidates) {
    if (!isJournalSupportedPollType(poll.type)) continue;

    const question =
      (poll.question && String(poll.question).trim()) ||
      (poll.title && String(poll.title).trim()) ||
      "Question";
    const description =
      typeof poll.description === "string" && poll.description.trim()
        ? poll.description
        : null;

    // Publication de question (catalogue public) — date = createdAt.
    if (
      isPollPubliclyExposable({
        event,
        poll,
        surface: PUBLIC_POLL_SURFACE.JOIN_CATALOG,
      }) &&
      !seenQuestion.has(poll.id)
    ) {
      seenQuestion.add(poll.id);
      const at =
        poll.createdAt instanceof Date
          ? poll.createdAt.toISOString()
          : new Date(poll.createdAt).toISOString();
      items.push({
        type: "auto_question",
        id: `auto_question:${poll.id}`,
        occurredAt: at,
        auto: {
          kind: "question_published",
          label: "Nouvelle question",
          pollId: poll.id,
          question,
          description,
        },
      });
    }

    // Résultat publié — surface Journal (mêmes gardes Lot 0 / #95).
    if (
      isPollPubliclyExposable({
        event,
        poll,
        surface: PUBLIC_POLL_SURFACE.JOURNAL_AUTO_RESULT,
      }) &&
      !seenResult.has(poll.id)
    ) {
      seenResult.add(poll.id);
      const at = new Date(poll.updatedAt || poll.createdAt).toISOString();
      const result = landingResultCardFromPoll(
        { ...poll, event },
        undefined,
      );
      items.push({
        type: "auto_result",
        id: `auto_result:${poll.id}`,
        occurredAt: at,
        auto: {
          kind: "result_published",
          label: "Résultat publié",
          pollId: poll.id,
          question,
          description,
        },
        result,
      });
    }
  }

  return items;
}

/**
 * Moments visibles dans le Journal : toujours avant/pendant le live,
 * après clôture seulement si `landingKeepPhotosAfter` (même règle que le fil hybride).
 * @param {{ liveState?: unknown; landingKeepPhotosAfter?: unknown } | null | undefined} event
 */
function shouldIncludeJournalMoments(event) {
  const afterLive = String(event?.liveState || "").toLowerCase() === "finished";
  return afterLive ? event?.landingKeepPhotosAfter !== false : true;
}

/**
 * @param {{ id: unknown; url: string; cloudinaryPublicId?: string | null; caption?: string | null; createdAt: Date | string }} photo
 * @param {{
 *   resolveMediaUrl?: (url: string | null | undefined, publicId?: string | null) => string | null;
 * }} [opts]
 */
function mapPublicJournalMoment(photo, opts = {}) {
  const id = String(photo.id);
  const url =
    typeof opts.resolveMediaUrl === "function"
      ? opts.resolveMediaUrl(photo.url, photo.cloudinaryPublicId || null)
      : photo.url;
  if (!url) return null;
  const createdAt = new Date(photo.createdAt).toISOString();
  return {
    id,
    url,
    caption:
      typeof photo.caption === "string" && photo.caption.trim()
        ? photo.caption.trim()
        : null,
    createdAt,
  };
}

/**
 * @param {{
 *   poll: { findMany: Function };
 *   eventLandingMessage: { findMany: Function };
 *   eventArticle: { findMany: Function };
 *   eventLandingPhoto: { findMany: Function };
 * }} db
 * @param {object} event
 * @param {{
 *   slug: string;
 *   resolveMediaUrl?: (url: string | null | undefined, publicId?: string | null) => string | null;
 *   limit?: number;
 * }} ctx
 */
async function buildMinisiteJournal(db, event, ctx) {
  const messages = await db.eventLandingMessage.findMany({
    where: { eventId: event.id, hidden: false },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      title: true,
      body: true,
      imageUrl: true,
      createdAt: true,
    },
  });

  /** @type {{ type: string; id: string; occurredAt: string; news?: object; article?: object; photo?: object; auto?: object; result?: object }[]} */
  const items = [];

  if (shouldIncludeJournalMoments(event)) {
    const photoRows = await db.eventLandingPhoto.findMany({
      where: { eventId: event.id, hidden: false },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        url: true,
        cloudinaryPublicId: true,
        caption: true,
        createdAt: true,
      },
    });
    for (const p of photoRows) {
      const photo = mapPublicJournalMoment(p, {
        resolveMediaUrl: ctx.resolveMediaUrl,
      });
      if (!photo) continue;
      items.push({
        type: "photo",
        id: `photo:${photo.id}`,
        occurredAt: photo.createdAt,
        photo,
      });
    }
  }

  for (const m of messages) {
    const news = mapPublicJournalNews(m, {
      resolveMediaUrl: ctx.resolveMediaUrl,
      slug: ctx.slug,
    });
    items.push({
      type: "news",
      id: `news:${m.id}`,
      occurredAt: news.createdAt || new Date(0).toISOString(),
      news,
    });
  }

  const articleRows = await db.eventArticle.findMany({
    where: {
      eventId: event.id,
      status: ARTICLE_STATUS.PUBLISHED,
      publishedAt: { not: null },
    },
    orderBy: { publishedAt: "desc" },
    take: 100,
    select: { ...PUBLIC_ARTICLE_LIST_SELECT },
  });

  for (const row of articleRows) {
    const article = mapPublicArticleListItem(row, {
      resolveMediaUrl: ctx.resolveMediaUrl,
      slug: ctx.slug,
    });
    if (!article) continue;
    items.push({
      type: "article",
      id: `article:${article.id}`,
      occurredAt: article.publishedAt,
      article,
    });
  }

  const autoItems = await loadJournalAutoItems(db, event);
  for (const a of autoItems) items.push(a);

  items.sort((a, b) => {
    const ta = Date.parse(a.occurredAt) || 0;
    const tb = Date.parse(b.occurredAt) || 0;
    return tb - ta;
  });

  const limit =
    typeof ctx.limit === "number" && ctx.limit > 0 ? ctx.limit : null;
  const sliced = limit ? items.slice(0, limit) : items;

  return {
    enabled: true,
    slug: ctx.slug,
    isTestMode: event.isLiveConsumed === false,
    items: sliced,
    totalCount: items.length,
    seo: ctx.seo || null,
  };
}

/**
 * Détail public Journal : actualité OU article publié (même URL `/journal/[id]`).
 * Les brouillons / masqués ne sont jamais exposés.
 * @param {{
 *   eventLandingMessage: { findFirst: Function };
 *   eventArticle: { findFirst: Function };
 * }} db
 * @param {object} event
 * @param {string} entryId
 * @param {{
 *   slug: string;
 *   resolveMediaUrl?: (url: string | null | undefined, publicId?: string | null) => string | null;
 * }} ctx
 * @returns {Promise<
 *   | { ok: true; payload: object }
 *   | { ok: false; status: number; code?: string; error: string }
 * >}
 */
async function buildMinisiteJournalEntryDetail(db, event, entryId, ctx) {
  const mid = typeof entryId === "string" ? entryId.trim() : "";
  if (!mid) {
    return { ok: false, status: 400, error: "Identifiant invalide." };
  }

  const newsRow = await db.eventLandingMessage.findFirst({
    where: { id: mid, eventId: event.id, hidden: false },
    select: {
      id: true,
      title: true,
      body: true,
      imageUrl: true,
      createdAt: true,
    },
  });
  if (newsRow) {
    const news = mapPublicJournalNews(newsRow, {
      resolveMediaUrl: ctx.resolveMediaUrl,
      slug: ctx.slug,
    });
    return {
      ok: true,
      payload: {
        enabled: true,
        slug: ctx.slug,
        isTestMode: event.isLiveConsumed === false,
        kind: "news",
        news,
        seo: ctx.seo || null,
      },
    };
  }

  const articleRow = await db.eventArticle.findFirst({
    where: {
      id: mid,
      eventId: event.id,
      status: ARTICLE_STATUS.PUBLISHED,
      publishedAt: { not: null },
    },
    select: {
      ...PUBLIC_ARTICLE_LIST_SELECT,
      bodyDoc: true,
    },
  });
  if (articleRow) {
    const interactive = await resolvePublicArticleInteractive(
      db,
      event,
      articleRow.bodyDoc,
    );
    const articleResultsResolved = await resolvePublicArticleResults(
      db,
      event,
      articleRow.bodyDoc,
    );
    const article = mapPublicArticleDetail(articleRow, {
      resolveMediaUrl: ctx.resolveMediaUrl,
      slug: ctx.slug,
      exposablePollIds: interactive.exposablePollIds,
      exposableResultPollIds: articleResultsResolved.exposableResultPollIds,
    });
    if (article) {
      return {
        ok: true,
        payload: {
          enabled: true,
          slug: ctx.slug,
          isTestMode: event.isLiveConsumed === false,
          kind: "article",
          article,
          /** Axes participation pour embed questions (V1.1) — suppressResults côté FE. */
          participation: interactive.participation,
          /**
           * V1.2 Lot 2 — agrégats publics pour blocs articleResult.
           * Indépendant de miniSiteTabResults ; aucune donnée Lead/CRM.
           */
          articleResults: articleResultsResolved.resultsByPollId,
          seo: ctx.seo || null,
        },
      };
    }
  }

  return {
    ok: false,
    status: 404,
    code: "JOURNAL_ENTRY_NOT_FOUND",
    error: "Publication introuvable.",
  };
}

/**
 * @deprecated préférer buildMinisiteJournalEntryDetail (actualités + articles).
 */
async function buildMinisiteJournalNewsDetail(db, event, messageId, ctx) {
  return buildMinisiteJournalEntryDetail(db, event, messageId, ctx);
}

module.exports = {
  JOURNAL_TITLE_MAX,
  JOURNAL_BODY_MAX,
  mapPublicJournalNews,
  mapPublicJournalMoment,
  shouldIncludeJournalMoments,
  journalNewsSharePath,
  loadJournalAutoItems,
  buildMinisiteJournal,
  buildMinisiteJournalEntryDetail,
  buildMinisiteJournalNewsDetail,
  isJournalSupportedPollType,
};
