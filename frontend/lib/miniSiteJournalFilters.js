/**
 * Filtres + tri du Journal public (Lot 4) — côté client uniquement.
 * Les items reçus sont déjà filtrés côté API (publication / visibilité / confidentialité).
 */

/** @typedef {"all" | "article" | "news" | "photo" | "auto_result"} JournalContentFilterId */
/** @typedef {"newest" | "oldest"} JournalSortOrder */

export const JOURNAL_CONTENT_FILTERS = Object.freeze([
  Object.freeze({ id: "all", label: "Tous", types: null }),
  Object.freeze({ id: "article", label: "Articles", types: Object.freeze(["article"]) }),
  Object.freeze({ id: "news", label: "Actualités", types: Object.freeze(["news"]) }),
  Object.freeze({ id: "photo", label: "Moments", types: Object.freeze(["photo"]) }),
  Object.freeze({
    id: "auto_result",
    label: "Résultats",
    types: Object.freeze(["auto_result"]),
  }),
]);

/**
 * @param {unknown} raw
 * @returns {JournalContentFilterId}
 */
export function parseJournalContentFilter(raw) {
  const id = String(raw || "").trim();
  if (JOURNAL_CONTENT_FILTERS.some((f) => f.id === id)) {
    return /** @type {JournalContentFilterId} */ (id);
  }
  return "all";
}

/**
 * @param {unknown} raw
 * @returns {JournalSortOrder}
 */
export function parseJournalSortOrder(raw) {
  return String(raw || "").trim() === "oldest" ? "oldest" : "newest";
}

/**
 * Filtre + trie une liste d’items Journal déjà autorisés.
 * @param {any[]} items
 * @param {{
 *   contentFilter?: JournalContentFilterId | string;
 *   sortOrder?: JournalSortOrder | string;
 * }} [opts]
 */
export function filterAndSortJournalItems(items, opts = {}) {
  const list = Array.isArray(items) ? items.slice() : [];
  const contentFilter = parseJournalContentFilter(opts.contentFilter);
  const sortOrder = parseJournalSortOrder(opts.sortOrder);
  const filterDef = JOURNAL_CONTENT_FILTERS.find((f) => f.id === contentFilter);
  const allowed = filterDef?.types || null;
  const filtered = allowed
    ? list.filter((item) => allowed.includes(String(item?.type || "")))
    : list;
  const dir = sortOrder === "oldest" ? 1 : -1;
  filtered.sort((a, b) => {
    const ta = Date.parse(String(a?.occurredAt || "")) || 0;
    const tb = Date.parse(String(b?.occurredAt || "")) || 0;
    if (ta === tb) return 0;
    return ta < tb ? -dir : dir;
  });
  return filtered;
}
