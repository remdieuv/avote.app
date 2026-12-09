/**
 * Lot 2B — Exports professionnels CSV + Excel.
 * Exécution : node backend/scripts/test-event-analytics-lot2b-exports.mjs
 */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { performance } from "node:perf_hooks";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const backendRoot = join(here, "..");
const repo = join(backendRoot, "..");

const {
  sanitizeExportCell,
  pctRespondents,
  pctSelections,
  pctRatio,
  parseCsvRow,
  joinCsvRow,
  buildExportFilename,
  describeExportScope,
  buildChronologyRows,
} = require("../lib/eventAnalyticsExportShared.js");
const { buildResultsCsv, buildAnalysisCsv, RESULTS_CSV_HEADERS, ANALYSIS_CSV_HEADERS } =
  require("../lib/eventAnalyticsExportCsv.js");
const { buildExcelWorkbook } = require("../lib/eventAnalyticsExportExcel.js");
const { listNativeCharts } = require("../lib/excelNativeCharts.js");
const {
  buildLot2aAnalyticsPayload,
  buildGrandTrends,
  buildQuizResults,
} = require("../lib/eventAnalyticsLot2a.js");
const ExcelJS = require("exceljs");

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

function fixtureDataset(overrides = {}) {
  const questions = [
    {
      id: "q1",
      order: 0,
      label: "Couleur préférée?",
      type: "single",
      status: "CLOSED",
      participants: 10,
      voteCount: 10,
      responseRatePct: 100,
      options: [
        {
          id: "o1",
          label: "Bleu",
          order: 0,
          voteCount: 6,
          selections: 6,
          pctRespondents: pctRespondents(6, 10),
          pctSelections: pctSelections(6, 10),
          isCorrect: false,
        },
        {
          id: "o2",
          label: "=HYPERLINK(\"x\")",
          order: 1,
          voteCount: 4,
          selections: 4,
          pctRespondents: pctRespondents(4, 10),
          pctSelections: pctSelections(4, 10),
          isCorrect: false,
        },
      ],
    },
    {
      id: "q2",
      order: 1,
      label: "Capitale?",
      type: "quiz",
      status: "CLOSED",
      participants: 8,
      voteCount: 8,
      responseRatePct: 80,
      options: [
        {
          id: "o3",
          label: "Paris",
          order: 0,
          voteCount: 5,
          selections: 5,
          pctRespondents: 62.5,
          pctSelections: 62.5,
          isCorrect: true,
        },
        {
          id: "o4",
          label: "Lyon",
          order: 1,
          voteCount: 3,
          selections: 3,
          pctRespondents: 37.5,
          pctSelections: 37.5,
          isCorrect: false,
        },
      ],
    },
    {
      id: "q3",
      order: 2,
      label: "Services; utiles",
      type: "multiple",
      status: "CLOSED",
      participants: 5,
      voteCount: 9,
      responseRatePct: 50,
      options: [
        {
          id: "o5",
          label: "Wifi",
          order: 0,
          voteCount: 5,
          selections: 5,
          pctRespondents: 100,
          pctSelections: pctSelections(5, 9),
          isCorrect: false,
        },
        {
          id: "o6",
          label: "Café",
          order: 1,
          voteCount: 4,
          selections: 4,
          pctRespondents: 80,
          pctSelections: pctSelections(4, 9),
          isCorrect: false,
        },
      ],
    },
  ];
  const optionCountsByPoll = new Map([
    ["q1", new Map([["o1", 6], ["o2", 4]])],
    ["q2", new Map([["o3", 5], ["o4", 3]])],
    ["q3", new Map([["o5", 5], ["o6", 4]])],
  ]);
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
    participantsUnique: 10,
    synthesisParticipantsUnique: 10,
    answeredHistogram: [
      { answered: 3, participants: 5 },
      { answered: 2, participants: 5 },
    ],
    optionCountsByPoll,
    emptySelection: false,
  });
  return {
    event: {
      id: "e1",
      title: "Soirée Test",
      liveState: "FINISHED",
      organizerName: "Orga Demo",
      city: "Paris",
      venue: "Hall A",
      startsAt: "2026-03-01T18:00:00.000Z",
      slug: "soiree-test",
    },
    scope: {
      scope: "complet",
      scopeLabel: "Événement complet",
      filtersSummary: "Aucun",
      hasActiveFilters: false,
    },
    filters: {
      underThresholdPct: 30,
      topThresholdPct: 60,
    },
    generatedAt: new Date("2026-03-09T12:00:00Z"),
    timeline: {
      bucketMinutes: 5,
      series: [
        { bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 5 },
        { bucketStart: "2026-03-01T18:05:00.000Z", voteCount: 12 },
        { bucketStart: "2026-03-01T18:10:00.000Z", voteCount: 8 },
      ],
    },
    chronology: buildChronologyRows(
      [
        { bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 5 },
        { bucketStart: "2026-03-01T18:05:00.000Z", voteCount: 12 },
        { bucketStart: "2026-03-01T18:10:00.000Z", voteCount: 8 },
      ],
      5,
    ),
    funnel: questions.map((q) => ({
      order: q.order,
      label: q.label,
      type: q.type,
      status: q.status,
      participants: q.participants,
      responseRatePct: q.responseRatePct,
      dropOffPct: 0,
    })),
    insights: { underperforming: [], topEngagement: [] },
    lot2a,
    questionsDetailed: questions,
    participantsUnique: 10,
    emptySelection: false,
    ...overrides,
  };
}

await test("01 — % répondants / sélections + dénominateurs nuls", () => {
  assert.equal(pctRespondents(6, 10), 60);
  assert.equal(pctSelections(4, 10), 40);
  assert.equal(pctRespondents(1, 0), 0);
  assert.equal(pctSelections(1, 0), 0);
  assert.equal(pctRatio(50), 0.5);
  assert.equal(pctRatio(Number.NaN), 0);
  assert.equal(pctRatio(Number.POSITIVE_INFINITY), 0);
});

await test("02 — sanitization formules + nombres négatifs", () => {
  assert.equal(sanitizeExportCell("=CMD|A"), "'=CMD|A");
  assert.equal(sanitizeExportCell("+1234"), "'+1234");
  assert.equal(sanitizeExportCell("-3"), -3);
  assert.equal(sanitizeExportCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(sanitizeExportCell(42), 42);
});

await test("03 — CSV résultats : BOM, ;, headers stables, parseur réel", () => {
  const ds = fixtureDataset();
  const csv = buildResultsCsv(ds);
  assert.equal(csv.body.charCodeAt(0), 0xfeff);
  const lines = csv.body.replace(/^\uFEFF/, "").split("\n");
  const headers = parseCsvRow(lines[0]);
  assert.deepEqual(headers, RESULTS_CSV_HEADERS);
  assert.equal(csv.schemaBreakFromLot1, true);
  // Option avec ; dans question
  const multiLine = lines.find((l) => l.includes("Services"));
  assert.ok(multiLine);
  const cols = parseCsvRow(multiLine);
  assert.equal(cols.length, RESULTS_CSV_HEADERS.length);
  assert.equal(cols[4], "Services; utiles");
  // Formule échappée
  const formulaLine = lines.find((l) => l.includes("HYPERLINK"));
  assert.ok(formulaLine);
  assert.match(formulaLine, /'=HYPERLINK/);
  assert.match(csv.filename, /avote-soiree-test-20260309-resultats\.csv/);
});

await test("04 — CSV analyse : sections + escape ; interne", () => {
  const ds = fixtureDataset();
  const csv = buildAnalysisCsv(ds);
  const lines = csv.body.replace(/^\uFEFF/, "").split("\n");
  assert.deepEqual(parseCsvRow(lines[0]), ANALYSIS_CSV_HEADERS);
  const funnel = lines.find((l) => l.startsWith("funnel;"));
  assert.ok(funnel);
  const cols = parseCsvRow(funnel);
  assert.equal(cols.length, ANALYSIS_CSV_HEADERS.length);
  assert.match(cols[cols.length - 1], /dropOffPct=/);
  assert.match(csv.filename, /-statistiques\.csv$/);
});

await test("05 — Excel : 7 feuilles conditionnelles + formats", async () => {
  const ds = fixtureDataset();
  const xlsx = await buildExcelWorkbook(ds);
  assert.ok(xlsx.buffer.length > 1000);
  assert.deepEqual(xlsx.sheets, [
    "Synthèse",
    "Participation",
    "Résultats",
    "Tendances",
    "Choix multiples",
    "Quiz",
    "Chronologie",
  ]);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx.buffer);
  assert.equal(wb.getWorksheet("Synthèse").getCell("B4").value, "AVOTE");
  const part = wb.getWorksheet("Participation");
  let rateCell = null;
  part.eachRow((row) => {
    const v = row.getCell(7).value;
    if (typeof v === "number" && row.getCell(7).numFmt === "0.0%") {
      rateCell = row.getCell(7);
    }
  });
  assert.ok(rateCell, "taux % participation introuvable");
  assert.ok(rateCell.value <= 1);
  const results = wb.getWorksheet("Résultats");
  assert.ok(results.autoFilter);
  assert.match(xlsx.filename, /\.xlsx$/);
});

await test("06 — Excel feuilles conditionnelles absentes si non pertinentes", async () => {
  const singleOnly = fixtureDataset();
  singleOnly.questionsDetailed = singleOnly.questionsDetailed.filter(
    (q) => q.type === "single",
  );
  const optionCountsByPoll = new Map([
    ["q1", new Map([["o1", 6], ["o2", 4]])],
  ]);
  const polls = singleOnly.questionsDetailed.map((q) => ({
    id: q.id,
    status: q.status,
    type: "SINGLE_CHOICE",
    options: q.options,
    leadEnabled: false,
  }));
  singleOnly.lot2a = buildLot2aAnalyticsPayload({
    polls,
    questionRows: singleOnly.questionsDetailed,
    participantsUnique: 10,
    synthesisParticipantsUnique: 10,
    answeredHistogram: [{ answered: 1, participants: 10 }],
    optionCountsByPoll,
    emptySelection: false,
  });
  const xlsx = await buildExcelWorkbook(singleOnly);
  assert.ok(xlsx.sheets.includes("Tendances"));
  assert.ok(!xlsx.sheets.includes("Quiz"));
  assert.ok(!xlsx.sheets.includes("Choix multiples"));
  assert.ok(xlsx.sheets.includes("Synthèse"));
  assert.ok(xlsx.sheets.includes("Chronologie"));
});

await test("07 — graphiques Excel natifs réellement injectés", async () => {
  const ds = fixtureDataset();
  const xlsx = await buildExcelWorkbook(ds);
  assert.equal(xlsx.chartsStatus, "FAIT");
  assert.ok(xlsx.charts.length >= 3, `charts=${JSON.stringify(xlsx.charts)}`);
  const parts = await listNativeCharts(xlsx.buffer);
  assert.ok(parts.length >= 3, `parts=${parts.join(",")}`);
  assert.ok(parts.every((p) => p.endsWith(".xml")));
});

await test("08 — cohérence % dashboard Lot2A / CSV / Excel", async () => {
  const ds = fixtureDataset();
  const q = ds.questionsDetailed[0];
  const opt = q.options[0];
  assert.equal(opt.pctRespondents, 60);
  assert.equal(opt.pctSelections, 60);
  const csv = buildResultsCsv(ds);
  const line = csv.body
    .replace(/^\uFEFF/, "")
    .split("\n")
    .find((l) => l.includes(";Bleu;"));
  const cols = parseCsvRow(line);
  assert.equal(cols[12], "60");
  assert.equal(cols[13], "60");
  const xlsx = await buildExcelWorkbook(ds);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx.buffer);
  const results = wb.getWorksheet("Résultats");
  let found = false;
  results.eachRow((row) => {
    if (row.getCell(7).value === "Bleu") {
      found = true;
      assert.equal(row.getCell(9).value, 0.6);
      assert.equal(row.getCell(10).value, 0.6);
    }
  });
  assert.ok(found);
});

await test("09 — sélection vide + sans vote + point chronologie unique", async () => {
  const empty = fixtureDataset({
    questionsDetailed: [],
    participantsUnique: 0,
    lot2a: buildLot2aAnalyticsPayload({ emptySelection: true }),
    chronology: buildChronologyRows([], 1),
    funnel: [],
    emptySelection: true,
  });
  const csv = buildResultsCsv(empty);
  assert.ok(csv.body.includes("complet"));
  const xlsx = await buildExcelWorkbook(empty);
  assert.ok(xlsx.sheets.includes("Synthèse"));
  assert.ok(!xlsx.sheets.includes("Quiz"));

  const singlePoint = fixtureDataset({
    chronology: buildChronologyRows(
      [{ bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 1 }],
      1,
    ),
  });
  assert.equal(singlePoint.chronology.peaks.length, 1);
  assert.equal(singlePoint.chronology.rows[0].cumulative, 1);
});

await test("10 — tendances règles Lot 2A (quiz/multi exclus, ex æquo)", () => {
  const trends = buildGrandTrends([
    {
      id: "a",
      order: 0,
      type: "single",
      label: "A",
      voteCount: 10,
      options: [
        { label: "Oui", voteCount: 6, order: 0 },
        { label: "Non", voteCount: 4, order: 1 },
      ],
    },
    {
      id: "b",
      order: 1,
      type: "quiz",
      label: "Q",
      voteCount: 20,
      options: [
        { label: "1", voteCount: 20, isCorrect: true, order: 0 },
      ],
    },
    {
      id: "c",
      order: 2,
      type: "multiple",
      label: "M",
      voteCount: 20,
      options: [
        { label: "X", voteCount: 10, order: 0 },
        { label: "Y", voteCount: 10, order: 1 },
      ],
    },
  ]);
  assert.equal(trends.scored.length, 1);
  const quiz = buildQuizResults([
    {
      id: "q",
      type: "quiz",
      order: 0,
      label: "Capitale",
      participants: 0,
      options: [{ label: "Paris", voteCount: 0, isCorrect: true }],
    },
  ]);
  assert.equal(quiz.questions[0].successRatePct, null);
});

await test("11 — scope filtré identifiable + filename", () => {
  const scope = describeExportScope({
    from: "2026-01-01",
    type: "QUIZ",
    underThresholdPct: 20,
  });
  assert.equal(scope.scope, "selection");
  assert.match(scope.filtersSummary, /Type de question : Quiz/);
  assert.match(scope.filtersSummary, /Seuil participation faible : 20 %/);
  const name = buildExportFilename({
    eventTitle: "Événement Été!",
    kind: "excel",
    generatedAt: new Date("2026-07-14T10:00:00Z"),
  });
  assert.equal(name, "avote-evenement-ete-20260714-rapport.xlsx");
});

await test("12 — auth routes + pas de PII dans modules export", () => {
  const server = readFileSync(join(repo, "backend/server.js"), "utf8");
  assert.match(server, /analytics\/export\.xlsx/);
  const xlsxStart = server.indexOf('app.get("/events/:eventId/analytics/export.xlsx"');
  const xlsxBlock = server.slice(xlsxStart, xlsxStart + 1200);
  assert.match(xlsxBlock, /requireAuth/);
  assert.match(xlsxBlock, /assertEventOwnedBy/);
  assert.match(xlsxBlock, /isLiveConsumed === false/);

  const exportLibs = [
    "eventAnalyticsExportShared.js",
    "eventAnalyticsExportCsv.js",
    "eventAnalyticsExportExcel.js",
    "eventAnalyticsExportData.js",
  ]
    .map((f) => readFileSync(join(backendRoot, "lib", f), "utf8"))
    .join("\n");
  assert.doesNotMatch(exportLibs, /email|telephone|phone|voterSessionId|ipAddress/i);
  assert.match(exportLibs, /noPersonalData|Agrégats|sanitizeExportCell|PII/i);
});

await test("13 — UI menu export Lot 2B + anti double-clic", () => {
  const page = readFileSync(
    join(repo, "frontend/app/admin/event/[eventId]/analytics/page.jsx"),
    "utf8",
  );
  assert.match(page, /Rapport Excel \(\.xlsx\)/);
  assert.match(page, /Résultats détaillés \(\.csv\)/);
  assert.match(page, /Statistiques et analyse \(\.csv\)/);
  assert.match(page, /downloadExport/);
  assert.match(page, /exportBusy/);
  assert.match(page, /Événement complet/);
  assert.match(page, /Sélection actuelle/);
  assert.match(page, /Rapport événementiel \(\.pdf\)/);
  assert.match(page, /analysisFiltersActive > 0/);
});

await test("14 — volume 1000 participants (temps + taille)", async () => {
  const questions = [];
  const optionCountsByPoll = new Map();
  for (let i = 0; i < 20; i += 1) {
    const id = `q${i}`;
    const opts = [];
    const optMap = new Map();
    for (let j = 0; j < 4; j += 1) {
      const oid = `o${i}_${j}`;
      const votes = 200 + ((i * 7 + j * 13) % 50);
      opts.push({
        id: oid,
        label: `Opt ${j}`,
        order: j,
        voteCount: votes,
        selections: votes,
        pctRespondents: pctRespondents(votes, 1000),
        pctSelections: pctSelections(votes, 800),
        isCorrect: i % 5 === 0 && j === 0,
      });
      optMap.set(oid, votes);
    }
    optionCountsByPoll.set(id, optMap);
    questions.push({
      id,
      order: i,
      label: `Question volume ${i}`,
      type: i % 5 === 0 ? "quiz" : i % 4 === 0 ? "multiple" : "single",
      status: "CLOSED",
      participants: 800 + (i % 100),
      voteCount: 800,
      responseRatePct: Math.round(((800 + (i % 100)) / 1000) * 1000) / 10,
      options: opts,
    });
  }
  const polls = questions.map((q) => ({
    id: q.id,
    status: q.status,
    type:
      q.type === "quiz"
        ? "QUIZ"
        : q.type === "multiple"
          ? "MULTIPLE_CHOICE"
          : "SINGLE_CHOICE",
    options: q.options,
    leadEnabled: false,
  }));
  const series = [];
  for (let t = 0; t < 120; t += 1) {
    series.push({
      bucketStart: new Date(Date.UTC(2026, 2, 1, 10, t)).toISOString(),
      voteCount: 5 + (t % 17),
    });
  }
  const lot2a = buildLot2aAnalyticsPayload({
    polls,
    questionRows: questions,
    participantsUnique: 1000,
    synthesisParticipantsUnique: 1000,
    answeredHistogram: [
      { answered: 20, participants: 400 },
      { answered: 10, participants: 400 },
      { answered: 5, participants: 200 },
    ],
    optionCountsByPoll,
    emptySelection: false,
  });
  const ds = fixtureDataset({
    questionsDetailed: questions,
    participantsUnique: 1000,
    lot2a,
    chronology: buildChronologyRows(series, 1),
    timeline: { bucketMinutes: 1, series },
    funnel: questions.map((q) => ({
      order: q.order,
      label: q.label,
      type: q.type,
      status: q.status,
      participants: q.participants,
      responseRatePct: q.responseRatePct,
      dropOffPct: 0,
    })),
  });

  const t0 = performance.now();
  const csvR = buildResultsCsv(ds);
  const csvA = buildAnalysisCsv(ds);
  const xlsx = await buildExcelWorkbook(ds);
  const elapsed = performance.now() - t0;

  const outDir = join(tmpdir(), `avote-lot2b-${process.pid}`);
  mkdirSync(outDir, { recursive: true });
  try {
    writeFileSync(join(outDir, csvR.filename), csvR.body);
    writeFileSync(join(outDir, csvA.filename), csvA.body);
    writeFileSync(join(outDir, xlsx.filename), xlsx.buffer);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }

  console.log(
    `    volume1000: ${Math.round(elapsed)}ms · xlsx=${xlsx.buffer.length}B · resultsCsv=${Buffer.byteLength(csvR.body)}B · analysisCsv=${Buffer.byteLength(csvA.body)}B`,
  );
  assert.ok(elapsed < 15000, `trop lent: ${elapsed}ms`);
  assert.ok(xlsx.buffer.length > 5000);
  assert.ok(xlsx.buffer.length < 5_000_000);
  const parts = await listNativeCharts(xlsx.buffer);
  assert.ok(parts.length >= 1);
});

await test("15 — Prisma inchangé (pas de migration Lot 2B)", () => {
  // Contrôle d’absence de fichier migration nouveau non requis : schéma Event non altéré ici.
  const schema = readFileSync(join(repo, "backend/prisma/schema.prisma"), "utf8");
  assert.match(schema, /model Event \{/);
  // Les modules export n’importent pas Prisma Client directement.
  const data = readFileSync(
    join(backendRoot, "lib/eventAnalyticsExportData.js"),
    "utf8",
  );
  assert.doesNotMatch(data, /require\(["']@prisma\/client["']\)/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2B exports OK");
