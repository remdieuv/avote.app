/**
 * Lot 1 / Lot 1 bis — UI Tableau de bord organisateur.
 * Exécution : npm run test:account-dashboard-lot1
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const {
  PERIOD_PRESETS,
  buildAccountDashboardQuery,
  normalizeAccountDashboardResponse,
  formatFrPercent,
  accountPeriodLabelFr,
  formatActivityPeriodAxis,
  ACCOUNT_DASHBOARD_ACCENT,
} = await import(pathToFileURL(join(root, "lib/accountDashboard.js")).href);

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

test("helpers — presets + query + normalize", () => {
  assert.equal(ACCOUNT_DASHBOARD_ACCENT, "#7c3aed");
  assert.ok(
    PERIOD_PRESETS.some((p) => p.value === "all" && /Toutes les périodes/i.test(p.label)),
  );
  assert.equal(accountPeriodLabelFr("all"), "Toutes les périodes");
  assert.match(formatActivityPeriodAxis("2026-03-10", "day"), /mars|Mar/i);
  const qs = buildAccountDashboardQuery({ preset: "30d", eventId: "abc" }).toString();
  assert.match(qs, /preset=30d/);
  assert.match(qs, /eventId=abc/);
  assert.equal(buildAccountDashboardQuery({ preset: "all" }).toString(), "");
  const n = normalizeAccountDashboardResponse({
    summary: { totalEvents: 2, totalContacts: 5, avgParticipationPct: 12.5 },
    activityGranularity: "day",
    activityEvolution: [{ period: "2026-03-10", votes: 1 }],
    events: [{ id: "e1", title: "T" }],
    scope: { periodLabel: "7 derniers jours", eventLabel: "Tous les événements" },
  });
  assert.equal(n.summary.totalEvents, 2);
  assert.equal(n.summary.totalContacts, 5);
  assert.equal(n.activityEvolution.length, 1);
  assert.equal(n.activityEvolution[0].period, "2026-03-10");
  assert.equal(n.activityGranularity, "day");
  assert.equal(n.scope.periodLabel, "7 derniers jours");
  assert.equal(formatFrPercent(24.3), "24,3 %");
});

test("page dashboard — maquette / FR / pas Best performer", () => {
  const src = read("app/admin/analytics/page.jsx");
  assert.match(src, /Tableau de bord organisateur/);
  assert.match(src, /hors mode TEST/);
  assert.match(src, /AccountDashboardInsights/);
  assert.match(src, /IconShareLink/);
  assert.match(src, /Filtres/);
  assert.match(src, /av-dash-filter-badge/);
  assert.match(src, /Partage du tableau de bord/);
  assert.match(src, /Gérer les liens de consultation/);
  assert.match(src, /analytics\/account\/export\.\$\{kind\}/);
  assert.match(src, /downloadExport/);
  assert.match(src, /Toutes les données/);
  assert.match(src, /Données correspondant aux filtres/);
  assert.match(src, /av-dash-export-menu/);
  assert.match(src, /adminFetch/);
  assert.match(src, /params\.get\("eventId"\)/);
  assert.doesNotMatch(src, /Best performer/i);
  assert.doesNotMatch(src, /Dashboard compte/);
  assert.doesNotMatch(src, /Export CSV multi-events/);
  assert.doesNotMatch(src, /icon: "Ev"/);
  assert.doesNotMatch(src, />Lien</);
});

test("composants mutualisés — KPI icônes + chart + enlarge", () => {
  const panels = read("components/accountDashboard/AccountDashboardPanels.jsx");
  const chart = read("components/accountDashboard/AccountActivityChart.jsx");
  const icons = read("components/accountDashboard/AccountDashboardIcons.jsx");
  const modal = read("components/accountDashboard/AccountChartExpandModal.jsx");
  assert.match(panels, /AccountKpiGrid/);
  assert.match(panels, /Participants/);
  assert.match(panels, /Participation moy/);
  assert.match(panels, /AccountActivityChart/);
  assert.match(panels, /av-dash-export-menu/);
  // KPI : 2 colonnes smartphone, 1 colonne seulement ≤ 380 px (Mes contacts)
  assert.match(panels, /max-width: 380px/);
  assert.match(panels, /grid-template-columns: 1fr/);
  assert.match(panels, /max-width: 720px[\s\S]*av-dash-kpi-grid \{ grid-template-columns: repeat\(2/);
  assert.match(chart, /Agrandir le graphique/);
  assert.match(chart, /AccountChartExpandModal/);
  assert.match(chart, /aria-pressed/);
  assert.match(chart, /niceCeilDashboardCounts/);
  assert.match(chart, /buildIntegerYTicks/);
  assert.match(chart, /ResizeObserver/);
  assert.match(chart, /preserveAspectRatio="xMidYMid meet"/);
  assert.doesNotMatch(chart, /preserveAspectRatio="none"/);
  assert.match(icons, /IconEvents/);
  assert.match(icons, /IconShareLink/);
  assert.match(icons, /IconCollectionRate/);
  // Path % valide (plus de tracé tronqué « Unexpected end of attribute »)
  assert.doesNotMatch(icons, /3-\.1\.4/);
  assert.match(modal, /Escape/);
  assert.match(modal, /aria-modal/);
  assert.match(modal, /av-dash-expand-chart/);
});

test("page dashboard — gestion liens consultation", () => {
  const src = read("app/admin/analytics/page.jsx");
  assert.match(src, /Tout supprimer/);
  assert.match(src, /deleteShareLink/);
  assert.match(src, /deleteAllShareLinks/);
  assert.match(src, /Ouvrir/);
  assert.match(src, /Copier/);
  assert.match(src, /Révoquer/);
  assert.match(src, /Supprimer/);
  assert.match(src, /urlRecoverable/);
  assert.match(src, /method: "DELETE"/);
  assert.match(src, /Période :/);
  assert.match(src, /Événement :/);
});

test("nav — Tableau de bord", () => {
  const nav = read("lib/siteNav.js");
  assert.match(nav, /label: "Tableau de bord"/);
  assert.doesNotMatch(nav, /label: "Analytics"/);
});

test("rapport shared — mutualisé + périmètre figé", () => {
  const src = read("app/report/account/[token]/page.jsx");
  assert.match(src, /Tableau de bord organisateur/);
  assert.match(src, /hors mode TEST/);
  assert.match(src, /AccountDashboardInsights/);
  assert.match(src, /Périmètre figé|non modifiable/);
  assert.match(src, /periodLabel/);
  assert.match(src, /eventLabel/);
  assert.match(src, /showEventActions=\{false\}/);
  assert.doesNotMatch(src, /Best performer/i);
  assert.doesNotMatch(src, /totalLeads|avgParticipationRatePct/);
});

console.log("\nAll account-dashboard-lot1 frontend tests passed.");
