/**
 * Lot 1 ter — finalisation stats événementielles (7 corrections).
 * Exécution : node frontend/scripts/test-event-analytics-lot1-ter.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  buildEventSynthesis,
  escapeAnalyticsCsvField,
  joinAnalyticsCsvRow,
  parseAnalyticsCsvRow,
} from "../lib/eventAnalyticsDashboard.js";
import {
  expandHistoryPointsToTimeGrid,
  historyMeasureIntervalLabelFr,
  niceCeilDashboardCounts,
  normalizeHistoryGranularity,
} from "../lib/miniSiteHistoryGranularity.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const repo = join(root, "..");

function readFront(rel) {
  return readFileSync(join(root, rel), "utf8");
}

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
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

const page = readFront("app/admin/event/[eventId]/analytics/page.jsx");
const charts = readFront("components/minisite/MiniSiteResultsCharts.jsx");
const helpers = readFront("lib/eventAnalyticsDashboard.js");
const gran = readFront("lib/miniSiteHistoryGranularity.js");
const server = readFileSync(join(repo, "backend/server.js"), "utf8");
const miniSiteResults = readFileSync(
  join(repo, "backend/lib/miniSiteResults.js"),
  "utf8",
);

await test("01 — largeur dashboard = chartWidthPx (pas viewBox fixe 720)", () => {
  assert.match(charts, /Math\.round\(chartWidthPx\)/);
  assert.match(
    charts,
    /const w = isDashboard\s*\n\s*\? Math\.max\(narrow \? 280 : 320, Math\.round\(chartWidthPx\)/,
  );
  // Mini-site default inchangé (viewBox fixe hors dashboard)
  assert.match(charts, /: narrow\s*\n\s*\? 420\s*\n\s*: 720;/);
  assert.match(page, /layout="dashboard"/);
});

await test("01 — hauteur 300/240 + 1 point conservés", () => {
  assert.match(charts, /narrow \? 240 : 300/);
  assert.match(charts, /historyTimeScaleRatio/);
  const g = normalizeHistoryGranularity("1m");
  const one = expandHistoryPointsToTimeGrid(
    [{ bucketStart: "2026-05-01T10:00:00.000Z", value: 7 }],
    g,
    { mode: "period", valueKeys: ["value"] },
  );
  assert.equal(one.length, 1);
  assert.equal(Number(one[0].value), 7);
});

await test("02 — échelle verticale dashboard serrée (pas mini-site niceCeil)", () => {
  assert.equal(niceCeilDashboardCounts(2), 2);
  assert.equal(niceCeilDashboardCounts(1), 1);
  assert.ok(niceCeilDashboardCounts(1008) < 2000);
  assert.ok(niceCeilDashboardCounts(1008) >= 1008);
  assert.ok(niceCeilDashboardCounts(3008) < 5000);
  assert.ok(niceCeilDashboardCounts(3008) >= 3008);
  assert.match(charts, /niceCeilDashboardCounts/);
  assert.match(charts, /layout === "dashboard" \? niceCeilDashboardCounts/);
  // niceCeil legacy toujours présent pour mini-site
  assert.match(charts, /function niceCeil\(/);
  assert.match(gran, /niceCeilDashboardCounts/);
});

await test("03 — synthèse 1Q + ex æquo 10×100% + pas de sous-titre Lecture", () => {
  const one = buildEventSynthesis({
    summary: { participantsUnique: 10, totalVotes: 10, questionsCount: 1 },
    questions: [{ label: "Ma question", order: 0, responseRatePct: 100 }],
  });
  assert.equal(one.length, 1);
  assert.match(one[0], /Ma question/);
  assert.doesNotMatch(one[0], /plus suivie/);
  assert.doesNotMatch(one.join(" "), /participant.*unique.*vote/);

  const ten = buildEventSynthesis({
    summary: { participantsUnique: 250, totalVotes: 3008, questionsCount: 10 },
    questions: Array.from({ length: 10 }, (_, i) => ({
      label: `Q${i + 1}`,
      order: i,
      responseRatePct: 100,
    })),
  });
  assert.match(ten[0], /Les 10 questions ont obtenu un taux de 100 %/);

  assert.doesNotMatch(page, /Lecture factuelle des indicateurs/);
});

await test("04 — Participation/Analyse affiche N participants · T%", () => {
  assert.match(page, /participant\{n > 1 \? "s" : ""\} ·/);
  assert.match(page, /rate\.toLocaleString\("fr-FR"\)\} %/);
});

await test("05 — Intervalle de mesure harmonisé (3 onglets)", () => {
  assert.match(page, /historyMeasureIntervalLabelFr/);
  assert.equal(historyMeasureIntervalLabelFr("1m"), "Intervalle de mesure : 1 minute");
  assert.equal(historyMeasureIntervalLabelFr("5m"), "Intervalle de mesure : 5 minutes");
  assert.doesNotMatch(page, /zéros\s+visibles en période/);
  assert.doesNotMatch(page, /Granularité automatique/);
  const hits = page.split("historyMeasureIntervalLabelFr").length - 1;
  assert.ok(hits >= 3, `attendu ≥3 usages, got ${hits}`);
});

await test("06 — détail privé API + composants mini-site", () => {
  assert.match(page, /OrganizerQuestionDetail/);
  assert.match(page, /VolumeHistoryChart/);
  assert.match(page, /ProportionsHistoryChart/);
  assert.match(page, /analytics\/questions\/\$\{encodeURIComponent\(pollId\)\}\/detail/);
  assert.match(server, /analytics\/questions\/:pollId\/detail/);
  assert.match(server, /organizerAccess:\s*true/);
  assert.match(miniSiteResults, /organizerAccess/);
  assert.doesNotMatch(page, /\/e\/.*\/resultats\//);
});

await test("07 — CSV escape + parseur 9 colonnes avec ; interne", () => {
  const extra = "dropOffPct=0;ratePct=100";
  assert.equal(escapeAnalyticsCsvField(extra), `"${extra}"`);
  const row = joinAnalyticsCsvRow([
    "funnel",
    'Evt "Test"',
    "1",
    "Q; odd",
    "single",
    "ACTIVE",
    "participants",
    "10",
    extra,
  ]);
  const cols = parseAnalyticsCsvRow(row);
  assert.equal(cols.length, 9, `got ${cols.length}: ${JSON.stringify(cols)}`);
  assert.equal(cols[8], extra);
  assert.equal(cols[1], 'Evt "Test"');
  assert.equal(cols[3], "Q; odd");

  const blockStart = server.indexOf(
    'app.get("/events/:eventId/analytics/v2/export.csv"',
  );
  const block = server.slice(blockStart, blockStart + 4000);
  assert.match(block, /buildAnalysisCsv\(dataset\)/);
  assert.match(server, /eventAnalyticsExportCsv/);
  // Escape CSV toujours couvert côté helpers FE + modules BE Lot 2B
  assert.equal(escapeAnalyticsCsvField("dropOffPct=0;ratePct=100").startsWith('"'), true);
});

await test("non-régression — exports + 4 onglets + période/cumulé", () => {
  assert.match(page, /downloadCsv|downloadExport/);
  assert.match(page, /Statistiques et analyse \(\.csv\)|Analyse filtrée \(CSV\)/);
  assert.match(page, /Rapport Excel \(\.xlsx\)/);
  assert.match(page, /Résultats détaillés \(\.csv\)/);
  assert.match(page, /Vue d'ensemble/);
  assert.match(page, /Participation/);
  assert.match(page, /Résultats/);
  assert.match(page, /Analyse/);
  assert.match(page, /Par période/);
  assert.match(page, /Cumulé/);
  assert.match(page, /Pics ex æquo|formatPeakLines/);
});

await test("rendu React shell — Intervalle + synthèse", () => {
  const h = React.createElement;
  const html = renderToString(
    h(
      "section",
      null,
      h("h2", null, "Synthèse de l’événement"),
      h("p", null, buildEventSynthesis({
        summary: { participantsUnique: 1, totalVotes: 1, questionsCount: 1 },
        questions: [{ label: "Solo", order: 0, responseRatePct: 50 }],
      })[0]),
      h("p", null, historyMeasureIntervalLabelFr("1m")),
    ),
  );
  assert.match(html, /Intervalle de mesure/);
  assert.match(html, /Solo/);
  assert.doesNotMatch(html, /Lecture factuelle/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll event-analytics-lot1-ter tests passed.");
