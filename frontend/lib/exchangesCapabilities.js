/**
 * EE.2 — capacités publiques des échanges (source : payload mini-site).
 * Ne lit aucune variable d’environnement frontend.
 */

/**
 * @typedef {{ status: 'open' | 'closed' }} ExchangesThreadStatus
 * @typedef {{
 *   available: boolean;
 *   general: ExchangesThreadStatus | null;
 *   journal: ExchangesThreadStatus | null;
 *   homeLatest: boolean;
 * }} ExchangesCapabilities
 */

/**
 * @param {unknown} payload
 * @returns {ExchangesCapabilities}
 */
export function resolveExchangesCapabilities(payload) {
  const empty = {
    available: false,
    general: null,
    journal: null,
    homeLatest: false,
  };
  if (!payload || typeof payload !== "object") return empty;
  const raw = /** @type {Record<string, unknown>} */ (payload).exchanges;
  if (!raw || typeof raw !== "object") return empty;
  const ex = /** @type {Record<string, unknown>} */ (raw);
  if (ex.available !== true) return empty;

  return {
    available: true,
    general: normalizeThreadStatus(ex.general),
    journal: normalizeThreadStatus(ex.journal),
    homeLatest: ex.homeLatest === true,
  };
}

/**
 * @param {unknown} value
 * @returns {ExchangesThreadStatus | null}
 */
function normalizeThreadStatus(value) {
  if (!value || typeof value !== "object") return null;
  const status = String(
    /** @type {Record<string, unknown>} */ (value).status || "",
  ).toLowerCase();
  if (status === "open" || status === "closed") return { status };
  return null;
}

/**
 * Onglet Échanges visible ?
 * @param {unknown} payload
 */
export function isExchangesTabVisible(payload) {
  const caps = resolveExchangesCapabilities(payload);
  return Boolean(caps.available && (caps.general || caps.journal));
}

/**
 * Commentaires Journal (articles / Moments) visibles ?
 * @param {unknown} payload
 */
export function isJournalCommentsVisible(payload) {
  const caps = resolveExchangesCapabilities(payload);
  return Boolean(caps.available && caps.journal);
}

/**
 * Bloc Accueil « Derniers échanges » ?
 * @param {unknown} payload
 */
export function isHomeLatestExchangesVisible(payload) {
  const caps = resolveExchangesCapabilities(payload);
  return Boolean(caps.available && caps.homeLatest && caps.general);
}
