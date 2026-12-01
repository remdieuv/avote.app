/**
 * Lot 2 — Articles : couverture sécurisée, mediaProtection, API cover.
 * Exécution : node backend/scripts/test-event-articles-lot2.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  articleCoverPublicIdBelongsToEvent,
} = require("../lib/eventArticles.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const server = readFileSync(join(root, "server.js"), "utf8");
const cloudinary = readFileSync(join(root, "lib/cloudinary.js"), "utf8");
const protectedMedia = readFileSync(join(root, "lib/protectedMedia.js"), "utf8");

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

test("cloudinary kind article_cover", () => {
  assert.match(cloudinary, /article_cover/);
  assert.match(cloudinary, /\? "ac"/);
});

test("ownership publicId par événement", () => {
  const eid = "clxyz123";
  assert.equal(
    articleCoverPublicIdBelongsToEvent(`avote/events/${eid}/ac-1`, eid),
    true,
  );
  assert.equal(
    articleCoverPublicIdBelongsToEvent("avote/events/other/ac-1", eid),
    false,
  );
  assert.equal(articleCoverPublicIdBelongsToEvent("hack/ac-1", eid), false);
});

test("mediaProtection migre les couvertures articles", () => {
  assert.match(protectedMedia, /article_cover/);
  assert.match(protectedMedia, /coverCloudinaryPublicId/);
  assert.match(protectedMedia, /eventArticle\.update/);
});

test("routes cover + rejet URL arbitraire", () => {
  assert.match(server, /\/articles\/:articleId\/cover/);
  assert.match(server, /ARTICLE_COVER_USE_UPLOAD/);
  assert.match(server, /articleCoverPublicIdBelongsToEvent/);
  assert.match(server, /kind: "article_cover"/);
  assert.doesNotMatch(server, /\/events\/slug\/:slug\/.*articles/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2 articles backend OK");
