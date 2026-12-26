/**
 * PERF.4.3 — mutualisation frontend des statuts `/join`.
 * Exécution : node frontend/scripts/test-perf-4-3-participation-batch.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  JOIN_PARTICIPATION_BATCH_MAX,
  chunkJoinParticipationPollIds,
  joinCatalogPollIds,
  planJoinParticipationChecks,
  readJoinParticipationBatch,
  shouldApplyJoinParticipationResponse,
  shouldJoinFetchMetaOnLiveEvent,
  shouldJoinFetchMetaOnSocketConnect,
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

test("nouvelle session : catalogue entier à vérifier en un lot", () => {
  const needed = planJoinParticipationChecks({
    sessionId: "sess-new",
    pollIds: joinCatalogPollIds(polls(6)),
  });
  assert.equal(needed.length, 6);
  assert.deepEqual(chunkJoinParticipationPollIds(needed), [needed]);
});

test("session existante déjà contrôlée : aucune requête", () => {
  const ids = joinCatalogPollIds(polls(6));
  const needed = planJoinParticipationChecks({
    sessionId: "sess-existing",
    previousSessionId: "sess-existing",
    pollIds: ids,
    checkedPollIds: ids,
  });
  assert.deepEqual(needed, []);
});

test("participant déjà répondu : marqueur local, pas de lot", () => {
  const needed = planJoinParticipationChecks({
    sessionId: "sess-voted",
    previousSessionId: "sess-voted",
    pollIds: ["p1", "p2"],
    locallyVotedPollIds: ["p1", "p2"],
  });
  assert.deepEqual(needed, []);
});

for (const size of [6, 20, 50, 100]) {
  test(`catalogue ${size} : une seule requête groupée`, () => {
    const needed = planJoinParticipationChecks({
      sessionId: `sess-${size}`,
      pollIds: joinCatalogPollIds(polls(size)),
    });
    assert.equal(needed.length, size);
    const chunks = chunkJoinParticipationPollIds(needed);
    assert.equal(chunks.length, 1);
    assert.equal(chunks[0].length, size);
    assert.ok(size <= JOIN_PARTICIPATION_BATCH_MAX);
  });
}

test("apparition d’une nouvelle question : seul le nouvel id part", () => {
  const needed = planJoinParticipationChecks({
    sessionId: "sess-new-q",
    previousSessionId: "sess-new-q",
    pollIds: joinCatalogPollIds(polls(7)),
    checkedPollIds: joinCatalogPollIds(polls(6)),
  });
  assert.deepEqual(needed, ["p7"]);
});

test("changement de visibilité : les ids restants déjà connus ne repartent pas", () => {
  const needed = planJoinParticipationChecks({
    sessionId: "sess-vis",
    previousSessionId: "sess-vis",
    pollIds: ["p1", "p3"],
    checkedPollIds: ["p1", "p2", "p3"],
  });
  assert.deepEqual(needed, []);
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

test("passage TEST vers RÉEL : invalidation", () => {
  const ids = joinCatalogPollIds(polls(6));
  const needed = planJoinParticipationChecks({
    sessionId: "sess-reset",
    previousSessionId: "sess-reset",
    pollIds: ids,
    checkedPollIds: ids,
    invalidated: true,
  });
  assert.equal(needed.length, 6);
});

test("échec du lot : tous les ids demandés restent en échec", () => {
  const parsed = readJoinParticipationBatch({
    requestedPollIds: ["p1", "p2"],
    statuses: null,
  });
  assert.deepEqual(parsed.failedPollIds, ["p1", "p2"]);
  assert.deepEqual(parsed.checkedPollIds, []);
});

test("réponse partielle : id absent traité comme échec", () => {
  const parsed = readJoinParticipationBatch({
    requestedPollIds: ["p1", "p2"],
    statuses: [{ pollId: "p1", participated: true }],
  });
  assert.deepEqual(parsed.participatedPollIds, ["p1"]);
  assert.deepEqual(parsed.failedPollIds, ["p2"]);
});

test("réponse HTTP obsolète ignorée", () => {
  assert.equal(
    shouldApplyJoinParticipationResponse({ generation: 1, currentGeneration: 2 }),
    false,
  );
  assert.equal(
    shouldApplyJoinParticipationResponse({ generation: 2, currentGeneration: 2 }),
    true,
  );
});

test("JoinLiveHub utilise le lot sans bloquer le catalogue", () => {
  assert.match(joinSrc, /\/events\/\$\{encodeURIComponent\(eventId\)\}\/participation-status/);
  assert.match(joinSrc, /chunkJoinParticipationPollIds/);
  assert.match(joinSrc, /shouldApplyJoinParticipationResponse/);
  assert.match(joinSrc, /planJoinParticipationChecks/);
  assert.equal(
    /\/polls\/\$\{encodeURIComponent\(pollId\)\}\/participation-status/.test(joinSrc),
    false,
  );
  assert.match(joinSrc, /selfServiceHub/);
  assert.match(joinSrc, /if \(!selfServiceHub && !pendingLegacyMarkerReconcileRef.current\) return undefined;/);
  assert.match(joinSrc, /if \(!eventId\) return undefined;/);
});

test("PollExperience conserve la vérification individuelle", () => {
  assert.match(pollSrc, /\/participation-status\?voterSessionId=/);
});

test("live classique : le hub catalogue reste réservé au libre-service", () => {
  assert.match(joinSrc, /const selfServiceHub = isSelfServiceMode/);
  assert.match(joinSrc, /embedPollSurface/);
});

test("Socket.IO : acquis PERF.4.2 conservés", () => {
  assert.equal(shouldJoinFetchMetaOnSocketConnect(), false);
  assert.equal(shouldJoinFetchMetaOnLiveEvent(), true);
  assert.match(joinSrc, /join_event/);
  assert.match(joinSrc, /metaReconcileRef/);
  assert.match(joinSrc, /participationInvalidatedRef/);
});

test("catalogue affiché indépendamment du lot de participation", () => {
  const catalogAssign = joinSrc.indexOf("setCatalogPolls(");
  const batchCall = joinSrc.indexOf("/participation-status");
  assert.ok(catalogAssign > 0);
  assert.ok(batchCall > catalogAssign);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests PERF.4.3 frontend OK");
