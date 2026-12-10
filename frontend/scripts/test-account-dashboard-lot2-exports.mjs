/**
 * Lot 2 — UI exports Tableau de bord organisateur.
 * Exécution : npm run test:account-dashboard-lot2
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    console.error(`FAIL — ${name}`);
    throw e;
  }
}

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("menu Exporter — Excel + CSV + scopes filtres", () => {
  const src = read("app/admin/analytics/page.jsx");
  assert.match(src, /exportOpen/);
  assert.match(src, /av-dash-export-menu/);
  assert.match(src, /Excel \(\.xlsx\)/);
  assert.match(src, /CSV \(\.csv\)/);
  assert.match(src, /Toutes les données/);
  assert.match(src, /Données correspondant aux filtres/);
  assert.match(src, /downloadExport\("xlsx", "complet"\)/);
  assert.match(src, /downloadExport\("xlsx", "filtres"\)/);
  assert.match(src, /downloadExport\("csv", "complet"\)/);
  assert.match(src, /downloadExport\("csv", "filtres"\)/);
  assert.match(src, /analytics\/account\/export\.\$\{kind\}/);
  assert.match(src, /scope", "complet"/);
  assert.match(src, /adminFetch/);
  assert.match(src, /mousedown/);
  assert.doesNotMatch(src, /downloadCsv\b/);
  assert.doesNotMatch(src, /export\.pdf|\.pdf/);
});

test("styles menu export — alignés Contacts", () => {
  const panels = read("components/accountDashboard/AccountDashboardPanels.jsx");
  assert.match(panels, /\.av-dash-export-menu/);
  assert.match(panels, /\.av-dash-export-group-title/);
  assert.match(panels, /min-width: 260px/);
});

test("dashboard hors menu Exporter — KPI / panels intacts", () => {
  const page = read("app/admin/analytics/page.jsx");
  const panels = read("components/accountDashboard/AccountDashboardPanels.jsx");
  assert.match(page, /AccountDashboardInsights/);
  assert.match(page, /Partage du tableau de bord/);
  assert.match(panels, /AccountKpiGrid/);
  assert.match(panels, /AccountActivityChart/);
  assert.match(panels, /Taux moyen de participation/);
  assert.match(panels, /Taux de collecte de contacts/);
});

test("rapport partagé — pas d’export", () => {
  const src = read("app/report/account/[token]/page.jsx");
  assert.doesNotMatch(src, /export\.csv|export\.xlsx|downloadExport/);
  assert.match(src, /AccountDashboardInsights/);
});

console.log("\nAll account-dashboard-lot2 frontend tests passed.");
