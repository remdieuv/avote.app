/**
 * JUR.2 — acceptation des CGU côté interface.
 * Identifiant de version aligné avec backend/lib/cguAcceptance.js.
 */

export const CURRENT_CGU_VERSION = "cgu-2026-12-31-2";

export const CGU_ACCEPTANCE_LABEL =
  "J'ai lu et j'accepte les Conditions générales d'utilisation d'AVOTE.";

/**
 * Surfaces live / régie d’un événement déjà démarré : ne pas bloquer au milieu d’un live.
 * @param {string | null | undefined} pathname
 * @returns {string | null}
 */
export function liveSurfaceEventId(pathname) {
  const path = String(pathname || "").split("?")[0];
  const regie = path.match(/^\/admin\/event\/([^/]+)\/?$/);
  if (regie) return decodeURIComponent(regie[1]);
  const live = path.match(/^\/admin\/events\/([^/]+)\/live\/?$/);
  if (live) return decodeURIComponent(live[1]);
  return null;
}

/**
 * Accès conservé sans acceptation : droits données personnelles.
 * Les pages légales et la déconnexion restent hors de ce garde.
 * @param {string | null | undefined} pathname
 */
export function isCguAcceptanceExemptPath(pathname) {
  const path = String(pathname || "").split("?")[0];
  return (
    path === "/admin/account/donnees" ||
    path.startsWith("/admin/account/donnees/")
  );
}

/**
 * @param {{
 *   pathname?: string | null;
 *   liveEventIds?: string[] | null;
 * }} opts
 */
export function shouldDeferCguAcceptanceGate(opts = {}) {
  if (isCguAcceptanceExemptPath(opts.pathname)) return true;
  const eventId = liveSurfaceEventId(opts.pathname);
  if (!eventId) return false;
  const liveIds = Array.isArray(opts.liveEventIds) ? opts.liveEventIds : [];
  return liveIds.includes(eventId);
}
