/**
 * Discover Lot A — helpers UI (labels, CTA, ordre Tous, fallbacks thème).
 * Catégories API : upcoming | live | finished. Onglet UI « all » = listing fusionné.
 */

/** @typedef {"upcoming"|"live"|"finished"} DiscoverCategory */
/** @typedef {"all"|DiscoverCategory} DiscoverTab */

/**
 * @param {unknown} raw
 * @returns {DiscoverCategory|null}
 */
export function normalizeDiscoverCategory(raw) {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "upcoming" || v === "live" || v === "finished") return v;
  return null;
}

/**
 * @param {unknown} raw
 * @returns {DiscoverTab}
 */
export function normalizeDiscoverTab(raw) {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "all" || v === "tous" || v === "") return "all";
  return normalizeDiscoverCategory(v) || "all";
}

/**
 * @param {DiscoverCategory|null|undefined} category
 */
export function discoverCategoryLabel(category) {
  switch (category) {
    case "upcoming":
      return "À venir";
    case "live":
      return "En direct";
    case "finished":
      return "Terminé";
    default:
      return "";
  }
}

/**
 * @param {string|null|undefined} iso
 * @returns {string|null}
 */
export function formatDiscoverStartsAt(iso) {
  if (!iso || typeof iso !== "string") return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toLocaleString("fr-FR");
  }
}

/**
 * MODE TEST (isLiveConsumed === false) : pas de CTA « Participer » vers /join.
 * @param {{ isLiveConsumed?: unknown } | null | undefined} event
 */
function discoverJoinAllowed(event) {
  return event?.isLiveConsumed !== false;
}

/**
 * Mini-site public si disponible (image / titre cliquables).
 * @param {{
 *   landingPath?: string|null;
 *   landingEnabled?: boolean;
 *   slug?: string|null;
 * }} event
 * @returns {string|null}
 */
export function resolveDiscoverLandingHref(event) {
  if (typeof event?.landingPath === "string" && event.landingPath.trim()) {
    return event.landingPath.trim();
  }
  if (event?.landingEnabled && typeof event?.slug === "string" && event.slug.trim()) {
    return `/e/${event.slug.trim()}`;
  }
  return null;
}

/**
 * CTA principal selon catégorie + données réelles (pas de lien inventé).
 * Lot A : À venir Découvrir · En direct Participer · Terminé Revoir.
 * @param {{
 *   discoverCategory?: unknown;
 *   joinPath?: string|null;
 *   landingPath?: string|null;
 *   landingEnabled?: boolean;
 *   slug?: string|null;
 *   isLiveConsumed?: unknown;
 * }} event
 * @returns {{ href: string; label: string } | null}
 */
export function resolveDiscoverPrimaryCta(event) {
  const cat = normalizeDiscoverCategory(event?.discoverCategory);
  const joinAllowed = discoverJoinAllowed(event);
  const join =
    joinAllowed &&
    typeof event?.joinPath === "string" &&
    event.joinPath.trim()
      ? event.joinPath.trim()
      : null;
  const landing = resolveDiscoverLandingHref(event);

  if (cat === "live") {
    if (join) return { href: join, label: "Participer" };
    if (landing) return { href: landing, label: "Voir le mini-site" };
    return null;
  }
  if (cat === "finished") {
    if (landing) return { href: landing, label: "Revoir" };
    return null;
  }
  if (cat === "upcoming") {
    if (landing) return { href: landing, label: "Découvrir" };
    return null;
  }
  return null;
}

/**
 * Secondaire : En direct → Voir le mini-site (si Participer est primaire).
 * Pas de Rejoindre sur À venir (Lot A). Pas de bouton rapport.
 * @param {{
 *   discoverCategory?: unknown;
 *   joinPath?: string|null;
 *   landingPath?: string|null;
 *   landingEnabled?: boolean;
 *   slug?: string|null;
 *   isLiveConsumed?: unknown;
 * }} event
 * @param {{ href: string; label: string } | null} primary
 */
export function resolveDiscoverSecondaryCta(event, primary) {
  const cat = normalizeDiscoverCategory(event?.discoverCategory);
  const landing = resolveDiscoverLandingHref(event);
  if (!primary || !landing) return null;
  if (primary.href === landing) return null;
  if (cat === "live" && primary.label === "Participer") {
    return { href: landing, label: "Voir le mini-site" };
  }
  return null;
}

/**
 * Ordre onglet Tous : live réel → à venir ↑ → terminés ↓.
 * @param {Array<Record<string, any>>} events
 */
export function sortDiscoverEventsForAll(events) {
  const list = Array.isArray(events) ? [...events] : [];
  const rank = (cat) =>
    cat === "live" ? 0 : cat === "upcoming" ? 1 : cat === "finished" ? 2 : 3;
  list.sort((a, b) => {
    const ca = normalizeDiscoverCategory(a?.discoverCategory);
    const cb = normalizeDiscoverCategory(b?.discoverCategory);
    const ra = rank(ca);
    const rb = rank(cb);
    if (ra !== rb) return ra - rb;
    const ta = a?.startsAt ? new Date(a.startsAt).getTime() : NaN;
    const tb = b?.startsAt ? new Date(b.startsAt).getTime() : NaN;
    const aOk = Number.isFinite(ta);
    const bOk = Number.isFinite(tb);
    if (ca === "finished") {
      if (aOk && bOk) return tb - ta;
      if (aOk) return -1;
      if (bOk) return 1;
      return String(a?.id || "").localeCompare(String(b?.id || ""));
    }
    if (aOk && bOk) return ta - tb;
    if (aOk) return -1;
    if (bOk) return 1;
    return String(a?.id || "").localeCompare(String(b?.id || ""));
  });
  return list;
}

/** Fallbacks couverture par slug thème AVOTE (pas de data inventée hors catalogue). */
const THEME_FALLBACKS = Object.freeze({
  "musique-festivals": {
    gradient: "linear-gradient(145deg, #7c3aed 0%, #c026d3 48%, #db2777 100%)",
    label: "Musique",
  },
  sport: {
    gradient: "linear-gradient(145deg, #0369a1 0%, #0ea5e9 50%, #22d3ee 100%)",
    label: "Sport",
  },
  "culture-spectacles": {
    gradient: "linear-gradient(145deg, #b45309 0%, #f59e0b 55%, #fbbf24 100%)",
    label: "Culture",
  },
  "conferences-business": {
    gradient: "linear-gradient(145deg, #312e81 0%, #4f46e5 50%, #7c3aed 100%)",
    label: "Conférences",
  },
  "associations-solidarite": {
    gradient: "linear-gradient(145deg, #047857 0%, #10b981 55%, #34d399 100%)",
    label: "Solidarité",
  },
  "vie-locale-citoyennete": {
    gradient: "linear-gradient(145deg, #1e3a8a 0%, #2563eb 50%, #60a5fa 100%)",
    label: "Citoyenneté",
  },
  "fetes-celebrations": {
    gradient: "linear-gradient(145deg, #9d174d 0%, #ec4899 50%, #f9a8d4 100%)",
    label: "Fêtes",
  },
  "gaming-streaming": {
    gradient: "linear-gradient(145deg, #4c1d95 0%, #7c3aed 45%, #22d3ee 100%)",
    label: "Gaming",
  },
  autres: {
    gradient: "linear-gradient(145deg, #475569 0%, #7c3aed 55%, #a78bfa 100%)",
    label: "Événement",
  },
});

/**
 * @param {{ slug?: string|null; label?: string|null } | null | undefined} theme
 * @returns {{ gradient: string; label: string }}
 */
export function resolveDiscoverThemeFallback(theme) {
  const slug =
    typeof theme?.slug === "string" ? theme.slug.trim().toLowerCase() : "";
  const known = slug && THEME_FALLBACKS[slug] ? THEME_FALLBACKS[slug] : null;
  if (known) return known;
  const label =
    typeof theme?.label === "string" && theme.label.trim()
      ? theme.label.trim()
      : "Événement";
  return {
    gradient: THEME_FALLBACKS.autres.gradient,
    label,
  };
}

/**
 * Tronque une description pour 2 lignes (affichage carte).
 * @param {unknown} raw
 * @param {number} [maxLen]
 * @returns {string|null}
 */
export function truncateDiscoverDescription(raw, maxLen = 140) {
  if (typeof raw !== "string") return null;
  const t = raw.replace(/\s+/g, " ").trim();
  if (!t) return null;
  if (t.length <= maxLen) return t;
  return `${t.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export const DISCOVER_ACCENT = "#7c3aed";
export const DISCOVER_CREATE_HREF = "/admin";

export const DISCOVER_CATEGORY_TABS = Object.freeze([
  { id: "all", label: "Tous" },
  { id: "upcoming", label: "À venir" },
  { id: "live", label: "En direct" },
  { id: "finished", label: "Terminés" },
]);

/**
 * Types de participation Discover (V1F.3).
 * Consultations omis : aucun type technique fiable (voir classification backend).
 * @typedef {"all"|"polls"|"quiz"|"contest"} DiscoverParticipation
 */

export const DISCOVER_PARTICIPATION_TABS = Object.freeze([
  { id: "all", label: "Tous", icon: "LayoutGrid" },
  { id: "polls", label: "Sondages", icon: "Chart" },
  { id: "quiz", label: "Quiz", icon: "CircleHelp" },
  { id: "contest", label: "Concours", icon: "Trophy" },
]);

/**
 * @param {unknown} raw
 * @returns {DiscoverParticipation}
 */
export function normalizeDiscoverParticipation(raw) {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (!v || v === "all" || v === "tous") return "all";
  if (v === "polls" || v === "sondages" || v === "sondage" || v === "poll") {
    return "polls";
  }
  if (v === "quiz") return "quiz";
  if (v === "contest" || v === "concours" || v === "contest_entry") {
    return "contest";
  }
  return "all";
}
