/**
 * Garde-fous source — blocs repliables /admin + /admin/events.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`✗ ${name}`);
    console.error(e);
  }
}

test("Création : Informations événement repliable, ouvert par défaut", () => {
  const src = read("app/admin/page.js");
  assert.match(src, /useState\(true\)/);
  assert.match(src, /eventInfoOpen/);
  assert.match(src, /data-testid="create-event-info"/);
  assert.match(src, /data-testid="create-event-info-toggle"/);
  assert.match(src, /eventInfoSummaryLine/);
  assert.match(src, /formatDatetimeLocalFr/);
  assert.match(src, /hidden=\{!eventInfoOpen\}/);
  // Questions toujours présentes (non régressées)
  assert.match(src, /openQuestionId/);
  assert.match(src, /admin-question-toggle/);
});

test("Mes événements : cartes repliées par défaut, régie + accès directs visibles", () => {
  const src = read("components/admin/EventDashboardCard.jsx");
  const shared = read("components/admin/OrganizedEventShared.jsx");
  const combined = `${src}\n${shared}`;
  assert.match(src, /useState\(false\)/);
  assert.match(src, /detailsOpen/);
  assert.match(src, /avote-event-card--collapsed/);
  assert.match(combined, /data-testid="event-card-toggle"/);
  assert.match(src, /data-testid="event-card-collapsed-summary"/);
  assert.match(src, /data-testid="event-card-details"/);
  assert.match(src, /hidden=\{!detailsOpen\}/);
  assert.match(shared, /Ouvrir la régie/);
  assert.match(src, /visibilityLabel/);
  assert.match(src, /resolvePublicationVisibilityStatus/);
  assert.match(src, /event-card-visibility-badge/);
  assert.match(src, /public-incomplete/);
  assert.match(shared, /event-card-universe-actions/);
  assert.match(shared, /event-card-salle-live/);
  assert.match(shared, /event-card-minisite/);
  assert.match(src, /event-card-edit-info-link/);
  // Actions dépliées conservées (sans duplication Salle live / Mini-site)
  assert.match(shared, /Dupliquer/);
  assert.match(shared, /Supprimer/);
  assert.match(shared, /Statistiques/);
  assert.match(shared, /Contacts|Leads/);
  assert.match(shared, /Packs participants/);
  assert.match(shared, /event-card-packs-participants/);
  // Accès redondants retirés des cartes
  assert.doesNotMatch(combined, /Ouvrir la salle/);
  assert.doesNotMatch(combined, /Voir l’écran|Voir l'écran/);
  assert.doesNotMatch(combined, /Voir les souvenirs/);
  const universeStart = shared.indexOf("event-card-universe-actions");
  assert.ok(universeStart > 0);
  const universeBlock = shared.slice(universeStart, universeStart + 2200);
  assert.match(universeBlock, /\/admin\/events\/\$\{event\.id\}\/live/);
  assert.match(universeBlock, /\/admin\/events\/\$\{event\.id\}\/landing/);
  // Pas de duplication Salle live / Mini-site dans la partie dépliée
  const detailsStart = src.indexOf('data-testid="event-card-details"');
  const detailsEnd = src.indexOf("<OrganizedEventActions");
  assert.ok(detailsStart > 0 && detailsEnd > detailsStart);
  const detailsBlock = src.slice(detailsStart, detailsEnd);
  assert.doesNotMatch(detailsBlock, /avote-universe-link--live/);
  assert.doesNotMatch(detailsBlock, /avote-universe-link--landing/);
  assert.doesNotMatch(detailsBlock, /event-card-salle-live/);
  assert.doesNotMatch(detailsBlock, /event-card-minisite/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests ux-collapsible-admin-blocks OK");
