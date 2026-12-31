/**
 * ME.2 — Harmonisation Grille / Liste / Tableau (onglet Organisés).
 * Exécution : node frontend/scripts/test-me2-harmonisation-mes-evenements.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { landingAdminHref } from "../lib/landingAdminSections.js";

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

test("href configuration générale", () => {
  assert.equal(
    landingAdminHref("ev-1", "general"),
    "/admin/events/ev-1/landing?section=general",
  );
});

test("composants mutualisés : Plus/Moins, Configuration, titre cliquable", () => {
  const shared = read("components/admin/OrganizedEventShared.jsx");
  const card = read("components/admin/EventDashboardCard.jsx");
  const alt = read("components/admin/OrganizedEventsAltViews.jsx");
  const page = read("app/admin/events/page.js");

  assert.match(shared, /Plus/);
  assert.match(shared, /Moins/);
  assert.match(shared, /ChevronIcon/);
  assert.match(shared, /GearIcon/);
  assert.match(shared, /configuration: "Configuration"/);
  assert.match(shared, /event-title-config-link/);
  assert.match(shared, /organizedEventGeneralHref/);
  assert.match(shared, /landingAdminHref\(eventId, "general"\)/);
  assert.doesNotMatch(shared, />\s*Informations\s*</);
  assert.doesNotMatch(card, /▸|▾/);
  assert.doesNotMatch(alt, />\s*Informations\s*</);

  assert.match(card, /OrganizedEventActions/);
  assert.match(card, /OrganizedEventTitleLink/);
  assert.match(alt, /OrganizedEventActions/);
  assert.match(alt, /OrganizedEventTitleLink/);

  assert.match(shared, /Ouvrir la régie/);
  assert.match(shared, /Gestion des questions/);
  assert.match(shared, /Contacts/);
  assert.match(shared, /Statistiques/);
  assert.match(shared, /Dupliquer/);
  assert.match(shared, /Supprimer/);
  assert.match(shared, /En modèle/);

  // Favoris / Invitations inchangés
  assert.match(page, /DiscoverEventCard/);
  assert.match(page, /section === "favorites"/);
  assert.match(page, /section === "invitations"/);
  assert.match(page, /MesEventsViewSwitcher/);
  assert.match(page, /writeMesEventsViewPreference|readMesEventsViewPreference/);
});

test("tableau : ligne dépliable pleine largeur, colonnes stables", () => {
  const alt = read("components/admin/OrganizedEventsAltViews.jsx");
  assert.match(alt, /organized-event-table-more-row/);
  assert.match(alt, /colSpan=\{8\}/);
  assert.match(alt, /tableLayout: "fixed"/);
  assert.match(alt, /<colgroup>/);
  assert.match(alt, /showExtra=\{false\}/);
  assert.match(alt, /extraOnly/);
  assert.match(alt, /whiteSpace: "nowrap"/);
  assert.match(alt, /textOverflow: "ellipsis"|nowrap/);
});

test("ordre des actions extra : Configuration avant Contacts", () => {
  const shared = read("components/admin/OrganizedEventShared.jsx");
  const configIdx = shared.indexOf('data-testid="event-card-configuration"');
  const contactsIdx = shared.indexOf("ORGANIZED_EVENT_ACTION_LABELS.contacts");
  const statsIdx = shared.indexOf("ORGANIZED_EVENT_ACTION_LABELS.stats");
  const dupIdx = shared.indexOf("ORGANIZED_EVENT_ACTION_LABELS.duplicate");
  const delIdx = shared.indexOf("ORGANIZED_EVENT_ACTION_LABELS.delete");
  assert.ok(configIdx > 0 && contactsIdx > configIdx);
  assert.ok(statsIdx > contactsIdx);
  assert.ok(dupIdx > statsIdx);
  assert.ok(delIdx > dupIdx);
});

test("suppression : confirmation conservée sur la page", () => {
  const page = read("app/admin/events/page.js");
  assert.match(page, /window\.confirm/);
  assert.match(page, /Supprimer définitivement/);
  assert.match(page, /onDelete=\{deleteEvent\}/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nME.2 — tests ciblés OK");
