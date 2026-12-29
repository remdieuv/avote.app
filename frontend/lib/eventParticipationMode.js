/**
 * ME.1 — distinction MODE TEST / MODE RÉEL.
 * Source de vérité : `isLiveConsumed`, comme dans la régie
 * (`inTestMode = isLiveConsumed === false`).
 * Aucune déduction depuis le titre, la visibilité, le statut ou les participants.
 */

export const EVENT_MODE_FILTER_ALL = "all";
export const EVENT_MODE_FILTER_TEST = "test";
export const EVENT_MODE_FILTER_REAL = "real";

/** @type {{ value: string; label: string }[]} */
export const EVENT_MODE_FILTERS = [
  { value: EVENT_MODE_FILTER_ALL, label: "Tous" },
  { value: EVENT_MODE_FILTER_TEST, label: "Mode TEST" },
  { value: EVENT_MODE_FILTER_REAL, label: "Mode RÉEL" },
];

export const MES_EVENTS_VIEW_GRID = "grid";
export const MES_EVENTS_VIEW_LIST = "list";
export const MES_EVENTS_VIEW_TABLE = "table";
export const MES_EVENTS_VIEW_STORAGE_KEY = "avote_mes_events_view";

export const MES_EVENTS_MODE_HELP =
  "MODE TEST : répétition, les données d’essai peuvent être effacées. MODE RÉEL : l’événement a démarré pour de vrai. Ce mode ne dépend ni du titre, ni de la visibilité, ni du statut.";

/**
 * @param {{ isLiveConsumed?: unknown } | null | undefined} event
 * @returns {"test" | "real" | null}
 */
export function getEventParticipationMode(event) {
  if (event?.isLiveConsumed === false) return "test";
  if (event?.isLiveConsumed === true) return "real";
  return null;
}

/**
 * @param {"test" | "real" | null} mode
 */
export function getEventParticipationModeLabel(mode) {
  if (mode === "test") return "MODE TEST";
  if (mode === "real") return "MODE RÉEL";
  return "";
}

/** UI.1 — libellé des bandeaux de mode. */
export function getEventModeBannerLabel(mode) {
  if (mode === "test") return "MODE TEST — RÉPÉTITION";
  return getEventParticipationModeLabel(mode);
}

/**
 * Mode TEST à partir de plusieurs lectures d’`isLiveConsumed` (poll, meta).
 * Le passage en réel est définitif : une seule lecture `true` suffit.
 * @param {...unknown} values
 */
export function resolveIsTestMode(...values) {
  if (values.includes(true)) return false;
  return values.includes(false);
}

/**
 * @param {Array<{ isLiveConsumed?: unknown }>} events
 * @param {string} modeFilter
 */
export function filterEventsByParticipationMode(events, modeFilter) {
  const list = Array.isArray(events) ? events : [];
  if (modeFilter === EVENT_MODE_FILTER_TEST) {
    return list.filter((event) => getEventParticipationMode(event) === "test");
  }
  if (modeFilter === EVENT_MODE_FILTER_REAL) {
    return list.filter((event) => getEventParticipationMode(event) === "real");
  }
  return [...list];
}

/**
 * @param {unknown} raw
 * @returns {"grid" | "list" | "table"}
 */
export function normalizeMesEventsView(raw) {
  const value = String(raw || "")
    .trim()
    .toLowerCase();
  if (value === MES_EVENTS_VIEW_LIST || value === MES_EVENTS_VIEW_TABLE) {
    return value;
  }
  return MES_EVENTS_VIEW_GRID;
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {"grid" | "list" | "table"}
 */
export function readMesEventsViewPreference(storage) {
  if (!storage || typeof storage.getItem !== "function") {
    return MES_EVENTS_VIEW_GRID;
  }
  try {
    return normalizeMesEventsView(storage.getItem(MES_EVENTS_VIEW_STORAGE_KEY));
  } catch {
    return MES_EVENTS_VIEW_GRID;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {unknown} view
 */
export function writeMesEventsViewPreference(storage, view) {
  if (!storage || typeof storage.setItem !== "function") return;
  try {
    storage.setItem(MES_EVENTS_VIEW_STORAGE_KEY, normalizeMesEventsView(view));
  } catch {
    // ignore quota / private mode
  }
}

/**
 * Sur mobile, le tableau compact est remplacé par la liste.
 * @param {unknown} view
 * @param {boolean} narrow
 */
export function resolveMesEventsViewForViewport(view, narrow) {
  const normalized = normalizeMesEventsView(view);
  if (narrow && normalized === MES_EVENTS_VIEW_TABLE) return MES_EVENTS_VIEW_LIST;
  return normalized;
}
