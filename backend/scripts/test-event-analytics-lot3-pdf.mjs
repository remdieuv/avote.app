/**
 * Lot 3 — Rapport PDF professionnel.
 * Exécution : node backend/scripts/test-event-analytics-lot3-pdf.mjs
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
  buildExportFilename,
  describeExportScope,
  pctRespondents,
  pctSelections,
  formatExportDateTimeFr,
  EXPORT_DISPLAY_TZ,
} = require("../lib/eventAnalyticsExportShared.js");
const { buildPdfReport, loadCoverImageBuffer } = require("../lib/eventAnalyticsExportPdf.js");
const {
  buildLot2aAnalyticsPayload,
} = require("../lib/eventAnalyticsLot2a.js");
const { buildChronologyRows } = require("../lib/eventAnalyticsExportShared.js");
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

function fixtureQuestions() {
  return [
    {
      id: "q1",
      order: 0,
      label: "Couleur préférée — café & été ?",
      type: "single",
      status: "CLOSED",
      participants: 10,
      voteCount: 10,
      responseRatePct: 100,
      options: [
        {
          id: "o1",
          label: "Bleu élégant",
          order: 0,
          voteCount: 6,
          selections: 6,
          pctRespondents: pctRespondents(6, 10),
          pctSelections: pctSelections(6, 10),
          isCorrect: false,
        },
        {
          id: "o2",
          label: "Vert",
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
      label: "Services utiles (multi)",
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
    {
      id: "q4",
      order: 3,
      label: "Formulaire contact",
      type: "lead",
      status: "CLOSED",
      participants: 2,
      voteCount: 2,
      responseRatePct: 20,
      aggregateOnly: true,
      options: [],
    },
    {
      id: "q5",
      order: 4,
      label: "Sans aucune réponse",
      type: "single",
      status: "CLOSED",
      participants: 0,
      voteCount: 0,
      responseRatePct: 0,
      options: [
        { id: "o7", label: "A", order: 0, voteCount: 0, selections: 0, pctRespondents: 0, pctSelections: 0 },
        { id: "o8", label: "B", order: 1, voteCount: 0, selections: 0, pctRespondents: 0, pctSelections: 0 },
      ],
    },
  ];
}

function fixtureDataset(overrides = {}) {
  const questions = fixtureQuestions();
  const optionCountsByPoll = new Map([
    ["q1", new Map([["o1", 6], ["o2", 4]])],
    ["q2", new Map([["o3", 5], ["o4", 3]])],
    ["q3", new Map([["o5", 5], ["o6", 4]])],
    ["q4", new Map()],
    ["q5", new Map([["o7", 0], ["o8", 0]])],
  ]);
  const polls = questions.map((q) => ({
    id: q.id,
    status: q.status,
    type:
      q.type === "multiple"
        ? "MULTIPLE_CHOICE"
        : q.type === "quiz"
          ? "QUIZ"
          : q.type === "lead"
            ? "SINGLE_CHOICE"
            : "SINGLE_CHOICE",
    options: q.options,
    leadEnabled: q.type === "lead",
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
  const series = [
    { bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 5 },
    { bucketStart: "2026-03-01T18:05:00.000Z", voteCount: 12 },
    { bucketStart: "2026-03-01T18:10:00.000Z", voteCount: 8 },
  ];
  return {
    event: {
      id: "e1",
      title: "Soirée Test — café & été",
      liveState: "FINISHED",
      organizerName: "Orga Démo",
      city: "Paris",
      venue: "Hall A",
      startsAt: "2026-03-01T18:00:00.000Z",
      slug: "soiree-test",
      landingCoverUrl: null,
      mediaProtectionEnabled: false,
    },
    scope: {
      scope: "complet",
      scopeLabel: "Événement complet",
      filtersSummary: "Aucun",
      hasActiveFilters: false,
    },
    filters: { underThresholdPct: 30, topThresholdPct: 60 },
    generatedAt: new Date("2026-03-09T12:00:00Z"),
    timeline: { bucketMinutes: 5, series },
    chronology: buildChronologyRows(series, 5),
    segments: [
      { type: "single", questions: 2, voteCount: 10, avgResponseRatePct: 50 },
      { type: "quiz", questions: 1, voteCount: 8, avgResponseRatePct: 80 },
      { type: "multiple", questions: 1, voteCount: 9, avgResponseRatePct: 50 },
    ],
    lot2a,
    questionsDetailed: questions,
    participantsUnique: 10,
    emptySelection: false,
    ...overrides,
  };
}

function largeDataset(nQuestions, participants = 1000) {
  const questions = [];
  const optionCountsByPoll = new Map();
  for (let i = 0; i < nQuestions; i += 1) {
    const id = `q${i}`;
    const longLabel =
      `Question ${i + 1} — intitulé volontairement long pour tester la pagination et les retours à la ligne sur A4 : ` +
      "Lorem ipsum dolor sit amet, consectetur adipiscing elit. ".repeat(2);
    const opts = [];
    const optMap = new Map();
    const optCount = i % 7 === 0 ? 12 : 4;
    let total = 0;
    for (let o = 0; o < optCount; o += 1) {
      const oid = `${id}-o${o}`;
      const sel = Math.max(1, Math.floor(participants / (optCount + 1)) - o);
      total += sel;
      opts.push({
        id: oid,
        label: `Option ${o + 1} — ${"détail ".repeat(o % 3 === 0 ? 8 : 1)}`,
        order: o,
        voteCount: sel,
        selections: sel,
        pctRespondents: pctRespondents(sel, participants),
        pctSelections: 0,
        isCorrect: o === 0 && i % 5 === 0,
      });
      optMap.set(oid, sel);
    }
    for (const o of opts) {
      o.pctSelections = pctSelections(o.selections, total);
    }
    optionCountsByPoll.set(id, optMap);
    questions.push({
      id,
      order: i,
      label: longLabel,
      type: i % 5 === 0 ? "quiz" : i % 3 === 0 ? "multiple" : "single",
      status: "CLOSED",
      participants,
      voteCount: total,
      responseRatePct: Math.min(100, 40 + (i % 50)),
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
    participantsUnique: participants,
    synthesisParticipantsUnique: participants,
    answeredHistogram: [{ answered: Math.min(nQuestions, 5), participants }],
    optionCountsByPoll,
    emptySelection: false,
  });
  const series = Array.from({ length: 24 }, (_, i) => ({
    bucketStart: new Date(Date.UTC(2026, 2, 1, 18, i * 5)).toISOString(),
    voteCount: 20 + ((i * 17) % 80),
  }));
  return {
    event: {
      id: "big",
      title: "Charge 1000 participants",
      liveState: "FINISHED",
      organizerName: "Load",
      city: "Lyon",
      venue: null,
      startsAt: "2026-03-01T17:00:00.000Z",
      slug: "charge-1000",
      landingCoverUrl: null,
    },
    scope: {
      scope: "complet",
      scopeLabel: "Événement complet",
      filtersSummary: "Aucun",
      hasActiveFilters: false,
    },
    generatedAt: new Date("2026-03-09T12:00:00Z"),
    timeline: { bucketMinutes: 5, series },
    chronology: buildChronologyRows(series, 5),
    segments: [],
    lot2a,
    questionsDetailed: questions,
    participantsUnique: participants,
    emptySelection: false,
  };
}

await test("01 — filename pdf + TZ Europe/Paris", () => {
  assert.equal(EXPORT_DISPLAY_TZ, "Europe/Paris");
  const name = buildExportFilename({
    eventTitle: "Café été",
    kind: "pdf",
    generatedAt: new Date("2026-03-09T12:00:00Z"),
  });
  assert.equal(name, "avote-cafe-ete-20260309-rapport.pdf");
  const fr = formatExportDateTimeFr("2026-03-01T18:00:00.000Z");
  assert.match(fr, /01\/03\/2026/);
  assert.match(fr, /19:00/);
});

await test("02 — PDF valide + texte sélectionnable + accents", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  assert.equal(pdf.buffer.slice(0, 5).toString(), "%PDF-");
  assert.ok(pdf.pages >= 5);
  assert.match(pdf.filename, /-rapport\.pdf$/);
  const parsed = await pdfParse(pdf.buffer);
  assert.ok(parsed.text.includes("Rapport événementiel"));
  assert.ok(parsed.text.includes("café") || parsed.text.includes("été"));
  assert.ok(parsed.text.includes("avote.app"));
  assert.ok(parsed.text.includes("2. Synthèse"));
  assert.ok(parsed.text.includes("3. Participation"));
  assert.ok(parsed.text.includes("4. Résultats"));
  assert.ok(parsed.text.includes("6. Méthodologie"));
  assert.ok(parsed.text.includes("Participation moyenne"));
  assert.ok(parsed.text.includes("Europe/Paris") || parsed.text.includes("Fuseau"));
});

await test("03 — périmètre Complet vs Sélection + libellés FR", async () => {
  const complet = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const t1 = (await pdfParse(complet.buffer)).text;
  assert.ok(t1.includes("Événement complet"));
  assert.ok(t1.includes("Aucun"));

  const filtered = fixtureDataset({
    scope: {
      scope: "selection",
      scopeLabel: "Sélection actuelle",
      filtersSummary: "Type de question : Quiz",
      hasActiveFilters: true,
    },
  });
  const sel = await buildPdfReport(filtered, { skipCoverFetch: true });
  const t2 = (await pdfParse(sel.buffer)).text;
  assert.ok(t2.includes("Sélection actuelle"));
  assert.ok(t2.includes("Quiz"));

  const scopeIdle = describeExportScope({
    underThresholdPct: 30,
    topThresholdPct: 60,
  });
  assert.equal(scopeIdle.scope, "complet");
  assert.equal(scopeIdle.filtersSummary, "Aucun");
});

await test("04 — multi % >100 note + quiz absences ≠ erreurs", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.ok(text.includes("peut dépasser 100"));
  assert.ok(text.includes("absences") || text.includes("non-réponses"));
  assert.ok(text.includes("Bonne(s) réponse(s)") || text.includes("Paris"));
});

await test("05 — sans vote + formulaire sans PII + image absente", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.ok(text.includes("Aucune réponse"));
  assert.ok(text.includes("aucune donnée personnelle") || text.includes("agrégats"));
  assert.equal(pdf.hasCoverImage, false);
  // Pas d’e-mail / téléphone fabriqués
  assert.doesNotMatch(text, /@gmail\.com|06\s?\d{8}/i);
});

await test("06 — analyse approfondie présente ; page absente si vide", async () => {
  const withCond = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const t1 = (await pdfParse(withCond.buffer)).text;
  assert.ok(t1.includes("5. Analyse approfondie") || t1.includes("Tendances"));
  assert.equal(withCond.chromeAddedPages, 0);

  const emptyLot2a = buildLot2aAnalyticsPayload({ emptySelection: true });
  const noCond = await buildPdfReport(
    fixtureDataset({
      lot2a: emptyLot2a,
      questionsDetailed: [],
      chronology: { rows: [], peaks: [] },
      segments: [],
    }),
    { skipCoverFetch: true },
  );
  const t2 = (await pdfParse(noCond.buffer)).text;
  assert.equal(t2.includes("5. Analyse approfondie"), false);
  assert.equal(t2.includes("Analyse conditionnelle"), false);
});

await test("07 — chronologie point unique sans fabrication", async () => {
  const series = [{ bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 42 }];
  const ds = fixtureDataset({
    timeline: { bucketMinutes: 1, series },
    chronology: buildChronologyRows(series, 1),
  });
  const pdf = await buildPdfReport(ds, { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.ok(text.includes("1 point") || text.includes("42"));
  assert.ok(text.includes("Granularité"));
});

await test("08 — pagination N questions longues sans crash", async () => {
  const longQ = Array.from({ length: 25 }, (_, i) => ({
    id: `lq${i}`,
    order: i,
    label: `Q${i + 1} ${"intitulé très long avec accents éàù ".repeat(6)}`,
    type: "single",
    status: "CLOSED",
    participants: 10,
    voteCount: 10,
    responseRatePct: 50,
    options: Array.from({ length: 8 }, (_, o) => ({
      id: `lq${i}-o${o}`,
      label: `Opt ${o + 1} ${"libellé ".repeat(4)}`,
      order: o,
      voteCount: 1,
      selections: 1,
      pctRespondents: 10,
      pctSelections: 12.5,
      isCorrect: false,
    })),
  }));
  const ds = fixtureDataset({
    questionsDetailed: longQ,
    lot2a: buildLot2aAnalyticsPayload({ emptySelection: true }),
  });
  const t0 = performance.now();
  const pdf = await buildPdfReport(ds, { skipCoverFetch: true });
  const ms = performance.now() - t0;
  assert.ok(pdf.pages >= 8, `pages=${pdf.pages}`);
  assert.ok(ms < 8000, `trop lent: ${ms}ms`);
  assert.equal(pdf.buffer.slice(0, 5).toString(), "%PDF-");
});

await test("09 — cover fetch échec ≠ échec PDF", async () => {
  const ds = fixtureDataset({
    event: {
      ...fixtureDataset().event,
      landingCoverUrl: "https://invalid.example.invalid/nope.jpg",
    },
  });
  const pdf = await buildPdfReport(ds, {
    absolutize: (u) => u,
  });
  assert.equal(pdf.buffer.slice(0, 5).toString(), "%PDF-");
  assert.equal(pdf.hasCoverImage, false);

  const buf = await loadCoverImageBuffer(
    { landingCoverUrl: null },
    (u) => u,
  );
  assert.equal(buf, null);
});

await test("10 — cohérence exports filename + pas de démo hardcodée", async () => {
  const src = readFileSync(
    join(backendRoot, "lib/eventAnalyticsExportPdf.js"),
    "utf8",
  );
  assert.doesNotMatch(src, /Ma ville de demain/i);
  assert.match(src, /PDFKit|pdfkit/i);
  assert.match(src, /DejaVuSans/);
  const server = readFileSync(join(backendRoot, "server.js"), "utf8");
  assert.match(server, /analytics\/export\.pdf/);
  assert.match(server, /buildPdfReport/);
  assert.match(server, /Export disponible uniquement en mode réel/);
});

await test("11 — fixture ~1000 participants : temps / pages / taille", async () => {
  const ds = largeDataset(40, 1000);
  const t0 = performance.now();
  const pdf = await buildPdfReport(ds, { skipCoverFetch: true });
  const ms = performance.now() - t0;
  const kb = Math.round(pdf.bytes / 1024);
  console.log(
    `   fixture1000 → ${ms.toFixed(0)} ms · ${pdf.pages} pages · ${kb} Ko · chrome+${pdf.chromeAddedPages}`,
  );
  assert.equal(pdf.chromeAddedPages, 0);
  assert.equal(pdf.pages, pdf.pagesAfterChrome);
  assert.ok(pdf.pages >= 10 && pdf.pages < 200, `pages=${pdf.pages}`);
  assert.ok(pdf.bytes > 50_000 && pdf.bytes < 8_000_000, `bytes=${pdf.bytes}`);
  assert.ok(ms < 15000, `trop lent: ${ms}ms`);
  const outDir = join(tmpdir(), `avote-lot3-pdf-${Date.now()}`);
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, pdf.filename);
  writeFileSync(outPath, pdf.buffer);
  assert.ok(readFileSync(outPath).length === pdf.bytes);
  rmSync(outDir, { recursive: true, force: true });
});

await test("12 — non-régression menu FE 4 formats + route", () => {
  const page = readFileSync(
    join(repo, "frontend/app/admin/event/[eventId]/analytics/page.jsx"),
    "utf8",
  );
  assert.match(page, /Rapport Excel \(\.xlsx\)/);
  assert.match(page, /Résultats détaillés \(\.csv\)/);
  assert.match(page, /Statistiques et analyse \(\.csv\)/);
  assert.match(page, /Rapport événementiel \(\.pdf\)/);
  assert.match(page, /downloadExport\("pdf"/);
  assert.match(page, /exportBusy/);
  assert.match(page, /analysisFiltersActive > 0/);
});

if (failed) {
  console.error(`\n${failed} échec(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 3 PDF OK");
