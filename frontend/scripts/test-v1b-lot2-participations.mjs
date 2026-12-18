/**
 * V1B Lot 2 — UI participations, invitations, navigation, vue d’ensemble.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const { PARTICIPANT_NAV_ITEMS, PARTICIPANT_HEADER_MENU_ITEMS } = await import(
  pathToFileURL(join(root, "lib/accountNav.js")).href
);
const { siteNavItems } = await import(
  pathToFileURL(join(root, "lib/siteNav.js")).href
);
const { upcomingParticipantEvents } = await import(
  pathToFileURL(join(root, "lib/participantOverview.js")).href
);

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("navigation participant inclut participations et invitations", () => {
  assert.deepEqual(
    siteNavItems(true, "PARTICIPANT").map((i) => i.label),
    [
      "Les événements",
      "Mes favoris",
      "Mes participations",
      "Mes invitations",
    ],
  );
  const labels = PARTICIPANT_NAV_ITEMS.map((i) => i.label);
  assert.ok(labels.includes("Mes participations"));
  assert.ok(labels.includes("Mes invitations"));
  assert.ok(!labels.includes("Mes contributions"));
  assert.ok(!labels.includes("Mes résultats"));
  const menu = PARTICIPANT_HEADER_MENU_ITEMS.map((i) => i.label);
  assert.ok(menu.includes("Mes participations"));
  assert.ok(menu.includes("Mes invitations"));
});

test("pages et API réutilisées", () => {
  const part = read("app/participant/participations/page.jsx");
  const inv = read("app/participant/invitations/page.jsx");
  const overview = read("app/participant/page.jsx");
  assert.match(part, /\/me\/participations/);
  assert.match(part, /Toutes/);
  assert.match(part, /En cours/);
  assert.match(part, /Terminées/);
  assert.match(part, /resultsPath/);
  assert.doesNotMatch(part, /voterSessionId/);
  assert.match(inv, /\/me\/invitations/);
  assert.match(inv, /Voir les souvenirs/);
  assert.match(overview, /\/me\/participations/);
  assert.match(overview, /\/me\/invitations/);
  assert.match(read("app/admin/events/page.js"), /\/me\/invitations/);
});

test("prochains événements : dédoublonnage favoris / invitations", () => {
  const now = new Date("2026-12-18T12:00:00.000Z");
  const merged = upcomingParticipantEvents(
    [{ id: "a", discoverCategory: "upcoming", title: "Fav" }],
    [
      {
        event: {
          id: "a",
          startsAt: "2026-12-20T10:00:00.000Z",
          liveState: "waiting",
          slug: "a",
        },
      },
      {
        event: {
          id: "b",
          startsAt: "2026-12-21T10:00:00.000Z",
          liveState: "waiting",
          slug: "b",
        },
      },
    ],
    now,
  );
  assert.deepEqual(
    merged.map((e) => e.id),
    ["a", "b"],
  );
});

if (failed) process.exit(1);
console.log("\nTous les tests V1B Lot 2 UI OK");
