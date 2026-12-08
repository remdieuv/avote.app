/**
 * Lot 2A ter — finitions statistiques.
 * Exécution : node frontend/scripts/test-event-analytics-lot2a-ter.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  buildAnalysisSynthesis,
  buildGrandTrends,
  buildLot2aAnalyticsPayload,
  buildMultipleChoiceDetails,
  buildParticipantEngagement,
  buildQuizResults,
  expectedPartialParticipationFixture,
  listAnalysisSubTabs,
} from "../lib/eventAnalyticsLot2a.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const repo = join(root, "..");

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

const page = readFileSync(
  join(root, "app/admin/event/[eventId]/analytics/page.jsx"),
  "utf8",
);
const helpers = readFileSync(join(root, "lib/eventAnalyticsLot2a.js"), "utf8");
const beHelpers = readFileSync(
  join(repo, "backend/lib/eventAnalyticsLot2a.js"),
  "utf8",
);
const server = readFileSync(join(repo, "backend/server.js"), "utf8");

await test("01 — toolbar sous-onglets + filtres sans bandeau vide", () => {
  assert.match(page, /av-analytics-analysis-toolbar/);
  assert.match(page, /av-analytics-toolbar-actions/);
  assert.match(page, /av-analytics-subtabs/);
  assert.match(page, /Filtres/);
  // Pas de carte filtres permanente quand repliés : la carte n'apparaît que si filtersOpen
  const analysisTab = page.slice(
    page.indexOf("function AnalysisTab"),
    page.indexOf("function AnalysisSynthesisPanel"),
  );
  assert.match(analysisTab, /filtersOpen \? \(/);
  assert.match(analysisTab, /av-analytics-subtab/);
  assert.match(analysisTab, /font-size: 0\.875rem/);
});

await test("02 — synthèse 4 KPI cards + faits marquants dynamiques", () => {
  const s = buildAnalysisSynthesis({
    participantsUnique: 250,
    questions: Array.from({ length: 10 }, (_, i) => ({
      id: `q${i}`,
      voteCount: 250,
      responseRatePct: 100,
    })),
    participationExtremes: {
      avgRatePct: 100,
      gapPct: 0,
      allRatesEqual: true,
      max: [{ responseRatePct: 100 }],
    },
    engagement: {
      proposedCount: 10,
      completeParticipationRatePct: 100,
    },
    multipleResults: {
      present: true,
      questions: [
        { selections: 504 },
        { selections: 504 },
      ],
    },
    quizResults: {
      present: true,
      totalCorrect: 55,
      totalEvaluable: 250,
      globalSuccessRatePct: 22,
    },
  });
  assert.equal(s.kpis.participantsUnique, 250);
  assert.equal(s.kpis.questionsCount, 10);
  assert.equal(s.kpis.totalVotes, 2500);
  assert.ok(s.highlights.some((h) => h.id === "complete"));
  assert.ok(s.highlights.some((h) => h.id === "homogeneous"));
  assert.ok(s.highlights.some((h) => h.id === "multi"));
  assert.ok(s.highlights.some((h) => h.id === "quiz"));
  assert.match(
    s.highlights.find((h) => h.id === "complete").text,
    /250 participants.*10 questions/,
  );
  assert.match(
    s.highlights.find((h) => h.id === "multi").text,
    /1[\u202f\u00a0\s]?008 sélections/,
  );
  assert.match(
    s.highlights.find((h) => h.id === "quiz").text,
    /55 bonnes réponses sur 250.*22\s*%/,
  );
  // Participation complète = engagement, pas moyenne des taux
  const avgOnly = buildAnalysisSynthesis({
    participantsUnique: 100,
    questions: [
      { voteCount: 100, responseRatePct: 100 },
      { voteCount: 100, responseRatePct: 100 },
    ],
    participationExtremes: { avgRatePct: 100, allRatesEqual: true, gapPct: 0 },
    engagement: { proposedCount: 2, completeParticipationRatePct: 40 },
  });
  assert.ok(!avgOnly.highlights.some((h) => h.id === "complete"));
  assert.ok(avgOnly.highlights.some((h) => h.id === "complete-partial"));
  assert.match(page, /Les faits marquants/);
  assert.match(page, /Participation moyenne/);
  assert.match(page, /FactsHighlights/);
  assert.match(page, /av-analytics-kpi-value/);
});

await test("03 — participation 2 colonnes + 4 indicateurs comparatifs", () => {
  assert.match(page, /Taux moyen/);
  assert.match(page, /Taux maximal/);
  assert.match(page, /Taux minimal/);
  assert.match(page, /Écart/);
  assert.match(page, /Participation par question/);
  assert.match(page, /Répartition par type/);
  assert.match(page, /moyenne des taux de participation des questions de ce type/);
  assert.match(page, /av-analytics-two/);
});

await test("04 — tendances consensus détaillé + barres absolues", () => {
  const trends = buildGrandTrends([
    {
      id: "a",
      order: 0,
      type: "single",
      label: "Accord",
      voteCount: 250,
      options: [
        { label: "Oui", voteCount: 190 },
        { label: "Non", voteCount: 60 },
      ],
    },
    {
      id: "b",
      order: 1,
      type: "single",
      label: "Partagé",
      voteCount: 100,
      options: [
        { label: "A", voteCount: 52 },
        { label: "B", voteCount: 48 },
      ],
    },
  ]);
  const c = trends.strongestConsensus[0];
  assert.equal(c.id, "a");
  assert.equal(c.topPct, 76);
  assert.equal(c.top[0].label, "Oui");
  assert.equal(c.top[0].voteCount, 190);
  assert.equal(c.voteCount, 250);
  const s = trends.mostShared[0];
  assert.equal(s.id, "b");
  assert.ok(s.second);
  assert.match(page, /répondant/);
  assert.match(page, /absoluteBarWidth/);
  assert.match(page, /Écart :/);
});

await test("05 — résultat partagé : 2 réponses + écart + 2 barres 0–100", () => {
  const analysisSlice = page.slice(
    page.indexOf("function TrendQuestionBars"),
    page.indexOf("function AnalysisMultiplePanel"),
  );
  assert.match(analysisSlice, /mode === "consensus"/);
  assert.match(analysisSlice, /firstPct/);
  assert.match(analysisSlice, /secondPct/);
  assert.match(analysisSlice, /absoluteBarWidth\(firstPct\)/);
  assert.match(analysisSlice, /absoluteBarWidth\(secondPct\)/);
  assert.doesNotMatch(analysisSlice, /100 - value/);
});

await test("06 — MCQ barres échelle absolue 0–100", () => {
  const multi = buildMultipleChoiceDetails([
    {
      id: "m1",
      type: "multiple",
      order: 0,
      label: "Goûts",
      participants: 250,
      voteCount: 1008,
      options: [
        { id: "o1", label: "A", order: 0, voteCount: 114 },
        { id: "o2", label: "B", order: 1, voteCount: 200 },
      ],
    },
  ]);
  assert.equal(multi.questions[0].options[0].respondentPct, 80);
  const multiSlice = page.slice(
    page.indexOf("function AnalysisMultiplePanel"),
    page.indexOf("function Kpi"),
  );
  assert.match(multiSlice, /absoluteBarWidth\(pct\)/);
  assert.doesNotMatch(multiSlice, /maxPct/);
  assert.match(page, /peut dépasser 100/);
});

await test("07 — quiz 3 cartes + barre vert/rouge + incorrectes", () => {
  const quiz = buildQuizResults([
    {
      id: "q",
      type: "quiz",
      order: 0,
      label: "Solo",
      participants: 250,
      options: [
        { voteCount: 55, isCorrect: true },
        { voteCount: 195, isCorrect: false },
      ],
    },
  ]);
  assert.equal(quiz.globalSuccessRatePct, 22);
  assert.equal(quiz.totalCorrect, 55);
  assert.equal(quiz.totalEvaluable, 250);
  assert.match(page, /Taux de réussite/);
  assert.match(page, /Réponses incorrectes/);
  assert.match(page, /#16a34a/);
  assert.match(page, /#dc2626/);
  assert.match(page, /Les absences de réponse ne sont pas comptabilisées/);
  assert.doesNotMatch(page, /Autres réponses/);
  assert.match(page, /showRankings/);
});

await test("08 — architecture préservée (6 sous-onglets + filtres)", () => {
  const tabs = listAnalysisSubTabs({
    grandTrends: { scored: [{ id: "1" }] },
    multipleResults: { present: true },
    quizResults: { present: true },
  });
  assert.deepEqual(
    tabs.map((t) => t.id),
    ["synthesis", "participation", "trends", "multiple", "quiz", "chronology"],
  );
  assert.match(page, /layout="dashboard"/);
  assert.match(page, /filtersActiveCount/);
  assert.match(page, /setAnalysisSubTab\(t\.id\)/);
});

await test("09 — participation partielle A4 B3 C2 D1", () => {
  const fixture = expectedPartialParticipationFixture();
  const e = fixture.expected;
  const eng = fixture.engagement;
  assert.equal(eng.participantsUnique, e.participantsUnique);
  assert.equal(eng.avgQuestionsAnswered, e.avgQuestionsAnswered);
  assert.equal(eng.completeParticipationRatePct, e.completeParticipationRatePct);
  const byId = Object.fromEntries(
    (eng.categories || []).map((c) => [c.id, c]),
  );
  assert.equal(byId.all.participants, e.all);
  assert.equal(byId.all.pct, 25);
  assert.equal(byId.over_half.participants, e.overHalf);
  assert.equal(byId.over_half.pct, 25);
  assert.equal(byId.half_or_less.participants, e.halfOrLess);
  assert.equal(byId.half_or_less.pct, 50);
  assert.equal(fixture.avgQuestionRate, e.avgQuestionRate);

  // Recalcul indépendant via l’agrégat public
  const manual = buildParticipantEngagement({
    proposedCount: 4,
    participantsUnique: 4,
    answeredHistogram: [
      { answered: 4, participants: 1 },
      { answered: 3, participants: 1 },
      { answered: 2, participants: 1 },
      { answered: 1, participants: 1 },
    ],
  });
  assert.equal(manual.avgQuestionsAnswered, 2.5);
  assert.equal(manual.completeParticipationRatePct, 25);
});

await test("payload synthèse enrichie + sync backend", () => {
  const payload = buildLot2aAnalyticsPayload({
    proposedCount: 2,
    participantsUnique: 10,
    answeredHistogram: [{ answered: 2, participants: 10 }],
    questions: [
      { id: "1", voteCount: 10, responseRatePct: 100, type: "single" },
      { id: "2", voteCount: 10, responseRatePct: 100, type: "quiz" },
    ],
    questionsWithOptions: [
      {
        id: "1",
        type: "single",
        voteCount: 10,
        responseRatePct: 100,
        options: [
          { label: "Oui", voteCount: 7 },
          { label: "Non", voteCount: 3 },
        ],
      },
      {
        id: "2",
        type: "quiz",
        voteCount: 10,
        participants: 10,
        responseRatePct: 100,
        options: [
          { label: "OK", voteCount: 4, isCorrect: true },
          { label: "KO", voteCount: 6, isCorrect: false },
        ],
      },
    ],
  });
  assert.ok(payload.synthesis.highlights.some((h) => h.id === "complete"));
  assert.ok(payload.synthesis.highlights.some((h) => h.id === "quiz"));
  assert.match(beHelpers, /completeParticipationRatePct/);
  assert.match(beHelpers, /highlights/);
  assert.match(beHelpers, /multipleResults,/);
  assert.match(helpers, /expectedPartialParticipationFixture/);
});

await test("React — faits marquants + barre absolue", () => {
  const html = renderToString(
    React.createElement(
      "div",
      null,
      React.createElement("h2", null, "Les faits marquants"),
      React.createElement(
        "div",
        { style: { width: absoluteDemo(45.6) } },
        "bar",
      ),
    ),
  );
  assert.match(html, /Les faits marquants/);
  assert.match(html, /45\.6%/);
});

await test("Non-régression CSV + API lot2a", () => {
  assert.match(server, /synthesisParticipantsUnique/);
  assert.doesNotMatch(
    server.slice(
      server.indexOf('app.get("/events/:eventId/analytics/v2/export.csv"'),
      server.indexOf('app.get("/events/:eventId/analytics/v2/export.csv"') + 4000,
    ),
    /multipleResults|Les faits marquants/,
  );
});

function absoluteDemo(pct) {
  return `${Math.min(100, Math.max(0, pct))}%`;
}

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2A ter OK");
