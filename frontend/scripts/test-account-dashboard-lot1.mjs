/**
 * Lot 1 — UI Tableau de bord organisateur.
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
  assert.ok(PERIOD_PRESETS.some((p) => p.value === "all" && /mois/i.test(p.label)));
  const qs = buildAccountDashboardQuery({ preset: "30d", eventId: "abc" }).toString();
  assert.match(qs, /preset=30d/);
  assert.match(qs, /eventId=abc/);
  assert.equal(buildAccountDashboardQuery({ preset: "all" }).toString(), "");
  const n = normalizeAccountDashboardResponse({
    summary: { totalEvents: 2, totalContacts: 5, avgParticipationPct: 12.5 },
    activityEvolution: [{ month: "2026-01", votes: 1 }],
    events: [{ id: "e1", title: "T" }],
  });
  assert.equal(n.summary.totalEvents, 2);
  assert.equal(n.summary.totalContacts, 5);
  assert.equal(n.activityEvolution.length, 1);
  assert.equal(formatFrPercent(24.3), "24,3 %");
});

test("page dashboard — maquette / FR / pas Best performer", () => {
  const src = read("app/admin/analytics/page.jsx");
  assert.match(src, /Tableau de bord organisateur/);
  assert.match(src, /hors mode TEST/);
  assert.match(src, /Participants cumulés/);
  assert.match(src, /Contacts collectés/);
  assert.match(src, /Taux moyen de participation/);
  assert.match(src, /Taux de collecte de contacts/);
  assert.match(src, /Évolution de l&apos;activité|Évolution de l'activité/);
  assert.match(src, /Analyse par type de question/);
  assert.match(src, /Comparaison des événements/);
  assert.match(src, /Partage du tableau de bord/);
  assert.match(src, /Gérer les liens de consultation/);
  assert.match(src, /Voir les statistiques/);
  assert.match(src, /#7c3aed/);
  assert.match(src, /adminContentMaxWidth/);
  assert.match(src, /export\.csv/);
  assert.match(src, /adminFetch/);
  assert.doesNotMatch(src, /Best performer/i);
  assert.doesNotMatch(src, /Dashboard compte/);
  assert.doesNotMatch(src, /Export CSV multi-events/);
});

test("nav — Tableau de bord", () => {
  const nav = read("lib/siteNav.js");
  assert.match(nav, /label: "Tableau de bord"/);
  assert.doesNotMatch(nav, /label: "Analytics"/);
});

test("rapport shared — FR + hors PII UI", () => {
  const src = read("app/report/account/[token]/page.jsx");
  assert.match(src, /Tableau de bord organisateur/);
  assert.match(src, /hors mode TEST/);
  assert.match(src, /sans données\s+personnelles|sans données personnelles/);
  assert.doesNotMatch(src, /Best performer/i);
  assert.doesNotMatch(src, /totalLeads|avgParticipationRatePct/);
});

console.log("\nAll account-dashboard-lot1 frontend tests passed.");
