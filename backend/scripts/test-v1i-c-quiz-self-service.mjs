/**
 * V1I.C — parcours participant et Libre-service du Quiz avancé.
 * node backend/scripts/test-v1i-c-quiz-self-service.mjs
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
const { submitVote } = require("../lib/submitVote.js");
const { payloadLeaksCorrection } = require("../lib/advancedQuizCorrection.js");
const { advancedQuizLivePlayEnabled } = require("../lib/advancedQuizPlayFlags.js");
const {
  listParticipantQuizzes,
  getParticipantQuizHome,
  startParticipantAttempt,
  getParticipantPlay,
  submitParticipantAnswer,
  continueParticipantPlay,
  openSelfServiceQuiz,
  closeSelfServiceQuiz,
  applyAdvancedQuizSchedule,
} = require("../lib/advancedQuizPlay.js");
const { SS_FINALIZE_GRACE_MS } = require("../lib/advancedQuizScoring.js");

const here = dirname(fileURLToPath(import.meta.url));
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");
const routesSrc = readFileSync(join(here, "../lib/advancedQuizRoutes.js"), "utf8");
const flagsSrc = readFileSync(join(here, "../lib/advancedQuizPlayFlags.js"), "utf8");

assert.equal(advancedQuizLivePlayEnabled(), false);
assert.match(serverSrc, /advancedQuizPlayEnabled: false/);
assert.match(routesSrc, /playEnabled: false/);
assert.match(routesSrc, /selfServicePlayEnabled: true/);
assert.match(routesSrc, /ADVANCED_QUIZ_PLAY_DISABLED/);
assert.match(routesSrc, /ADVANCED_QUIZ_LIVE_DISABLED/);
assert.doesNotMatch(flagsSrc, /AVOTE_ADVANCED_QUIZ_SS_PLAY/);
assert.doesNotMatch(flagsSrc, /process\.env/);
assert.match(flagsSrc, /advancedQuizLivePlayEnabled/);
assert.doesNotMatch(serverSrc, /advancedQuizPlayEnabled: true/);
assert.doesNotMatch(serverSrc, /AVOTE_ADVANCED_QUIZ_SS_PLAY/);
assert.doesNotMatch(routesSrc, /AVOTE_ADVANCED_QUIZ_SS_PLAY/);

const prisma = new PrismaClient();
const stamp = Date.now();

async function makeQuiz(eventId, title, playMode, extras = {}) {
  const created = await createAdvancedQuiz(prisma, { eventId, title });
  assert.equal(created.ok, true);
  const quizId = created.quiz.id;
  await updateAdvancedQuiz(prisma, {
    eventId,
    quizId,
    body: {
      playMode,
      defaultTimerSec: playMode === "KNOWLEDGE" ? null : extras.defaultTimerSec || 20,
      correctionPolicy: extras.correctionPolicy || "AFTER_EACH_QUESTION",
      identityMode: extras.identityMode || "GENERATED_PSEUDO",
      shuffleAnswers: extras.shuffleAnswers || false,
      shuffleQuestions: extras.shuffleQuestions || false,
      allowTrainingAttempts: extras.allowTrainingAttempts || false,
      maxAttempts: extras.maxAttempts || 1,
      scheduledOpenAt: extras.scheduledOpenAt,
      scheduledCloseAt: extras.scheduledCloseAt,
    },
  });
  const q1 = await createMemberQuestion(prisma, {
    eventId,
    quizId,
    body: {
      question: extras.q1 || "2+2 ?",
      options: extras.o1 || ["3", "4", "5"],
      correctOrders: extras.c1 || [1],
      explanation: "Addition",
      points: extras.points,
    },
  });
  assert.equal(q1.ok, true);
  const q2 = await createMemberQuestion(prisma, {
    eventId,
    quizId,
    body: {
      question: "Pairs",
      options: ["2", "3", "4"],
      correctOrders: [0, 2],
    },
  });
  assert.equal(q2.ok, true);
  const ready = await transitionAdvancedQuiz(prisma, {
    eventId,
    quizId,
    action: "READY",
  });
  assert.equal(ready.ok, true);
  return quizId;
}

async function openQuiz(eventId, quizId) {
  const opened = await openSelfServiceQuiz(prisma, { eventId, quizId });
  assert.equal(opened.ok, true, opened.error);
  return opened;
}

function reqFor() {
  return { userId: null, cookies: {}, query: {}, headers: {} };
}

async function main() {
  delete process.env.AVOTE_ADVANCED_QUIZ_SS_PLAY;

  const owner = await prisma.user.create({
    data: { email: `v1ic-owner-${stamp}@example.test` },
  });
  const player = await prisma.user.create({
    data: {
      email: `v1ic-player-${stamp}@example.test`,
      emailVerifiedAt: new Date(),
      publicDisplayName: "Camille",
    },
  });
  const unverified = await prisma.user.create({
    data: { email: `v1ic-unverified-${stamp}@example.test` },
  });

  const event = await prisma.event.create({
    data: {
      userId: owner.id,
      title: "V1I.C",
      slug: `v1ic-${stamp}`,
      status: "LIVE",
      liveState: "WAITING",
      voteState: "CLOSED",
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      isLiveConsumed: true,
      visibility: "PRIVATE",
      participantsUsed: 0,
      participantsLimit: 10,
    },
  });

  const knowledgeId = await makeQuiz(event.id, "Connaissances", "KNOWLEDGE", {
    correctionPolicy: "AFTER_SS_CLOSE",
    shuffleAnswers: true,
    shuffleQuestions: true,
  });
  const timedId = await makeQuiz(event.id, "Chrono", "TIMED", {
    defaultTimerSec: 20,
    correctionPolicy: "NEVER",
  });
  const competitionId = await makeQuiz(event.id, "Competition", "COMPETITION", {
    defaultTimerSec: 20,
    correctionPolicy: "AFTER_EACH_QUESTION",
    allowTrainingAttempts: true,
    maxAttempts: 2,
  });
  const chosenId = await makeQuiz(event.id, "Pseudo", "KNOWLEDGE", {
    identityMode: "CHOSEN_PSEUDO",
    correctionPolicy: "AFTER_SS_CLOSE",
  });
  const accountId = await makeQuiz(event.id, "Compte", "KNOWLEDGE", {
    identityMode: "VERIFIED_ACCOUNT",
  });

  const hidden = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
  });
  assert.equal(hidden.ok, true);
  assert.equal(hidden.selfServicePlayEnabled, true);
  assert.equal(hidden.playEnabled, false);
  assert.equal(hidden.quizzes.length, 0);
  const stillReady = await prisma.advancedQuiz.findMany({
    where: { eventId: event.id },
    select: { status: true, participationOpen: true },
  });
  assert.equal(
    stillReady.every((quiz) => quiz.status === "READY" && quiz.participationOpen === false),
    true,
  );

  await openQuiz(event.id, knowledgeId);
  await openQuiz(event.id, timedId);
  await openQuiz(event.id, competitionId);
  await openQuiz(event.id, chosenId);
  await openQuiz(event.id, accountId);

  const listed = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
  });
  assert.equal(listed.quizzes.length, 5);
  assert.equal(listed.selfServicePlayEnabled, true);
  assert.equal(listed.playEnabled, false);
  assert.equal(
    listed.quizzes.every((quiz) => quiz.status === "RUNNING"),
    true,
  );

  const memberPoll = await prisma.poll.findFirst({
    where: { eventId: event.id, advancedQuizQuestion: { isNot: null } },
    include: { options: true },
  });
  const memberVote = await submitVote(prisma, {
    pollId: memberPoll.id,
    optionIds: [memberPoll.options[0].id],
    voterSessionId: "member-session",
  });
  assert.equal(memberVote.ok, false);

  const home = await getParticipantQuizHome(prisma, {
    slug: event.slug,
    quizId: knowledgeId,
    voterSessionId: "sess-k",
    req: reqFor(),
  });
  assert.equal(home.ok, true);
  assert.equal(home.home.questionCount, 2);
  assert.equal(home.home.playMode, "KNOWLEDGE");
  assert.equal(payloadLeaksCorrection(home), false);
  assert.equal(home.home.canStart, true);

  const started = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: knowledgeId,
    voterSessionId: "sess-k",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(started.ok, true, started.error);
  assert.equal(payloadLeaksCorrection(started.play), false);
  assert.equal(started.play.score, undefined);
  const firstOrder = (
    await prisma.advancedQuizAttempt.findUnique({
      where: { id: started.play.attemptId },
    })
  ).questionOrder;
  const firstOptions = (
    await prisma.advancedQuizAttempt.findUnique({
      where: { id: started.play.attemptId },
    })
  ).optionOrders;

  const resumedHome = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: knowledgeId,
    voterSessionId: "sess-k",
    intent: "resume",
    req: reqFor(),
  });
  assert.equal(resumedHome.ok, true);
  assert.equal(resumedHome.resumed, true);
  const afterResume = await prisma.advancedQuizAttempt.findUnique({
    where: { id: started.play.attemptId },
  });
  assert.deepEqual(afterResume.questionOrder, firstOrder);
  assert.deepEqual(afterResume.optionOrders, firstOptions);

  const involuntary = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: knowledgeId,
    voterSessionId: "sess-k",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(involuntary.resumed, true);
  const attemptCount = await prisma.advancedQuizAttempt.count({
    where: { quizId: knowledgeId, participantKey: "session:sess-k" },
  });
  assert.equal(attemptCount, 1);

  const qView = resumedHome.play.question;
  const graph = await prisma.advancedQuiz.findUnique({
    where: { id: knowledgeId },
    include: {
      questions: { include: { poll: { include: { options: true } } } },
    },
  });
  const currentQ = graph.questions.find((row) => row.id === qView.id);
  const correct = currentQ.poll.options.filter((o) => o.isCorrect).map((o) => o.id);
  const answered = await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: knowledgeId,
    attemptId: started.play.attemptId,
    voterSessionId: "sess-k",
    questionId: qView.id,
    optionIds: correct,
    req: reqFor(),
  });
  assert.equal(answered.ok, true, answered.error);
  assert.equal(answered.play.score, undefined);
  assert.equal(payloadLeaksCorrection(answered.play), false);

  const dup = await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: knowledgeId,
    attemptId: started.play.attemptId,
    voterSessionId: "sess-k",
    questionId: qView.id,
    optionIds: correct,
    req: reqFor(),
  });
  assert.equal(dup.ok, true);
  assert.equal(dup.alreadySubmitted, true);

  const nextQ = answered.play.question;
  const currentQ2 = graph.questions.find((row) => row.id === nextQ.id);
  const correct2 = currentQ2.poll.options.filter((o) => o.isCorrect).map((o) => o.id);
  const wrongIds =
    correct2.length > 1
      ? correct2.slice(0, 1)
      : currentQ2.poll.options.filter((o) => !o.isCorrect).map((o) => o.id).slice(0, 1);
  const wrongMulti = await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: knowledgeId,
    attemptId: started.play.attemptId,
    voterSessionId: "sess-k",
    questionId: nextQ.id,
    optionIds: wrongIds,
    req: reqFor(),
  });
  assert.equal(wrongMulti.ok, true);
  assert.equal(wrongMulti.play.finished, true);
  assert.equal(wrongMulti.play.correctionDeferred, true);
  assert.equal(wrongMulti.play.score, undefined);
  assert.equal(payloadLeaksCorrection(wrongMulti.play), false);
  const stored = await prisma.advancedQuizAttempt.findUnique({
    where: { id: started.play.attemptId },
    include: { answers: true },
  });
  assert.equal(stored.status, "COMPLETED");
  assert.equal(stored.official, true);
  assert.equal(stored.answers[1].points, 0);
  assert.equal(stored.score, stored.answers[0].points);

  const usedAfterFirst = await prisma.event.findUnique({
    where: { id: event.id },
    select: { participantsUsed: true },
  });
  assert.equal(usedAfterFirst.participantsUsed, 1);

  const timedStart = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: timedId,
    voterSessionId: "sess-k",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(timedStart.ok, true, timedStart.error);
  const usedAfterSecondQuiz = await prisma.event.findUnique({
    where: { id: event.id },
    select: { participantsUsed: true },
  });
  assert.equal(usedAfterSecondQuiz.participantsUsed, 1);

  const timedAttempt = await prisma.advancedQuizAttempt.findUnique({
    where: { id: timedStart.play.attemptId },
  });
  const openedAt = timedAttempt.questionOpenedAt;
  const expiresAt = timedAttempt.questionExpiresAt;
  assert.ok(expiresAt);
  const resumeTimer = await getParticipantPlay(prisma, {
    slug: event.slug,
    quizId: timedId,
    attemptId: timedAttempt.id,
    voterSessionId: "sess-k",
    req: reqFor(),
  });
  assert.equal(resumeTimer.ok, true);
  const timedAgain = await prisma.advancedQuizAttempt.findUnique({
    where: { id: timedAttempt.id },
  });
  assert.equal(
    new Date(timedAgain.questionExpiresAt).getTime(),
    new Date(expiresAt).getTime(),
  );
  assert.equal(
    new Date(timedAgain.questionOpenedAt).getTime(),
    new Date(openedAt).getTime(),
  );

  const late = await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: timedId,
    attemptId: timedAttempt.id,
    voterSessionId: "sess-k",
    questionId: timedStart.play.question.id,
    optionIds: timedStart.play.question.options.map((o) => o.id).slice(0, 1),
    now: new Date(new Date(expiresAt).getTime() + 1000),
    req: reqFor(),
  });
  assert.equal(late.ok, true);
  const lateAnswer = await prisma.advancedQuizAnswer.findFirst({
    where: { attemptId: timedAttempt.id },
  });
  assert.equal(lateAnswer.points, 0);
  assert.equal(lateAnswer.expired, true);
  assert.equal(late.play.score, undefined);

  const competition = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: competitionId,
    voterSessionId: "sess-c",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(competition.ok, true, competition.error);
  const compGraph = await prisma.advancedQuizQuestion.findUnique({
    where: { id: competition.play.question.id },
    include: { poll: { include: { options: true } } },
  });
  const compCorrect = compGraph.poll.options.filter((o) => o.isCorrect).map((o) => o.id);
  const openedComp = await prisma.advancedQuizAttempt.findUnique({
    where: { id: competition.play.attemptId },
  });
  const fast = await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: competitionId,
    attemptId: competition.play.attemptId,
    voterSessionId: "sess-c",
    questionId: competition.play.question.id,
    optionIds: compCorrect,
    now: new Date(new Date(openedComp.questionOpenedAt).getTime() + 1000),
    req: reqFor(),
  });
  assert.equal(fast.ok, true, fast.error);
  assert.ok(fast.play.lastPoints > 100);
  assert.equal(fast.play.awaitingContinue, true);
  const continued = await continueParticipantPlay(prisma, {
    slug: event.slug,
    quizId: competitionId,
    attemptId: competition.play.attemptId,
    voterSessionId: "sess-c",
    req: reqFor(),
  });
  assert.equal(continued.ok, true);
  const secondCompQ = await prisma.advancedQuizQuestion.findUnique({
    where: { id: continued.play.question.id },
    include: { poll: { include: { options: true } } },
  });
  const both = secondCompQ.poll.options.filter((o) => o.isCorrect).map((o) => o.id);
  const finishComp = await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: competitionId,
    attemptId: competition.play.attemptId,
    voterSessionId: "sess-c",
    questionId: continued.play.question.id,
    optionIds: both,
    req: reqFor(),
  });
  assert.equal(finishComp.play.finished, true);
  const official = await prisma.advancedQuizAttempt.findUnique({
    where: { id: competition.play.attemptId },
  });
  assert.equal(official.official, true);

  const replay = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: competitionId,
    voterSessionId: "sess-c",
    intent: "replay",
    req: reqFor(),
  });
  assert.equal(replay.ok, true, replay.error);
  const replayRow = await prisma.advancedQuizAttempt.findUnique({
    where: { id: replay.play.attemptId },
  });
  assert.equal(replayRow.attemptNumber, 2);
  const replayQ = await prisma.advancedQuizQuestion.findUnique({
    where: { id: replay.play.question.id },
    include: { poll: { include: { options: true } } },
  });
  await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: competitionId,
    attemptId: replay.play.attemptId,
    voterSessionId: "sess-c",
    questionId: replay.play.question.id,
    optionIds: replayQ.poll.options.filter((o) => o.isCorrect).map((o) => o.id),
    req: reqFor(),
  });
  const replayContinue = await continueParticipantPlay(prisma, {
    slug: event.slug,
    quizId: competitionId,
    attemptId: replay.play.attemptId,
    voterSessionId: "sess-c",
    req: reqFor(),
  });
  const replayQ2 = await prisma.advancedQuizQuestion.findUnique({
    where: { id: replayContinue.play.question.id },
    include: { poll: { include: { options: true } } },
  });
  await submitParticipantAnswer(prisma, {
    slug: event.slug,
    quizId: competitionId,
    attemptId: replay.play.attemptId,
    voterSessionId: "sess-c",
    questionId: replayContinue.play.question.id,
    optionIds: replayQ2.poll.options.filter((o) => o.isCorrect).map((o) => o.id),
    req: reqFor(),
  });
  const training = await prisma.advancedQuizAttempt.findUnique({
    where: { id: replay.play.attemptId },
  });
  assert.equal(training.status, "COMPLETED");
  assert.equal(training.official, false);
  const officialKept = await prisma.advancedQuizAttempt.findUnique({
    where: { id: competition.play.attemptId },
  });
  assert.equal(officialKept.official, true);
  assert.equal(officialKept.score, official.score);

  const chosenMissing = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: chosenId,
    voterSessionId: "sess-p",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(chosenMissing.ok, false);
  const chosen = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: chosenId,
    voterSessionId: "sess-p",
    chosenPseudo: "Lou",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(chosen.ok, true, chosen.error);
  assert.equal(chosen.play.displayName, "Lou");

  const accountDenied = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: accountId,
    voterSessionId: "sess-a",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(accountDenied.status, 401);
  const unverifiedPlay = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: accountId,
    voterSessionId: "sess-a",
    intent: "start",
    userId: unverified.id,
    req: { ...reqFor(), userId: unverified.id },
  });
  assert.equal(unverifiedPlay.status, 403);
  const verified = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: accountId,
    voterSessionId: "sess-a",
    intent: "start",
    userId: player.id,
    req: { ...reqFor(), userId: player.id },
  });
  assert.equal(verified.ok, true, verified.error);
  assert.equal(verified.play.displayName, "Camille");
  const otherDevice = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: accountId,
    voterSessionId: "sess-other-device",
    intent: "resume",
    userId: player.id,
    req: { ...reqFor(), userId: player.id },
  });
  assert.equal(otherDevice.ok, true, otherDevice.error);
  assert.equal(otherDevice.resumed, true);
  assert.equal(otherDevice.play.attemptId, verified.play.attemptId);

  const race = await Promise.all([
    submitParticipantAnswer(prisma, {
      slug: event.slug,
      quizId: chosenId,
      attemptId: chosen.play.attemptId,
      voterSessionId: "sess-p",
      questionId: chosen.play.question.id,
      optionIds: [
        (
          await prisma.advancedQuizQuestion.findUnique({
            where: { id: chosen.play.question.id },
            include: { poll: { include: { options: true } } },
          })
        ).poll.options.find((o) => o.isCorrect).id,
      ],
      req: reqFor(),
    }),
    submitParticipantAnswer(prisma, {
      slug: event.slug,
      quizId: chosenId,
      attemptId: chosen.play.attemptId,
      voterSessionId: "sess-p",
      questionId: chosen.play.question.id,
      optionIds: [
        (
          await prisma.advancedQuizQuestion.findUnique({
            where: { id: chosen.play.question.id },
            include: { poll: { include: { options: true } } },
          })
        ).poll.options.find((o) => o.isCorrect).id,
      ],
      req: reqFor(),
    }),
  ]);
  const raceWins = race.filter((row) => row.ok && !row.alreadySubmitted).length;
  const raceSafe = race.filter((row) => row.ok).length;
  assert.equal(raceSafe, 2);
  assert.ok(raceWins === 1 || race.every((row) => row.ok));
  const chosenAnswers = await prisma.advancedQuizAnswer.count({
    where: { attemptId: chosen.play.attemptId },
  });
  assert.equal(chosenAnswers, 1);

  const closed = await closeSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: chosenId,
  });
  assert.equal(closed.ok, true);
  const refusedNew = await startParticipantAttempt(prisma, {
    slug: event.slug,
    quizId: chosenId,
    voterSessionId: "sess-new",
    chosenPseudo: "Nina",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(refusedNew.ok, false);

  const graceAttempt = await prisma.advancedQuizAttempt.findUnique({
    where: { id: chosen.play.attemptId },
  });
  if (graceAttempt.status === "IN_PROGRESS") {
    const still = await getParticipantPlay(prisma, {
      slug: event.slug,
      quizId: chosenId,
      attemptId: chosen.play.attemptId,
      voterSessionId: "sess-p",
      req: reqFor(),
    });
    assert.equal(still.ok, true);
  }
  await applyAdvancedQuizSchedule(
    prisma,
    await prisma.advancedQuiz.findUnique({ where: { id: chosenId } }),
    new Date(Date.now() + SS_FINALIZE_GRACE_MS + 1000),
  );
  const afterGrace = await prisma.advancedQuizAttempt.findUnique({
    where: { id: chosen.play.attemptId },
  });
  if (afterGrace.status !== "COMPLETED") {
    assert.equal(afterGrace.status, "INCOMPLETE");
    assert.equal(afterGrace.official, false);
  }

  const scheduledId = await makeQuiz(event.id, "Programme", "KNOWLEDGE", {
    scheduledOpenAt: new Date(Date.now() + 60_000).toISOString(),
    scheduledCloseAt: new Date(Date.now() + 120_000).toISOString(),
  });
  await transitionAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId: scheduledId,
    action: "LAUNCH",
    allowLaunch: true,
  });
  const beforeOpen = await prisma.advancedQuiz.findUnique({ where: { id: scheduledId } });
  assert.equal(beforeOpen.participationOpen, false);
  await applyAdvancedQuizSchedule(
    prisma,
    beforeOpen,
    new Date(Date.now() + 90_000),
  );
  const afterOpen = await prisma.advancedQuiz.findUnique({ where: { id: scheduledId } });
  assert.equal(afterOpen.participationOpen, true);
  await applyAdvancedQuizSchedule(
    prisma,
    afterOpen,
    new Date(Date.now() + 130_000),
  );
  const afterClose = await prisma.advancedQuiz.findUnique({ where: { id: scheduledId } });
  assert.equal(afterClose.participationOpen, false);
  assert.ok(afterClose.participationClosedAt);

  const liveEvent = await prisma.event.create({
    data: {
      userId: owner.id,
      title: "Live",
      slug: `v1ic-live-${stamp}`,
      status: "LIVE",
      consultationMode: "LIVE",
      isLiveConsumed: true,
      visibility: "PRIVATE",
    },
  });
  const liveQuiz = await makeQuiz(liveEvent.id, "Live quiz", "KNOWLEDGE");
  const liveOpen = await openSelfServiceQuiz(prisma, {
    eventId: liveEvent.id,
    quizId: liveQuiz,
  });
  assert.equal(liveOpen.ok, false);

  const other = await prisma.event.create({
    data: {
      userId: owner.id,
      title: "Autre",
      slug: `v1ic-other-${stamp}`,
      status: "LIVE",
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      isLiveConsumed: true,
      visibility: "PRIVATE",
    },
  });
  const isolated = await getParticipantQuizHome(prisma, {
    slug: other.slug,
    quizId: knowledgeId,
    voterSessionId: "sess-k",
    req: reqFor(),
  });
  assert.equal(isolated.ok, false);

  const independent = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Quiz indépendant",
      question: "Quiz indépendant",
      type: "QUIZ",
      status: "ACTIVE",
      order: 99,
      options: {
        create: [
          { label: "A", order: 0, isCorrect: true },
          { label: "B", order: 1, isCorrect: false },
        ],
      },
    },
    include: { options: true },
  });
  await prisma.event.update({
    where: { id: event.id },
    data: { selfServiceSelectedPollIds: [independent.id] },
  });
  const independentVote = await submitVote(prisma, {
    pollId: independent.id,
    optionIds: [independent.options.find((o) => o.isCorrect).id],
    voterSessionId: "sess-k",
  });
  assert.equal(independentVote.ok, true);
  const usedAfterVote = await prisma.event.findUnique({
    where: { id: event.id },
    select: { participantsUsed: true },
  });
  assert.equal(usedAfterVote.participantsUsed >= 1, true);

  console.log("OK — V1I.C Libre-service Quiz avancé");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
