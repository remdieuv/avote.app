/**
 * V1I.C.4 — visibilité indépendante, reprise, résultat, protections serveur.
 * node backend/scripts/test-v1i-c4-quiz-visibility.mjs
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
  transitionAdvancedQuiz,
} = require("../lib/advancedQuizService.js");
const { payloadLeaksCorrection } = require("../lib/advancedQuizCorrection.js");
const {
  listParticipantQuizzes,
  getParticipantQuizHome,
  startParticipantAttempt,
  getParticipantPlay,
  submitParticipantAnswer,
  openSelfServiceQuiz,
  closeSelfServiceQuiz,
  setSelfServiceQuizVisible,
} = require("../lib/advancedQuizPlay.js");

const here = dirname(fileURLToPath(import.meta.url));
const routesSrc = readFileSync(join(here, "../lib/advancedQuizRoutes.js"), "utf8");
const playSrc = readFileSync(join(here, "../lib/advancedQuizPlay.js"), "utf8");
const schemaSrc = readFileSync(join(here, "../prisma/schema.prisma"), "utf8");
const migrationSrc = readFileSync(
  join(here, "../prisma/migrations/20261224180000_v1i_c4_quiz_self_service_visible/migration.sql"),
  "utf8",
);

assert.match(schemaSrc, /selfServiceVisible Boolean/);
assert.match(migrationSrc, /ADD COLUMN "selfServiceVisible"/);
assert.doesNotMatch(migrationSrc, /DROP /);
assert.match(routesSrc, /self-service\/visibility/);
assert.match(routesSrc, /notifyEventLive/);
assert.match(playSrc, /selfServiceVisible === false/);
assert.match(playSrc, /canConsultResult/);

const prisma = new PrismaClient();
const stamp = Date.now();

function reqFor() {
  return { userId: null, cookies: {}, query: {}, headers: {} };
}

async function makeReadyQuiz(eventId, title, extras = {}) {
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
    },
  });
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
  const ready = await transitionAdvancedQuiz(prisma, {
    eventId,
    quizId,
    action: "READY",
  });
  assert.equal(ready.ok, true, ready.error);
  return quizId;
}

async function main() {
  const owner = await prisma.user.create({
    data: { email: `v1ic4-owner-${stamp}@example.test` },
  });
  const event = await prisma.event.create({
    data: {
      userId: owner.id,
      title: "V1I.C.4",
      slug: `v1ic4-${stamp}`,
      status: "LIVE",
      liveState: "WAITING",
      voteState: "CLOSED",
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      isLiveConsumed: false,
      visibility: "PRIVATE",
      participantsUsed: 0,
      participantsLimit: 20,
    },
  });

  const quizId = await makeReadyQuiz(event.id, "Visible");
  const listedReady = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
  });
  assert.equal(listedReady.quizzes.length, 0);

  const opened = await openSelfServiceQuiz(prisma, { eventId: event.id, quizId });
  assert.equal(opened.ok, true, opened.error);
  assert.equal(opened.quiz.selfServiceVisible, true);
  assert.equal(opened.quiz.participationOpen, true);

  const listedOpen = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
    voterSessionId: "sess-c4",
  });
  assert.equal(listedOpen.quizzes.length, 1);
  assert.equal(listedOpen.quizzes[0].catalogStatus, "AVAILABLE");

  const closed = await closeSelfServiceQuiz(prisma, { eventId: event.id, quizId });
  assert.equal(closed.ok, true, closed.error);
  assert.equal(closed.quiz.participationOpen, false);
  assert.equal(closed.quiz.selfServiceVisible, true);
  const listedClosed = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
  });
  assert.equal(listedClosed.quizzes.length, 1);
  assert.equal(listedClosed.quizzes[0].catalogStatus, "CLOSED");

  const reopened = await openSelfServiceQuiz(prisma, { eventId: event.id, quizId });
  assert.equal(reopened.ok, false);

  const quizOpenId = await makeReadyQuiz(event.id, "Masquable", {
    correctionPolicy: "AFTER_EACH_QUESTION",
  });
  await openSelfServiceQuiz(prisma, { eventId: event.id, quizId: quizOpenId });

  const started = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: quizOpenId,
    voterSessionId: "sess-hide",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(started.ok, true, started.error);
  const attemptId = started.play.attemptId;
  const question = started.play.question;
  const correct = await prisma.pollOption.findFirst({
    where: { pollId: question.pollId, isCorrect: true },
  });
  const answered = await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: quizOpenId,
    attemptId,
    voterSessionId: "sess-hide",
    questionId: question.id,
    optionIds: [correct.id],
    req: reqFor(),
  });
  assert.equal(answered.ok, true, answered.error);
  assert.equal(answered.play.finished, true);
  assert.equal(typeof answered.play.score, "number");
  assert.ok(Array.isArray(answered.play.corrections));
  assert.equal(answered.play.corrections[0].correct, true);
  assert.ok(answered.play.corrections[0].selectedOptionIds.length > 0);
  assert.ok(Array.isArray(answered.play.corrections[0].correctOptionIds));

  const hidden = await setSelfServiceQuizVisible(prisma, {
    eventId: event.id,
    quizId: quizOpenId,
    visible: false,
  });
  assert.equal(hidden.ok, true, hidden.error);
  assert.equal(hidden.quiz.selfServiceVisible, false);
  assert.equal(hidden.quiz.participationOpen, true);

  const listedHidden = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
    voterSessionId: "sess-hide",
  });
  assert.equal(
    listedHidden.quizzes.some((row) => row.id === quizOpenId),
    false,
  );

  const strangerHome = await getParticipantQuizHome(prisma, {
    slug: event.slug,
    quizId: quizOpenId,
    voterSessionId: "sess-other",
    req: reqFor(),
  });
  assert.equal(strangerHome.ok, false);
  assert.equal(strangerHome.status, 404);

  const ownerHome = await getParticipantQuizHome(prisma, {
    slug: event.slug,
    quizId: quizOpenId,
    voterSessionId: "sess-hide",
    req: reqFor(),
  });
  assert.equal(ownerHome.ok, true, ownerHome.error);
  assert.equal(ownerHome.home.canConsultResult, true);
  assert.equal(ownerHome.home.canStart, false);
  assert.equal(payloadLeaksCorrection(ownerHome), false);

  const beforeConsult = await prisma.advancedQuizAttempt.count({
    where: { quizId: quizOpenId, voterSessionId: "sess-hide" },
  });
  const consult = await getParticipantPlay(prisma, {
    slug: event.slug,
    quizId: quizOpenId,
    attemptId,
    voterSessionId: "sess-hide",
    req: reqFor(),
  });
  assert.equal(consult.ok, true, consult.error);
  assert.equal(consult.play.finished, true);
  const afterConsult = await prisma.advancedQuizAttempt.count({
    where: { quizId: quizOpenId, voterSessionId: "sess-hide" },
  });
  assert.equal(afterConsult, beforeConsult);

  const newAttempt = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: quizOpenId,
    voterSessionId: "sess-new",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(newAttempt.ok, false);
  assert.equal(newAttempt.status, 404);

  const resumeQuizId = await makeReadyQuiz(event.id, "Reprise masquée");
  await openSelfServiceQuiz(prisma, { eventId: event.id, quizId: resumeQuizId });
  const inProgress = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: resumeQuizId,
    voterSessionId: "sess-resume",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(inProgress.ok, true, inProgress.error);
  await setSelfServiceQuizVisible(prisma, {
    eventId: event.id,
    quizId: resumeQuizId,
    visible: false,
  });
  const resumed = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: resumeQuizId,
    voterSessionId: "sess-resume",
    intent: "resume",
    req: reqFor(),
  });
  assert.equal(resumed.ok, true, resumed.error);
  assert.equal(resumed.play.attemptId, inProgress.play.attemptId);

  const neverId = await makeReadyQuiz(event.id, "Jamais", {
    correctionPolicy: "NEVER",
  });
  await openSelfServiceQuiz(prisma, { eventId: event.id, quizId: neverId });
  const neverStart = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: neverId,
    voterSessionId: "sess-never",
    intent: "start",
    req: reqFor(),
  });
  const neverAnswer = await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: neverId,
    attemptId: neverStart.play.attemptId,
    voterSessionId: "sess-never",
    questionId: neverStart.play.question.id,
    optionIds: [neverStart.play.question.options[0].id],
    req: reqFor(),
  });
  assert.equal(neverAnswer.ok, true, neverAnswer.error);
  assert.equal(neverAnswer.play.score, undefined);
  assert.equal(neverAnswer.play.corrections, undefined);
  assert.equal(payloadLeaksCorrection(neverAnswer.play), false);

  const attemptsAfter = await prisma.advancedQuizAttempt.findMany({
    where: { quizId: quizOpenId },
  });
  assert.equal(attemptsAfter.length, 1);
  assert.equal(attemptsAfter[0].score, answered.play.score);

  console.log("OK — V1I.C.4 visibilité, reprise, résultat, confidentialité");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
