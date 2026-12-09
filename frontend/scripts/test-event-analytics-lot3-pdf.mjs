/**
 * Lot 3 — non-régression UI menu PDF.
 * Exécution : node frontend/scripts/test-event-analytics-lot3-pdf.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { countActiveAnalysisFilters } from "../lib/eventAnalyticsDashboard.js";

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

await test("4e entrée menu Rapport événementiel PDF", () => {
  assert.match(page, /Rapport événementiel \(\.pdf\)/);
  assert.match(page, /downloadExport\("pdf"/);
  assert.match(page, /analytics\/export\.pdf/);
  assert.match(page, /Rapport Excel \(\.xlsx\)/);
  assert.match(page, /Résultats détaillés \(\.csv\)/);
  assert.match(page, /Statistiques et analyse \(\.csv\)/);
});

await test("Complet / Sélection + idle un choix + anti double-clic", () => {
  assert.match(page, /analysisFiltersActive > 0/);
  assert.match(page, /Événement complet/);
  assert.match(page, /Sélection actuelle/);
  assert.match(page, /if \(!eventId \|\| exportBusy\) return/);
  assert.match(page, /Réessayer/);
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
});

await test("route backend PDF auth + mode réel", () => {
  assert.match(server, /analytics\/export\.pdf/);
  assert.match(server, /buildPdfReport/);
  assert.match(server, /Export disponible uniquement en mode réel/);
  assert.match(server, /loadEventAnalyticsExportDataset/);
});

await test("pas de modification Prisma / filtres page inventés", () => {
  assert.doesNotMatch(page, /prisma\.|\$executeRaw/i);
  // Les filtres page restent les mêmes contrôles Lot 2A
  assert.match(page, /filterFrom|setFilterFrom/);
  assert.match(page, /underThresholdPct/);
});

if (failed) {
  console.error(`\n${failed} échec(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 3 PDF FE OK");
