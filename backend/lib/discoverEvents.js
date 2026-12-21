/**
 * Lot B — éligibilité Discover, catégories automatiques, parsing filtres.
 * La date ne lance jamais le direct : « lancé » = isLiveConsumed (mode réel).
 */

const { EVENT_VISIBILITY, isEventPublic } = require("./eventVisibility");
const {
  normalizeDiscoverCity,
  parseDiscoverStartsAt,
  normalizeThemeRef,
} = require("./discoverCatalog");

const DISCOVER_CATEGORIES = Object.freeze({
  UPCOMING: "upcoming",
  LIVE: "live",
  FINISHED: "finished",
  /** Date passée, jamais lancé en réel — hors onglets À venir / En direct / Terminés. */
  OVERDUE: "overdue",
});

const DISCOVER_LIMIT_DEFAULT = 20;
const DISCOVER_LIMIT_MAX = 50;

/**
 * Types de participation Discover (V1F.3).
 * Correspondance automatique aux PollType existants — pas de config organisateur.
 * Consultations n’est pas listé : aucun type technique fiable.
 */
const DISCOVER_PARTICIPATION = Object.freeze({
  ALL: "all",
  POLLS: "polls",
  QUIZ: "quiz",
  CONTEST: "contest",
});

/** Types historiques / actuels classés « Sondages » (hors Quiz, Concours, formulaires contact). */
const DISCOVER_POLL_SURVEY_TYPES = Object.freeze([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "YES_NO",
  "RATING",
  "RANKING",
  "OPEN_TEXT",
  "WORD_CLOUD",
]);

/**
 * Éligible à l’annuaire : PUBLIC + thème + startsAt + profil orga public.
 * @param {{
 *   visibility?: unknown;
 *   primaryThemeId?: unknown;
 *   startsAt?: unknown;
 *   organizerProfileId?: unknown;
 *   organizerProfile?: { isPublic?: unknown } | null;
 * }} event
 */
function isDiscoverEligible(event) {
  if (!isEventPublic(event?.visibility)) return false;
  const themeId =
    typeof event?.primaryThemeId === "string" ? event.primaryThemeId.trim() : "";
  if (!themeId) return false;
  if (event?.startsAt == null) return false;
  if (event.startsAt instanceof Date && Number.isNaN(event.startsAt.getTime())) {
    return false;
  }
  const profileId =
    typeof event?.organizerProfileId === "string"
      ? event.organizerProfileId.trim()
      : "";
  if (!profileId) return false;
  if (
    event?.organizerProfile &&
    typeof event.organizerProfile === "object" &&
    event.organizerProfile.isPublic === false
  ) {
    return false;
  }
  return true;
}

/**
 * @param {{ liveState?: unknown; isLiveConsumed?: unknown }} event
 */
function isEventFinished(event) {
  return String(event?.liveState || "")
    .trim()
    .toUpperCase() === "FINISHED";
}

/**
 * Lancé en réel (pas le mode TEST seul).
 * @param {{ isLiveConsumed?: unknown }} event
 */
function isEventReallyLaunched(event) {
  return Boolean(event?.isLiveConsumed);
}

/**
 * Catégorie Discover pour un événement déjà éligible.
 * @param {{
 *   liveState?: unknown;
 *   isLiveConsumed?: unknown;
 *   startsAt?: Date | string | null;
 * }} event
 * @param {Date} [now]
 * @returns {"upcoming"|"live"|"finished"|"overdue"|null}
 */
function resolveDiscoverCategory(event, now = new Date()) {
  if (isEventFinished(event)) return DISCOVER_CATEGORIES.FINISHED;
  if (isEventReallyLaunched(event)) return DISCOVER_CATEGORIES.LIVE;

  const startsAt =
    event?.startsAt instanceof Date
      ? event.startsAt
      : event?.startsAt
        ? new Date(event.startsAt)
        : null;
  if (!startsAt || Number.isNaN(startsAt.getTime())) return null;

  if (startsAt.getTime() > now.getTime()) return DISCOVER_CATEGORIES.UPCOMING;
  return DISCOVER_CATEGORIES.OVERDUE;
}

/**
 * @param {unknown} raw
 * @returns {"upcoming"|"live"|"finished"|"overdue"|null|undefined}
 *   undefined = absent ; null = invalide
 */
function parseDiscoverCategory(raw) {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  if (
    v === DISCOVER_CATEGORIES.UPCOMING ||
    v === DISCOVER_CATEGORIES.LIVE ||
    v === DISCOVER_CATEGORIES.FINISHED ||
    v === DISCOVER_CATEGORIES.OVERDUE
  ) {
    return v;
  }
  // Alias FR → EN
  if (v === "a-venir" || v === "à-venir" || v === "avenir") {
    return DISCOVER_CATEGORIES.UPCOMING;
  }
  if (v === "en-direct" || v === "direct") return DISCOVER_CATEGORIES.LIVE;
  if (v === "termines" || v === "terminés" || v === "termine") {
    return DISCOVER_CATEGORIES.FINISHED;
  }
  return null;
}

/**
 * @param {unknown} raw
 * @returns {number}
 */
function parseDiscoverLimit(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return DISCOVER_LIMIT_DEFAULT;
  return Math.min(DISCOVER_LIMIT_MAX, Math.floor(n));
}

/**
 * @param {unknown} raw
 * @returns {number}
 */
function parseDiscoverOffset(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
}

/**
 * @param {unknown} raw
 * @returns {boolean}
 */
function parseDiscoverFavoritesFlag(raw) {
  if (raw === true || raw === 1) return true;
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

/**
 * @param {unknown} raw
 * @returns {"all"|"polls"|"quiz"|"contest"|null|undefined}
 *   undefined = absent / Tous ; null = invalide
 */
function parseDiscoverParticipation(raw) {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  if (v === DISCOVER_PARTICIPATION.ALL || v === "tous") return undefined;
  if (
    v === DISCOVER_PARTICIPATION.POLLS ||
    v === DISCOVER_PARTICIPATION.QUIZ ||
    v === DISCOVER_PARTICIPATION.CONTEST
  ) {
    return v;
  }
  if (v === "sondages" || v === "sondage" || v === "poll") {
    return DISCOVER_PARTICIPATION.POLLS;
  }
  if (v === "concours" || v === "contest_entry") {
    return DISCOVER_PARTICIPATION.CONTEST;
  }
  return null;
}

/**
 * Clause Prisma : au moins une question jouable (hors ARCHIVED) du type demandé.
 * N’utilise ni le titre ni la description de l’événement.
 * @param {"polls"|"quiz"|"contest"|null|undefined} participation
 * @returns {Record<string, unknown> | null}
 */
function discoverParticipationPollsWhere(participation) {
  if (participation === DISCOVER_PARTICIPATION.QUIZ) {
    return {
      polls: {
        some: {
          status: { not: "ARCHIVED" },
          type: "QUIZ",
        },
      },
    };
  }
  if (participation === DISCOVER_PARTICIPATION.CONTEST) {
    return {
      polls: {
        some: {
          status: { not: "ARCHIVED" },
          type: "CONTEST_ENTRY",
        },
      },
    };
  }
  if (participation === DISCOVER_PARTICIPATION.POLLS) {
    return {
      polls: {
        some: {
          status: { not: "ARCHIVED" },
          leadEnabled: false,
          type: { in: [...DISCOVER_POLL_SURVEY_TYPES] },
        },
      },
    };
  }
  return null;
}

/**
 * Construit le filtre Prisma + post-filtre catégorie pour Discover.
 * Les privés ne sont jamais inclus (visibility PUBLIC obligatoire).
 * Favoris : intersection optionnelle via `favoriteUserId` (Lot B parcours).
 *
 * @param {{
 *   category?: unknown;
 *   q?: unknown;
 *   city?: unknown;
 *   theme?: unknown;
 *   favorites?: unknown;
 *   favoriteUserId?: unknown;
 *   participation?: unknown;
 *   now?: Date;
 * }} query
 * @returns {{
 *   ok: true;
 *   category: "upcoming"|"live"|"finished"|"overdue"|null;
 *   prismaWhere: Record<string, unknown>;
 *   excludeOverdueUnlessRequested: boolean;
 *   q: string;
 *   city: string | null;
 *   themeRef: string | null;
 *   favorites: boolean;
 *   participation: "polls"|"quiz"|"contest"|null;
 *   now: Date;
 * } | {
 *   ok: false;
 *   status: number;
 *   error: string;
 *   code?: string;
 * }}
 */
function buildDiscoverEventsQuery(query) {
  const now = query?.now instanceof Date ? query.now : new Date();
  const categoryParsed = parseDiscoverCategory(query?.category);
  if (categoryParsed === null) {
    return {
      ok: false,
      status: 400,
      error:
        'category invalide (upcoming|live|finished|overdue, ou alias FR).',
      code: "INVALID_CATEGORY",
    };
  }

  const cityNorm = normalizeDiscoverCity(
    typeof query?.city === "string" ? query.city : query?.city === null ? null : query?.city,
  );
  if (cityNorm === undefined && query?.city != null && query.city !== "") {
    return {
      ok: false,
      status: 400,
      error: "city invalide.",
      code: "INVALID_CITY",
    };
  }

  const themeRef = normalizeThemeRef(query?.theme);
  if (themeRef === undefined && query?.theme != null && query.theme !== "") {
    return {
      ok: false,
      status: 400,
      error: "theme invalide.",
      code: "INVALID_THEME",
    };
  }

  const q =
    typeof query?.q === "string" ? query.q.trim().slice(0, 120) : "";
  const participationParsed = parseDiscoverParticipation(query?.participation);
  if (participationParsed === null) {
    return {
      ok: false,
      status: 400,
      error:
        "participation invalide (polls|quiz|contest, ou alias FR). Consultations non pris en charge.",
      code: "INVALID_PARTICIPATION",
    };
  }
  const favorites = parseDiscoverFavoritesFlag(query?.favorites);
  const favoriteUserId =
    typeof query?.favoriteUserId === "string"
      ? query.favoriteUserId.trim()
      : "";

  if (favorites && !favoriteUserId) {
    return {
      ok: false,
      status: 401,
      error: "Connexion requise pour filtrer vos favoris.",
      code: "AUTH_REQUIRED_FAVORITES",
    };
  }

  /** @type {Record<string, unknown>} */
  const prismaWhere = {
    visibility: EVENT_VISIBILITY.PUBLIC,
    primaryThemeId: { not: null },
    startsAt: { not: null },
    organizerProfileId: { not: null },
    organizerProfile: { isPublic: true, publicVisibilityRestrictedAt: null },
  };

  if (cityNorm) {
    prismaWhere.city = { equals: cityNorm, mode: "insensitive" };
  }

  if (themeRef) {
    prismaWhere.OR = [
      { primaryThemeId: themeRef },
      { primaryTheme: { slug: themeRef } },
      { secondaryThemeId: themeRef },
      { secondaryTheme: { slug: themeRef } },
    ];
  }

  if (q) {
    const textOr = [
      { title: { contains: q, mode: "insensitive" } },
      { city: { contains: q, mode: "insensitive" } },
      { primaryTheme: { label: { contains: q, mode: "insensitive" } } },
      { secondaryTheme: { label: { contains: q, mode: "insensitive" } } },
      {
        organizerProfile: {
          isPublic: true,
          publicVisibilityRestrictedAt: null,
          displayName: { contains: q, mode: "insensitive" },
        },
      },
    ];
    if (prismaWhere.OR) {
      prismaWhere.AND = [{ OR: prismaWhere.OR }, { OR: textOr }];
      delete prismaWhere.OR;
    } else {
      prismaWhere.OR = textOr;
    }
  }

  // Catégories basées sur liveState / isLiveConsumed / startsAt.
  // La date ne déclenche jamais le direct (isLiveConsumed requis pour « live »).
  if (categoryParsed === DISCOVER_CATEGORIES.FINISHED) {
    prismaWhere.liveState = "FINISHED";
  } else if (categoryParsed === DISCOVER_CATEGORIES.LIVE) {
    prismaWhere.isLiveConsumed = true;
    prismaWhere.liveState = { not: "FINISHED" };
  } else if (categoryParsed === DISCOVER_CATEGORIES.UPCOMING) {
    prismaWhere.isLiveConsumed = false;
    prismaWhere.liveState = { not: "FINISHED" };
    prismaWhere.startsAt = { gt: now };
  } else if (categoryParsed === DISCOVER_CATEGORIES.OVERDUE) {
    prismaWhere.isLiveConsumed = false;
    prismaWhere.liveState = { not: "FINISHED" };
    prismaWhere.startsAt = { lte: now };
  } else {
    // Listing général : exclure les « overdue » (date passée, jamais lancés).
    const notOverdue = {
      OR: [
        { liveState: "FINISHED" },
        { isLiveConsumed: true },
        { startsAt: { gt: now } },
      ],
    };
    if (prismaWhere.AND) {
      prismaWhere.AND = [
        ...(Array.isArray(prismaWhere.AND)
          ? prismaWhere.AND
          : [prismaWhere.AND]),
        notOverdue,
      ];
    } else {
      prismaWhere.AND = [notOverdue];
    }
  }

  // Lot B — intersection favoris (événements encore PUBLIC via where de base).
  // Relation Event → EventFavorite = `favorites` (pas `eventFavorites`, côté User).
  // Zéro favori → `some` ne matche rien → liste vide (200), pas d’erreur.
  if (favorites && favoriteUserId) {
    const favFilter = {
      favorites: { some: { userId: favoriteUserId } },
    };
    if (prismaWhere.AND) {
      prismaWhere.AND = [
        ...(Array.isArray(prismaWhere.AND)
          ? prismaWhere.AND
          : [prismaWhere.AND]),
        favFilter,
      ];
    } else {
      prismaWhere.AND = [favFilter];
    }
  }

  // V1F.3 — type de participation : filtre Prisma avant skip/take (pas post-page).
  const participationWhere = discoverParticipationPollsWhere(
    participationParsed,
  );
  if (participationWhere) {
    if (prismaWhere.AND) {
      prismaWhere.AND = [
        ...(Array.isArray(prismaWhere.AND)
          ? prismaWhere.AND
          : [prismaWhere.AND]),
        participationWhere,
      ];
    } else {
      prismaWhere.AND = [participationWhere];
    }
  }

  return {
    ok: true,
    category: categoryParsed ?? null,
    prismaWhere,
    excludeOverdueUnlessRequested: categoryParsed == null,
    q,
    city: cityNorm ?? null,
    themeRef: themeRef ?? null,
    favorites,
    participation: participationParsed ?? null,
    now,
  };
}

/**
 * Filtre post-requête : exclut overdue du listing général ; vérifie la catégorie.
 * @param {Array<Record<string, unknown>>} rows
 * @param {{
 *   category: "upcoming"|"live"|"finished"|"overdue"|null;
 *   excludeOverdueUnlessRequested: boolean;
 *   now: Date;
 * }} opts
 */
function filterDiscoverRowsByCategory(rows, opts) {
  const out = [];
  for (const row of rows || []) {
    const cat = resolveDiscoverCategory(row, opts.now);
    if (!cat) continue;
    if (
      opts.excludeOverdueUnlessRequested &&
      cat === DISCOVER_CATEGORIES.OVERDUE
    ) {
      continue;
    }
    if (opts.category && cat !== opts.category) continue;
    out.push({ ...row, discoverCategory: cat });
  }
  return out;
}

/**
 * Valide primary / secondary theme (max 2, distincts).
 * @param {{
 *   primaryThemeId?: unknown;
 *   secondaryThemeId?: unknown;
 *   primaryExists?: boolean;
 *   secondaryExists?: boolean;
 * }} args
 */
function validateEventThemes(args) {
  const primary = normalizeThemeRef(args?.primaryThemeId);
  const secondary = normalizeThemeRef(args?.secondaryThemeId);
  if (primary === undefined) {
    return {
      ok: false,
      status: 400,
      error: "primaryThemeId invalide.",
      code: "INVALID_PRIMARY_THEME",
    };
  }
  if (secondary === undefined) {
    return {
      ok: false,
      status: 400,
      error: "secondaryThemeId invalide.",
      code: "INVALID_SECONDARY_THEME",
    };
  }
  if (primary && args?.primaryExists === false) {
    return {
      ok: false,
      status: 400,
      error: "Thème principal introuvable.",
      code: "PRIMARY_THEME_NOT_FOUND",
    };
  }
  if (secondary && args?.secondaryExists === false) {
    return {
      ok: false,
      status: 400,
      error: "Thème secondaire introuvable.",
      code: "SECONDARY_THEME_NOT_FOUND",
    };
  }
  if (primary && secondary && primary === secondary) {
    return {
      ok: false,
      status: 400,
      error: "Le thème secondaire doit être distinct du thème principal.",
      code: "THEMES_NOT_DISTINCT",
    };
  }
  return { ok: true, primaryThemeId: primary, secondaryThemeId: secondary };
}

/**
 * Payload public d’une carte Discover.
 * @param {Record<string, any>} event
 * @param {(url: string|null|undefined) => string|null} [absolutize]
 */
function mapDiscoverEventCard(event, absolutize) {
  const cat =
    event.discoverCategory ||
    resolveDiscoverCategory(event) ||
    null;
  const primary = event.primaryTheme
    ? {
        id: event.primaryTheme.id,
        slug: event.primaryTheme.slug,
        label: event.primaryTheme.label,
      }
    : null;
  const secondary = event.secondaryTheme
    ? {
        id: event.secondaryTheme.id,
        slug: event.secondaryTheme.slug,
        label: event.secondaryTheme.label,
      }
    : null;
  const abs = typeof absolutize === "function" ? absolutize : (u) => u ?? null;
  const org =
    event.organizerProfile &&
    event.organizerProfile.isPublic &&
    !event.organizerProfile.publicVisibilityRestrictedAt
      ? {
          id: event.organizerProfile.id,
          slug: event.organizerProfile.slug,
          displayName: event.organizerProfile.displayName,
          type: String(event.organizerProfile.type || "").toLowerCase(),
          imageUrl: abs(event.organizerProfile.imageUrl),
          profilePath: `/organizers/${event.organizerProfile.slug}`,
        }
      : null;
  const description =
    typeof event.description === "string" && event.description.trim()
      ? event.description.trim()
      : null;

  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    city: event.city ?? null,
    description,
    /** Champ format (présentiel / hybride / en ligne) : absent du modèle — null pour l’UI. */
    format: null,
    startsAt:
      event.startsAt instanceof Date
        ? event.startsAt.toISOString()
        : event.startsAt
          ? new Date(event.startsAt).toISOString()
          : null,
    visibility: "public",
    isPublic: true,
    discoverCategory: cat,
    liveState: String(event.liveState || "").toLowerCase(),
    isLiveConsumed: Boolean(event.isLiveConsumed),
    landingEnabled: Boolean(event.landingEnabled),
    landingCoverUrl: event.landingCoverUrl ?? null,
    primaryTheme: primary,
    secondaryTheme: secondary,
    organizer: org,
    joinPath: `/join/${event.slug}`,
    landingPath: event.landingEnabled ? `/e/${event.slug}` : null,
  };
}

module.exports = {
  DISCOVER_CATEGORIES,
  DISCOVER_PARTICIPATION,
  DISCOVER_POLL_SURVEY_TYPES,
  DISCOVER_LIMIT_DEFAULT,
  DISCOVER_LIMIT_MAX,
  isDiscoverEligible,
  isEventFinished,
  isEventReallyLaunched,
  resolveDiscoverCategory,
  parseDiscoverCategory,
  parseDiscoverFavoritesFlag,
  parseDiscoverParticipation,
  discoverParticipationPollsWhere,
  parseDiscoverLimit,
  parseDiscoverOffset,
  buildDiscoverEventsQuery,
  filterDiscoverRowsByCategory,
  validateEventThemes,
  mapDiscoverEventCard,
};
