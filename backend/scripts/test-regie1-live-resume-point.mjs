/**
 * REGIE.1 — point de reprise et gardes de retour sur une question passée.
 * Exécution : node backend/scripts/test-regie1-live-resume-point.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  parseLiveResumePoint,
  buildLiveResumePoint,
  resolveLiveResumePoint,
  evaluateReprojectResultsGate,
  evaluateReopenVoteGate,
  buildResumeRestoreData,
} = require("../lib/liveResumePoint.js");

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

const polls = [
  { id: "q2", status: "CLOSED" },
  { id: "q5", status: "ACTIVE" },
];
const liveEvent = {
  id: "e1",
  activePollId: "q5",
  voteState: "CLOSED",
  displayState: "RESULTS",
  screenDisplayState: "RESULTS",
  liveState: "RESULTS",
  isLocked: false,
};
const pastPoll = { id: "q2", status: "CLOSED", type: "SINGLE_CHOICE", leadEnabled: false };

test("structure JSON : formes invalides ignorées", () => {
  assert.equal(parseLiveResumePoint(null), null);
  assert.equal(parseLiveResumePoint([]), null);
  assert.equal(parseLiveResumePoint({ pollId: "q5" }), null);
  assert.equal(
    parseLiveResumePoint({ pollId: "q5", voteState: "OPEN", displayState: "PAUSE" }),
    null,
  );
  assert.deepEqual(
    parseLiveResumePoint({
      pollId: "q5",
      voteState: "closed",
      displayState: "results",
      screenDisplayState: null,
      extra: 1,
    }),
    { pollId: "q5", voteState: "CLOSED", displayState: "RESULTS", screenDisplayState: null },
  );
});

test("capture : vote ouvert mémorisé comme question, jamais rouvert ensuite", () => {
  const point = buildLiveResumePoint({
    activePollId: "q5",
    voteState: "OPEN",
    displayState: "QUESTION",
    screenDisplayState: null,
  });
  assert.deepEqual(point, {
    pollId: "q5",
    voteState: "OPEN",
    displayState: "QUESTION",
    screenDisplayState: null,
  });
  const restored = buildResumeRestoreData(point, { type: "SINGLE_CHOICE" }, (v, d) => `${v}/${d}`);
  assert.equal(restored.voteState, "CLOSED");
  assert.equal(restored.displayState, "QUESTION");
  assert.equal(restored.activePollId, "q5");
});

test("point de reprise : question supprimée ou archivée ignorée", () => {
  const raw = { pollId: "q5", voteState: "CLOSED", displayState: "RESULTS" };
  assert.ok(resolveLiveResumePoint(raw, polls));
  assert.equal(resolveLiveResumePoint(raw, [{ id: "q2", status: "CLOSED" }]), null);
  assert.equal(resolveLiveResumePoint(raw, [{ id: "q5", status: "ARCHIVED" }]), null);
});

test("reprojection : gardes vote ouvert, événement terminé, question non jouée, Lead, concours", () => {
  const base = { event: liveEvent, poll: pastPoll, selfService: false };
  assert.equal(evaluateReprojectResultsGate(base).ok, true);
  assert.equal(
    evaluateReprojectResultsGate({ ...base, event: { ...liveEvent, voteState: "OPEN" } }).status,
    409,
  );
  assert.equal(
    evaluateReprojectResultsGate({ ...base, event: { ...liveEvent, isLocked: true } }).status,
    403,
  );
  assert.equal(
    evaluateReprojectResultsGate({ ...base, event: { ...liveEvent, liveState: "FINISHED" } }).status,
    403,
  );
  assert.equal(
    evaluateReprojectResultsGate({ ...base, poll: { ...pastPoll, status: "DRAFT" } }).ok,
    false,
  );
  assert.equal(
    evaluateReprojectResultsGate({ ...base, poll: { ...pastPoll, id: "q5" } }).ok,
    false,
  );
  assert.equal(
    evaluateReprojectResultsGate({ ...base, poll: { ...pastPoll, leadEnabled: true } }).ok,
    false,
  );
  assert.equal(
    evaluateReprojectResultsGate({ ...base, poll: { ...pastPoll, type: "CONTEST_ENTRY" } }).ok,
    false,
  );
  assert.equal(evaluateReprojectResultsGate({ ...base, selfService: true }).status, 409);
});

test("réouverture : concours déjà tiré refusé, concours non tiré autorisé", () => {
  const contest = { ...pastPoll, type: "CONTEST_ENTRY", leadEnabled: true };
  const base = { event: liveEvent, poll: contest, selfService: false };
  assert.equal(evaluateReopenVoteGate({ ...base, contestDrawCount: 1 }).ok, false);
  assert.equal(evaluateReopenVoteGate({ ...base, contestDrawCount: 0 }).ok, true);
  assert.equal(
    evaluateReopenVoteGate({ ...base, poll: pastPoll, contestDrawCount: 0 }).ok,
    true,
  );
});

test("reprise : Quiz déjà révélé reste en résultats révélés ; Noir restauré côté écran", () => {
  const point = { pollId: "q5", voteState: "CLOSED", displayState: "WAITING", screenDisplayState: "BLACK" };
  const quiz = buildResumeRestoreData(point, { type: "QUIZ", quizRevealed: true }, (v, d) => d);
  assert.equal(quiz.displayState, "RESULTS");
  assert.equal(quiz.screenDisplayState, "RESULTS");
  const plain = buildResumeRestoreData(point, { type: "SINGLE_CHOICE" }, (v, d) => d);
  assert.equal(plain.displayState, "WAITING");
  assert.equal(plain.screenDisplayState, "BLACK");
  assert.equal(plain.voteState, "CLOSED");
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — REGIE.1 point de reprise");
