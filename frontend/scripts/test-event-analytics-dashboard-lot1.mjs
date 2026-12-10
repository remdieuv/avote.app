/**
 * Lot 1 — dashboard statistiques événement (4 onglets, graphiques mini-site).
 * Exécution : node frontend/scripts/test-event-analytics-dashboard-lot1.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  expandHistoryPointsToTimeGrid,
  normalizeHistoryGranularity,
} from "../lib/miniSiteHistoryGranularity.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

let failed = 0;
/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

const page = read("app/admin/event/[eventId]/analytics/page.jsx");
const charts = read("components/minisite/MiniSiteResultsCharts.jsx");
const server = readFileSync(join(root, "../backend/server.js"), "utf8");

test("4 onglets FR + défaut Vue d'ensemble", () => {
  assert.match(page, /Vue d'ensemble/);
  assert.match(page, /Participation/);
  assert.match(page, /Résultats/);
  assert.match(page, /Analyse/);
  assert.match(page, /useState\("overview"\)/);
  assert.match(page, /id: "overview"/);
  assert.match(page, /id: "participation"/);
  assert.match(page, /id: "results"/);
  assert.match(page, /id: "analysis"/);
});

test("En-tête nom+statut, retour admin, Exporter unique", () => {
  assert.match(page, /Administration de l’événement|Administration de l'événement/);
  assert.match(page, /Tableau de bord/);
  assert.match(page, /\/admin\/analytics\?eventId=/);
  assert.match(page, /av-analytics-nav/);
  assert.match(page, /getEventUxState/);
  assert.match(page, /Exporter/);
  assert.match(page, /av-analytics-export/);
  assert.match(page, /analytics\/export\.csv/);
  assert.match(page, /analytics\/v2\/export\.csv/);
  assert.doesNotMatch(page, /Export CSV V2|Export CSV des résultats/);
});

test("Réutilise CountHistoryChart + ResultBarsChart mini-site", () => {
  assert.match(page, /CountHistoryChart/);
  assert.match(page, /ResultBarsChart/);
  assert.match(charts, /export function CountHistoryChart/);
  assert.match(charts, /expandHistoryPointsToTimeGrid/);
});

test("Analyse : filtres sans jargon V2/Funnel/Insights/reco inventées", () => {
  assert.match(page, /Choix unique/);
  assert.match(page, /Participation faible sous/);
  assert.match(page, /Questions les plus suivies/);
  assert.match(page, /Données insuffisantes/);
  assert.doesNotMatch(page, /V2 - Analyse avancée|Funnel de participation|Top engagement|buildRecommendations|Impact attendu/);
  assert.doesNotMatch(page, /\bSingle\b|\bInsights\b|\bFunnel\b/);
});

test("API V1 enrichie liveState + type (sans migration)", () => {
  const marker = 'app.get("/events/:eventId/analytics"';
  const idx = server.indexOf(marker);
  assert.ok(idx > 0);
  const slice = server.slice(idx, idx + 3500);
  assert.match(slice, /liveState:\s*true/);
  assert.match(slice, /normalizeQuestionType/);
  assert.match(slice, /type:\s*qType/);
});

test("Grille temporelle : périodes sans vote remplies", () => {
  const g = normalizeHistoryGranularity("5m");
  const filled = expandHistoryPointsToTimeGrid(
    [
      { bucketStart: "2026-05-01T10:00:00.000Z", value: 2 },
      { bucketStart: "2026-05-01T10:10:00.000Z", value: 5 },
    ],
    g,
    { mode: "period", valueKeys: ["value"] },
  );
  assert.ok(filled.length >= 3);
  assert.ok(filled.some((p) => Number(p.value) === 0));
});

test("Identité violette AVOTE", () => {
  assert.match(page, /#7c3aed/);
  assert.match(page, /#8b5cf6/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll event-analytics-dashboard-lot1 tests passed.");
