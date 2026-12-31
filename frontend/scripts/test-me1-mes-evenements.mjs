/**
 * ME.1 — Mes événements : modes d’affichage, TEST/RÉEL, filtres.
 * Exécution : node frontend/scripts/test-me1-mes-evenements.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  filterEventsBySearch,
  filterEventsByStatus,
  sortEventsByMode,
} from "../lib/adminEventsFilters.js";
import {
  EVENT_MODE_FILTER_REAL,
  EVENT_MODE_FILTER_TEST,
  MES_EVENTS_VIEW_GRID,
  MES_EVENTS_VIEW_LIST,
  MES_EVENTS_VIEW_STORAGE_KEY,
  MES_EVENTS_VIEW_TABLE,
  filterEventsByParticipationMode,
  getEventParticipationMode,
  readMesEventsViewPreference,
  resolveMesEventsViewForViewport,
  writeMesEventsViewPreference,
} from "../lib/eventParticipationMode.js";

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

test("TEST/RÉEL : uniquement isLiveConsumed", () => {
  assert.equal(getEventParticipationMode({ isLiveConsumed: false, title: "Réel" }), "test");
  assert.equal(getEventParticipationMode({ isLiveConsumed: true, title: "TEST" }), "real");
  assert.equal(
    getEventParticipationMode({
      title: "MODE TEST",
      visibility: "public",
      liveState: "finished",
      participantCount: 12,
    }),
    null,
  );
});

test("filtres cumulatifs recherche + statut + mode", () => {
  const events = [
    { id: "1", title: "Gala", slug: "gala", liveState: "finished", isLiveConsumed: true },
    { id: "2", title: "Gala test", slug: "gala-test", liveState: "finished", isLiveConsumed: false },
    { id: "3", title: "Atelier", slug: "atelier", liveState: "waiting", isLiveConsumed: false },
  ];
  let list = filterEventsBySearch(events, "gala");
  list = filterEventsByStatus(list, "finished");
  list = filterEventsByParticipationMode(list, EVENT_MODE_FILTER_TEST);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, "2");
  const real = filterEventsByParticipationMode(events, EVENT_MODE_FILTER_REAL);
  assert.deepEqual(
    real.map((e) => e.id),
    ["1"],
  );
  assert.equal(sortEventsByMode(list, "nameAz")[0].id, "2");
});

test("préférence d’affichage mémorisée, grille par défaut", () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };
  assert.equal(readMesEventsViewPreference(storage), MES_EVENTS_VIEW_GRID);
  writeMesEventsViewPreference(storage, MES_EVENTS_VIEW_TABLE);
  assert.equal(mem.get(MES_EVENTS_VIEW_STORAGE_KEY), MES_EVENTS_VIEW_TABLE);
  assert.equal(readMesEventsViewPreference(storage), MES_EVENTS_VIEW_TABLE);
  writeMesEventsViewPreference(storage, "nope");
  assert.equal(readMesEventsViewPreference(storage), MES_EVENTS_VIEW_GRID);
});

test("mobile : tableau remplacé par liste", () => {
  assert.equal(resolveMesEventsViewForViewport(MES_EVENTS_VIEW_TABLE, true), MES_EVENTS_VIEW_LIST);
  assert.equal(resolveMesEventsViewForViewport(MES_EVENTS_VIEW_TABLE, false), MES_EVENTS_VIEW_TABLE);
  assert.equal(resolveMesEventsViewForViewport(MES_EVENTS_VIEW_GRID, true), MES_EVENTS_VIEW_GRID);
});

test("sources : trois vues, badge, actions, favoris inchangés", () => {
  const page = read("app/admin/events/page.js");
  assert.match(page, /MesEventsViewSwitcher/);
  assert.match(page, /filterEventsByParticipationMode/);
  assert.match(page, /OrganizedEventsList/);
  assert.match(page, /OrganizedEventsTable/);
  assert.match(page, /effectiveView === "grid"/);
  assert.match(page, /DiscoverEventCard/);
  const card = read("components/admin/EventDashboardCard.jsx");
  const shared = read("components/admin/OrganizedEventShared.jsx");
  assert.match(card, /EventParticipationModeBadge/);
  assert.match(shared, /Ouvrir la régie/);
  assert.match(shared, /event-card-salle-live/);
  assert.match(shared, /Gestion des questions/);
  const alt = read("components/admin/OrganizedEventsAltViews.jsx");
  assert.match(alt, /OrganizedEventActions/);
  assert.match(shared, /event-card-regie/);
  assert.match(shared, /event-card-salle-live/);
  assert.match(shared, /event-card-minisite/);
  assert.match(shared, /event-card-questions/);
  assert.match(shared, /Dupliquer/);
  assert.match(shared, /Supprimer/);
  assert.match(alt, /overflowX: "auto"/);
  const toolbar = read("components/admin/AdminEventsToolbar.jsx");
  assert.match(toolbar, /admin-events-mode-filter/);
  assert.match(toolbar, /EVENT_MODE_FILTERS/);
  assert.match(read("lib/eventParticipationMode.js"), /Mode TEST/);
  assert.match(page, /section === "organized"[\s\S]*MesEventsViewSwitcher/);
  assert.match(page, /section === "favorites"/);
  assert.match(page, /DiscoverEventCard/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nME.1 — tests ciblés OK");
