/**
 * GQ.3.2.1 — sécurisation finale de l’antenne.
 * Tests unitaires et contrôles source. Aucune base PostgreSQL n’est requise.
 * Exécution : node backend/scripts/test-gq321-antenna-lock.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  lockEventForAntenna,
  lockPollForAntenna,
  resolveNextAntennaPoll,
} = require("../lib/liveAntennaLock.js");
const { evaluatePlaylistDeleteGuards } = require("../lib/playlistPollGuards.js");

const here = dirname(fileURLToPath(import.meta.url));
const server = readFileSync(join(here, "../server.js"), "utf8");
const deleteSrc = readFileSync(join(here, "../lib/deleteEventPoll.js"), "utf8");
const lockSrc = readFileSync(join(here, "../lib/liveAntennaLock.js"), "utf8");

let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

function sliceBetween(src, start, end) {
  const from = src.indexOf(start);
  assert.ok(from >= 0, `début introuvable : ${start}`);
  const to = end ? src.indexOf(end, from + start.length) : src.length;
  assert.ok(to > from, `fin introuvable : ${end}`);
  return src.slice(from, to);
}

await test("question suivante : file actualisée, question absente ignorée", () => {
  const before = [
    { id: "q1", status: "ACTIVE", order: 0 },
    { id: "q2", status: "DRAFT", order: 1 },
    { id: "q3", status: "DRAFT", order: 2 },
  ];
  assert.equal(resolveNextAntennaPoll(before, "q1")?.id, "q2");

  const afterDelete = [
    { id: "q1", status: "ACTIVE", order: 0 },
    { id: "q3", status: "DRAFT", order: 1 },
  ];
  assert.equal(resolveNextAntennaPoll(afterDelete, "q1")?.id, "q3");
  assert.notEqual(resolveNextAntennaPoll(afterDelete, "q1")?.id, "q2");
});

await test("question suivante : ARCHIVED exclue, ordre de file conservé", () => {
  const polls = [
    { id: "q3", status: "DRAFT", order: 2 },
    { id: "q1", status: "CLOSED", order: 0 },
    { id: "q2", status: "ARCHIVED", order: 1 },
  ];
  assert.equal(resolveNextAntennaPoll(polls, "q1")?.id, "q3");
});

await test("question suivante : dernière question sans suivante", () => {
  const polls = [
    { id: "q1", status: "ACTIVE", order: 0 },
    { id: "q2", status: "ARCHIVED", order: 1 },
  ];
  assert.equal(resolveNextAntennaPoll(polls, "q1"), null);
});

await test("verrou Poll : question absente refusée", async () => {
  const tx = {
    async $queryRaw() {
      return [];
    },
  };
  assert.equal(await lockPollForAntenna(tx, "gone", "evt1"), false);
});

await test("verrou Poll : question présente de l’événement acceptée", async () => {
  const tx = {
    async $queryRaw() {
      return [{ id: "q2" }];
    },
  };
  assert.equal(await lockPollForAntenna(tx, "q2", "evt1"), true);
});

await test("verrou Event : ordre SQL Event avant écriture", async () => {
  const calls = [];
  const tx = {
    async $executeRaw(strings) {
      calls.push(String(strings[0] || strings));
    },
  };
  await lockEventForAntenna(tx, "evt1");
  assert.equal(calls.length, 1);
  assert.match(lockSrc, /FROM "Event"[\s\S]*FOR UPDATE/);
  assert.match(lockSrc, /FROM "Poll"[\s\S]*FOR UPDATE/);
  const eventAt = lockSrc.indexOf('FROM "Event"');
  const pollAt = lockSrc.indexOf('FROM "Poll"');
  assert.ok(eventAt >= 0 && pollAt > eventAt);
});

await test("suppression : question devenue active refusée", () => {
  const guard = evaluatePlaylistDeleteGuards({
    isLocked: false,
    isLiveConsumed: false,
    isActivePoll: true,
    pollOpenForVotes: false,
    articleReferenced: false,
    voteCount: 0,
    status: "ACTIVE",
    leadsCount: 0,
    contestDrawsCount: 0,
    contestWinnersCount: 0,
    quizRevealed: false,
    confirmWipeTestData: false,
  });
  assert.equal(guard.ok, false);
});

await test("suppression : relecture activePollId après verrou Event puis Poll", () => {
  const tx = deleteSrc.slice(deleteSrc.indexOf("return prisma.$transaction"));
  const eventLock = tx.indexOf('FROM "Event"');
  const pollLock = tx.indexOf('FROM "Poll"');
  const snapshot = tx.indexOf("loadDeleteGuardSnapshot");
  assert.ok(eventLock >= 0 && pollLock > eventLock && snapshot > pollLock);
  assert.match(tx, /isActivePoll/);
});

await test("DRAFT : ouverture refuse seulement ARCHIVED", () => {
  const open = sliceBetween(
    server,
    'app.post("/polls/:pollId/open"',
    'app.post("/polls/:pollId/close"',
  );
  assert.match(open, /lockEventForAntenna/);
  assert.match(open, /lockPollForAntenna/);
  assert.match(open, /fresh\.status === "ARCHIVED"/);
  assert.doesNotMatch(open, /status === "DRAFT"/);
  assert.match(open, /activePollId: fresh\.id/);
  const lockAt = open.indexOf("lockEventForAntenna");
  const writeAt = open.indexOf("activePollId: fresh.id");
  const emitAt = open.indexOf("emitEventLiveUpdated");
  assert.ok(lockAt >= 0 && writeAt > lockAt && emitAt > writeAt);
});

await test("ouverture : question inexistante refusée avant émission", () => {
  const open = sliceBetween(
    server,
    'app.post("/polls/:pollId/open"',
    'app.post("/polls/:pollId/close"',
  );
  assert.match(open, /Sondage introuvable/);
  const refuseAt = open.indexOf("if (!opened.ok)");
  const emitAt = open.indexOf("emitEventLiveUpdated");
  assert.ok(refuseAt >= 0 && emitAt > refuseAt);
});

await test("next-poll et skip : relecture sous verrou, émission après succès", () => {
  const nextFn = sliceBetween(
    server,
    "async function passerAuSondageSuivant",
    "function parsePackFromStripeMetadata",
  );
  assert.match(nextFn, /prisma\.\$transaction/);
  assert.match(nextFn, /lockEventForAntenna/);
  assert.match(nextFn, /resolveNextAntennaPoll\(event\.polls, event\.activePollId\)/);
  assert.match(nextFn, /lockPollForAntenna/);
  const lockAt = nextFn.indexOf("lockEventForAntenna");
  const readAt = nextFn.indexOf("resolveNextAntennaPoll");
  const writeAt = nextFn.indexOf("activePollId: suivant.id");
  assert.ok(lockAt >= 0 && readAt > lockAt && writeAt > readAt);
  assert.doesNotMatch(nextFn, /emitEventLiveUpdated/);

  const nextRoute = sliceBetween(
    server,
    'app.post("/events/:eventId/next-poll"',
    'app.post("/events/:eventId/skip-poll"',
  );
  assert.match(nextRoute, /passerAuSondageSuivant\(eventId\)/);
  const failAt = nextRoute.indexOf("if (!result.ok)");
  const emitAt = nextRoute.indexOf("emitEventLiveUpdated");
  assert.ok(failAt >= 0 && emitAt > failAt);

  const skipRoute = sliceBetween(
    server,
    'app.post("/events/:eventId/skip-poll"',
    "Libre-service étape 1",
  );
  assert.match(skipRoute, /passerAuSondageSuivant\(eventId, \{ allowFinish: false \}\)/);
  assert.match(skipRoute, /LAST_QUESTION/);
  assert.match(skipRoute, /votesPreserved: true/);
  const skipFail = skipRoute.indexOf("if (!result.ok)");
  const skipEmit = skipRoute.indexOf("emitEventLiveUpdated");
  assert.ok(skipFail >= 0 && skipEmit > skipFail);
});

await test("résultats et display-question : cible relue sous verrou", () => {
  const results = sliceBetween(
    server,
    "async function appliquerAffichageResultats",
    "async function handlePollShowResults",
  );
  assert.match(results, /lockEventForAntenna/);
  assert.match(results, /lockPollForAntenna/);
  assert.match(results, /activePollId: poll\.id/);
  const failAt = results.indexOf("if (!applied.ok)");
  const resultsEmitAt = results.indexOf("emitEventLiveUpdated");
  assert.ok(failAt >= 0 && resultsEmitAt > failAt);

  const display = sliceBetween(
    server,
    'app.post("/polls/:pollId/display-question"',
    "app.post(",
  );
  assert.match(display, /lockEventForAntenna/);
  assert.match(display, /if \(!displayed\.ok\)/);
  const refuseAt = display.indexOf("if (!displayed.ok)");
  const displayEmitAt = display.indexOf("emitEventLiveUpdated");
  assert.ok(refuseAt >= 0 && displayEmitAt > refuseAt);
});

await test("lancement immédiat, replay TEST et tirage : pas d’antenne hors verrou", () => {
  const liveCreate = sliceBetween(
    server,
    'app.post("/events/:eventId/polls/live"',
    'app.post("/events/:eventId/next-poll"',
  );
  assert.match(liveCreate, /if \(launchNow\)/);
  assert.match(liveCreate, /lockEventForAntenna/);
  assert.match(liveCreate, /lockPollForAntenna/);
  assert.doesNotMatch(liveCreate, /if \(false && launchNow\)/);

  const replay = sliceBetween(
    server,
    'app.post("/polls/:pollId/replay-test"',
    'app.post("/polls/:pollId/display-question"',
  );
  assert.match(replay, /lockEventForAntenna/);
  assert.match(replay, /lockPollForAntenna/);
  const replayLock = replay.indexOf("lockEventForAntenna");
  const replayWrite = replay.indexOf("data: eventPatch");
  const replayEmit = replay.indexOf("emitEventLiveUpdated");
  assert.ok(replayLock >= 0 && replayWrite > replayLock && replayEmit > replayWrite);

  assert.match(server, /buildNormalizeLivePollsPlan\(\{\s*polls: lockedEvent\.polls/);
});

await test("aucune migration Prisma ni clé étrangère activePollId", () => {
  assert.doesNotMatch(lockSrc, /foreign key|FOREIGN KEY|prisma migrate/i);
  assert.doesNotMatch(server, /activePollId.*references/i);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests antenne GQ.3.2.1 OK");
