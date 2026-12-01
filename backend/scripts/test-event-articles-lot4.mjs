/**
 * Lot 4 — SEO journal détail aligné sur l’événement.
 * Exécution : node backend/scripts/test-event-articles-lot4.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { eventLandingRobots } = require("../lib/eventVisibility.js");
const { buildMinisiteJournalEntryDetail } = require("../lib/miniSiteJournal.js");
const { ARTICLE_STATUS } = require("../lib/eventArticles.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const server = readFileSync(join(root, "server.js"), "utf8");

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
function test(name, fn) {
  return Promise.resolve()
    .then(() => fn())
    .then(() => {
      console.log(`ok — ${name}`);
    })
    .catch((e) => {
      failed += 1;
      console.error(`FAIL — ${name}`);
      console.error(e);
    });
}

await test("eventLandingRobots : PRIVATE → noindex", () => {
  const priv = eventLandingRobots({
    visibility: "PRIVATE",
    landingEnabled: true,
  });
  assert.equal(priv.index, false);
  assert.match(priv.robots, /noindex/);
  const pub = eventLandingRobots({
    visibility: "PUBLIC",
    landingEnabled: true,
  });
  assert.equal(pub.index, true);
});

await test("détail journal : payload seo propagé", async () => {
  const pubAt = new Date("2026-12-01T10:00:00Z");
  const db = {
    eventLandingMessage: { findFirst: async () => null },
    eventArticle: {
      findFirst: async () => ({
        id: "a1",
        title: "Titre",
        dek: null,
        bodyText: "x",
        bodyDoc: { type: "doc", content: [{ type: "paragraph" }] },
        status: ARTICLE_STATUS.PUBLISHED,
        coverUrl: null,
        coverCloudinaryPublicId: null,
        publishedAt: pubAt,
        createdAt: pubAt,
      }),
    },
  };
  const built = await buildMinisiteJournalEntryDetail(
    db,
    { id: "e", isLiveConsumed: true },
    "a1",
    {
      slug: "demo",
      seo: { indexable: false, robots: "noindex,nofollow" },
    },
  );
  assert.equal(built.ok, true);
  assert.equal(built.payload.seo?.indexable, false);
  assert.match(built.payload.seo?.robots || "", /noindex/);
});

await test("server : seo journal détail via eventLandingRobots", () => {
  assert.match(server, /eventLandingRobots/);
  assert.match(server, /landing\/journal\/:messageId/);
  // Appel runtime (pas l’import) avec seo
  assert.match(
    server,
    /buildMinisiteJournalEntryDetail\(\s*[\s\S]{0,400}?seo,/,
  );
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 4 articles backend OK");
