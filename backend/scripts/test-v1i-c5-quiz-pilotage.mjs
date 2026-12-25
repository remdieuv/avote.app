/**
 * V1I.C.5 — détection automatique, pause, reprise, clôture, tentatives, visibilité.
 * node backend/scripts/test-v1i-c5-quiz-pilotage.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const {
  createAdvancedQuiz,
  createMemberQuestion,
  updateAdvancedQuiz,
  listEventQuizzes,
  quizIsReady,
  loadQuizForOwner,
} = require("../lib/advancedQuizService.js");
const {
  listParticipantQuizzes,
  getParticipantQuizHome,
  startParticipantAttempt,
  submitParticipantAnswer,
  openSelfServiceQuiz,
  pauseSelfServiceQuiz,
  finishSelfServiceQuiz,
  closeSelfServiceQuiz,
  setSelfServiceQuizVisible,
} = require("../lib/advancedQuizPlay.js");
const { advancedQuizLivePlayEnabled } = require("../lib/advancedQuizPlayFlags.js");

const here = dirname(fileURLToPath(import.meta.url));
const routesSrc = readFileSync(join(here, "../lib/advancedQuizRoutes.js"), "utf8");
const playSrc = readFileSync(join(here, "../lib/advancedQuizPlay.js"), "utf8");
const flagsSrc = readFileSync(join(here, "../lib/advancedQuizPlayFlags.js"), "utf8");

assert.equal(advancedQuizLivePlayEnabled(), false);
assert.match(routesSrc, /self-service\/pause/);
assert.match(routesSrc, /self-service\/finish/);
assert.match(routesSrc, /livePlayEnabled: false/);
assert.doesNotMatch(flagsSrc, /process\.env/);
assert.match(playSrc, /quizParticipationPaused/);

const prisma = new PrismaClient();
const stamp = Date.now();

function reqFor() {
  return { userId: null, cookies: {}, query: {}, headers: {} };
}

async function makeQuiz(eventId, title, extras = {}) {
  const created = await createAdvancedQuiz(prisma, { eventId, title });
  assert.equal(created.ok, true, created.error);
  const quizId = created.quiz.id;
  await updateAdvancedQuiz(prisma, {
    eventId,
    quizId,
    body: {
      playMode: extras.playMode || "KNOWLEDGE",
      correctionPolicy: extras.correctionPolicy || "AFTER_EACH_QUESTION",
      identityMode: "GENERATED_PSEUDO",
      maxAttempts: extras.maxAttempts || 1,
    },
  });
  if (extras.withQuestion !== false) {
    const q1 = await createMemberQuestion(prisma, {
      eventId,
      quizId,
      body: {
        question: "2+2 ?",
        options: ["3", "4"],
        correctOrders: [1],
        explanation: "Deux plus deux font quatre.",
      },
    });
    assert.equal(q1.ok, true, q1.error);
  }
  return quizId;
}

async function answerCorrect(event, quizId, sessionId) {
  const started = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId,
    voterSessionId: sessionId,
    intent: "start",
    req: reqFor(),
  });
  assert.equal(started.ok, true, started.error);
  const question = started.play.question;
  const correct = await prisma.pollOption.findFirst({
    where: { pollId: question.pollId, isCorrect: true },
  });
  const answered = await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId,
    attemptId: started.play.attemptId,
    voterSessionId: sessionId,
    questionId: question.id,
    optionIds: [correct.id],
    req: reqFor(),
  });
  assert.equal(answered.ok, true, answered.error);
  return answered;
}

async function main() {
  const owner = await prisma.user.create({
    data: { email: `v1ic5-owner-${stamp}@example.test` },
  });
  const event = await prisma.event.create({
    data: {
      userId: owner.id,
      title: "V1I.C.5",
      slug: `v1ic5-${stamp}`,
      status: "LIVE",
      liveState: "WAITING",
      voteState: "CLOSED",
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      isLiveConsumed: true,
      visibility: "PRIVATE",
      participantsUsed: 0,
      participantsLimit: 20,
    },
  });

  const incompleteId = await makeQuiz(event.id, "Incomplet", { withQuestion: false });
  const incomplete = await loadQuizForOwner(prisma, event.id, incompleteId);
  assert.equal(quizIsReady(incomplete), false);
  const listedIncomplete = await listEventQuizzes(prisma, event.id);
  assert.equal(listedIncomplete.find((row) => row.id === incompleteId)?.ready, false);
  const openIncomplete = await openSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: incompleteId,
  });
  assert.equal(openIncomplete.ok, false);

  const readyId = await makeQuiz(event.id, "Complet sans marquer prêt");
  const readyGraph = await loadQuizForOwner(prisma, event.id, readyId);
  assert.equal(readyGraph.status, "DRAFT");
  assert.equal(quizIsReady(readyGraph), true);
  const listedReady = await listEventQuizzes(prisma, event.id);
  assert.equal(listedReady.find((row) => row.id === readyId)?.ready, true);

  const opened = await openSelfServiceQuiz(prisma, { eventId: event.id, quizId: readyId });
  assert.equal(opened.ok, true, opened.error);
  assert.equal(opened.quiz.status, "RUNNING");
  assert.equal(opened.quiz.participationOpen, true);
  assert.equal(opened.quiz.locked, true);

  const first = await answerCorrect(event, readyId, "sess-a");
  assert.equal(first.play.finished, true);
  const scoreA = first.play.score;
  const second = await answerCorrect(event, readyId, "sess-b");
  assert.equal(second.play.finished, true);
  const attemptsBeforePause = await prisma.advancedQuizAttempt.count({
    where: { quizId: readyId },
  });
  assert.equal(attemptsBeforePause, 2);

  const replay = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: readyId,
    voterSessionId: "sess-a",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(replay.ok, false);

  const inProgress = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: readyId,
    voterSessionId: "sess-c",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(inProgress.ok, true, inProgress.error);

  const paused = await pauseSelfServiceQuiz(prisma, { eventId: event.id, quizId: readyId });
  assert.equal(paused.ok, true, paused.error);
  assert.equal(paused.quiz.participationOpen, false);
  assert.equal(paused.quiz.finalizeDeadlineAt, null);
  assert.equal(paused.quiz.status, "RUNNING");

  const blocked = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: readyId,
    voterSessionId: "sess-d",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(blocked.ok, false);

  const listedPaused = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
    voterSessionId: "sess-d",
  });
  const pausedCard = listedPaused.quizzes.find((row) => row.id === readyId);
  assert.equal(pausedCard.catalogStatus, "PAUSED");
  assert.equal(
    pausedCard.participationMessage,
    "Les participations sont temporairement suspendues.",
  );

  const resumedAttempt = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: readyId,
    voterSessionId: "sess-c",
    intent: "resume",
    req: reqFor(),
  });
  assert.equal(resumedAttempt.ok, true, resumedAttempt.error);
  assert.equal(resumedAttempt.play.attemptId, inProgress.play.attemptId);

  const hidden = await setSelfServiceQuizVisible(prisma, {
    eventId: event.id,
    quizId: readyId,
    visible: false,
  });
  assert.equal(hidden.ok, true, hidden.error);
  assert.equal(hidden.quiz.participationOpen, false);
  const listedHidden = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
  });
  assert.equal(
    listedHidden.quizzes.some((row) => row.id === readyId),
    false,
  );
  await setSelfServiceQuizVisible(prisma, {
    eventId: event.id,
    quizId: readyId,
    visible: true,
  });

  const resumed = await openSelfServiceQuiz(prisma, { eventId: event.id, quizId: readyId });
  assert.equal(resumed.ok, true, resumed.error);
  assert.equal(resumed.quiz.participationOpen, true);
  assert.equal(resumed.quiz.participationClosedAt, null);

  const afterResume = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: readyId,
    voterSessionId: "sess-d",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(afterResume.ok, true, afterResume.error);

  const finished = await finishSelfServiceQuiz(prisma, { eventId: event.id, quizId: readyId });
  assert.equal(finished.ok, true, finished.error);
  assert.equal(finished.quiz.status, "FINISHED");
  assert.equal(finished.quiz.participationOpen, false);
  const reopenFinished = await openSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: readyId,
  });
  assert.equal(reopenFinished.ok, false);

  const listedFinished = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
    voterSessionId: "sess-e",
  });
  const finishedCard = listedFinished.quizzes.find((row) => row.id === readyId);
  assert.equal(
    finishedCard.participationMessage,
    "Les participations à ce quiz sont terminées.",
  );

  const kept = await prisma.advancedQuizAttempt.findMany({
    where: { quizId: readyId, voterSessionId: "sess-a" },
  });
  assert.equal(kept.length, 1);
  assert.equal(kept[0].score, scoreA);
  const homeA = await getParticipantQuizHome(prisma, {
    slug: event.slug,
    quizId: readyId,
    voterSessionId: "sess-a",
    req: reqFor(),
  });
  assert.equal(homeA.ok, true, homeA.error);
  assert.equal(homeA.home.canConsultResult, true);

  const launchedLegacyId = await makeQuiz(event.id, "Deja lance");
  await prisma.advancedQuiz.update({
    where: { id: launchedLegacyId },
    data: {
      status: "RUNNING",
      startedAt: new Date(),
      participationOpen: true,
    },
  });
  const legacyPause = await pauseSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: launchedLegacyId,
  });
  assert.equal(legacyPause.ok, true, legacyPause.error);
  const legacyResume = await openSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: launchedLegacyId,
  });
  assert.equal(legacyResume.ok, true, legacyResume.error);

  const closedForeverId = await makeQuiz(event.id, "Cloture historique");
  await openSelfServiceQuiz(prisma, { eventId: event.id, quizId: closedForeverId });
  const historicalClose = await closeSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: closedForeverId,
  });
  assert.equal(historicalClose.ok, true, historicalClose.error);
  const historicalReopen = await openSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: closedForeverId,
  });
  assert.equal(historicalReopen.ok, false);

  console.log("OK — V1I.C.5 détection, pause, reprise, clôture, tentatives");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
