/**
 * Lot C SEO — éligibilité sitemap / indexation mini-sites.
 * Règle alignée sur eventLandingRobots + exclusion invitations.
 * Ne jamais exposer de liens ?reh= (hors périmètre sitemap).
 */

const {
  isEventPublic,
  eventLandingRobots,
} = require("./eventVisibility");

/**
 * Miroir léger de isInviteProtectionEnabled (évite bcrypt via eventInvites).
 * @param {{ inviteEnabled?: unknown }} event
 */
function isInviteProtected(event) {
  return event?.inviteEnabled === true;
}

/**
 * Mini-site public indexable (sitemap + robots index).
 * Inclut les événements terminés si PUBLIC + landing + sans invite.
 * @param {{
 *   visibility?: unknown;
 *   landingEnabled?: unknown;
 *   inviteEnabled?: unknown;
 * }} event
 */
function isMiniSiteSitemapEligible(event) {
  if (!event || typeof event !== "object") return false;
  if (isInviteProtected(event)) return false;
  const robots = eventLandingRobots({
    visibility: event.visibility,
    landingEnabled: event.landingEnabled,
  });
  return robots.index === true && isEventPublic(event.visibility);
}

/**
 * Chemin canonique mini-site (sans query, jamais ?reh=).
 * @param {{ slug?: unknown; landingEnabled?: unknown }} event
 * @returns {string | null}
 */
function miniSiteCanonicalPath(event) {
  const slug =
    typeof event?.slug === "string" ? event.slug.trim() : "";
  if (!slug || !event?.landingEnabled) return null;
  if (!isMiniSiteSitemapEligible(event)) return null;
  return `/e/${encodeURIComponent(slug)}`;
}

/**
 * Entrées sitemap à partir de lignes Prisma légères.
 * @param {Array<{
 *   slug?: unknown;
 *   visibility?: unknown;
 *   landingEnabled?: unknown;
 *   inviteEnabled?: unknown;
 *   updatedAt?: Date | string | null;
 *   liveState?: unknown;
 * }>} rows
 * @returns {Array<{ path: string; lastModified: string | null; liveState: string | null }>}
 */
function mapSitemapEventEntries(rows) {
  const out = [];
  const list = Array.isArray(rows) ? rows : [];
  for (const row of list) {
    const path = miniSiteCanonicalPath(row);
    if (!path) continue;
    let lastModified = null;
    if (row.updatedAt instanceof Date && !Number.isNaN(row.updatedAt.getTime())) {
      lastModified = row.updatedAt.toISOString();
    } else if (typeof row.updatedAt === "string" && row.updatedAt.trim()) {
      const d = new Date(row.updatedAt);
      if (!Number.isNaN(d.getTime())) lastModified = d.toISOString();
    }
    const liveState =
      typeof row.liveState === "string" && row.liveState.trim()
        ? row.liveState.trim().toLowerCase()
        : null;
    out.push({ path, lastModified, liveState });
  }
  return out;
}

/**
 * Filtre Prisma pour les mini-sites sitemap-éligibles.
 * @returns {Record<string, unknown>}
 */
function sitemapEventsWhere() {
  return {
    visibility: "PUBLIC",
    landingEnabled: true,
    inviteEnabled: false,
  };
}

module.exports = {
  isMiniSiteSitemapEligible,
  miniSiteCanonicalPath,
  mapSitemapEventEntries,
  sitemapEventsWhere,
};
