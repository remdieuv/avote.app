/**
 * Lot C SEO — métadonnées Discover, JSON-LD, sitemap, mini-site, exclusions.
 * Exécution : node scripts/test-discover-lot-c-seo.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDiscoverCollectionJsonLd,
  buildEventJsonLd,
  stringifyJsonLd,
} from "../lib/seoJsonLd.js";
import {
  CANONICAL_SITE_ORIGIN,
  canonicalUrl,
  metaDescription,
  publicHttpsImageUrl,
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

test("filtres Discover → hasActiveDiscoverFilters", () => {
  assert.equal(hasActiveDiscoverFilters({ category: "all" }), false);
  assert.equal(hasActiveDiscoverFilters({ category: "live" }), true);
  assert.equal(hasActiveDiscoverFilters({ category: "all", q: "x" }), true);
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

test("page discover : canonical, OG, JSON-LD, generateMetadata, noindex filtres", () => {
  const page = read("app/discover/page.jsx");
  assert.match(page, /generateMetadata/);
  assert.match(page, /canonicalUrl\("\/discover"\)/);
  assert.match(page, /CollectionPage|buildDiscoverCollectionJsonLd/);
  assert.match(page, /hasActiveDiscoverFilters/);
  assert.match(page, /index:\s*false/);
  assert.match(page, /ssrHub/);
  assert.match(page, /application\/ld\+json/);
});

test("mini-site page : generateMetadata + Event JSON-LD + canonical", () => {
  const page = read("app/e/[slug]/page.jsx");
  assert.match(page, /export async function generateMetadata/);
  assert.match(page, /buildEventJsonLd/);
  assert.match(page, /canonicalUrl/);
  assert.match(page, /seo\?\.indexable/);
  assert.match(page, /EventLandingPageClient/);
  assert.ok(!page.includes("reh="));
});

test("sitemap + robots présents, jamais reh", () => {
  const sitemap = read("app/sitemap.js");
  const robots = read("app/robots.js");
  assert.match(sitemap, /\/seo\/sitemap-events/);
  assert.match(sitemap, /\/discover/);
  assert.match(sitemap, /reh=/);
  assert.match(robots, /sitemap/);
  assert.match(robots, /\/join\//);
  assert.match(robots, /\/invite\//);
  // Guard : exclusion reh dans sitemap (continue si path contient reh)
  assert.match(sitemap, /includes\("reh="\)/);
});

test("join + invite layouts noindex", () => {
  const join = read("app/join/layout.js");
  const invite = read("app/invite/layout.js");
  assert.match(join, /index:\s*false/);
  assert.match(invite, /index:\s*false/);
});

test("DiscoverPageClient accepte ssrHub", () => {
  const client = read("components/discover/DiscoverPageClient.jsx");
  assert.match(client, /ssrHub/);
  assert.match(client, /skipSsrFetchRef/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests discover-lot-c-seo OK");
