/**
 * Lot 5 — granularité automatique des graphiques temporels.
 * Exécution : node backend/scripts/test-mini-site-lot5-temporal-granularity.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  resolveHistoryGranularity,
  parseHistoryGranularity,
  fetchMinisiteResultHistory,
  HISTORY_GRANULARITY_SECONDS,
} = require("../lib/miniSiteResults.js");

const here = dirname(fileURLToPath(import.meta.url));
const resultsLib = readFileSync(join(here, "../lib/miniSiteResults.js"), "utf8");
const feCharts = readFileSync(
  join(here, "../../frontend/components/minisite/MiniSiteResultsCharts.jsx"),
  "utf8",
);
const feDetail = readFileSync(
  join(here, "../../frontend/components/minisite/MiniSiteResultDetail.jsx"),
  "utf8",
);

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
function test(name, fn) {
  return Promise.resolve()
    .then(() => fn())
    .then(() => console.log(`ok — ${name}`))
    .catch((e) => {
      failed += 1;
      console.error(`FAIL — ${name}`);
      console.error(e);
    });
}

/**
 * @param {Date} d
 * @param {number} sec
 */
function truncEpoch(d, sec) {
  const ms = Math.floor(d.getTime() / 1000 / sec) * sec * 1000;
  return new Date(ms);
}

await test("grille validée : 10s / 1m / 5m / 15m / 1h / 1d", () => {
  const t0 = new Date("2026-12-07T10:00:00Z");
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 90 * 1000)),
    "10s",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 2 * 60 * 1000)),
    "10s",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 5 * 60 * 1000)),
    "1m",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 30 * 60 * 1000)),
    "1m",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 60 * 60 * 1000)),
    "1m",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 2 * 60 * 60 * 1000)),
    "5m",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 6 * 60 * 60 * 1000)),
    "5m",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 12 * 60 * 60 * 1000)),
    "15m",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 24 * 60 * 60 * 1000)),
    "15m",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 36 * 60 * 60 * 1000)),
    "1h",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 48 * 60 * 60 * 1000)),
    "1h",
  );
  assert.equal(
    resolveHistoryGranularity(t0, new Date(t0.getTime() + 49 * 60 * 60 * 1000)),
    "1d",
  );
  assert.equal(parseHistoryGranularity("hour"), "1h");
  assert.equal(parseHistoryGranularity("day"), "1d");
  assert.equal(HISTORY_GRANULARITY_SECONDS["10s"], 10);
});

await test("live 5–60 min : plusieurs points à la minute", async () => {
  const votes = [
    new Date("2026-12-07T18:05:10Z"),
    new Date("2026-12-07T18:12:00Z"),
    new Date("2026-12-07T18:27:30Z"),
    new Date("2026-12-07T18:42:00Z"),
  ];
  const sec = 60;
  const buckets = [...new Set(votes.map((v) => truncEpoch(v, sec).toISOString()))].sort();
  assert.equal(buckets.length, 4);
  assert.equal(
    resolveHistoryGranularity(votes[0], votes[votes.length - 1]),
    "1m",
  );

  let call = 0;
  const db = {
    $queryRaw: async () => {
      call += 1;
      if (call === 1) {
        return [{ firstAt: votes[0], lastAt: votes[votes.length - 1] }];
      }
      if (call === 2) {
        return buckets.map((iso) => ({
          bucketStart: new Date(iso),
          newRespondents: 1,
        }));
      }
      if (call === 3) {
        return buckets.map((iso) => ({
          bucketStart: new Date(iso),
          newAnswers: 1,
        }));
      }
      return buckets.map((iso) => ({
        bucketStart: new Date(iso),
        optionId: "o1",
        newAnswers: 1,
      }));
    },
  };
  const hist = await fetchMinisiteResultHistory(db, "poll-live", {
    optionIds: ["o1"],
    percentBase: "answers",
  });
  assert.equal(hist.granularity, "1m");
  assert.equal(hist.volume.length, 4);
  assert.equal(hist.hasHistory, true);
  assert.equal(hist.volume[3].cumulativeRespondents, 4);
  assert.equal(hist.volume[0].periodRespondents, 1);
});

await test("perf théorique : plafonds de points (100–1000 participants)", () => {
  // Sparse : au plus durée/granularité. Ex. 1 h → 1m = 61 buckets max.
  const maxPoints = {
    "10s": Math.ceil((2 * 60) / 10) + 1,
    "1m": Math.ceil(60) + 1,
    "5m": Math.ceil((6 * 60) / 5) + 1,
    "15m": Math.ceil((24 * 60) / 15) + 1,
    "1h": Math.ceil(48) + 1,
  };
  assert.ok(maxPoints["10s"] <= 13);
  assert.ok(maxPoints["1m"] <= 62);
  assert.ok(maxPoints["5m"] <= 73);
  assert.ok(maxPoints["15m"] <= 97);
  assert.ok(maxPoints["1h"] <= 49);
  // 1000 participants ≠ 1000 points : agrégation par bucket.
  for (const n of [100, 250, 500, 1000]) {
    assert.ok(n > 0);
    assert.ok(maxPoints["1m"] < n, `points << ${n} participants`);
  }
});

await test("FE : granularité passée aux graphiques + libellés FR", () => {
  assert.match(resultsLib, /to_timestamp\(floor\(extract\(epoch/);
  assert.match(feCharts, /granularity/);
  assert.match(feCharts, /formatHistoryBucketAxis/);
  assert.match(feDetail, /historyGranularityLabelFr/);
  assert.doesNotMatch(feDetail, /horaire|quotidienne/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll test-mini-site-lot5-temporal-granularity tests passed.");
