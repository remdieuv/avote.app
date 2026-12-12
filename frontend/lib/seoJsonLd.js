/**
 * Lot C / C bis SEO — constructeurs JSON-LD (CollectionPage, ItemList, Event).
 * Ne jamais inventer de champs absents.
 */

import { canonicalSiteOrigin, canonicalUrl, publicHttpsImageUrl } from "./siteSeo.js";

/**
 * Mini-sites démo produit déjà identifiés dans le code (seed + marketing + /e/demo).
 * Pas de champ Prisma `isFictional` ; MODE TEST (isLiveConsumed=false) ≠ fictif.
 * Ne pas généraliser en « suffixe -demo » (règle inventée).
 */
export const PRODUCT_DEMO_MINISITE_SLUGS = Object.freeze([
  "demo",
  "ma-ville-de-demain-demo",
]);

/**
 * @param {unknown} slug
 * @returns {boolean}
 */
export function isProductDemoMiniSiteSlug(slug) {
  const s = typeof slug === "string" ? slug.trim() : "";
  if (!s) return false;
  return PRODUCT_DEMO_MINISITE_SLUGS.includes(s);
}

/**
 * Event Schema.org uniquement si indexable et hors démo produit.
 * @param {{ slug?: unknown; indexable?: unknown }} args
 */
export function shouldEmitEventJsonLd(args) {
  if (args?.indexable !== true) return false;
  if (isProductDemoMiniSiteSlug(args?.slug)) return false;
  return true;
}

/**
 * HTML d’un seul <script type="application/ld+json"> pour injection raw.
 * Évite un nœud React <script> (doublon HTML initial + payload RSC / hydratation).
 * @param {unknown} data
 * @returns {string}
 */
export function jsonLdScriptInnerHtml(data) {
  if (data == null) return "";
  return `<script type="application/ld+json">${stringifyJsonLd(data)}</script>`;
}

/**
 * @param {{
 *   name: string;
 *   description: string;
 *   events?: Array<{
 *     title?: unknown;
 *     slug?: unknown;
 *     landingPath?: unknown;
 *     landingEnabled?: unknown;
 *   }>;
 * }} args
 */
export function buildDiscoverCollectionJsonLd(args) {
  const origin = canonicalSiteOrigin();
  const pageUrl = `${origin}/discover`;
  const events = Array.isArray(args?.events) ? args.events : [];
  /** @type {Array<{ "@type": string; position: number; url: string; name: string }>} */
  const elements = [];
  let position = 0;
  for (const ev of events) {
    const title =
      typeof ev?.title === "string" && ev.title.trim() ? ev.title.trim() : "";
    const slug =
      typeof ev?.slug === "string" && ev.slug.trim() ? ev.slug.trim() : "";
    const rawLanding =
      typeof ev?.landingPath === "string" ? ev.landingPath.trim() : "";
    // Jamais de lien join / ?reh= (même avant strip query)
    if (
      rawLanding.includes("reh=") ||
      rawLanding.startsWith("/join") ||
      /[?&]reh=/i.test(rawLanding)
    ) {
      continue;
    }
    let path =
      rawLanding.startsWith("/e/") ? rawLanding.split("?")[0].split("#")[0] : "";
    if (!path && slug && ev?.landingEnabled !== false) {
      path = `/e/${encodeURIComponent(slug)}`;
    }
    if (!title || !path) continue;
    if (path.includes("reh=") || path.startsWith("/join")) continue;
    position += 1;
    elements.push({
      "@type": "ListItem",
      position,
      url: `${origin}${path}`,
      name: title,
    });
  }

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: args.name,
    description: args.description,
    url: pageUrl,
    isPartOf: {
      "@type": "WebSite",
      name: "AVOTE",
      url: origin,
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: elements.length,
      itemListElement: elements,
    },
  };
}

/**
 * Schema.org Event — uniquement avec données fournies (pas d’invention).
 * @param {{
 *   slug: string;
 *   title: string;
 *   description?: string | null;
 *   startsAt?: string | null;
 *   city?: string | null;
 *   landingVenue?: string | null;
 *   coverUrl?: string | null;
 *   organizer?: {
 *     displayName?: string | null;
 *     type?: string | null;
 *     profilePath?: string | null;
 *   } | null;
 *   format?: string | null;
 *   liveState?: string | null;
 * }} data
 * @returns {Record<string, unknown> | null}
 */
export function buildEventJsonLd(data) {
  const slug =
    typeof data?.slug === "string" && data.slug.trim() ? data.slug.trim() : "";
  const title =
    typeof data?.title === "string" && data.title.trim()
      ? data.title.trim()
      : "";
  if (!slug || !title) return null;

  /** @type {Record<string, unknown>} */
  const ld = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: title,
    url: canonicalUrl(`/e/${encodeURIComponent(slug)}`),
  };

  const description =
    typeof data.description === "string" && data.description.trim()
      ? data.description.trim()
      : "";
  if (description) ld.description = description;

  const startsAt =
    typeof data.startsAt === "string" && data.startsAt.trim()
      ? data.startsAt.trim()
      : "";
  if (startsAt) {
    const d = new Date(startsAt);
    if (!Number.isNaN(d.getTime())) ld.startDate = d.toISOString();
  }

  const city =
    typeof data.city === "string" && data.city.trim() ? data.city.trim() : "";
  const venue =
    typeof data.landingVenue === "string" && data.landingVenue.trim()
      ? data.landingVenue.trim()
      : "";
  if (city || venue) {
    /** @type {Record<string, unknown>} */
    const location = { "@type": "Place" };
    if (venue) location.name = venue;
    else location.name = city;
    if (city) {
      location.address = {
        "@type": "PostalAddress",
        addressLocality: city,
      };
    }
    ld.location = location;
  }

  const org = data.organizer && typeof data.organizer === "object" ? data.organizer : null;
  const orgName =
    org && typeof org.displayName === "string" && org.displayName.trim()
      ? org.displayName.trim()
      : "";
  if (orgName) {
    const orgType =
      typeof org.type === "string" && org.type.toLowerCase() === "organization"
        ? "Organization"
        : "Person";
    /** @type {Record<string, unknown>} */
    const organizer = { "@type": orgType, name: orgName };
    if (
      typeof org.profilePath === "string" &&
      org.profilePath.startsWith("/organizers/")
    ) {
      organizer.url = `${canonicalSiteOrigin()}${org.profilePath.split("?")[0]}`;
    }
    ld.organizer = organizer;
  }

  const image = publicHttpsImageUrl(data.coverUrl);
  if (image) ld.image = [image];

  // format / eventAttendanceMode : uniquement si valeur réelle fournie.
  const format =
    typeof data.format === "string" && data.format.trim()
      ? data.format.trim().toLowerCase()
      : "";
  if (format === "online" || format === "en_ligne" || format === "virtual") {
    ld.eventAttendanceMode = "https://schema.org/OnlineEventAttendanceMode";
  } else if (format === "hybrid" || format === "hybride") {
    ld.eventAttendanceMode = "https://schema.org/MixedEventAttendanceMode";
  } else if (
    format === "onsite" ||
    format === "presentiel" ||
    format === "in_person"
  ) {
    ld.eventAttendanceMode = "https://schema.org/OfflineEventAttendanceMode";
  }

  const liveState =
    typeof data.liveState === "string" ? data.liveState.trim().toLowerCase() : "";
  if (liveState === "finished") {
    ld.eventStatus = "https://schema.org/EventScheduled";
  } else if (liveState === "live" || liveState === "waiting") {
    ld.eventStatus = "https://schema.org/EventScheduled";
  }

  return ld;
}

/**
 * Sérialise un objet JSON-LD pour <script type="application/ld+json">.
 * @param {unknown} data
 */
export function stringifyJsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
