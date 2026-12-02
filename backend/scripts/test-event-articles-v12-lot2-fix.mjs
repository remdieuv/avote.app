/**
 * V1.2 Lot 2 correctif — endpoint agrégats admin preview + imports serveur.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const server = readFileSync(join(root, "server.js"), "utf8");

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

test("server expose article-results admin (auth)", () => {
  assert.match(server, /resolvePublicArticleResults/);
  assert.match(server, /\/events\/:eventId\/article-results/);
  assert.match(server, /\/events\/:eventId\/articles\/:articleId\/results/);
  assert.match(server, /handleAdminArticleResults/);
});

test("aucune migration Prisma dans le correctif", () => {
  assert.doesNotMatch(server, /prisma.*migrate|migration.*articleResult/i);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.2 Lot 2 correctif backend OK");
