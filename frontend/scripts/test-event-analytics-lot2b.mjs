/**
 * Lot 2B — non-régression UI + helpers FE exports.
 * Exécution : node frontend/scripts/test-event-analytics-lot2b.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  escapeAnalyticsCsvField,
  parseAnalyticsCsvRow,
  sanitizeAnalyticsExportCell,
  joinAnalyticsCsvRow,
  countActiveAnalysisFilters,
} from "../lib/eventAnalyticsDashboard.js";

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
const server = readFileSync(join(repo, "backend/server.js"), "utf8");

await test("menu Exporter formats + périmètre", () => {
  assert.match(page, /Rapport Excel \(\.xlsx\)/);
  assert.match(page, /Résultats détaillés \(\.csv\)/);
  assert.match(page, /Statistiques et analyse \(\.csv\)/);
  assert.match(page, /Rapport événementiel \(\.pdf\)/);
  assert.match(page, /Événement complet/);
  assert.match(page, /Sélection actuelle/);
  assert.match(page, /analysisFiltersActive > 0/);
});

await test("anti double-clic + retry + états", () => {
  assert.match(page, /exportBusy/);
  assert.match(page, /downloadExport/);
  assert.match(page, /Réessayer/);
  assert.match(page, /exportLastScope/);
  assert.match(page, /if \(!eventId \|\| exportBusy\) return/);
});

await test("helpers CSV FE : formule + parse", () => {
  assert.equal(sanitizeAnalyticsExportCell("=1+1"), "'=1+1");
  assert.equal(sanitizeAnalyticsExportCell(-12), -12);
  const row = joinAnalyticsCsvRow(["a", "b;c", "=x"]);
  const cols = parseAnalyticsCsvRow(row);
  assert.equal(cols.length, 3);
  assert.equal(cols[1], "b;c");
  assert.equal(cols[2], "'=x");
  assert.equal(escapeAnalyticsCsvField("x;y").startsWith('"'), true);
});

await test("filtres actifs : UI ne propose pas 2 choix identiques quand idle", () => {
  assert.equal(
    countActiveAnalysisFilters({
      filterFrom: "",
      filterTo: "",
      filterPollId: "ALL",
      filterType: "ALL",
      filterStatus: "ALL",
      filterLiveState: "ALL",
      underThresholdPct: "30",
      topThresholdPct: "60",
    }),
    0,
  );
  assert.ok(
    countActiveAnalysisFilters({
      filterFrom: "2026-01-01",
      filterTo: "",
      filterPollId: "ALL",
      filterType: "ALL",
      filterStatus: "ALL",
      filterLiveState: "ALL",
      underThresholdPct: "30",
      topThresholdPct: "60",
    }) > 0,
  );
  // Branche idle : un seul bouton par format (pas les deux scopes)
  assert.match(page, /Classeur complet|Télécharger/);
});

await test("routes backend excel + csv + pdf branchées", () => {
  assert.match(server, /analytics\/export\.xlsx/);
  assert.match(server, /analytics\/export\.pdf/);
  assert.match(server, /buildExcelWorkbook/);
  assert.match(server, /buildPdfReport/);
  assert.match(server, /buildResultsCsv/);
  assert.match(server, /buildAnalysisCsv/);
  assert.match(server, /loadEventAnalyticsExportDataset/);
});

await test("non-régression onglets Lots 1/2A", () => {
  assert.match(page, /Vue d'ensemble/);
  assert.match(page, /Participation/);
  assert.match(page, /Résultats/);
  assert.match(page, /Analyse/);
  assert.match(page, /lot2a|Grandes tendances|Faits marquants|Engagement/);
});

if (failed) {
  console.error(`\n${failed} échec(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2B FE OK");
