/**
 * Lot 4 diagnostic (historique) — mis à jour Lot 5 : la grille horaire a été
 * remplacée par la granularité automatique. Ce fichier vérifie désormais que
 * le correctif Lot 5 est en place (et ne fige plus l’ancien comportement hour).
 *
 * Exécution :
 *   node backend/scripts/test-mini-site-lot4-temporal-chart-diagnostic.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { resolveHistoryGranularity } = require("../lib/miniSiteResults.js");

const here = dirname(fileURLToPath(import.meta.url));
const resultsLib = readFileSync(join(here, "../lib/miniSiteResults.js"), "utf8");
const feDetail = readFileSync(
  join(here, "../../frontend/components/minisite/MiniSiteResultDetail.jsx"),
  "utf8",
);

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

test("Lot 5 supersède le diagnostic Lot 4 (grille auto, plus hour-only)", () => {
  assert.match(resultsLib, /HISTORY_GRANULARITY_SECONDS|to_timestamp\(floor/);
  const start = new Date("2026-12-05T18:05:00Z");
  for (const minutes of [5, 15, 30, 60]) {
    const end = new Date(start.getTime() + minutes * 60 * 1000);
    assert.equal(
      resolveHistoryGranularity(start, end),
      "1m",
      `live ${minutes} min → 1m`,
    );
  }
  const late = new Date(start.getTime() + 49 * 60 * 60 * 1000);
  assert.equal(resolveHistoryGranularity(start, late), "1d");
  assert.match(feDetail, /historyGranularityLabelFr|Granularité/);
});

if (failed > 0) {
  console.error(`\n${failed} diagnostic test(s) failed.`);
  process.exit(1);
}
console.log("\nLot 4 diagnostic updated for Lot 5 — OK.");
