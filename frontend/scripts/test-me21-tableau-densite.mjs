/**
 * ME.2.1 — densité du mode Tableau (onglet Organisés).
 * Exécution : node frontend/scripts/test-me21-tableau-densite.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;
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
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("tableau : actions horizontales, intitulés courts, ligne unique", () => {
  const alt = read("components/admin/OrganizedEventsAltViews.jsx");
  const shared = read("components/admin/OrganizedEventShared.jsx");
  assert.match(alt, /layout="table"/);
  assert.match(shared, /layout === "table"/);
  assert.match(shared, /flexWrap: table \? "nowrap"/);
  assert.match(shared, /table \? "Régie"/);
  assert.match(shared, /table\s*\?\s*"Questions"/);
  assert.match(shared, /table \? "Mini-site"/);
  assert.match(shared, /LiveMicroLabel/);
  assert.match(alt, /width: "32%"/);
  assert.match(alt, /organized-event-table-more-row/);
  assert.match(alt, /colSpan=\{8\}/);
  assert.match(alt, /event-title-config-link|OrganizedEventTitleLink/);
  assert.match(shared, /configuration: "Configuration"/);
});

test("grille et liste : intitulés longs inchangés", () => {
  const shared = read("components/admin/OrganizedEventShared.jsx");
  const card = read("components/admin/EventDashboardCard.jsx");
  const alt = read("components/admin/OrganizedEventsAltViews.jsx");
  assert.match(shared, /regie: "Ouvrir la régie"/);
  assert.match(shared, /questions: "Gestion des questions"/);
  assert.match(card, /layout="card"/);
  const listStart = alt.indexOf("function OrganizedEventListRow");
  const listEnd = alt.indexOf("export function OrganizedEventsList");
  assert.ok(listStart > 0 && listEnd > listStart);
  assert.doesNotMatch(alt.slice(listStart, listEnd), /layout="table"/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nME.2.1 — tests ciblés OK");
