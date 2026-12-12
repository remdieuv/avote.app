import { cache } from "react";
import {
  buildEventJsonLd,
  jsonLdScriptInnerHtml,
  shouldEmitEventJsonLd,
} from "@/lib/seoJsonLd";
import {
  canonicalUrl,
  metaDescription,
  publicHttpsImageUrl,
  serverBackendOrigin,
} from "@/lib/siteSeo";
import { EventLandingPageClient } from "./EventLandingPageClient";

/**
 * @param {{ params: Promise<{ slug?: string }> | { slug?: string } }} props
 */
async function resolveParams(params) {
  return typeof params?.then === "function" ? await params : params || {};
}

/**
 * Fetch landing anonymement (SSR métadonnées + JSON-LD).
 * cache() déduplique generateMetadata + page.
 * @param {string} slug
 */
const fetchLandingForSeo = cache(async (slug) => {
  try {
    const res = await fetch(
      `${serverBackendOrigin()}/events/slug/${encodeURIComponent(slug)}/landing`,
      {
        cache: "no-store",
        headers: { Accept: "application/json" },
      },
    );
    if (res.status === 401) {
      const data = await res.json().catch(() => ({}));
      return { status: 401, data };
    }
    if (!res.ok) {
      return { status: res.status, data: null };
    }
    const data = await res.json().catch(() => null);
    return { status: 200, data };
  } catch {
    return { status: 500, data: null };
  }
});

/**
 * Métadonnées dynamiques mini-site — canonical individuelle, OG, robots.
 * Ne jamais inventer de données manquantes.
 */
export async function generateMetadata({ params }) {
  const resolved = await resolveParams(params);
  const slug =
    typeof resolved.slug === "string" ? resolved.slug.trim() : "";
  const fallback = {
    title: "Événement | AVOTE",
    description: "Mini-site événement AVOTE",
    robots: { index: false, follow: false },
  };
  if (!slug) return fallback;
  if (slug === "demo") {
    const canonical = canonicalUrl("/e/demo");
    return {
      title: "Démo événement | AVOTE",
      description: "Découvrez un exemple de mini-site événement AVOTE.",
      robots: { index: false, follow: false },
      alternates: { canonical },
    };
  }

  const canonical = canonicalUrl(`/e/${encodeURIComponent(slug)}`);
  const { status, data } = await fetchLandingForSeo(slug);

  if (status === 401) {
    const title =
      typeof data?.title === "string" && data.title.trim()
        ? data.title.trim()
        : "Événement privé";
    return {
      title: `${title} | AVOTE`,
      description: "Contenu réservé aux invités.",
      robots: { index: false, follow: false },
      alternates: { canonical },
    };
  }

  if (!data || data.enabled === false) {
    return {
      ...fallback,
      alternates: { canonical },
    };
  }

  const indexable = data?.seo?.indexable === true;
  const title =
    typeof data.title === "string" && data.title.trim()
      ? data.title.trim()
      : "Événement";
  const description = metaDescription(
    data.description,
    "Mini-site événement AVOTE",
  );
  const image = publicHttpsImageUrl(data.coverUrl);

  /** @type {Record<string, unknown>} */
  const openGraph = {
    title,
    description,
    type: "website",
    url: canonical,
    siteName: "AVOTE",
    locale: "fr_FR",
  };
  if (image) openGraph.images = [{ url: image }];

  return {
    title: `${title} | AVOTE`,
    description,
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
    alternates: { canonical },
    openGraph,
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

/**
 * @param {{ params: Promise<{ slug?: string }> | { slug?: string } }} props
 */
export default async function EventLandingPage({ params }) {
  const resolved = await resolveParams(params);
  const slug =
    typeof resolved.slug === "string" ? resolved.slug.trim() : "";

  if (!slug) {
    return <EventLandingPageClient slug={null} />;
  }

  if (slug === "demo") {
    return <EventLandingPageClient slug="demo" />;
  }

  const { status, data } = await fetchLandingForSeo(slug);
  const indexable = data?.seo?.indexable === true && status === 200;
  const emitEventLd =
    shouldEmitEventJsonLd({ slug, indexable }) && data?.enabled !== false;
  const jsonLd = emitEventLd
    ? buildEventJsonLd({
        slug,
        title: typeof data.title === "string" ? data.title : "",
        description:
          typeof data.description === "string" ? data.description : null,
        startsAt: typeof data.startsAt === "string" ? data.startsAt : null,
        city: typeof data.city === "string" ? data.city : null,
        landingVenue:
          typeof data.landingVenue === "string" ? data.landingVenue : null,
        coverUrl: typeof data.coverUrl === "string" ? data.coverUrl : null,
        organizer:
          data.organizer && typeof data.organizer === "object"
            ? data.organizer
            : null,
        format: typeof data.format === "string" ? data.format : null,
        liveState: typeof data.liveState === "string" ? data.liveState : null,
      })
    : null;

  const initialPayload =
    status === 200 && data && data.enabled !== false ? data : null;
  const jsonLdHtml = jsonLd ? jsonLdScriptInnerHtml(jsonLd) : "";

  return (
    <>
      {jsonLdHtml ? (
        <div
          hidden
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: jsonLdHtml }}
        />
      ) : null}
      <EventLandingPageClient slug={slug} initialPayload={initialPayload} />
    </>
  );
}
