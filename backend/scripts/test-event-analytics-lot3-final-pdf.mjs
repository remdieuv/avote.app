/**
 * Lot 3 final — Conformité statistique + pagination PDF.
 * Exécution : node backend/scripts/test-event-analytics-lot3-final-pdf.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const backendRoot = join(here, "..");
const repo = join(backendRoot, "..");

const {
  fillTimelineGapBuckets,
  buildChronologyRows,
  pctRespondents,
  pctSelections,
} = require("../lib/eventAnalyticsExportShared.js");
const { buildPdfReport } = require("../lib/eventAnalyticsExportPdf.js");
const { buildLot2aAnalyticsPayload } = require("../lib/eventAnalyticsLot2a.js");
const { buildResultsCsv, buildAnalysisCsv } = require("../lib/eventAnalyticsExportCsv.js");
const { buildExcelWorkbook } = require("../lib/eventAnalyticsExportExcel.js");
const pdfParse = require("pdf-parse");

let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

/** Fixture phase 2 : 3 points actifs → 9 périodes après fill 5 min. */
const SPARSE_SERIES = [
  { bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 10 },
  { bucketStart: "2026-03-01T18:10:00.000Z", voteCount: 5 },
  { bucketStart: "2026-03-01T18:40:00.000Z", voteCount: 8 },
];

function villeFixture() {
  const questions = [
    {
      id: "q1",
      order: 0,
      label: "Approuvez-vous le plan ?",
      type: "single",
      status: "CLOSED",
      participants: 250,
      voteCount: 250,
      responseRatePct: 100,
      options: [
        {
          id: "o1",
          label: "Oui",
          order: 0,
          voteCount: 190,
          selections: 190,
          pctRespondents: 76,
          pctSelections: 76,
          votePct: 76,
        },
        {
          id: "o2",
          label: "Non",
          order: 1,
          voteCount: 60,
          selections: 60,
          pctRespondents: 24,
          pctSelections: 24,
          votePct: 24,
        },
      ],
    },
    {
      id: "q2",
      order: 1,
      label: "Capitale ?",
      type: "quiz",
      status: "CLOSED",
      participants: 100,
      voteCount: 80,
      responseRatePct: 80,
      options: [
        {
          id: "o3",
          label: "Paris",
          order: 0,
          voteCount: 50,
          selections: 50,
          isCorrect: true,
          votePct: 62.5,
        },
        {
          id: "o4",
          label: "Lyon",
          order: 1,
          voteCount: 30,
          selections: 30,
          isCorrect: false,
          votePct: 37.5,
        },
      ],
    },
    {
      id: "q3",
      order: 2,
      label: "Services (multi)",
      type: "multiple",
      status: "CLOSED",
      participants: 40,
      voteCount: 70,
      responseRatePct: 40,
      options: [
        {
          id: "o5",
          label: "Wifi",
          order: 0,
          voteCount: 40,
          selections: 40,
          pctRespondents: 100,
          pctSelections: pctSelections(40, 70),
        },
        {
          id: "o6",
          label: "Café",
          order: 1,
          voteCount: 30,
          selections: 30,
          pctRespondents: 75,
          pctSelections: pctSelections(30, 70),
        },
      ],
    },
  ];
  const polls = questions.map((q) => ({
    id: q.id,
    status: q.status,
    type:
      q.type === "multiple"
        ? "MULTIPLE_CHOICE"
        : q.type === "quiz"
          ? "QUIZ"
          : "SINGLE_CHOICE",
    options: q.options,
    leadEnabled: false,
  }));
  const optionCountsByPoll = new Map([
    ["q1", new Map([["o1", 190], ["o2", 60]])],
    ["q2", new Map([["o3", 50], ["o4", 30]])],
    ["q3", new Map([["o5", 40], ["o6", 30]])],
  ]);
  const lot2a = buildLot2aAnalyticsPayload({
    polls,
    questionRows: questions,
    participantsUnique: 250,
    synthesisParticipantsUnique: 250,
    answeredHistogram: [{ answered: 2, participants: 200 }],
    optionCountsByPoll,
    emptySelection: false,
  });
  return {
    event: {
      id: "ville",
      title: "Événement simple — test",
      liveState: "FINISHED",
      organizerName: "Orga",
      city: "Paris",
      startsAt: "2026-03-01T17:00:00.000Z",
      slug: "evenement-simple",
    },
    scope: {
      scopeLabel: "Événement complet",
      filtersSummary: "Aucun",
      hasActiveFilters: false,
    },
    generatedAt: new Date("2026-03-09T12:00:00Z"),
    timeline: { bucketMinutes: 5, series: SPARSE_SERIES },
    chronology: buildChronologyRows(SPARSE_SERIES, 5),
    segments: [],
    lot2a,
    questionsDetailed: questions,
    participantsUnique: 250,
  };
}

await test("01 — fillTimelineGapBuckets : 9 périodes + plateaux cumul", () => {
  const filled = fillTimelineGapBuckets(SPARSE_SERIES, 5);
  assert.equal(filled.length, 9);
  assert.deepEqual(
    filled.map((p) => p.voteCount),
    [10, 0, 5, 0, 0, 0, 0, 0, 8],
  );
  const chrono = buildChronologyRows(filled, 5);
  assert.deepEqual(
    chrono.rows.map((r) => r.cumulative),
    [10, 10, 15, 15, 15, 15, 15, 15, 23],
  );
  // Point unique
  const one = fillTimelineGapBuckets(
    [{ bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 42 }],
    5,
  );
  assert.equal(one.length, 1);
  assert.equal(one[0].voteCount, 42);
});

await test("02 — cause documentée : dataset sans creux → PDF fill", () => {
  const src = readFileSync(
    join(backendRoot, "lib/eventAnalyticsExportPdf.js"),
    "utf8",
  );
  const shared = readFileSync(
    join(backendRoot, "lib/eventAnalyticsExportShared.js"),
    "utf8",
  );
  assert.match(shared, /fillTimelineGapBuckets/);
  assert.match(src, /fillTimelineGapBuckets/);
  assert.match(src, /buckets ayant des votes|creux/i);
  // Excel n’appelle pas fill
  const excel = readFileSync(
    join(backendRoot, "lib/eventAnalyticsExportExcel.js"),
    "utf8",
  );
  assert.doesNotMatch(excel, /fillTimelineGapBuckets/);
});

await test("03 — tendances : votes dominante + répondants ; écarts 1re/2e", async () => {
  const pdf = await buildPdfReport(villeFixture(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.match(text, /190 votes sur 250 répondants/);
  assert.match(text, /76\s*%|76,/);
  assert.match(text, /1re/);
  assert.match(text, /2e/);
  assert.match(text, /écart/);
  assert.doesNotMatch(text, /Ma ville de demain/i);
});

await test("04 — quiz KPI : réussite / bonnes / incorrectes + évaluables", async () => {
  const pdf = await buildPdfReport(villeFixture(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.match(text, /Taux de réussite/);
  assert.match(text, /Bonnes/);
  assert.match(text, /Incorrectes/);
  assert.match(text, /réponses évaluables|évaluables/);
  assert.match(text, /absences/i);
  // 80 évaluables, 50 bonnes → 30 incorrectes
  assert.match(text, /\b30\b/);
  assert.match(text, /\b50\b/);
});

await test("05 — chronologie PDF : 9 périodes, axes, chrome 0", async () => {
  const pdf = await buildPdfReport(villeFixture(), { skipCoverFetch: true });
  assert.equal(pdf.chromeAddedPages, 0);
  assert.equal(pdf.pages, pdf.pagesAfterChrome);
  const text = (await pdfParse(pdf.buffer)).text;
  assert.match(text, /9 période/);
  assert.match(text, /Votes par période/);
  assert.match(text, /Cumul des votes/);
  assert.match(text, /creux à 0/);
  const nums = [...text.matchAll(/Page (\d+) \/ (\d+)/g)];
  assert.equal(nums.length, pdf.pages);
});

await test("06 — keep-together titres / continuation Q", async () => {
  const src = readFileSync(
    join(backendRoot, "lib/eventAnalyticsExportPdf.js"),
    "utf8",
  );
  assert.match(src, /keepH|Keep-together|\(suite\)/);
  const longQ = Array.from({ length: 18 }, (_, i) => ({
    id: `q${i}`,
    order: i,
    label: `Question longue ${i + 1} ${"éàù ".repeat(12)}`,
    type: "single",
    status: "CLOSED",
    participants: 20,
    voteCount: 20,
    responseRatePct: 50,
    options: Array.from({ length: 5 }, (_, o) => ({
      id: `q${i}-o${o}`,
      label: `Opt ${o + 1}`,
      order: o,
      voteCount: 4,
      selections: 4,
      pctRespondents: 20,
      pctSelections: 20,
    })),
  }));
  const base = villeFixture();
  const pdf = await buildPdfReport(
    {
      ...base,
      questionsDetailed: longQ,
      lot2a: buildLot2aAnalyticsPayload({ emptySelection: true }),
    },
    { skipCoverFetch: true },
  );
  assert.equal(pdf.chromeAddedPages, 0);
  assert.ok(pdf.pages >= 5);
});

await test("07 — non-régression Excel/CSV (sans fill gaps)", async () => {
  const ds = villeFixture();
  // Chronology Excel reste sparse (3 points)
  assert.equal(ds.chronology.rows.length, 3);
  const results = buildResultsCsv(ds);
  const analysis = buildAnalysisCsv(ds);
  assert.ok(results.body.length > 40);
  assert.ok(analysis.body.length > 40);
  const xlsx = await buildExcelWorkbook(ds);
  assert.ok(xlsx.buffer.length > 1000);
});

await test("08 — fixture 1000×40 + Prisma absent", async () => {
  const questions = [];
  const optionCountsByPoll = new Map();
  for (let i = 0; i < 40; i += 1) {
    const id = `q${i}`;
    const opts = [];
    const map = new Map();
    let total = 0;
    for (let o = 0; o < 4; o += 1) {
      const oid = `${id}-o${o}`;
      const sel = 50 + o * 3;
      total += sel;
      opts.push({
        id: oid,
        label: `O${o}`,
        order: o,
        voteCount: sel,
        selections: sel,
        pctRespondents: pctRespondents(sel, 1000),
        pctSelections: 0,
        isCorrect: o === 0 && i % 5 === 0,
        votePct: 0,
      });
      map.set(oid, sel);
    }
    for (const o of opts) o.pctSelections = pctSelections(o.selections, total);
    for (const o of opts) o.votePct = o.pctSelections;
    optionCountsByPoll.set(id, map);
    questions.push({
      id,
      order: i,
      label: `Q${i + 1} ${"texte ".repeat(8)}`,
      type: i % 5 === 0 ? "quiz" : i % 3 === 0 ? "multiple" : "single",
      status: "CLOSED",
      participants: 1000,
      voteCount: total,
      responseRatePct: 60,
      options: opts,
    });
  }
  const polls = questions.map((q) => ({
    id: q.id,
    status: q.status,
    type:
      q.type === "multiple"
        ? "MULTIPLE_CHOICE"
        : q.type === "quiz"
          ? "QUIZ"
          : "SINGLE_CHOICE",
    options: q.options,
    leadEnabled: false,
  }));
  const lot2a = buildLot2aAnalyticsPayload({
    polls,
    questionRows: questions,
    participantsUnique: 1000,
    synthesisParticipantsUnique: 1000,
    answeredHistogram: [{ answered: 5, participants: 1000 }],
    optionCountsByPoll,
    emptySelection: false,
  });
  const series = Array.from({ length: 12 }, (_, i) => ({
    bucketStart: new Date(Date.UTC(2026, 2, 1, 18, i * 5)).toISOString(),
    voteCount: i === 3 || i === 7 ? 0 : 20 + i,
  }));
  // Intentionally sparse gaps mid-series already have some 0s; also test fill across hole
  const sparse = series.filter((s) => s.voteCount > 0);
  const ds = {
    event: {
      title: "Charge 1000",
      liveState: "FINISHED",
      organizerName: "L",
      city: "Lyon",
      startsAt: "2026-03-01T17:00:00.000Z",
      slug: "c1000",
    },
    scope: { scopeLabel: "Événement complet", filtersSummary: "Aucun" },
    generatedAt: new Date("2026-03-09T12:00:00Z"),
    timeline: { bucketMinutes: 5, series: sparse },
    chronology: buildChronologyRows(sparse, 5),
    segments: [],
    lot2a,
    questionsDetailed: questions,
    participantsUnique: 1000,
  };
  const t0 = performance.now();
  const pdf = await buildPdfReport(ds, { skipCoverFetch: true });
  const ms = performance.now() - t0;
  console.log(
    `   fixture1000×40 → ${ms.toFixed(0)} ms · ${pdf.pages} pages · ${Math.round(pdf.bytes / 1024)} Ko · chrome+${pdf.chromeAddedPages}`,
  );
  assert.equal(pdf.chromeAddedPages, 0);
  assert.ok(pdf.pages >= 10 && pdf.pages < 120);
  assert.ok(ms < 15000);
  const schema = readFileSync(join(repo, "backend/prisma/schema.prisma"), "utf8");
  assert.match(schema, /model Event \{/);
});

if (failed) {
  console.error(`\n${failed} échec(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 3 final PDF OK");
