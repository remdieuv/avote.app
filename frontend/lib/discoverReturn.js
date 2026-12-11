/**
 * Discover Lot B / B ter — conserver les filtres au retour depuis un mini-site.
 * sessionStorage (même onglet) ; fallback /discover si absent ou invalide.
 */

export const DISCOVER_RETURN_STORAGE_KEY = "avote.discover.return";

/**
 * @param {unknown} href
 * @returns {string|null} chemin /discover… sûr, sinon null
 */
export function sanitizeDiscoverReturnHref(href) {
  if (typeof href !== "string") return null;
  const raw = href.trim();
  if (!raw) return null;
  try {
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      const u = new URL(raw);
      if (u.pathname !== "/discover" && !u.pathname.startsWith("/discover?")) {
        if (u.pathname !== "/discover") return null;
      }
      if (u.pathname !== "/discover") return null;
      return u.search ? `/discover${u.search}` : "/discover";
    }
  } catch {
    return null;
  }
  if (raw === "/discover") return "/discover";
  if (raw.startsWith("/discover?")) {
    // Pas de navigation ouverte : uniquement querystring.
    if (raw.includes("//") || raw.includes("\\")) return null;
    return raw;
  }
  return null;
}

/**
 * @param {unknown} href
 */
export function rememberDiscoverReturnHref(href) {
  if (typeof window === "undefined") return;
  const safe = sanitizeDiscoverReturnHref(href);
  if (!safe) return;
  try {
    window.sessionStorage.setItem(DISCOVER_RETURN_STORAGE_KEY, safe);
  } catch {
    /* quota / mode privé */
  }
}

/**
 * Efface la mémorisation (retour sans filtre → /discover).
 */
export function clearDiscoverReturnHref() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DISCOVER_RETURN_STORAGE_KEY);
  } catch {
    /* quota / mode privé */
  }
}

/**
 * @returns {string} toujours un href /discover…
 */
export function readDiscoverReturnHref() {
  if (typeof window === "undefined") return "/discover";
  try {
    const raw = window.sessionStorage.getItem(DISCOVER_RETURN_STORAGE_KEY);
    return sanitizeDiscoverReturnHref(raw) || "/discover";
  } catch {
    return "/discover";
  }
}
