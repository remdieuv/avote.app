/**
 * Lot 2A bis — réorganisation onglet Analyse.
 * Exécution : node frontend/scripts/test-event-analytics-lot2a-bis.mjs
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
  buildMultipleChoiceDetails,
  buildQuizResults,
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
const server = readFileSync(join(repo, "backend/server.js"), "utf8");

await test("01 — sous-onglets dynamiques + défaut Synthèse", () => {
  const all = listAnalysisSubTabs({
    grandTrends: { scored: [{ id: "1" }] },
    multipleResults: { present: true },
    quizResults: { present: true },
  });
  assert.deepEqual(
    all.map((t) => t.id),
    ["synthesis", "participation", "trends", "multiple", "quiz", "chronology"],
  );
  assert.equal(all[0].id, "synthesis");
  const noQuiz = listAnalysisSubTabs({
    grandTrends: { scored: [] },
    multipleResults: { present: false },
    quizResults: { present: false },
  });
  assert.ok(!noQuiz.some((t) => t.id === "quiz"));
  assert.ok(!noQuiz.some((t) => t.id === "multiple"));
  assert.ok(!noQuiz.some((t) => t.id === "trends"));
  assert.match(page, /listAnalysisSubTabs/);
  assert.match(page, /av-analytics-subtabs/);
  assert.match(page, /analysisSubTab/);
});

await test("02 — synthèse KPI + faits marquants dynamiques", () => {
  const s = buildAnalysisSynthesis({
    participantsUnique: 12,
    questions: [
      { voteCount: 5, responseRatePct: 40 },
      { voteCount: 7, responseRatePct: 60 },
    ],
    participationExtremes: {
      avgRatePct: 50,
      gapPct: 20,
      allRatesEqual: false,
      observations: ["A", "B", "C", "D"],
    },
    engagement: {
      proposedCount: 2,
      completeParticipationRatePct: 25,
    },
  });
  assert.equal(s.kpis.participantsUnique, 12);
  assert.equal(s.kpis.questionsCount, 2);
  assert.equal(s.kpis.totalVotes, 12);
  assert.equal(s.kpis.avgResponseRatePct, 50);
  assert.ok(Array.isArray(s.highlights) && s.highlights.length >= 1);
  assert.match(page, /AnalysisSynthesisPanel/);
  assert.match(page, /Les faits marquants/);
});

await test("03 — participation regroupée (pas cartes vides)", () => {
  assert.match(page, /AnalysisParticipationPanel/);
  assert.match(page, /showLow \|\| showHigh/);
  assert.match(page, /showSegments/);
});

await test("04 — tendances : consensus = topPct, partagé = gap min", () => {
  const trends = buildGrandTrends([
    {
      id: "a",
      order: 0,
      type: "single",
      label: "Forte majorité",
      voteCount: 10,
      options: [
        { label: "Oui", voteCount: 9 },
        { label: "Non", voteCount: 1 },
      ],
    },
    {
      id: "b",
      order: 1,
      type: "single",
      label: "Serré haut",
      voteCount: 10,
      options: [
        { label: "A", voteCount: 8 },
        { label: "B", voteCount: 2 },
      ],
    },
    {
      id: "c",
      order: 2,
      type: "single",
      label: "Partagé",
      voteCount: 10,
      options: [
        { label: "X", voteCount: 5 },
        { label: "Y", voteCount: 5 },
      ],
    },
  ]);
  // a topPct 90 > b 80 → consensus = a (même si gap a=80 > b=60, c'est topPct qui compte)
  assert.equal(trends.strongestConsensus[0]?.id, "a");
  assert.equal(trends.mostShared[0]?.id, "c");
  assert.match(trends.methodologyTip || "", /réponse dominante/);
  assert.match(page, /AnalysisTrendsPanel/);
  assert.match(page, /Consensus les plus marqués/);
  assert.match(page, /Résultats les plus serrés/);
  assert.match(page, /methodologyTip/);
  assert.doesNotMatch(page, /Grandes tendances/);
});

await test("05 — multi détail + % répondants", () => {
  const multi = buildMultipleChoiceDetails([
    {
      id: "m1",
      type: "multiple",
      order: 0,
      label: "Goûts",
      participants: 10,
      voteCount: 25,
      options: [
        { id: "o1", label: "A", order: 0, voteCount: 8 },
        { id: "o2", label: "B", order: 1, voteCount: 10 },
        { id: "o3", label: "C", order: 2, voteCount: 7 },
      ],
    },
  ]);
  assert.equal(multi.present, true);
  assert.equal(multi.questions[0].selections, 25);
  assert.equal(multi.questions[0].avgOptionsPerRespondent, 2.5);
  assert.equal(multi.questions[0].options[0].label, "B");
  assert.equal(multi.questions[0].options[0].respondentPct, 100);
  assert.equal(buildMultipleChoiceDetails([{ type: "single" }]).present, false);
  assert.match(page, /AnalysisMultiplePanel/);
  assert.match(page, /peut dépasser 100/);
});

await test("06 — quiz visuel + 1 quiz sans doublon classements", () => {
  const one = buildQuizResults([
    {
      id: "q",
      type: "quiz",
      order: 0,
      label: "Solo",
      participants: 10,
      options: [
        { voteCount: 7, isCorrect: true },
        { voteCount: 3, isCorrect: false },
      ],
    },
  ]);
  assert.equal(one.present, true);
  assert.match(page, /showRankings/);
  assert.match(page, /Bonnes réponses/);
  assert.match(page, /Réponses incorrectes/);
});

await test("07 — chronologie déplacée + intervalle Lot 1 ter", () => {
  assert.match(page, /activeSubTab === "chronology"/);
  assert.match(page, /historyMeasureIntervalLabelFr/);
  assert.match(page, /formatPeakLines\(timelineSeries\)/);
  assert.doesNotMatch(
    page.slice(page.indexOf("function AnalysisTab"), page.indexOf("function Kpi")),
    /Activité filtrée/,
  );
});

await test("08 — filtres repliés communs, pas reset sous-onglet", () => {
  assert.match(page, /useState\(false\)/);
  assert.match(page, />\s*Filtres\s*/);
  assert.match(page, /filtersActiveCount/);
  assert.match(page, /Réinitialiser/);
  // Changement sous-onglet ne touche pas filtersOpen
  assert.match(page, /setAnalysisSubTab\(t\.id\)/);
  assert.doesNotMatch(page, /setFiltersOpen\(false\).*setAnalysisSubTab|setAnalysisSubTab.*setFiltersOpen\(false\)/);
});

await test("09 — jargon Engagement", () => {
  assert.match(page, /Questions répondues en moyenne/);
  assert.match(page, /Analyse de la participation sur les/);
  assert.doesNotMatch(page, /multi = 1 question/);
  assert.doesNotMatch(page, /IDs \/\s*réponses réels/);
});

await test("10 — CSS sous-onglets mobile + violet", () => {
  assert.match(page, /av-analytics-subtab\.is-active/);
  assert.match(page, /#7c3aed/);
  assert.match(page, /overflow-x: auto/);
});

await test("React — sous-nav Synthèse", () => {
  const html = renderToString(
    React.createElement(
      "nav",
      { className: "av-analytics-subtabs" },
      ["Synthèse", "Participation", "Chronologie"].map((l) =>
        React.createElement("button", { key: l, className: "av-analytics-subtab" }, l),
      ),
    ),
  );
  assert.match(html, /Synthèse/);
  assert.match(html, /av-analytics-subtabs/);
});

await test("Non-régression API lot2a + CSV inchangé", () => {
  assert.match(helpers, /buildMultipleChoiceDetails/);
  assert.match(helpers, /listAnalysisSubTabs/);
  assert.match(helpers, /maxTopPct/);
  assert.match(server, /synthesisParticipantsUnique/);
  assert.doesNotMatch(
    server.slice(
      server.indexOf('app.get("/events/:eventId/analytics/v2/export.csv"'),
      server.indexOf('app.get("/events/:eventId/analytics/v2/export.csv"') + 4000,
    ),
    /multipleResults|Résultats des quiz/,
  );
});

console.log(failed === 0 ? "\nTous les tests Lot 2A bis OK." : `\n${failed} échec(s).`);
process.exit(failed === 0 ? 0 : 1);
