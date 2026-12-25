/**
 * V1I.C.6 — catalogue maxPoints, progression, résultats, pilotage inchangé.
 * node backend/scripts/test-v1i-c6-quiz-finitions.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const {
  createAdvancedQuiz,
  createMemberQuestion,
  updateAdvancedQuiz,
} = require("../lib/advancedQuizService.js");
const {
  listParticipantQuizzes,
  getParticipantQuizHome,
  startParticipantAttempt,
  submitParticipantAnswer,
  openSelfServiceQuiz,
  pauseSelfServiceQuiz,
  finishSelfServiceQuiz,
  setSelfServiceQuizVisible,
} = require("../lib/advancedQuizPlay.js");

const prisma = new PrismaClient();
const stamp = Date.now();

function reqFor() {
  return { userId: null, cookies: {}, query: {}, headers: {} };
}

async function main() {
  const owner = await prisma.user.create({
    data: { email: `v1ic6-owner-${stamp}@example.test` },
  });
  const event = await prisma.event.create({
    data: {
      userId: owner.id,
      title: "V1I.C.6",
      slug: `v1ic6-${stamp}`,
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
  const created = await createAdvancedQuiz(prisma, { eventId: event.id, title: "Culture" });
  const quizId = created.quiz.id;
  await updateAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId,
    body: {
      playMode: "COMPETITION",
      defaultTimerSec: 20,
      defaultPoints: 100,
      correctionPolicy: "AFTER_QUIZ",
    },
  });
  for (let i = 1; i <= 5; i += 1) {
    const question = await createMemberQuestion(prisma, {
      eventId: event.id,
      quizId,
      body: {
        question: `Q${i}`,
        options: ["A", "B"],
        correctOrders: [1],
      },
    });
    assert.equal(question.ok, true, question.error);
  }
  const opened = await openSelfServiceQuiz(prisma, { eventId: event.id, quizId });
  assert.equal(opened.ok, true, opened.error);

  const listed = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
    voterSessionId: "sess-c6",
  });
  const card = listed.quizzes.find((row) => row.id === quizId);
  assert.equal(card.questionCount, 5);
  assert.equal(card.maxPoints, 750);
  assert.equal(card.canStart, true);
  assert.equal(card.lastScore, null);

  const started = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId,
    voterSessionId: "sess-c6",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(started.ok, true, started.error);
  assert.equal(started.play.progressLabel, "Question 1 sur 5");

  const question = started.play.question;
  const correct = await prisma.pollOption.findFirst({
    where: { pollId: question.pollId, isCorrect: true },
  });
  let play = started.play;
  for (let i = 0; i < 5; i += 1) {
    const currentCorrect = await prisma.pollOption.findFirst({
      where: { pollId: play.question.pollId, isCorrect: true },
    });
    const answered = await submitParticipantAnswer(prisma, {
      slug: event.slug,
      quizId,
      attemptId: play.attemptId,
      voterSessionId: "sess-c6",
      questionId: play.question.id,
      optionIds: [currentCorrect.id],
      req: reqFor(),
    });
    assert.equal(answered.ok, true, answered.error);
    play = answered.play;
  }
  assert.equal(play.finished, true);
  assert.equal(typeof play.score, "number");
  const score = play.score;

  const listedDone = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
    voterSessionId: "sess-c6",
  });
  const doneCard = listedDone.quizzes.find((row) => row.id === quizId);
  assert.equal(doneCard.canConsultResult, true);
  assert.equal(doneCard.lastScore, score);
  assert.equal(doneCard.maxPoints, 750);

  const paused = await pauseSelfServiceQuiz(prisma, { eventId: event.id, quizId });
  assert.equal(paused.ok, true, paused.error);
  const hidden = await setSelfServiceQuizVisible(prisma, {
    eventId: event.id,
    quizId,
    visible: false,
  });
  assert.equal(hidden.ok, true, hidden.error);
  assert.equal(hidden.quiz.participationOpen, false);
  const listedHidden = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
  });
  assert.equal(listedHidden.quizzes.some((row) => row.id === quizId), false);

  const shown = await setSelfServiceQuizVisible(prisma, {
    eventId: event.id,
    quizId,
    visible: true,
  });
  assert.equal(shown.ok, true, shown.error);
  const finished = await finishSelfServiceQuiz(prisma, { eventId: event.id, quizId });
  assert.equal(finished.ok, true, finished.error);
  const reopen = await openSelfServiceQuiz(prisma, { eventId: event.id, quizId });
  assert.equal(reopen.ok, false);

  const home = await getParticipantQuizHome(prisma, {
    slug: event.slug,
    quizId,
    voterSessionId: "sess-c6",
    req: reqFor(),
  });
  assert.equal(home.ok, true, home.error);
  assert.equal(home.home.canConsultResult, true);
  assert.equal(home.home.lastScore, score);

  const kept = await prisma.advancedQuizAttempt.findFirst({
    where: { quizId, voterSessionId: "sess-c6" },
  });
  assert.equal(kept.score, score);

  await prisma.event.delete({ where: { id: event.id } });
  await prisma.user.delete({ where: { id: owner.id } });
  console.log("OK — V1I.C.6 backend catalogue, progression, résultats, pilotage");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
