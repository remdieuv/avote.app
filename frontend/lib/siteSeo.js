/**
 * Lot C / C bis SEO — origines canoniques et helpers métadonnées.
 * Canonical production : https://www.avote.app (jamais ?reh=).
 */

export const CANONICAL_SITE_ORIGIN = "https://www.avote.app";

/** V1G.3 — métadonnées globales et page d’accueil. */
export const DEFAULT_SITE_TITLE =
  "AVOTE — Plateforme événementielle participative";
export const DEFAULT_SITE_DESCRIPTION =
  "Créez gratuitement vos événements participatifs avec AVOTE : votes, sondages, quiz, concours et mini-sites événementiels. Faites participer votre public.";

/** Image officielle de partage de la page d’accueil. URL toujours absolue sur www. */
export const HOME_OPEN_GRAPH_IMAGE_PATH = "/marketing/avote-open-graph.jpg";
export const HOME_OPEN_GRAPH_IMAGE_URL = `${CANONICAL_SITE_ORIGIN}${HOME_OPEN_GRAPH_IMAGE_PATH}`;
export const HOME_OPEN_GRAPH_IMAGE_WIDTH = 1200;
export const HOME_OPEN_GRAPH_IMAGE_HEIGHT = 630;
export const HOME_OPEN_GRAPH_IMAGE_ALT =
  "AVOTE — Faites participer votre public. Faites vivre votre événement.";

/**
 * Origine API côté serveur (SSR, sitemap, métadonnées).
 * Aligné sur le proxy `/api/backend` : BACKEND_URL avant NEXT_PUBLIC_API_URL.
 * Évite localhost figé quand seul BACKEND_URL est correct en prod.
 * @returns {string} sans slash final
 */
export function serverBackendOrigin() {
  const raw =
    (typeof process.env.BACKEND_URL === "string" &&
    process.env.BACKEND_URL.trim()
      ? process.env.BACKEND_URL.trim()
      : "") ||
    (typeof process.env.NEXT_PUBLIC_API_URL === "string" &&
    process.env.NEXT_PUBLIC_API_URL.trim()
      ? process.env.NEXT_PUBLIC_API_URL.trim()
      : "") ||
    "http://127.0.0.1:4000";
  return String(raw).replace(/\/$/, "");
}

/**
 * Origine pour URLs absolues (métadonnées / JSON-LD).
 * Priorité : NEXT_PUBLIC_SITE_URL → canonical prod → VERCEL_URL → "".
 * @returns {string} sans slash final
 */
export function siteOrigin() {
  const fromEnv =
    typeof process.env.NEXT_PUBLIC_SITE_URL === "string"
      ? process.env.NEXT_PUBLIC_SITE_URL.trim()
      : "";
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") {
    return CANONICAL_SITE_ORIGIN;
  }
  const vercel =
    typeof process.env.VERCEL_URL === "string"
      ? process.env.VERCEL_URL.trim()
      : "";
  if (vercel) return `https://${vercel.replace(/\/$/, "")}`;
  return CANONICAL_SITE_ORIGIN;
}

/**
 * Origine forcée pour balises canonical (prod AVOTE).
 * @returns {string}
 */
export function canonicalSiteOrigin() {
  return CANONICAL_SITE_ORIGIN;
}

/**
 * @param {string} path chemin commençant par /
 * @returns {string}
 */
export function canonicalUrl(path) {
  const p = typeof path === "string" && path.startsWith("/") ? path : `/${path || ""}`;
  // Strip query / hash — jamais de ?reh= ni filtres dans le canonical.
  const clean = p.split("?")[0].split("#")[0] || "/";
  return `${canonicalSiteOrigin()}${clean}`;
}

/**
 * URL https publique uniquement (OG / JSON-LD image).
 * @param {unknown} raw
 * @returns {string | undefined}
 */
export function publicHttpsImageUrl(raw) {
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (!t || !/^https:\/\//i.test(t)) return undefined;
  if (/^protected:\/\//i.test(t)) return undefined;
  return t;
}

/**
 * Tronque une description meta (~160 car.).
 * @param {unknown} raw
 * @param {string} [fallback]
 * @returns {string}
 */
export function metaDescription(raw, fallback = "") {
  const t =
    typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  const base = t || (typeof fallback === "string" ? fallback.trim() : "");
  if (!base) return "";
  if (base.length <= 160) return base;
  return `${base.slice(0, 157)}…`;
}
