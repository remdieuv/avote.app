/**
 * LOT 2 — badge Mes événements : MODE TEST orange en répétition, EN DIRECT uniquement réel.
 * Exécution : node frontend/scripts/test-event-ux-mode-test-badge.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getEventUxKey,
  getEventUxSortTier,
  getEventUxState,
} from "../lib/eventUxState.js";
import { sortEventsForDashboard } from "../lib/adminEventsDashboard.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;
/** @param {string} name @param {() => void} fn */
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

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("non démarré → En attente gris (indépendant isLiveConsumed)", () => {
  for (const isLiveConsumed of [false, true, undefined]) {
    const ux = getEventUxState({
      liveState: "waiting",
      displayState: "waiting",
      voteState: "closed",
      isLiveConsumed,
    });
    assert.equal(ux.key, "waiting");
    assert.equal(ux.label, "En attente");
    assert.equal(ux.color.color, "#475569");
  }
});

test("répétition (isLiveConsumed=false + voting) → MODE TEST orange", () => {
  const byLive = getEventUxState({
    liveState: "voting",
    isLiveConsumed: false,
  });
  assert.equal(byLive.key, "testMode");
  assert.equal(byLive.label, "MODE TEST");
  assert.equal(byLive.color.color, "#9a3412");

  const byAxes = getEventUxState({
    liveState: "waiting",
    displayState: "question",
    voteState: "open",
    isLiveConsumed: false,
  });
  assert.equal(byAxes.key, "testMode");
  assert.equal(byAxes.label, "MODE TEST");
});

test("réel démarré (isLiveConsumed=true + voting) → En direct vert", () => {
  const ux = getEventUxState({
    liveState: "voting",
    displayState: "question",
    voteState: "open",
    isLiveConsumed: true,
  });
  assert.equal(ux.key, "voting");
  assert.equal(ux.label, "En direct");
  assert.equal(ux.color.color, "#166534");
});

test("résultats / terminés conservés en MODE TEST", () => {
  assert.equal(
    getEventUxKey({ liveState: "results", isLiveConsumed: false }),
    "results",
  );
  assert.equal(
    getEventUxKey({
      displayState: "results",
      voteState: "closed",
      isLiveConsumed: false,
    }),
    "results",
  );
  assert.equal(
    getEventUxKey({ liveState: "finished", isLiveConsumed: false }),
    "finished",
  );
  assert.equal(
    getEventUxState({ liveState: "finished", isLiveConsumed: false }).label,
    "Terminé",
  );
});

test("indépendant PRIVÉ / PUBLIC (visibilité non lue)", () => {
  const src = read("lib/eventUxState.js");
  assert.doesNotMatch(src, /visibility|isPublic|discoverEligible/);
  const privateTest = getEventUxState({
    liveState: "voting",
    isLiveConsumed: false,
    visibility: "private",
  });
  const publicTest = getEventUxState({
    liveState: "voting",
    isLiveConsumed: false,
    visibility: "public",
  });
  assert.equal(privateTest.key, publicTest.key);
  assert.equal(privateTest.label, "MODE TEST");
});

test("tri actifs : EN DIRECT > MODE TEST > En attente", () => {
  assert.ok(getEventUxSortTier("voting") > getEventUxSortTier("testMode"));
  assert.ok(getEventUxSortTier("testMode") > getEventUxSortTier("waiting"));
  const sorted = sortEventsForDashboard([
    { id: "w", liveState: "waiting", isLiveConsumed: false, createdAt: "2024-01-03" },
    { id: "t", liveState: "voting", isLiveConsumed: false, createdAt: "2024-01-01" },
    { id: "l", liveState: "voting", isLiveConsumed: true, createdAt: "2024-01-02" },
  ]);
  assert.deepEqual(
    sorted.map((e) => e.id),
    ["l", "t", "w"],
  );
});

test("Mes événements : pickFeatured priorise réel puis MODE TEST", () => {
  const page = read("app/admin/events/page.js");
  assert.match(page, /by\("voting"\)/);
  assert.match(page, /by\("testMode"\)/);
  const votingIdx = page.indexOf('by("voting")');
  const testIdx = page.indexOf('by("testMode")');
  assert.ok(votingIdx > 0 && testIdx > votingIdx);
});

test("carte : pastille live verte uniquement pour voting (pas testMode)", () => {
  const card = read("components/admin/EventDashboardCard.jsx");
  assert.match(card, /ux\.key === "voting"/);
  assert.doesNotMatch(card, /testMode/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests event-ux-mode-test-badge OK");
