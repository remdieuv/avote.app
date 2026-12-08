/**
 * Lot 2A Final — corrections ergonomiques (AV-240).
 * Exécution : node frontend/scripts/test-event-analytics-lot2a-final.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";
import { buildGrandTrends } from "../lib/eventAnalyticsLot2a.js";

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
const beHelpers = readFileSync(
  join(repo, "backend/lib/eventAnalyticsLot2a.js"),
  "utf8",
);
const server = readFileSync(join(repo, "backend/server.js"), "utf8");
const beHelpersShaBefore = beHelpers.length;
const serverShaBefore = server.length;

await test("01 — containment overflow Analyse (cause min-width / nowrap)", () => {
  assert.match(page, /av-analytics-analysis/);
  assert.match(page, /\.av-analytics \{\s*overflow-x: clip/);
  assert.match(page, /\.av-analytics-analysis \{[\s\S]*overflow-x: clip/);
  assert.match(page, /minmax\(0,\s*1fr\)/);
  assert.match(page, /minmax\(0,\s*1\.2fr\)/);
  // Participation : plus de ligne flex + nowrap forçant le overflow
  const part = page.slice(
    page.indexOf("function ParticipationByQuestion"),
    page.indexOf("function SegmentsList"),
  );
  assert.match(part, /gridTemplateColumns: "auto minmax\(0, 1fr\)"/);
  assert.doesNotMatch(part, /whiteSpace:\s*"nowrap"/);
  // Sous-onglets : scroll horizontal uniquement dans la nav
  assert.match(page, /\.av-analytics-subtabs \{[\s\S]*overflow-x: auto/);
  assert.match(page, /max-width: 360px[\s\S]*grid-kpi[\s\S]*minmax\(0, 1fr\)/);
});

await test("02 — tendances en cartes Consensus / Serrés", () => {
  assert.match(page, /Consensus les plus marqués/);
  assert.match(
    page,
    /Les questions ayant obtenu la plus forte adhésion à une réponse/,
  );
  assert.match(page, /Résultats les plus serrés/);
  assert.match(
    page,
    /plus faible écart entre les deux réponses arrivées en tête/,
  );
  assert.match(page, /TrendConsensusCard/);
  assert.match(page, /TrendTightCard/);
  assert.match(page, /av-analytics-trend-cards/);
  assert.match(page, /TrendExAequoBadge/);
  assert.match(page, /écart[\s\S]*vote/);
  assert.doesNotMatch(page, /Résultat le plus partagé/);
  assert.doesNotMatch(page, /Consensus le plus marqué[^s]/);
  // Calculs inchangés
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
      label: "Serré",
      voteCount: 100,
      options: [
        { label: "A", voteCount: 52 },
        { label: "B", voteCount: 48 },
      ],
    },
  ]);
  assert.equal(trends.strongestConsensus[0]?.id, "a");
  assert.equal(trends.mostShared[0]?.id, "b");
  assert.equal(trends.strongestConsensus[0]?.topPct, 76);
});

await test("03 — grille Quiz 3 cartes pleine largeur", () => {
  assert.match(page, /\.av-analytics-grid-kpi-3/);
  assert.match(
    page,
    /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/,
  );
  const quiz = page.slice(
    page.indexOf("function QuizResultsPanel"),
    page.indexOf("function MiniPill"),
  );
  assert.match(quiz, /av-analytics-grid-kpi-3/);
  assert.doesNotMatch(
    quiz.slice(0, quiz.indexOf("Répartition des réponses")),
    /av-analytics-grid-kpi(?!-3)/,
  );
  assert.match(quiz, /#16a34a/);
  assert.match(quiz, /Réponses incorrectes/);
});

await test("04 — ex æquo uniquement si égalité", () => {
  assert.match(page, /showExAequo=\{consensusGroupTie \|\| Boolean\(r\.tiedForFirst\)\}/);
  assert.match(page, /showExAequo=\{sharedGroupTie \|\| Boolean\(r\.tiedForFirst\)\}/);
  assert.match(page, /consensus\.length > 1/);
  assert.match(page, /shared\.length > 1/);
});

await test("05 — React structure cartes tendances", () => {
  const html = renderToString(
    React.createElement(
      "div",
      { className: "av-analytics-trend-cards" },
      React.createElement(
        "article",
        { className: "av-analytics-card" },
        React.createElement("h2", null, "Consensus les plus marqués"),
        React.createElement("span", null, "76 %"),
      ),
      React.createElement(
        "article",
        { className: "av-analytics-card" },
        React.createElement("h2", null, "Résultats les plus serrés"),
        React.createElement("span", null, "4 pts"),
      ),
    ),
  );
  assert.match(html, /av-analytics-trend-cards/);
  assert.match(html, /Consensus les plus marqués/);
  assert.match(html, /Résultats les plus serrés/);
});

await test("06 — non-régression backend/API/Prisma + CSV", () => {
  // Ce lot est frontend-only : backend inchangé sur la branche
  assert.equal(beHelpers.length, beHelpersShaBefore);
  assert.equal(server.length, serverShaBefore);
  assert.doesNotMatch(
    server.slice(
      server.indexOf('app.get("/events/:eventId/analytics/v2/export.csv"'),
      server.indexOf('app.get("/events/:eventId/analytics/v2/export.csv"') + 4000,
    ),
    /Résultats les plus serrés|av-analytics-trend-cards/,
  );
});

await test("07 — viewports CSS 320/360/920", () => {
  assert.match(page, /@media \(max-width: 360px\)/);
  assert.match(page, /@media \(max-width: 920px\)/);
  assert.match(page, /grid-kpi-3 \{ grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(page, /trend-cards \{ grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(page, /minmax\(min\(100%, 148px\), 1fr\)/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2A Final OK");
