/**
 * Passage TEST → RÉEL — confirmation + clear marqueurs participant.
 * Exécution : node frontend/scripts/test-start-real-reset-client.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  clearParticipantRepetitionMarkers,
  getStartRealConfirmMessage,
  getStartRealFreeConfirmMessage,
  collectStartRealPollIds,
  readStoredEventMode,
  shouldClearParticipantMarkersAfterEventMode,
  shouldClearParticipantMarkersOnStartReal,
  didTestPollParticipationWipe,
  readParticipationResetPollId,
  shouldReconcileLocalMarkersWithServer,
  shouldReconcileSelfServiceMarkersWithServer,
  votedOptionsLocalStorageKey,
  votedPollLocalStorageKey,
  writeStoredEventMode,
  eventModeStorageKey,
} from "../lib/startRealResetClient.js";

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0;

/** @param {string} name @param {() => void} fn */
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

test("Confirm packs : effacement explicite", () => {
  const p100 = getStartRealConfirmMessage(100);
  const p500 = getStartRealConfirmMessage(500);
  assert.match(p100, /100 participants/);
  assert.match(p500, /500 participants/);
  assert.match(p100, /supprimées définitivement/i);
  assert.match(p100, /votes/i);
  assert.match(p100, /question 1/i);
  assert.doesNotMatch(p100, /conservées/i);
  const freeMsg = getStartRealFreeConfirmMessage();
  assert.match(freeMsg, /10 participants/);
  assert.match(freeMsg, /Aucun paiement|ne sera consommé/i);
  assert.doesNotMatch(freeMsg, /1 activation sera consommée/);
});

test("Clear marqueurs seulement TEST → RÉEL", () => {
  assert.equal(
    shouldClearParticipantMarkersOnStartReal({
      wasTestMode: true,
      isLiveConsumedNow: true,
    }),
    true,
  );
  assert.equal(
    shouldClearParticipantMarkersOnStartReal({
      wasTestMode: false,
      isLiveConsumedNow: true,
    }),
    false,
    "déjà RÉEL / refresh : pas de clear",
  );
  assert.equal(
    shouldClearParticipantMarkersOnStartReal({
      wasTestMode: true,
      isLiveConsumedNow: false,
    }),
    false,
  );
});

test("clearParticipantRepetitionMarkers retire vote + lead keys", () => {
  /** @type {Record<string, string>} */
  const store = {
    [votedPollLocalStorageKey("p1")]: "true",
    [votedOptionsLocalStorageKey("p1")]: '["o1"]',
    avote_lead_draft_v1_p1_sess: "{}",
    avote_lead_submitted_v1_p1_sess: "1",
    other: "keep",
  };
  const ls = {
    removeItem(k) {
      delete store[k];
    },
  };
  const ss = {
    removeItem(k) {
      delete store[k];
    },
  };
  clearParticipantRepetitionMarkers({
    pollIds: ["p1"],
    voterSessionId: "sess",
    localStorage: /** @type {any} */ (ls),
    sessionStorage: /** @type {any} */ (ss),
    leadDraftKeyFn: (pollId, sid) => `avote_lead_draft_v1_${pollId}_${sid}`,
    leadSubmittedKeyFn: (pollId, sid) =>
      `avote_lead_submitted_v1_${pollId}_${sid}`,
  });
  assert.equal(store[votedPollLocalStorageKey("p1")], undefined);
  assert.equal(store[votedOptionsLocalStorageKey("p1")], undefined);
  assert.equal(store.avote_lead_draft_v1_p1_sess, undefined);
  assert.equal(store.avote_lead_submitted_v1_p1_sess, undefined);
  assert.equal(store.other, "keep");
});

test("Régie source : getStartRealConfirmMessage + free", () => {
  const src = readFileSync(
    join(here, "../app/admin/event/[eventId]/page.jsx"),
    "utf8",
  );
  assert.ok(src.includes("getStartRealConfirmMessage"));
  assert.ok(src.includes("getStartRealFreeConfirmMessage"));
  assert.equal(src.includes("données de la répétition (votes, leads, tirages) sont conservées"), false);
});

test("Clear aussi au retour après transition, sans effacer un RÉEL déjà connu", () => {
  assert.equal(
    shouldClearParticipantMarkersAfterEventMode({
      wasTestMode: false,
      storedMode: "test",
      isLiveConsumedNow: true,
    }),
    true,
  );
  assert.equal(
    shouldClearParticipantMarkersAfterEventMode({
      wasTestMode: false,
      storedMode: "real",
      isLiveConsumedNow: true,
    }),
    false,
  );
  assert.equal(
    shouldClearParticipantMarkersAfterEventMode({
      wasTestMode: false,
      storedMode: null,
      isLiveConsumedNow: true,
    }),
    false,
  );
});

test("ancien marqueur sans clé de mode : le serveur peut corriger", () => {
  assert.equal(
    shouldReconcileLocalMarkersWithServer({
      isLiveConsumedNow: true,
      storedMode: null,
    }),
    true,
  );
  assert.equal(
    shouldReconcileLocalMarkersWithServer({
      isLiveConsumedNow: true,
      storedMode: "real",
    }),
    false,
  );
  assert.equal(
    shouldReconcileLocalMarkersWithServer({
      isLiveConsumedNow: false,
      storedMode: "test",
    }),
    false,
  );
});

test("rejeu TEST : compteur de participation retombé à zéro", () => {
  assert.equal(
    didTestPollParticipationWipe({
      isTestMode: true,
      previousPollId: "p1",
      nextPollId: "p1",
      previousVotersCount: 3,
      nextVotersCount: 0,
    }),
    true,
  );
  assert.equal(
    didTestPollParticipationWipe({
      isTestMode: true,
      previousPollId: "p1",
      nextPollId: "p1",
      previousVotersCount: 3,
      nextVotersCount: 3,
    }),
    false,
  );
  assert.equal(
    didTestPollParticipationWipe({
      isTestMode: false,
      previousPollId: "p1",
      nextPollId: "p1",
      previousVotersCount: 3,
      nextVotersCount: 0,
    }),
    false,
  );
});

test("mesure simulée : 5 actions de régie TEST, 1 seul rejeu", () => {
  const actions = [
    { previousVotersCount: 2, nextVotersCount: 2 },
    { previousVotersCount: 2, nextVotersCount: 2 },
    { previousVotersCount: 2, nextVotersCount: 2 },
    { previousVotersCount: 2, nextVotersCount: 0 },
    { previousVotersCount: 0, nextVotersCount: 1 },
  ];
  const rechecks = actions.filter((row) =>
    didTestPollParticipationWipe({
      isTestMode: true,
      previousPollId: "p1",
      nextPollId: "p1",
      ...row,
    }),
  ).length;
  assert.equal(rechecks, 1);
});

test("collectStartRealPollIds couvre catalogue et historique", () => {
  assert.deepEqual(
    collectStartRealPollIds({
      catalogPolls: [{ id: "c1" }, { id: "c2" }],
      pastPolls: [{ id: "p1" }],
      extraIds: ["c1", "a1"],
    }),
    ["c1", "c2", "p1", "a1"],
  );
});

test("mode événement isolé par eventId", () => {
  const store = {};
  const ls = {
    getItem(k) {
      return store[k] ?? null;
    },
    setItem(k, v) {
      store[k] = String(v);
    },
  };
  writeStoredEventMode("evt-a", false, ls);
  writeStoredEventMode("evt-b", true, ls);
  assert.equal(readStoredEventMode("evt-a", ls), "test");
  assert.equal(readStoredEventMode("evt-b", ls), "real");
  assert.equal(store[eventModeStorageKey("evt-a")], "test");
});

test("signal explicite de rejeu TEST", () => {
  assert.equal(readParticipationResetPollId({ participationResetPollId: " p1 " }), "p1");
  assert.equal(readParticipationResetPollId({ votersCount: 0 }), "");
  assert.equal(readParticipationResetPollId(null), "");
});

test("catalogue TEST : le serveur peut corriger un marqueur local", () => {
  assert.equal(
    shouldReconcileSelfServiceMarkersWithServer({
      isLiveConsumedNow: false,
      storedMode: "test",
    }),
    true,
  );
  assert.equal(
    shouldReconcileSelfServiceMarkersWithServer({
      isLiveConsumedNow: true,
      storedMode: "real",
    }),
    false,
  );
});

test("Join source : clear marqueurs au start-real", () => {
  const src = readFileSync(join(here, "../components/JoinLiveHub.jsx"), "utf8");
  assert.ok(src.includes("shouldClearParticipantMarkersAfterEventMode"));
  assert.ok(src.includes("clearParticipantRepetitionMarkers"));
  assert.ok(src.includes("collectStartRealPollIds"));
  assert.ok(src.includes("storageResetRevision"));
  const pollSrc = readFileSync(join(here, "../components/PollExperience.jsx"), "utf8");
  assert.ok(pollSrc.includes("shouldClearParticipantMarkersAfterEventMode"));
  assert.ok(pollSrc.includes("body.participated === false"));
  assert.ok(src.includes("readParticipationResetPollId"));
  assert.ok(src.includes("shouldReconcileSelfServiceMarkersWithServer"));
  assert.equal(src.includes("didTestPollParticipationWipe"), false);
  assert.ok(pollSrc.includes("readParticipationResetPollId"));
  assert.equal(pollSrc.includes("didTestPollParticipationWipe"), false);
  assert.equal(pollSrc.includes("parentLiveRevision, eventModeUi.isLiveConsumed"), false);
  assert.ok(src.includes("/participation-status"));
  assert.ok(pollSrc.includes("testReloadCheck"));
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests start-real-reset-client OK");
