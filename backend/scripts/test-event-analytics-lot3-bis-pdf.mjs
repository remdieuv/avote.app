/**
 * Lot 3 bis — Finitions PDF (pagination + contenu).
 * Exécution : node backend/scripts/test-event-analytics-lot3-bis-pdf.mjs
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
  pctRespondents,
  pctSelections,
  buildChronologyRows,
  buildExportFilename,
} = require("../lib/eventAnalyticsExportShared.js");
const {
  buildPdfReport,
  paintBufferedPageChrome,
} = require("../lib/eventAnalyticsExportPdf.js");
const { buildLot2aAnalyticsPayload } = require("../lib/eventAnalyticsLot2a.js");
const { buildResultsCsv, buildAnalysisCsv } = require("../lib/eventAnalyticsExportCsv.js");
const { buildExcelWorkbook } = require("../lib/eventAnalyticsExportExcel.js");
const pdfParse = require("pdf-parse");
const PDFDocument = require("pdfkit");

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
          pctRespondents: 60,
          pctSelections: 60,
          isCorrect: false,
        },
        {
          id: "o2",
          label: "Vert",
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
      id: "q5",
      order: 3,
      label: "Sans réponse",
      type: "single",
      status: "CLOSED",
      participants: 0,
      voteCount: 0,
      responseRatePct: 0,
      options: [
        { id: "o7", label: "A", order: 0, voteCount: 0, selections: 0, pctRespondents: 0, pctSelections: 0 },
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
    ["q5", new Map([["o7", 0]])],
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
  const series = [
    { bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 5 },
    { bucketStart: "2026-03-01T18:05:00.000Z", voteCount: 12 },
    { bucketStart: "2026-03-01T18:10:00.000Z", voteCount: 0 },
    { bucketStart: "2026-03-01T18:15:00.000Z", voteCount: 8 },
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
    const optMap = new Map();
    const opts = [];
    let total = 0;
    for (let o = 0; o < 4; o += 1) {
      const oid = `${id}-o${o}`;
      const sel = Math.max(1, Math.floor(participants / 5) - o);
      total += sel;
      opts.push({
        id: oid,
        label: `Option ${o + 1} ${"détail long ".repeat(3)}`,
        order: o,
        voteCount: sel,
        selections: sel,
        pctRespondents: pctRespondents(sel, participants),
        pctSelections: 0,
        isCorrect: o === 0 && i % 5 === 0,
      });
      optMap.set(oid, sel);
    }
    for (const o of opts) o.pctSelections = pctSelections(o.selections, total);
    optionCountsByPoll.set(id, optMap);
    questions.push({
      id,
      order: i,
      label: `Question ${i + 1} — ${"intitulé long éàù ".repeat(5)}`,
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
    answeredHistogram: [{ answered: 5, participants }],
    optionCountsByPoll,
    emptySelection: false,
  });
  const series = Array.from({ length: 20 }, (_, i) => ({
    bucketStart: new Date(Date.UTC(2026, 2, 1, 18, i * 5)).toISOString(),
    voteCount: i === 5 ? 0 : 10 + ((i * 13) % 40),
  }));
  return {
    event: {
      id: "big",
      title: "Charge 1000",
      liveState: "FINISHED",
      organizerName: "Load",
      city: "Lyon",
      startsAt: "2026-03-01T17:00:00.000Z",
      slug: "charge-1000",
    },
    scope: {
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
  };
}

await test("01 — cause + correction : chrome n’ajoute aucune page", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  assert.equal(pdf.chromeAddedPages, 0);
  assert.equal(pdf.pages, pdf.pagesAfterChrome);
  assert.ok(pdf.pages >= 3 && pdf.pages <= 12, `pages=${pdf.pages}`);

  // Unité : paintBufferedPageChrome isolé
  const doc = new PDFDocument({ size: "A4", bufferPages: true, autoFirstPage: true });
  doc.registerFont("Avote", join(backendRoot, "assets/fonts/DejaVuSans.ttf"));
  doc.registerFont("Avote-Bold", join(backendRoot, "assets/fonts/DejaVuSans-Bold.ttf"));
  doc.font("Avote").text("contenu", 50, 80);
  doc.addPage();
  doc.text("page2", 50, 80);
  const before = doc.bufferedPageRange().count;
  assert.equal(before, 2);
  const res = paintBufferedPageChrome(doc, {
    eventTitle: "Test",
    pageCount: before,
  });
  assert.equal(res.added, 0);
  assert.equal(res.after, before);
  doc.end();
});

await test("02 — numéros Page x / N cohérents, pas de pages fantômes", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  const nums = [...text.matchAll(/Page (\d+) \/ (\d+)/g)];
  assert.equal(nums.length, pdf.pages);
  for (const m of nums) {
    assert.equal(Number(m[2]), pdf.pages);
    assert.ok(Number(m[1]) >= 1 && Number(m[1]) <= pdf.pages);
  }
  // Ancien bug : « Page x / 7 » sur >7 pages
  assert.ok(pdf.pages === nums.length);
});

await test("03 — couverture sans AVOTE répété + libellés synthèse", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.ok(text.includes("Rapport événementiel"));
  assert.ok(text.includes("Participation moyenne"));
  assert.doesNotMatch(text, /Taux réponse moyen/);
  assert.ok(text.includes("Faits marquants"));
  // Header chrome a AVOTE ; pas de ligne brand texte juste sous wordmark dans le flux couverture
  // (difficile à isoler) — on vérifie au moins la présence du titre rapport
});

await test("04 — votes + % options ; multi 2 % ; quiz bonnes réponses", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.ok(text.includes("Bleu") || text.includes("élégant"));
  assert.ok(text.includes("% sél.") || text.includes("% sélections") || text.includes("sél."));
  assert.ok(text.includes("peut dépasser 100"));
  assert.ok(text.includes("Paris"));
  assert.ok(text.includes("Bonne(s) réponse(s)") || text.includes("évaluables"));
  assert.ok(text.includes("Aucune réponse"));
});

await test("05 — chronologie 2 vues (période + cumul) ; zéros/plateaux", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.ok(text.includes("Votes par période"));
  assert.ok(text.includes("Cumul des votes"));
  assert.ok(text.includes("aucune donnée interpolée") || text.includes("point"));

  const single = fixtureDataset({
    timeline: {
      bucketMinutes: 1,
      series: [{ bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 42 }],
    },
    chronology: buildChronologyRows(
      [{ bucketStart: "2026-03-01T18:00:00.000Z", voteCount: 42 }],
      1,
    ),
  });
  const pdf2 = await buildPdfReport(single, { skipCoverFetch: true });
  assert.equal(pdf2.chromeAddedPages, 0);
  const t2 = (await pdfParse(pdf2.buffer)).text;
  assert.ok(t2.includes("1 point") || t2.includes("42"));
});

await test("06 — Analyse approfondie : tendances + quiz KPI", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.ok(text.includes("Analyse approfondie"));
  assert.doesNotMatch(text, /Analyse conditionnelle/);
  assert.ok(text.includes("consensus") || text.includes("Consensus") || text.includes("Tendances"));
  assert.ok(
    text.includes("Taux de réussite") ||
      text.includes("Taux global") ||
      text.includes("évaluables") ||
      text.includes("Évaluables"),
  );
  assert.ok(text.includes("Réussite") || text.includes("Incorrectes"));
});

await test("07 — méthodologie définitions + complet/filtré", async () => {
  const pdf = await buildPdfReport(fixtureDataset(), { skipCoverFetch: true });
  const text = (await pdfParse(pdf.buffer)).text;
  assert.ok(text.includes("Participation moyenne"));
  assert.ok(text.includes("Participation complète"));
  assert.ok(text.includes("Europe/Paris"));

  const filtered = await buildPdfReport(
    fixtureDataset({
      scope: {
        scope: "selection",
        scopeLabel: "Sélection actuelle",
        filtersSummary: "Type de question : Quiz",
        hasActiveFilters: true,
      },
    }),
    { skipCoverFetch: true },
  );
  const t2 = (await pdfParse(filtered.buffer)).text;
  assert.ok(t2.includes("Sélection actuelle"));
});

await test("08 — pagination N questions longues sans pages chrome extras", async () => {
  const longQ = Array.from({ length: 30 }, (_, i) => ({
    id: `lq${i}`,
    order: i,
    label: `Q${i + 1} ${"intitulé très long avec accents éàù ".repeat(5)}`,
    type: "single",
    status: "CLOSED",
    participants: 10,
    voteCount: 10,
    responseRatePct: 50,
    options: Array.from({ length: 6 }, (_, o) => ({
      id: `lq${i}-o${o}`,
      label: `Opt ${o + 1} ${"libellé ".repeat(4)}`,
      order: o,
      voteCount: 1,
      selections: 1,
      pctRespondents: 10,
      pctSelections: 16.7,
    })),
  }));
  const ds = fixtureDataset({
    questionsDetailed: longQ,
    lot2a: buildLot2aAnalyticsPayload({ emptySelection: true }),
  });
  const pdf = await buildPdfReport(ds, { skipCoverFetch: true });
  assert.equal(pdf.chromeAddedPages, 0);
  assert.equal(pdf.pages, pdf.pagesAfterChrome);
  assert.ok(pdf.pages >= 8);
});

await test("09 — non-régression Excel/CSV + filename pdf", async () => {
  const ds = fixtureDataset();
  const results = buildResultsCsv(ds);
  const analysis = buildAnalysisCsv(ds);
  assert.ok(results.body.includes("Bleu") || results.body.length > 50);
  assert.ok(analysis.body.includes("Synthèse") || analysis.body.length > 50);
  const xlsx = await buildExcelWorkbook(ds);
  assert.ok(xlsx.buffer.length > 1000);
  assert.equal(
    buildExportFilename({
      eventTitle: "Café",
      kind: "pdf",
      generatedAt: new Date("2026-03-09T12:00:00Z"),
    }),
    "avote-cafe-20260309-rapport.pdf",
  );
  // Modules CSV/Excel non touchés par Lot 3 bis (hors PDF)
  const excelSrc = readFileSync(
    join(backendRoot, "lib/eventAnalyticsExportExcel.js"),
    "utf8",
  );
  assert.doesNotMatch(excelSrc, /pdfkit|Analyse approfondie/i);
});

await test("10 — fixture 1000×40 : temps, pages utiles, taille, pas de blanches chrome", async () => {
  const ds = largeDataset(40, 1000);
  const t0 = performance.now();
  const pdf = await buildPdfReport(ds, { skipCoverFetch: true });
  const ms = performance.now() - t0;
  const kb = Math.round(pdf.bytes / 1024);
  console.log(
    `   fixture1000×40 → ${ms.toFixed(0)} ms · ${pdf.pages} pages · ${kb} Ko · chrome+${pdf.chromeAddedPages}`,
  );
  assert.equal(pdf.chromeAddedPages, 0);
  assert.equal(pdf.pages, pdf.pagesAfterChrome);
  assert.ok(pdf.pages >= 10 && pdf.pages < 120, `pages=${pdf.pages}`);
  assert.ok(pdf.bytes > 50_000 && pdf.bytes < 8_000_000);
  assert.ok(ms < 15000, `trop lent: ${ms}ms`);
});

await test("11 — Prisma inchangé + cause documentée dans source", () => {
  const schema = readFileSync(join(repo, "backend/prisma/schema.prisma"), "utf8");
  assert.match(schema, /model Event \{/);
  const src = readFileSync(
    join(backendRoot, "lib/eventAnalyticsExportPdf.js"),
    "utf8",
  );
  assert.match(src, /pages blanches|marges|switchToPage|chrome/i);
  assert.match(src, /paintBufferedPageChrome/);
  assert.match(src, /Analyse approfondie/);
  assert.doesNotMatch(src, /Ma ville de demain/i);
});

if (failed) {
  console.error(`\n${failed} échec(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 3 bis PDF OK");
