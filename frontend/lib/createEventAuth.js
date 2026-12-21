/**
 * V1G.1 — parcours inscription depuis les CTA « créer un événement ».
 */

/**
 * @param {unknown} path
 * @returns {boolean}
 */
export function isCreateEventAdminPath(path) {
  const pathname = String(path || "")
    .split("?")[0]
    .split("#")[0];
  return pathname === "/admin";
}

/**
 * @param {unknown} path
 * @param {string} [fallback]
 * @returns {string}
 */
export function sanitizeAuthNextPath(path, fallback = "/admin") {
  const raw = String(path || "").trim();
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  const pathname = raw.split("?")[0].split("#")[0];
  if (pathname.startsWith("/login")) return fallback;
  return raw;
}

/**
 * @param {{ next?: string; mode?: "login" | "register" }} [opts]
 * @returns {string}
 */
export function buildLoginHref(opts = {}) {
  const params = new URLSearchParams();
  if (opts.next) {
    params.set("next", sanitizeAuthNextPath(opts.next));
  }
  if (opts.mode === "register") {
    params.set("mode", "register");
  }
  const qs = params.toString();
  return qs ? `/login?${qs}` : "/login";
}

/**
 * Lien auth pour visiteurs non connectés visant la création d’événement.
 * @param {string} [next]
 * @returns {string}
 */
export function buildCreateEventLoginHref(next = "/admin") {
  return buildLoginHref({
    next: sanitizeAuthNextPath(next, "/admin"),
    mode: "register",
  });
}

/**
 * Redirection login après accès protégé sans session.
 * @param {string} path pathname + search demandé
 * @returns {string}
 */
export function buildProtectedRouteLoginHref(path) {
  if (isCreateEventAdminPath(path)) {
    return buildCreateEventLoginHref(path);
  }
  return buildLoginHref({ next: path });
}