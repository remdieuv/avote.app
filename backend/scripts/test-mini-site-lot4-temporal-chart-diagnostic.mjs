/**
 * Lot 4 — DIAGNOSTIC UNIQUEMENT du graphique temporel (Résultats).
 * Aucune modification de la logique d’agrégation : ce fichier documente
 * et fige le comportement actuel pour un live de quelques minutes.
 *
 * Exécution :
 *   node backend/scripts/test-mini-site-lot4-temporal-chart-diagnostic.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  resolveHistoryGranularity,
  fetchMinisiteResultHistory,
} = require("../lib/miniSiteResults.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const resultsLib = readFileSync(join(root, "lib/miniSiteResults.js"), "utf8");
const feDetail = readFileSync(
  join(root, "../frontend/components/minisite/MiniSiteResultDetail.jsx"),
  "utf8",
);
const feCharts = readFileSync(
  join(root, "../frontend/components/minisite/MiniSiteResultsCharts.jsx"),
  "utf8",
);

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

/**
 * Simule date_trunc('hour') Postgres : tous les votes de la même heure UTC
 * partagent le même bucketStart.
 * @param {Date} d
 */
function truncHour(d) {
  return new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      d.getUTCHours(),
      0,
      0,
      0,
    ),
  );
}

await test("code : granularité = hour si span < 48h, sinon day ; agrégation via date_trunc", () => {
  assert.match(resultsLib, /function resolveHistoryGranularity/);
  assert.match(resultsLib, /48 \* 60 \* 60 \* 1000/);
  assert.match(resultsLib, /date_trunc/);
  assert.doesNotMatch(resultsLib, /date_trunc\(\s*'minute'|date_trunc\(\$\{Prisma\.raw\(`'minute'/);
  assert.match(feDetail, /volumeMode === "cumulative"/);
  assert.match(feDetail, /volumeMode === "period"/);
  assert.match(feDetail, /Granularité/);
  assert.match(feCharts, /periodRespondents|cumulativeRespondents/);
});

await test("granularité : un live de 5 / 15 / 30 / 60 min reste en hour", () => {
  const start = new Date("2026-12-05T18:05:00Z");
  for (const minutes of [5, 15, 30, 60]) {
    const end = new Date(start.getTime() + minutes * 60 * 1000);
    assert.equal(
      resolveHistoryGranularity(start, end),
      "hour",
      `live ${minutes} min`,
    );
  }
  // Seuil documenté : ≥ 48 h → day
  const late = new Date(start.getTime() + 48 * 60 * 60 * 1000);
  assert.equal(resolveHistoryGranularity(start, late), "day");
});

await test("même heure : votes espacés de quelques minutes → un seul point", async () => {
  // Live 18:05 → 18:42 (même heure) : 4 votes à 18:05, 18:12, 18:27, 18:42
  const votes = [
    new Date("2026-12-05T18:05:10Z"),
    new Date("2026-12-05T18:12:00Z"),
    new Date("2026-12-05T18:27:30Z"),
    new Date("2026-12-05T18:42:00Z"),
  ];
  const bucket = truncHour(votes[0]);
  assert.ok(votes.every((v) => truncHour(v).getTime() === bucket.getTime()));

  let call = 0;
  const db = {
    $queryRaw: async () => {
      call += 1;
      if (call === 1) {
        return [{ firstAt: votes[0], lastAt: votes[votes.length - 1] }];
      }
      if (call === 2) {
        // first vote per session — après date_trunc hour → 1 bucket
        return [{ bucketStart: bucket, newRespondents: votes.length }];
      }
      if (call === 3) {
        return [{ bucketStart: bucket, newAnswers: votes.length }];
      }
      return [
        { bucketStart: bucket, optionId: "o1", newAnswers: votes.length },
      ];
    },
  };

  const hist = await fetchMinisiteResultHistory(db, "poll-live-short", {
    optionIds: ["o1"],
    percentBase: "answers",
  });
  assert.equal(hist.granularity, "hour");
  assert.equal(hist.volume.length, 1, "une seule période horaire");
  assert.equal(hist.hasHistory, false, "hasHistory exige ≥ 2 buckets");
  assert.equal(hist.volume[0].periodRespondents, 4);
  assert.equal(hist.volume[0].cumulativeRespondents, 4);
  assert.equal(hist.volume[0].periodAnswers, 4);
  assert.equal(hist.volume[0].cumulativeAnswers, 4);
});

await test("franchissement d’heure : 2 points (18:50 + 19:05)", async () => {
  const t0 = new Date("2026-12-05T18:50:00Z");
  const t1 = new Date("2026-12-05T19:05:00Z");
  const b0 = truncHour(t0);
  const b1 = truncHour(t1);
  assert.notEqual(b0.getTime(), b1.getTime());

  let call = 0;
  const db = {
    $queryRaw: async () => {
      call += 1;
      if (call === 1) return [{ firstAt: t0, lastAt: t1 }];
      if (call === 2) {
        return [
          { bucketStart: b0, newRespondents: 2 },
          { bucketStart: b1, newRespondents: 3 },
        ];
      }
      if (call === 3) {
        return [
          { bucketStart: b0, newAnswers: 2 },
          { bucketStart: b1, newAnswers: 3 },
        ];
      }
      return [
        { bucketStart: b0, optionId: "o1", newAnswers: 2 },
        { bucketStart: b1, optionId: "o1", newAnswers: 3 },
      ];
    },
  };
  const hist = await fetchMinisiteResultHistory(db, "poll-cross-hour", {
    optionIds: ["o1"],
    percentBase: "answers",
  });
  assert.equal(hist.granularity, "hour");
  assert.equal(hist.volume.length, 2);
  assert.equal(hist.hasHistory, true);
  assert.equal(hist.volume[0].periodRespondents, 2);
  assert.equal(hist.volume[0].cumulativeRespondents, 2);
  assert.equal(hist.volume[1].periodRespondents, 3);
  assert.equal(hist.volume[1].cumulativeRespondents, 5);
});

await test("modes Cumulé / Par période : champs volume distincts (frontend toggle)", () => {
  assert.match(feDetail, /setVolumeMode\("cumulative"\)/);
  assert.match(feDetail, /setVolumeMode\("period"\)/);
  assert.match(feCharts, /mode === "period"/);
  // Les proportions restent toujours cumulatives côté série options.
  assert.match(resultsLib, /cumulativePercent/);
  assert.match(feCharts, /ProportionsHistoryChart/);
});

if (failed > 0) {
  console.error(`\n${failed} diagnostic test(s) failed.`);
  process.exit(1);
}

console.log(`
--- Diagnostic graphique temporel (Lot 4) ---
Granularité actuelle : heure si durée first→last vote < 48 h, sinon jour.
Agrégation SQL : date_trunc('hour'|'day') sur Vote.createdAt (1er vote / session + réponses).
Votes espacés de quelques minutes dans la même heure → UN seul point.
Modes : volume « Cumulé » vs « Par période » (toggle FE) ; proportions = cumulatif %.
Pertinence live 5/15/30/60 min : faible (souvent 1 bucket, rarement 2 si franchissement :00).
Aucune modification du graphique dans ce lot.
`);
console.log("All test-mini-site-lot4-temporal-chart-diagnostic tests passed.");
