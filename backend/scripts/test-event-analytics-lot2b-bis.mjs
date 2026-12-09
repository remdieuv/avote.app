/**
 * Lot 2B bis — finitions exports V1.
 * Exécution : node backend/scripts/test-event-analytics-lot2b-bis.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const backendRoot = join(here, "..");
const repo = join(backendRoot, "..");

const {
  describeExportScope,
  parseThresholdPct,
  formatExportDateTimeFr,
  EXPORT_DISPLAY_TZ,
  questionTypeLabelFr,
  questionStatusLabelFr,
  pctRespondents,
  pctSelections,
  parseCsvRow,
  buildChronologyRows,
} = require("../lib/eventAnalyticsExportShared.js");
const { parseAnalyticsExportFilters } =
  require("../lib/eventAnalyticsExportData.js");
const { buildResultsCsv, buildAnalysisCsv, RESULTS_CSV_HEADERS, ANALYSIS_CSV_HEADERS } =
  require("../lib/eventAnalyticsExportCsv.js");
const { buildExcelWorkbook } = require("../lib/eventAnalyticsExportExcel.js");
const { buildChartXml, listNativeCharts } = require("../lib/excelNativeCharts.js");
const { buildLot2aAnalyticsPayload } = require("../lib/eventAnalyticsLot2a.js");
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

function fixture(overrides = {}) {
  const questions = [
    {
      id: "q1",
      order: 0,
      label: "Quelle est votre priorité pour la ville de demain ?",
      type: "single",
      status: "CLOSED",
      participants: 10,
      voteCount: 10,
      responseRatePct: 100,
      options: [
        {
          id: "o1",
          label: "Mobilités",
          order: 0,
          voteCount: 6,
          selections: 6,
          pctRespondents: 60,
          pctSelections: 60,
          isCorrect: false,
        },
        {
          id: "o2",
          label: "Logement",
          order: 1,
          voteCount: 4,
          selections: 4,
          pctRespondents: 40,
          pctSelections: 40,
          isCorrect: false,
        },
      ],
    },
    {
      id: "q2",
      order: 1,
      label: "Capitale de la France ?",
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
      label: "Services utiles",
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
      title: "Ma ville de demain",
      liveState: "FINISHED",
      organizerName: "Ville Démo",
      city: "Nantes",
      venue: "Hôtel de Ville",
      startsAt: "2026-03-01T18:00:00.000Z",
      slug: "ma-ville-de-demain",
    },
    scope: {
      scope: "complet",
      scopeLabel: "Événement complet",
      filtersSummary: "Aucun",
      hasActiveFilters: false,
    },
    filters: { underThresholdPct: 30, topThresholdPct: 60 },
    generatedAt: new Date("2026-03-09T12:00:00Z"),
    timeline: {
      bucketMinutes: 5,
      series: [
        { bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 5 },
        { bucketStart: "2026-03-01T18:05:00.000Z", voteCount: 12 },
      ],
    },
    chronology: buildChronologyRows(
      [
        { bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 5 },
        { bucketStart: "2026-03-01T18:05:00.000Z", voteCount: 12 },
      ],
      5,
    ),
    segments: [
      { type: "single", questions: 1, voteCount: 10, avgResponseRatePct: 100 },
      { type: "quiz", questions: 1, voteCount: 8, avgResponseRatePct: 80 },
      { type: "multiple", questions: 1, voteCount: 9, avgResponseRatePct: 50 },
    ],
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
    ...overrides,
  };
}

await test("01 — cause périmètre : Number(\"\") ≠ seuil 0", () => {
  assert.equal(Number(""), 0);
  assert.equal(parseThresholdPct("", 30), 30);
  assert.equal(parseThresholdPct(undefined, 60), 60);
  const parsed = parseAnalyticsExportFilters({});
  assert.equal(parsed.underThresholdPct, 30);
  assert.equal(parsed.topThresholdPct, 60);
  const scope = describeExportScope({
    underThresholdPct: parsed.underThresholdPct,
    topThresholdPct: parsed.topThresholdPct,
  });
  assert.equal(scope.scope, "complet");
  assert.equal(scope.scopeLabel, "Événement complet");
  assert.equal(scope.filtersSummary, "Aucun");
});

await test("02 — libellés filtres FR (type/status/période)", () => {
  assert.equal(questionTypeLabelFr("MULTIPLE"), "Choix multiples");
  assert.equal(questionStatusLabelFr("CLOSED"), "Clôturée");
  const scope = describeExportScope({
    type: "MULTIPLE",
    status: "CLOSED",
    from: "2026-03-01T10:00:00.000Z",
    to: "2026-03-01T20:00:00.000Z",
  });
  assert.equal(scope.scope, "selection");
  assert.match(scope.filtersSummary, /Type de question : Choix multiples/);
  assert.match(scope.filtersSummary, /État : Clôturée/);
  assert.match(scope.filtersSummary, /Période : du /);
  assert.doesNotMatch(scope.filtersSummary, /type=MULTIPLE|status=CLOSED/);
});

await test("03 — CSV complet sans filtre : périmètre + Aucun", () => {
  const ds = fixture();
  const r = buildResultsCsv(ds);
  const a = buildAnalysisCsv(ds);
  assert.deepEqual(parseCsvRow(r.body.replace(/^\uFEFF/, "").split("\n")[0]), RESULTS_CSV_HEADERS);
  assert.deepEqual(parseCsvRow(a.body.replace(/^\uFEFF/, "").split("\n")[0]), ANALYSIS_CSV_HEADERS);
  const line = r.body.replace(/^\uFEFF/, "").split("\n")[1];
  const cols = parseCsvRow(line);
  assert.equal(cols[1], "complet");
  assert.equal(cols[2], "Aucun");
});

await test("04 — CSV sélection : libellés FR cohérents Excel", () => {
  const scope = describeExportScope({ type: "QUIZ", status: "ACTIVE" });
  const ds = fixture({
    scope: {
      scope: "selection",
      scopeLabel: "Sélection actuelle",
      filtersSummary: scope.filtersSummary,
      hasActiveFilters: true,
    },
  });
  const r = buildResultsCsv(ds);
  assert.match(r.body, /Sélection actuelle|selection/);
  assert.match(r.body, /Type de question : Quiz/);
  assert.match(r.body, /État : Ouverte/);
});

await test("05 — dates Europe/Paris (cause décalage UTC)", () => {
  assert.equal(EXPORT_DISPLAY_TZ, "Europe/Paris");
  const fr = formatExportDateTimeFr("2026-03-01T18:00:00.000Z");
  // CET = UTC+1 en mars avant DST
  assert.equal(fr, "01/03/2026 19:00");
  assert.doesNotMatch(fr, /T18:00:00/);
});

await test("06 — Excel : autofilter plage complète + libellés FR + indicateurs", async () => {
  const ds = fixture();
  const xlsx = await buildExcelWorkbook(ds);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx.buffer);

  const part = wb.getWorksheet("Participation");
  assert.ok(part.autoFilter);
  // ExcelJS relit souvent autoFilter comme "A12:G15" (plage complète)
  const afRef =
    typeof part.autoFilter === "string"
      ? part.autoFilter
      : part.autoFilter?.from
        ? null
        : String(part.autoFilter || "");
  if (afRef) {
    const m = /:([A-Z]+)(\d+)$/.exec(afRef);
    assert.ok(m, `autofilter ref invalide: ${afRef}`);
    assert.ok(Number(m[2]) > 1, `autofilter toRow=${m[2]} ref=${afRef}`);
  } else {
    const toRow = part.autoFilter?.to?.row ?? 0;
    assert.ok(toRow > 1, `autofilter toRow=${toRow}`);
  }

  let foundComplete = false;
  let foundTypeFr = false;
  part.eachRow((row) => {
    const a = String(row.getCell(1).value || "");
    const c = String(row.getCell(3).value || "");
    if (a.includes("Participation complète")) foundComplete = true;
    if (c.includes("Choix unique") || c.includes("Quiz") || c.includes("Choix multiples")) {
      foundTypeFr = true;
    }
  });
  assert.ok(foundComplete, "indicateur participation complète manquant");
  assert.ok(foundTypeFr, "types FR manquants");

  const quiz = wb.getWorksheet("Quiz");
  assert.equal(quiz.getCell(1, 5).value, "Incorrectes");
  assert.ok(typeof quiz.getCell(2, 5).value === "number");

  const multi = wb.getWorksheet("Choix multiples");
  assert.equal(multi.getCell(1, 9).value, "% sélections");

  const trends = wb.getWorksheet("Tendances");
  assert.match(String(trends.getCell(1, 6).value), /Votes dominante/);

  const synth = wb.getWorksheet("Synthèse");
  assert.equal(synth.getCell("B11").value, "Événement complet");
  assert.equal(synth.getCell("B12").value, "Aucun");
  assert.equal(synth.getCell("B7").value, "01/03/2026 19:00");
});

await test("07 — axes graphiques % 0–100 (ratio 0–1)", () => {
  const xml = buildChartXml({
    title: "Taux",
    type: "col",
    categoriesSheet: "Participation",
    categoriesRange: "$A$2:$A$3",
    series: [{ name: "Taux", valuesSheet: "Participation", valuesRange: "$G$2:$G$3" }],
    valueAxis: { min: 0, max: 1, numFmt: "0%" },
  });
  assert.match(xml, /<c:min val="0"\/>/);
  assert.match(xml, /<c:max val="1"\/>/);
  assert.match(xml, /formatCode="0%"/);
});

await test("08 — chrono point unique + charts natifs", async () => {
  const ds = fixture({
    chronology: buildChronologyRows(
      [{ bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 3 }],
      1,
    ),
  });
  assert.equal(ds.chronology.rows.length, 1);
  const xlsx = await buildExcelWorkbook(ds);
  const parts = await listNativeCharts(xlsx.buffer);
  assert.ok(parts.length >= 1);
  assert.equal(xlsx.chartsStatus, "FAIT");
});

await test("09 — non-régression schémas CSV Lot 2B", () => {
  assert.deepEqual(RESULTS_CSV_HEADERS, [
    "event_title",
    "scope",
    "filters_summary",
    "question_order",
    "question",
    "question_type",
    "question_status",
    "respondents",
    "total_selections",
    "option_order",
    "option",
    "selections",
    "pct_respondents",
    "pct_selections",
    "is_correct",
  ]);
  assert.ok(ANALYSIS_CSV_HEADERS.includes("generated_at"));
  assert.ok(ANALYSIS_CSV_HEADERS.includes("filters_summary"));
});

await test("10 — Prisma inchangé + pas PDF", () => {
  const schema = readFileSync(join(repo, "backend/prisma/schema.prisma"), "utf8");
  assert.match(schema, /model Event \{/);
  const excel = readFileSync(
    join(backendRoot, "lib/eventAnalyticsExportExcel.js"),
    "utf8",
  );
  assert.doesNotMatch(excel, /\.pdf|jspdf|pdfkit/i);
});

if (failed) {
  console.error(`\n${failed} échec(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2B bis OK");
