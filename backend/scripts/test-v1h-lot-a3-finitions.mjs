/**
 * V1H Lot A.3 — finitions graphiques RATING et RANKING.
 * node backend/scripts/test-v1h-lot-a3-finitions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const results = readFileSync("frontend/components/results/LotAResults.jsx", "utf8");
assert.match(results, /lot-a-ranking-label/);
assert.match(results, /lot-a-ranking-meta/);
assert.match(results, /@media \(max-width: 640px\)/);
assert.match(results, /point\{Number\(row\.points\) === 1 \? "" : "s"\}/);
assert.match(results, /Rang moyen :/);
assert.match(results, /background: "#7c3aed"/);
assert.match(results, /row\.tied \? "Ex æquo · "/);
assert.match(results, /barWidth\(row\.points, maxPoints\)/);

const modal = readFileSync("frontend/components/admin/SelfServiceResultsModal.jsx", "utf8");
assert.match(modal, /pollType === "RANKING" \|\| pollType === "RATING" \? null/);
assert.match(modal, /options\.total\} vote/);
assert.match(modal, /RankingResultsBlock results=\{poll\?\.rankingResults\}/);
assert.match(modal, /RatingResultsBlock results=\{poll\?\.ratingResults\}/);

const backendTouched = [
  "backend/server.js",
  "backend/lib/ratingRanking.js",
  "backend/prisma/schema.prisma",
];
for (const file of backendTouched) {
  assert.equal(readFileSync(file, "utf8").includes("lot-a-ranking-meta"), false);
}

console.log("test-v1h-lot-a3-finitions: ok");
