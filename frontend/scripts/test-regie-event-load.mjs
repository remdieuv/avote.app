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
  isOrganizerOpenTextResults,
  isOrganizerWordCloudResults,
  mergeRegiePollUpdated,
  protectLiveMergeAgainstStaleGet,
  REGIE_LIVE_REFETCH_DEBOUNCE_MS,
  REGIE_LIVE_REFETCH_MAX_WAIT_MS,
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
  assert.match(pageSrc, /mergeRegiePollUpdated/);
  assert.match(pageSrc, /protectLiveMergeAgainstStaleGet/);
  assert.match(pageSrc, /REGIE_LIVE_REFETCH_MAX_WAIT_MS/);
  assert.match(pageSrc, /socketHasConnectedRef/);
  assert.match(pageSrc, /fetchEventRef\.current\(\{ silent: true \}\)/);
  const panelSrc = readFileSync(
    join(here, "../components/results/LotBResults.jsx"),
    "utf8",
  );
  assert.match(panelSrc, /poll\?\.contributionLiveSeq/);
  assert.match(panelSrc, /\/polls\/\$\{poll\.id\}\/contributions/);
});

const normalizeOptions = (options) =>
  (Array.isArray(options) ? options : []).map((o) => ({
    ...o,
    voteCount: Number(o?.voteCount ?? o?.votes ?? 0) || 0,
  }));
const optionCount = (o) => Number(o?.voteCount ?? o?.votes ?? 0) || 0;

test("poll_updated régie : contribution texte, nuage, classement, note", () => {
  const text = mergeRegiePollUpdated(
    {
      id: "t1",
      type: "OPEN_TEXT",
      voteCount: 1,
      openTextResults: { contributionCount: 1, pendingCount: 1 },
    },
    {
      id: "t1",
      type: "OPEN_TEXT",
      votersCount: 2,
      openTextResults: { contributionCount: 2, pendingCount: 1 },
      options: [],
    },
    normalizeOptions,
    optionCount,
  );
  assert.equal(text.voteCount, 2);
  assert.equal(text.openTextResults.contributionCount, 2);
  assert.equal(text.contributionLiveSeq, 1);

  const publicText = mergeRegiePollUpdated(
    {
      id: "t2",
      type: "OPEN_TEXT",
      voteCount: 3,
      openTextResults: {
        contributionCount: 3,
        pendingCount: 2,
        approvedCount: 1,
        hiddenCount: 0,
      },
    },
    {
      id: "t2",
      type: "OPEN_TEXT",
      votersCount: 0,
      openTextResults: {
        publicEnabled: false,
        contributionCount: null,
        approvedCount: null,
        featuredText: null,
        items: [],
      },
      options: [],
    },
    normalizeOptions,
    optionCount,
  );
  assert.equal(publicText.voteCount, 3);
  assert.equal(publicText.openTextResults.contributionCount, 3);
  assert.equal(publicText.openTextResults.pendingCount, 2);
  assert.equal(publicText.contributionLiveSeq, 1);
  assert.equal(isOrganizerOpenTextResults(publicText.openTextResults), true);

  const cloud = mergeRegiePollUpdated(
    {
      id: "w1",
      type: "WORD_CLOUD",
      voteCount: 0,
      wordCloudResults: {
        participantCount: 0,
        pendingCount: 0,
        approvedTermCount: 0,
        termPage: [],
        terms: [],
      },
    },
    {
      id: "w1",
      type: "WORD_CLOUD",
      votersCount: 1,
      wordCloudResults: {
        participantCount: 1,
        pendingCount: 1,
        approvedTermCount: 0,
        termPage: [{ term: "eau" }],
        terms: [],
      },
      options: [],
    },
    normalizeOptions,
    optionCount,
  );
  assert.equal(cloud.voteCount, 1);
  assert.equal(cloud.wordCloudResults.participantCount, 1);

  const publicCloud = mergeRegiePollUpdated(
    {
      id: "w2",
      type: "WORD_CLOUD",
      voteCount: 4,
      wordCloudResults: {
        participantCount: 4,
        pendingCount: 2,
        approvedTermCount: 1,
        termPage: [{ term: "sol" }],
        terms: [{ term: "sol", count: 1 }],
      },
    },
    {
      id: "w2",
      type: "WORD_CLOUD",
      votersCount: 1,
      wordCloudResults: {
        participantCount: 1,
        pendingCount: 2,
        terms: [{ term: "eau", count: 1, status: "APPROVED" }],
        approvedOccurrences: 1,
      },
      options: [],
    },
    normalizeOptions,
    optionCount,
  );
  assert.equal(publicCloud.voteCount, 4);
  assert.equal(publicCloud.wordCloudResults.participantCount, 4);
  assert.equal(publicCloud.wordCloudResults.pendingCount, 2);
  assert.equal(publicCloud.wordCloudResults.terms[0].term, "eau");

  const publicCloudPending = mergeRegiePollUpdated(
    {
      id: "w3",
      type: "WORD_CLOUD",
      voteCount: 1,
      wordCloudResults: {
        participantCount: 1,
        pendingCount: 1,
        approvedTermCount: 0,
        hiddenCount: 0,
        termPage: [{ term: "interactivite" }],
        terms: [],
      },
    },
    {
      id: "w3",
      type: "WORD_CLOUD",
      votersCount: 2,
      wordCloudResults: {
        participantCount: 0,
        pendingCount: 2,
        hiddenCount: 0,
        terms: [],
        approvedOccurrences: 0,
      },
      options: [],
    },
    normalizeOptions,
    optionCount,
  );
  assert.equal(publicCloudPending.wordCloudResults.pendingCount, 2);
  assert.equal(publicCloudPending.wordCloudResults.participantCount, 1);
  assert.equal(publicCloudPending.contributionLiveSeq, 1);
  assert.equal(publicCloud.contributionLiveSeq, 1);
  assert.equal(isOrganizerWordCloudResults(publicCloud.wordCloudResults), true);

  const ranking = mergeRegiePollUpdated(
    { id: "r1", type: "RANKING", voteCount: 0 },
    {
      id: "r1",
      type: "RANKING",
      votersCount: 3,
      rankingResults: { participantCount: 3, ranking: [{ optionId: "a" }] },
      options: [],
    },
    normalizeOptions,
    optionCount,
  );
  assert.equal(ranking.voteCount, 3);
  assert.equal(ranking.rankingResults.participantCount, 3);

  const rating = mergeRegiePollUpdated(
    { id: "n1", type: "RATING", voteCount: 0 },
    {
      id: "n1",
      type: "RATING",
      ratingResults: { average: 4.5, count: 2 },
      options: [{ id: "o1", votes: 2 }],
    },
    normalizeOptions,
    optionCount,
  );
  assert.equal(rating.voteCount, 2);
  assert.equal(rating.ratingResults.average, 4.5);
});

test("GET live ancien n’écrase pas un poll_updated plus récent", () => {
  const prev = {
    liveState: "live",
    voteState: "open",
    displayState: "question",
    selfServiceOpen: true,
    polls: [
      {
        id: "p1",
        status: "ACTIVE",
        voteCount: 4,
        ratingResults: { average: 5 },
        rankingResults: { participantCount: 4 },
        openTextResults: { contributionCount: 4 },
        wordCloudResults: { participantCount: 4 },
      },
    ],
    advancedQuizzes: [
      {
        id: "q1",
        status: "RUNNING",
        participationOpen: false,
        selfServiceVisible: false,
        startedAttempts: 7,
        completedAttempts: 2,
      },
    ],
  };
  const merged = {
    liveState: "waiting",
    voteState: "closed",
    displayState: "waiting",
    selfServiceOpen: false,
    polls: [
      {
        id: "p1",
        status: "CLOSED",
        voteCount: 1,
        ratingResults: { average: 1 },
        rankingResults: { participantCount: 1 },
      },
    ],
    advancedQuizzes: [
      {
        id: "q1",
        status: "RUNNING",
        participationOpen: true,
        selfServiceVisible: true,
        startedAttempts: 1,
        completedAttempts: 0,
      },
    ],
  };
  const protectedMerge = protectLiveMergeAgainstStaleGet(prev, merged, {
    fetchStartedAt: 1000,
    eventTouchedAt: 1500,
    pollTouchedAt: { p1: 1600 },
  });
  assert.equal(protectedMerge.polls[0].voteCount, 4);
  assert.equal(protectedMerge.polls[0].ratingResults.average, 5);
  assert.equal(protectedMerge.polls[0].rankingResults.participantCount, 4);
  assert.equal(protectedMerge.polls[0].openTextResults.contributionCount, 4);
  assert.equal(protectedMerge.polls[0].wordCloudResults.participantCount, 4);
  assert.equal(protectedMerge.polls[0].status, "ACTIVE");
  assert.equal(protectedMerge.selfServiceOpen, true);
  assert.equal(protectedMerge.liveState, "live");
  assert.equal(protectedMerge.voteState, "open");
  assert.equal(protectedMerge.displayState, "question");
  assert.equal(protectedMerge.advancedQuizzes[0].startedAttempts, 7);
  assert.equal(protectedMerge.advancedQuizzes[0].selfServiceVisible, false);

  const fresh = protectLiveMergeAgainstStaleGet(prev, merged, {
    fetchStartedAt: 2000,
    eventTouchedAt: 1500,
    pollTouchedAt: { p1: 1600 },
  });
  assert.equal(fresh.polls[0].voteCount, 1);
  assert.equal(fresh.liveState, "waiting");
  assert.equal(fresh.selfServiceOpen, false);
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
      maxWaitMs: 80,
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

async function testMaxWaitAndReconnect() {
  const name =
    "flux continu 10s plafonné ; notification pendant GET ; reconnexion";
  try {
    assert.equal(REGIE_LIVE_REFETCH_MAX_WAIT_MS, 2500);
    let calls = 0;
    const controller = createLiveReconcileController({
      debounceMs: 1200,
      maxWaitMs: 2500,
      runFetch: async () => {
        calls += 1;
      },
    });
    const started = Date.now();
    controller.schedule();
    while (Date.now() - started < 10000) {
      controller.schedule();
      await new Promise((r) => setTimeout(r, 400));
    }
    assert.ok(
      calls >= 3,
      `un flux de 10 s doit réconcilier malgré le debounce, obtenu ${calls}`,
    );
    assert.ok(
      calls <= 6,
      `le plafond ne doit pas relancer un GET à chaque notification, obtenu ${calls}`,
    );
    await new Promise((r) => setTimeout(r, 2700));
    controller.cancel();

    let release = () => {};
    let inflightCalls = 0;
    const inflight = createLiveReconcileController({
      debounceMs: 15,
      maxWaitMs: 40,
      runFetch: () =>
        new Promise((resolve) => {
          inflightCalls += 1;
          release = resolve;
        }),
    });
    inflight.schedule();
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(inflightCalls, 1);
    inflight.schedule();
    release();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(inflightCalls, 2);
    release();

    let organizerA = 0;
    let organizerB = 0;
    let releaseOrg = () => {};
    const organizers = createLiveReconcileController({
      debounceMs: 20,
      maxWaitMs: 50,
      runFetch: () =>
        new Promise((resolve) => {
          organizerA += 1;
          organizerB += 1;
          releaseOrg = resolve;
        }),
    });
    organizers.schedule();
    organizers.schedule();
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(organizerA, 1);
    organizers.schedule();
    organizers.schedule();
    releaseOrg();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(organizerB, 2);
    releaseOrg();
    organizers.cancel();

    const pageSrc = readFileSync(
      join(here, "../app/admin/event/[eventId]/page.jsx"),
      "utf8",
    );
    assert.match(
      pageSrc,
      /if \(socketHasConnectedRef\.current\) \{\s*liveEventTouchedAtRef\.current = Date\.now\(\);\s*void fetchEventRef\.current\(\{ silent: true \}\);/s,
    );
    inflight.cancel();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

await testReconcile();
await testMaxWaitAndReconnect();

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests regie-event-load OK");
