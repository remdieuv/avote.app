/**
 * PERF.4.2 — déduplication des requêtes `/join`.
 * Exécution : node frontend/scripts/test-perf-4-2-join-requests.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createJoinMetaReconcileController,
  joinCatalogPollIds,
  joinCatalogPollIdsKey,
  planJoinParticipationChecks,
  shouldApplyJoinMetaResponse,
  shouldJoinFetchMetaOnLiveEvent,
  shouldJoinFetchMetaOnSocketConnect,
  shouldKeepJoinLiveAxesFromSocket,
} from "../lib/joinParticipantSync.js";

const here = dirname(fileURLToPath(import.meta.url));
const joinSrc = readFileSync(join(here, "../components/JoinLiveHub.jsx"), "utf8");
const pollSrc = readFileSync(join(here, "../components/PollExperience.jsx"), "utf8");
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

function polls(n) {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}` }));
}

test("première visite session neuve : 6 questions à vérifier", () => {
  const needed = planJoinParticipationChecks({
    sessionId: "sess-new",
    previousSessionId: "",
    pollIds: joinCatalogPollIds(polls(6)),
    checkedPollIds: [],
    failedPollIds: [],
    locallyVotedPollIds: [],
  });
  assert.equal(needed.length, 6);
});

test("visite session existante déjà contrôlée : aucune relance", () => {
  const ids = joinCatalogPollIds(polls(6));
  const needed = planJoinParticipationChecks({
    sessionId: "sess-existing",
    previousSessionId: "sess-existing",
    pollIds: ids,
    checkedPollIds: ids,
    locallyVotedPollIds: [],
  });
  assert.deepEqual(needed, []);
});

test("participant déjà répondu : marqueur local, pas de nouvelle vague", () => {
  const needed = planJoinParticipationChecks({
    sessionId: "sess-voted",
    previousSessionId: "sess-voted",
    pollIds: ["p1", "p2"],
    checkedPollIds: [],
    locallyVotedPollIds: ["p1", "p2"],
  });
  assert.deepEqual(needed, []);
});

test("catalogue 20 questions : une vérification par question nouvelle", () => {
  const needed = planJoinParticipationChecks({
    sessionId: "sess-20",
    pollIds: joinCatalogPollIds(polls(20)),
  });
  assert.equal(needed.length, 20);
});

test("rechargement événement sans modification du catalogue", () => {
  const first = polls(6);
  const second = polls(6).map((p) => ({ ...p, label: "Question" }));
  assert.equal(joinCatalogPollIdsKey(first), joinCatalogPollIdsKey(second));
  const needed = planJoinParticipationChecks({
    sessionId: "sess-same",
    previousSessionId: "sess-same",
    pollIds: joinCatalogPollIds(second),
    checkedPollIds: joinCatalogPollIds(first),
  });
  assert.deepEqual(needed, []);
});

test("apparition d’une nouvelle question : seule celle-ci est vérifiée", () => {
  const needed = planJoinParticipationChecks({
    sessionId: "sess-new-q",
    previousSessionId: "sess-new-q",
    pollIds: joinCatalogPollIds(polls(7)),
    checkedPollIds: joinCatalogPollIds(polls(6)),
  });
  assert.deepEqual(needed, ["p7"]);
});

test("changement de session : toutes les questions sont revérifiées", () => {
  const ids = joinCatalogPollIds(polls(6));
  const needed = planJoinParticipationChecks({
    sessionId: "sess-b",
    previousSessionId: "sess-a",
    pollIds: ids,
    checkedPollIds: ids,
    locallyVotedPollIds: ids,
  });
  assert.equal(needed.length, 6);
});

test("échec d’une vérification : seule la question en échec est retentée", () => {
  const needed = planJoinParticipationChecks({
    sessionId: "sess-fail",
    previousSessionId: "sess-fail",
    pollIds: ["p1", "p2", "p3"],
    checkedPollIds: ["p1", "p2"],
    failedPollIds: ["p3"],
  });
  assert.deepEqual(needed, ["p3"]);
});

test("invalidation start-real : statuts connus oubliés", () => {
  const ids = joinCatalogPollIds(polls(6));
  const needed = planJoinParticipationChecks({
    sessionId: "sess-reset",
    previousSessionId: "sess-reset",
    pollIds: ids,
    checkedPollIds: ids,
    locallyVotedPollIds: [],
    invalidated: true,
  });
  assert.equal(needed.length, 6);
});

test("réponse HTTP obsolète ignorée ; axes socket plus récents conservés", () => {
  assert.equal(
    shouldApplyJoinMetaResponse({ generation: 1, currentGeneration: 2 }),
    false,
  );
  assert.equal(
    shouldApplyJoinMetaResponse({ generation: 2, currentGeneration: 2 }),
    true,
  );
  assert.equal(
    shouldKeepJoinLiveAxesFromSocket({
      fetchStartedAt: 1000,
      liveTouchedAt: 1500,
    }),
    true,
  );
  assert.equal(
    shouldKeepJoinLiveAxesFromSocket({
      fetchStartedAt: 2000,
      liveTouchedAt: 1500,
    }),
    false,
  );
});

test("connect socket sans GET ; snapshot et live conservent la réconciliation", () => {
  assert.equal(shouldJoinFetchMetaOnSocketConnect(), false);
  assert.equal(shouldJoinFetchMetaOnLiveEvent(), true);
  assert.match(joinSrc, /shouldJoinFetchMetaOnSocketConnect/);
  assert.match(joinSrc, /shouldJoinFetchMetaOnLiveEvent/);
  assert.match(joinSrc, /metaReconcileRef/);
  assert.match(joinSrc, /liveTouchedAtRef/);
  assert.equal(
    /function onConnect\(\) \{[\s\S]*?void fetchMeta\(\);/.test(joinSrc),
    false,
  );
  assert.match(joinSrc, /join_event/);
});

test("PollExperience conserve participation-status à l’ouverture", () => {
  assert.match(pollSrc, /participation-status/);
});

test("JoinLiveHub conserve la planification PERF.4.2", () => {
  assert.match(joinSrc, /planJoinParticipationChecks/);
  assert.match(joinSrc, /participationEpoch/);
  assert.match(joinSrc, /shouldReconcileLocalMarkersWithServer/);
});

test("protections serveur hors de ce lot", () => {
  assert.equal(joinSrc.includes("prisma"), false);
});

async function testReconcile() {
  const name =
    "notifications rapprochées : un GET à la fois puis suivi ; reconnexion";
  try {
    let calls = 0;
    let release = () => {};
    const controller = createJoinMetaReconcileController(
      () =>
        new Promise((resolve) => {
          calls += 1;
          release = resolve;
        }),
    );
    const first = controller.schedule();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(calls, 1);
    void controller.schedule();
    release();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(calls, 2);
    release();
    await first;
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

await testReconcile();

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests PERF.4.2 OK");
