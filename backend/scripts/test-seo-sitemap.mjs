/**
 * Lot C SEO — éligibilité sitemap mini-sites.
 * Exécution : node scripts/test-seo-sitemap.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  isMiniSiteSitemapEligible,
  miniSiteCanonicalPath,
  mapSitemapEventEntries,
  sitemapEventsWhere,
} = require("../lib/seoSitemap.js");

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

test("PUBLIC + landing + sans invite → éligible", () => {
  assert.equal(
    isMiniSiteSitemapEligible({
      visibility: "PUBLIC",
      landingEnabled: true,
      inviteEnabled: false,
    }),
    true,
  );
});

test("événement terminé PUBLIC reste éligible", () => {
  assert.equal(
    isMiniSiteSitemapEligible({
      visibility: "PUBLIC",
      landingEnabled: true,
      inviteEnabled: false,
      liveState: "FINISHED",
    }),
    true,
  );
});

test("PRIVATE exclu", () => {
  assert.equal(
    isMiniSiteSitemapEligible({
      visibility: "PRIVATE",
      landingEnabled: true,
      inviteEnabled: false,
    }),
    false,
  );
});

test("landing off exclu", () => {
  assert.equal(
    isMiniSiteSitemapEligible({
      visibility: "PUBLIC",
      landingEnabled: false,
      inviteEnabled: false,
    }),
    false,
  );
});

test("invite exclu", () => {
  assert.equal(
    isMiniSiteSitemapEligible({
      visibility: "PUBLIC",
      landingEnabled: true,
      inviteEnabled: true,
    }),
    false,
  );
});

test("canonical path sans query / reh", () => {
  const path = miniSiteCanonicalPath({
    slug: "ma-ville",
    visibility: "PUBLIC",
    landingEnabled: true,
    inviteEnabled: false,
  });
  assert.equal(path, "/e/ma-ville");
  assert.ok(!String(path).includes("reh="));
  assert.ok(!String(path).includes("?"));
});

test("mapSitemapEventEntries filtre + lastModified + multi + terminé", () => {
  const rows = mapSitemapEventEntries([
    {
      slug: "ok",
      visibility: "PUBLIC",
      landingEnabled: true,
      inviteEnabled: false,
      updatedAt: new Date("2026-12-01T10:00:00.000Z"),
      liveState: "FINISHED",
    },
    {
      slug: "ma-ville-de-demain-demo",
      visibility: "PUBLIC",
      landingEnabled: true,
      inviteEnabled: false,
      updatedAt: new Date("2026-12-02T10:00:00.000Z"),
      liveState: "FINISHED",
    },
    {
      slug: "live-now",
      visibility: "PUBLIC",
      landingEnabled: true,
      inviteEnabled: false,
      updatedAt: new Date("2026-12-03T10:00:00.000Z"),
      liveState: "LIVE",
    },
    {
      slug: "prive",
      visibility: "PRIVATE",
      landingEnabled: true,
      inviteEnabled: false,
      updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    },
    {
      slug: "invite",
      visibility: "PUBLIC",
      landingEnabled: true,
      inviteEnabled: true,
    },
  ]);
  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.map((r) => r.path),
    ["/e/ok", "/e/ma-ville-de-demain-demo", "/e/live-now"],
  );
  assert.equal(rows[0].lastModified, "2026-12-01T10:00:00.000Z");
  assert.equal(rows[0].liveState, "finished");
  assert.ok(rows.every((r) => !String(r.path).includes("reh=")));
  assert.ok(rows.every((r) => !String(r.path).includes("?")));
});

test("sitemapEventsWhere", () => {
  assert.deepEqual(sitemapEventsWhere(), {
    visibility: "PUBLIC",
    landingEnabled: true,
    inviteEnabled: false,
  });
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests seo-sitemap OK");
