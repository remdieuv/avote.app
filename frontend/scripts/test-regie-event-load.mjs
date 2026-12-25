/**
 * Régie — course loading / start-real → rechargement.
 * Exécution : node frontend/scripts/test-regie-event-load.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertRegieUsableAfterStartReal,
  createLiveReconcileController,
  mergeLivePollsPreservingDetails,
  mergeLiveQuizzesPreservingQuestions,
  mergeRegieLiveScopeEvent,
  REGIE_LIVE_REFETCH_DEBOUNCE_MS,
  resolveRegieSocketPollIdsKey,
  shouldClearRegieEventLoadingAfterFetch,
  shouldRefetchRegieAfterPollUpdated,
  shouldRenderRegieEventBody,
} from "../lib/regieEventLoad.js";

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

test("silent courant lève le spinner (race join_event / start-real)", () => {
  assert.equal(
    shouldClearRegieEventLoadingAfterFetch({
      generation: 1,
      currentGeneration: 2,
    }),
    false,
  );
  assert.equal(
    shouldClearRegieEventLoadingAfterFetch({
      generation: 2,
      currentGeneration: 2,
    }),
    true,
  );
});

test("corps régie dès eventData (pas de blank si loading coincé)", () => {
  assert.equal(
    shouldRenderRegieEventBody({
      eventData: { id: "e1" },
      loading: true,
    }),
    true,
  );
  assert.equal(
    shouldRenderRegieEventBody({ eventData: null, loading: true }),
    false,
  );
  assert.equal(
    shouldRenderRegieEventBody({ eventData: { id: "e1" }, loading: false }),
    true,
  );
});

test("non-régression start-real → régie utilisable (Q1 WAITING)", () => {
  const check = assertRegieUsableAfterStartReal({
    isLiveConsumed: true,
    liveState: "waiting",
    voteState: "closed",
    displayState: "waiting",
    activePollId: "p1",
    questionTimerTotalSec: 90,
    questionTimerAccumulatedSec: 0,
    questionTimerStartedAt: null,
    questionTimerIsPaused: true,
    polls: [
      { id: "p1", order: 0, status: "ACTIVE" },
      { id: "p2", order: 1, status: "DRAFT" },
    ],
  });
  assert.equal(check.ok, true, check.errors.join("; "));
  assert.equal(check.firstPollId, "p1");
});

test("non-régression : questions conservées, pas d’effacement autre event", () => {
  const bad = assertRegieUsableAfterStartReal({
    isLiveConsumed: true,
    liveState: "waiting",
    voteState: "closed",
    displayState: "waiting",
    activePollId: null,
    polls: [],
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => /playable poll/i.test(e)));
});

test("page.jsx source : génération + render body sans gate !loading", () => {
  const src = readFileSync(
    join(here, "../app/admin/event/[eventId]/page.jsx"),
    "utf8",
  );
  assert.ok(src.includes("shouldClearRegieEventLoadingAfterFetch"));
  assert.ok(src.includes("shouldRenderRegieEventBody"));
  assert.ok(src.includes("fetchEventGenerationRef"));
  assert.equal(
    src.includes("{!loading && eventData && ("),
    false,
    "ne plus conditionner le corps à !loading",
  );
});

test("P2 : pas de refetch après poll_updated ; debounce event_live", () => {
  assert.equal(shouldRefetchRegieAfterPollUpdated(), false);
  assert.ok(REGIE_LIVE_REFETCH_DEBOUNCE_MS >= 500);
  assert.equal(
    resolveRegieSocketPollIdsKey({
      consultationMode: "self_service",
      activePollId: "q1",
      polls: [{ id: "b" }, { id: "a" }],
    }),
    "a,b",
  );
  assert.equal(
    resolveRegieSocketPollIdsKey({
      consultationMode: "live",
      activePollId: "q1",
      polls: [{ id: "a" }, { id: "b" }],
    }),
    "q1",
  );
  const merged = mergeRegieLiveScopeEvent(
    {
      id: "e1",
      participantsUsed: 1,
      landingPhotos: [{ id: "ph1" }],
      polls: [],
    },
    {
      id: "e1",
      participantsUsed: 3,
      landingPhotos: [],
      polls: [{ id: "p1" }],
    },
  );
  assert.equal(merged.participantsUsed, 3);
  assert.equal(merged.landingPhotos[0].id, "ph1");
  assert.equal(merged.polls[0].id, "p1");

  const pageSrc = readFileSync(
    join(here, "../app/admin/event/[eventId]/page.jsx"),
    "utf8",
  );
  assert.match(pageSrc, /shouldRefetchRegieAfterPollUpdated/);
  assert.match(pageSrc, /REGIE_LIVE_REFETCH_DEBOUNCE_MS/);
  assert.match(pageSrc, /scope=live/);
  assert.match(pageSrc, /joinedPollRoomsRef/);
  assert.match(pageSrc, /createLiveReconcileController/);
  assert.match(pageSrc, /liveReconcileRef\.current\?\.schedule/);
});

test("merge live conserve ranking, contributions, questions et mini-site", () => {
  const mergedPolls = mergeLivePollsPreservingDetails(
    [
      {
        id: "p1",
        voteCount: 2,
        rankingResults: { participantCount: 2, ranking: [{ optionId: "a" }] },
        openTextResults: { contributionCount: 4 },
        articleReferenced: true,
      },
    ],
    [{ id: "p1", voteCount: 5, status: "ACTIVE" }],
  );
  assert.equal(mergedPolls[0].voteCount, 5);
  assert.equal(mergedPolls[0].rankingResults.participantCount, 2);
  assert.equal(mergedPolls[0].openTextResults.contributionCount, 4);
  assert.equal(mergedPolls[0].articleReferenced, true);

  const mergedQuizzes = mergeLiveQuizzesPreservingQuestions(
    [{ id: "q1", questionCount: 2, questions: [{ id: "qq1" }] }],
    [{ id: "q1", questionCount: 2, startedAttempts: 3 }],
  );
  assert.equal(mergedQuizzes[0].startedAttempts, 3);
  assert.equal(mergedQuizzes[0].questions[0].id, "qq1");

  const merged = mergeRegieLiveScopeEvent(
    {
      id: "e1",
      description: "Texte mini-site",
      landingPhotos: [{ id: "ph1" }],
      aboutPartners: [{ id: "ap1" }],
      polls: [{ id: "p1", rankingResults: { ranking: [1] } }],
      advancedQuizzes: [{ id: "q1", questions: [{ id: "qq1" }] }],
    },
    {
      id: "e1",
      participantsUsed: 4,
      landingPhotos: [],
      aboutPartners: [],
      polls: [{ id: "p1", voteCount: 9 }],
      advancedQuizzes: [{ id: "q1", startedAttempts: 1 }],
    },
  );
  assert.equal(merged.description, "Texte mini-site");
  assert.equal(merged.landingPhotos[0].id, "ph1");
  assert.equal(merged.aboutPartners[0].id, "ap1");
  assert.equal(merged.polls[0].voteCount, 9);
  assert.equal(merged.polls[0].rankingResults.ranking[0], 1);
  assert.equal(merged.advancedQuizzes[0].questions[0].id, "qq1");
});

async function testReconcile() {
  const name = "réconciliation live : un GET à la fois puis suivi si dirty";
  try {
    let calls = 0;
    /** @type {() => void} */
    let release = () => {};
    const controller = createLiveReconcileController({
      debounceMs: 20,
      runFetch: () =>
        new Promise((resolve) => {
          calls += 1;
          release = resolve;
        }),
    });
    controller.schedule();
    controller.schedule();
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(calls, 1);
    controller.schedule();
    release();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(calls, 2);
    release();
    controller.cancel();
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
console.log("\nTous les tests regie-event-load OK");
