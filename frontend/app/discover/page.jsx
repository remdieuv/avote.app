import { DiscoverPageClient } from "@/components/discover/DiscoverPageClient";
import { fetchDiscoverHubForSeo } from "@/lib/discoverSeoFetch";
import {
  hasActiveDiscoverFilters,
  parseDiscoverSearchParams,
} from "@/lib/discoverUrlState";
import {
  buildDiscoverCollectionJsonLd,
  jsonLdScriptInnerHtml,
} from "@/lib/seoJsonLd";
import { canonicalUrl, metaDescription } from "@/lib/siteSeo";

const DISCOVER_TITLE = "Événements participatifs publics | AVOTE";
const DISCOVER_DESCRIPTION = metaDescription(
  "Annuaire des événements publics AVOTE : votes, quiz et échanges en direct. Parcourez les événements à venir, en direct ou terminés — participation et souvenirs.",
);

/**
 * @param {unknown} searchParams
 */
async function resolveSearchParams(searchParams) {
  return typeof searchParams?.then === "function"
    ? await searchParams
    : searchParams || {};
}

/**
 * @param {{ searchParams?: Promise<Record<string, string | string[] | undefined>> | Record<string, string | string[] | undefined> }} props
 */
export async function generateMetadata({ searchParams }) {
  const resolved = await resolveSearchParams(searchParams);
  const sp = {
    get(k) {
      const v = resolved?.[k];
      if (Array.isArray(v)) return String(v[0] ?? "");
      if (v == null) return "";
      return String(v);
    },
  };
  const parsed = parseDiscoverSearchParams(sp);
  const filtered = hasActiveDiscoverFilters(parsed);
  const canonical = canonicalUrl("/discover");

  return {
    title: DISCOVER_TITLE,
    description: DISCOVER_DESCRIPTION,
    alternates: { canonical },
    robots: filtered
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title: DISCOVER_TITLE,
      description: DISCOVER_DESCRIPTION,
      type: "website",
      url: canonical,
      siteName: "AVOTE",
      locale: "fr_FR",
    },
    twitter: {
      card: "summary",
      title: DISCOVER_TITLE,
      description: DISCOVER_DESCRIPTION,
    },
  };
}

/**
 * @param {{ searchParams?: Promise<Record<string, string | string[] | undefined>> | Record<string, string | string[] | undefined> }} props
 */
export default async function DiscoverPage({ searchParams }) {
  const resolved = await resolveSearchParams(searchParams);
  const sp = {
    get(k) {
      const v = resolved?.[k];
      if (Array.isArray(v)) return String(v[0] ?? "");
      if (v == null) return "";
      return String(v);
    },
  };
  const parsed = parseDiscoverSearchParams(sp);
  const filtered = hasActiveDiscoverFilters(parsed);

  /** SSR hub uniquement (filtres / favoris / recherche → noindex, pas de bootstrap). */
  const hub = filtered ? null : await fetchDiscoverHubForSeo();
  const jsonLdEvents = hub
    ? [...(hub.liveNow || []), ...(hub.events || [])]
    : [];
  const jsonLd = buildDiscoverCollectionJsonLd({
    name: DISCOVER_TITLE,
    description: DISCOVER_DESCRIPTION,
    events: jsonLdEvents,
  });
  const jsonLdHtml = !filtered ? jsonLdScriptInnerHtml(jsonLd) : "";

  return (
    <>
      {jsonLdHtml ? (
        <div
          hidden
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: jsonLdHtml }}
        />
      ) : null}
      <DiscoverPageClient
        ssrHub={
          hub
            ? {
                events: hub.events,
                liveNow: hub.liveNow,
                allOffsets: hub.allOffsets,
                hasMore: hub.hasMore,
              }
            : null
        }
      />
    </>
  );
}
