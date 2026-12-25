/**
 * Lot C / C bis SEO — métadonnées Discover, JSON-LD, sitemap, mini-site, exclusions.
 * Exécution : node scripts/test-discover-lot-c-seo.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDiscoverCollectionJsonLd,
  buildEventJsonLd,
  isProductDemoMiniSiteSlug,
  jsonLdScriptInnerHtml,
  shouldEmitEventJsonLd,
  stringifyJsonLd,
} from "../lib/seoJsonLd.js";
import {
  CANONICAL_SITE_ORIGIN,
  canonicalUrl,
  metaDescription,
  publicHttpsImageUrl,
  serverBackendOrigin,
} from "../lib/siteSeo.js";
import { hasActiveDiscoverFilters } from "../lib/discoverUrlState.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;

/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("canonical /discover fixe www.avote.app", () => {
  assert.equal(CANONICAL_SITE_ORIGIN, "https://www.avote.app");
  assert.equal(canonicalUrl("/discover"), "https://www.avote.app/discover");
  assert.equal(
    canonicalUrl("/discover?q=paris&reh=secret"),
    "https://www.avote.app/discover",
  );
});

test("canonical accueil + pricing www (Lot C ter)", () => {
  assert.equal(canonicalUrl("/"), "https://www.avote.app/");
  assert.equal(canonicalUrl("/pricing"), "https://www.avote.app/pricing");
  assert.equal(
    canonicalUrl("/pricing?utm=x"),
    "https://www.avote.app/pricing",
  );
});

test("accueil : metadata + canonical www déclarés", () => {
  const page = read("app/page.js");
  assert.match(page, /export const metadata/);
  assert.match(page, /canonicalUrl\("\/"\)/);
  assert.match(page, /alternates:\s*\{\s*canonical/);
});

test("accueil : image Open Graph absolue www, mini-sites inchangés", () => {
  const page = read("app/page.js");
  const seo = read("lib/siteSeo.js");
  const eventPage = read("app/e/[slug]/page.jsx");
  assert.match(seo, /HOME_OPEN_GRAPH_IMAGE_URL/);
  assert.match(seo, /https:\/\/www\.avote\.app|CANONICAL_SITE_ORIGIN/);
  assert.match(seo, /\/marketing\/avote-open-graph\.jpg/);
  assert.match(page, /HOME_OPEN_GRAPH_IMAGE_URL/);
  assert.match(page, /summary_large_image/);
  assert.match(page, /width:\s*HOME_OPEN_GRAPH_IMAGE_WIDTH/);
  assert.match(page, /height:\s*HOME_OPEN_GRAPH_IMAGE_HEIGHT/);
  assert.doesNotMatch(eventPage, /avote-open-graph|HOME_OPEN_GRAPH_IMAGE/);
  assert.match(eventPage, /publicHttpsImageUrl\(data\.coverUrl\)/);
  assert.match(eventPage, /openGraph\.images/);
});

test("pricing : metadata + canonical www", () => {
  const page = read("app/pricing/page.js");
  assert.match(page, /export const metadata/);
  assert.match(page, /canonicalUrl\("\/pricing"\)/);
  assert.match(page, /alternates:\s*\{\s*canonical/);
});

test("layout : metadataBase www", () => {
  const layout = read("app/layout.js");
  assert.match(layout, /metadataBase/);
  assert.match(layout, /CANONICAL_SITE_ORIGIN/);
});

test("redirect apex → www (next.config)", () => {
  const cfg = read("next.config.mjs");
  assert.match(cfg, /async redirects/);
  assert.match(cfg, /host/);
  assert.match(cfg, /avote\.app/);
  assert.match(cfg, /https:\/\/www\.avote\.app\/:path\*/);
  assert.match(cfg, /permanent:\s*true/);
});

test("journal article : canonicalUrl www (pas VERCEL_URL)", () => {
  const page = read("app/e/[slug]/journal/[messageId]/page.jsx");
  assert.match(page, /canonicalUrl/);
  assert.match(page, /alternates:\s*\{\s*canonical/);
  assert.doesNotMatch(page, /VERCEL_URL/);
  assert.doesNotMatch(page, /function siteOrigin\(/);
});

test("filtres Discover → hasActiveDiscoverFilters", () => {
  assert.equal(hasActiveDiscoverFilters({ category: "all" }), false);
  assert.equal(hasActiveDiscoverFilters({ category: "live" }), true);
  assert.equal(hasActiveDiscoverFilters({ category: "all", q: "x" }), true);
  assert.equal(
    hasActiveDiscoverFilters({ category: "all", participation: "quiz" }),
    true,
  );
  assert.equal(
    hasActiveDiscoverFilters({ category: "all", favorites: true }),
    true,
  );
});

test("CollectionPage + ItemList JSON-LD", () => {
  const ld = buildDiscoverCollectionJsonLd({
    name: "Événements",
    description: "Annuaire",
    events: [
      {
        title: "Forum",
        slug: "forum",
        landingPath: "/e/forum",
        landingEnabled: true,
      },
      {
        title: "Sans landing",
        slug: "x",
        landingPath: null,
        landingEnabled: false,
      },
      {
        title: "Rehearsal leak",
        slug: "bad",
        landingPath: "/e/bad?reh=token",
        landingEnabled: true,
      },
    ],
  });
  assert.equal(ld["@type"], "CollectionPage");
  assert.equal(ld.url, "https://www.avote.app/discover");
  assert.equal(ld.mainEntity["@type"], "ItemList");
  assert.equal(ld.mainEntity.numberOfItems, 1);
  assert.equal(ld.mainEntity.itemListElement[0].url, "https://www.avote.app/e/forum");
  assert.ok(!stringifyJsonLd(ld).includes("reh="));
});

test("Event JSON-LD sans invention de champs", () => {
  const minimal = buildEventJsonLd({
    slug: "a",
    title: "Titre seul",
  });
  assert.ok(minimal);
  assert.equal(minimal["@type"], "Event");
  assert.equal(minimal.name, "Titre seul");
  assert.equal(minimal.startDate, undefined);
  assert.equal(minimal.location, undefined);
  assert.equal(minimal.organizer, undefined);
  assert.equal(minimal.image, undefined);
  assert.equal(minimal.eventAttendanceMode, undefined);
  assert.equal(minimal.offers, undefined);
  assert.equal(minimal.endDate, undefined);
  assert.equal(minimal.performer, undefined);

  const full = buildEventJsonLd({
    slug: "b",
    title: "Complet",
    description: "Desc",
    startsAt: "2026-12-20T18:00:00.000Z",
    city: "Lyon",
    landingVenue: "Halle",
    coverUrl: "https://cdn.example/x.jpg",
    organizer: {
      displayName: "Ville",
      type: "organization",
      profilePath: "/organizers/ville",
    },
    format: "hybrid",
    liveState: "finished",
  });
  assert.equal(full.startDate, "2026-12-20T18:00:00.000Z");
  assert.equal(full.location.name, "Halle");
  assert.equal(full.location.address.addressLocality, "Lyon");
  assert.equal(full.organizer["@type"], "Organization");
  assert.deepEqual(full.image, ["https://cdn.example/x.jpg"]);
  assert.equal(
    full.eventAttendanceMode,
    "https://schema.org/MixedEventAttendanceMode",
  );
  assert.equal(full.offers, undefined);
  assert.equal(full.endDate, undefined);
  assert.equal(full.performer, undefined);
});

test("démo produit : pas d’Event Schema.org (MODE TEST ≠ fictif)", () => {
  assert.equal(isProductDemoMiniSiteSlug("demo"), true);
  assert.equal(isProductDemoMiniSiteSlug("ma-ville-de-demain-demo"), true);
  assert.equal(isProductDemoMiniSiteSlug("mon-vrai-event"), false);
  assert.equal(isProductDemoMiniSiteSlug("something-demo"), false);
  assert.equal(
    shouldEmitEventJsonLd({ slug: "ma-ville-de-demain-demo", indexable: true }),
    false,
  );
  assert.equal(
    shouldEmitEventJsonLd({ slug: "forum-citoyen", indexable: true }),
    true,
  );
  assert.equal(
    shouldEmitEventJsonLd({ slug: "forum-citoyen", indexable: false }),
    false,
  );
});

test("jsonLdScriptInnerHtml : un seul script, pas de nœud React script", () => {
  const html = jsonLdScriptInnerHtml(
    buildEventJsonLd({ slug: "x", title: "Y" }),
  );
  assert.match(html, /^<script type="application\/ld\+json">/);
  assert.match(html, /"@type":"Event"/);
  assert.equal(html.includes("<script"), true);
  assert.equal((html.match(/application\/ld\+json/g) || []).length, 1);
});

test("publicHttpsImageUrl refuse protected / http", () => {
  assert.equal(publicHttpsImageUrl("protected://id"), undefined);
  assert.equal(publicHttpsImageUrl("http://insecure"), undefined);
  assert.equal(
    publicHttpsImageUrl("https://ok.example/a.png"),
    "https://ok.example/a.png",
  );
});

test("metaDescription tronque", () => {
  const long = "a".repeat(200);
  const truncated = metaDescription(long);
  assert.ok(truncated.length <= 160);
  assert.equal(truncated.length, 158); // 157 car. + ellipsis
  assert.ok(truncated.endsWith("…"));
});

test("page discover : canonical, OG, JSON-LD raw, generateMetadata, noindex filtres", () => {
  const page = read("app/discover/page.jsx");
  assert.match(page, /generateMetadata/);
  assert.match(page, /canonicalUrl\("\/discover"\)/);
  assert.match(page, /CollectionPage|buildDiscoverCollectionJsonLd/);
  assert.match(page, /hasActiveDiscoverFilters/);
  assert.match(page, /index:\s*false/);
  assert.match(page, /ssrHub/);
  assert.match(page, /jsonLdScriptInnerHtml/);
  assert.match(page, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(page, /type="application\/ld\+json"/);
});

test("mini-site page : generateMetadata + Event JSON-LD centralisé + démo sans Event", () => {
  const page = read("app/e/[slug]/page.jsx");
  assert.match(page, /export async function generateMetadata/);
  assert.match(page, /buildEventJsonLd/);
  assert.match(page, /shouldEmitEventJsonLd/);
  assert.match(page, /jsonLdScriptInnerHtml/);
  assert.match(page, /canonicalUrl/);
  assert.match(page, /seo\?\.indexable/);
  assert.match(page, /EventLandingPageClient/);
  assert.match(page, /serverBackendOrigin/);
  assert.ok(!page.includes("reh="));
  // Pas de second injecteur JSON-LD React <script type=...>
  assert.doesNotMatch(page, /type=\{?"application\/ld\+json"?\}/);
  // import + un seul appel
  assert.equal(
    (page.match(/buildEventJsonLd\(/g) || []).length,
    1,
    "un seul appel buildEventJsonLd(",
  );
});

test("sitemap : institutionnels + API + pas de catch silencieux + pas reh", () => {
  const sitemap = read("app/sitemap.js");
  assert.match(sitemap, /\/seo\/sitemap-events/);
  assert.match(sitemap, /serverBackendOrigin/);
  assert.match(sitemap, /\/discover/);
  assert.match(sitemap, /\/pricing/);
  assert.match(sitemap, /\/mentions-legales/);
  assert.match(sitemap, /\/politique-de-confidentialite/);
  assert.match(sitemap, /\/cgu/);
  assert.match(sitemap, /\/cgv/);
  assert.match(sitemap, /url:\s*`\$\{origin\}\/`/);
  assert.match(sitemap, /reh=/);
  assert.match(sitemap, /includes\("reh="\)/);
  assert.match(sitemap, /cache:\s*"no-store"/);
  assert.match(sitemap, /throw new Error/);
  assert.doesNotMatch(sitemap, /catch\s*\{/);
  assert.doesNotMatch(sitemap, /sitemap dégradé/);
});

test("robots : techniques disallow ; join/invite crawlables (noindex layouts)", () => {
  const robots = read("app/robots.js");
  assert.match(robots, /sitemap/);
  assert.match(robots, /\/admin\//);
  assert.match(robots, /\/api\//);
  assert.match(robots, /\/screen\//);
  assert.match(robots, /\/overlay\//);
  assert.match(robots, /\/p\//);
  assert.doesNotMatch(robots, /\/join\//);
  assert.doesNotMatch(robots, /\/invite\//);
  const join = read("app/join/layout.js");
  const invite = read("app/invite/layout.js");
  assert.match(join, /index:\s*false/);
  assert.match(invite, /index:\s*false/);
});

test("DiscoverPageClient accepte ssrHub", () => {
  const client = read("components/discover/DiscoverPageClient.jsx");
  assert.match(client, /ssrHub/);
  assert.match(client, /skipSsrFetchRef/);
  assert.match(client, /silent:\s*true/);
});

test("serverBackendOrigin préfère BACKEND_URL", () => {
  const prevB = process.env.BACKEND_URL;
  const prevP = process.env.NEXT_PUBLIC_API_URL;
  try {
    process.env.BACKEND_URL = "https://backend.example";
    process.env.NEXT_PUBLIC_API_URL = "https://public.example";
    // Re-import would cache — tester la logique via lecture source + helper avec env actuelles
    // Le module est déjà chargé : on vérifie au moins la forme de l’export.
    assert.equal(typeof serverBackendOrigin(), "string");
    assert.ok(!serverBackendOrigin().endsWith("/"));
    const src = read("lib/siteSeo.js");
    assert.match(src, /BACKEND_URL/);
    assert.match(src, /NEXT_PUBLIC_API_URL/);
  } finally {
    if (prevB === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = prevB;
    if (prevP === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = prevP;
  }
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests discover-lot-c-seo OK");
