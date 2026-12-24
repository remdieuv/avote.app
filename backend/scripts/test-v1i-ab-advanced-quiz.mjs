/**
 * V1I.A+B — socle et moteur du Quiz avancé.
 * node backend/scripts/test-v1i-ab-advanced-quiz.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const {
  exactAnswerSetMatch,
  scoreAdvancedQuizAnswer,
  validateTimerSeconds,
} = require("../lib/advancedQuizScoring.js");
const {
  canRevealAdvancedQuizCorrection,
  projectParticipantQuestion,
  payloadLeaksCorrection,
} = require("../lib/advancedQuizCorrection.js");
const {
  buildAdvancedQuizRanking,
  markAttemptDisqualification,
} = require("../lib/advancedQuizRanking.js");
const {
  createAdvancedQuiz,
  createMemberQuestion,
  updateAdvancedQuiz,
  transitionAdvancedQuiz,
  duplicateAdvancedQuiz,
  reorderEventPlaylist,
  copyAdvancedQuizzesForDuplicate,
  resetAdvancedQuizzesOnStartReal,
} = require("../lib/advancedQuizService.js");
const {
  startOrResumeAttempt,
  openCurrentQuestion,
  submitAttemptAnswer,
  expireCurrentQuestion,
  closeQuizParticipation,
  finalizeExpiredIncompleteAttempts,
  buildParticipantQuestionView,
  participantRevealState,
} = require("../lib/advancedQuizEngine.js");
const { submitVote } = require("../lib/submitVote.js");
const { excludeAdvancedQuizMemberPolls } = require("../lib/advancedQuizIsolation.js");
const { evaluateSetConsultationMode } = require("../lib/consultationMode.js");
const { landingFeedResultPollsWhere } = require("../lib/publicPollVisibility.js");

const here = dirname(fileURLToPath(import.meta.url));
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");
const voteSrc = readFileSync(join(here, "../lib/submitVote.js"), "utf8");
const workspaceSrc = readFileSync(
  join(here, "../../frontend/components/admin/LandingQuestionsWorkspace.jsx"),
  "utf8",
);

assert.equal(exactAnswerSetMatch(["a", "b"], ["b", "a"]), true);
assert.equal(exactAnswerSetMatch(["a"], ["a", "b"]), false);
assert.equal(exactAnswerSetMatch(["a", "b", "c"], ["a", "b"]), false);

const fullBonus = scoreAdvancedQuizAnswer({
  correct: true,
  playMode: "COMPETITION",
  basePoints: 100,
  durationSec: 20,
  elapsedMs: 0,
});
assert.equal(fullBonus.points, 150);
assert.equal(fullBonus.bonus, 50);

const halfBonus = scoreAdvancedQuizAnswer({
  correct: true,
  playMode: "COMPETITION",
  basePoints: 100,
  durationSec: 20,
  elapsedMs: 10000,
});
assert.equal(halfBonus.bonus, 25);
assert.equal(halfBonus.points, 125);

const timed = scoreAdvancedQuizAnswer({
  correct: true,
  playMode: "TIMED",
  basePoints: 100,
  durationSec: 20,
  elapsedMs: 0,
});
assert.equal(timed.points, 100);
assert.equal(timed.bonus, 0);

const wrong = scoreAdvancedQuizAnswer({
  correct: false,
  playMode: "COMPETITION",
  basePoints: 100,
  durationSec: 20,
  elapsedMs: 0,
});
assert.equal(wrong.points, 0);

assert.equal(validateTimerSeconds(15).ok, true);
assert.equal(validateTimerSeconds(17).ok, true);
assert.equal(validateTimerSeconds(2).ok, false);

assert.equal(
  canRevealAdvancedQuizCorrection({
    policy: "NEVER",
    questionClosed: true,
    attemptCompleted: true,
    audience: "participant",
  }),
  false,
);
assert.equal(
  canRevealAdvancedQuizCorrection({
    policy: "AFTER_EACH_QUESTION",
    questionClosed: false,
    audience: "participant",
  }),
  false,
);

const hidden = projectParticipantQuestion(
  {
    id: "q1",
    pollId: "p1",
    question: "Capitale ?",
    explanation: "Paris",
    options: [
      { id: "o1", label: "Paris", order: 0, isCorrect: true },
      { id: "o2", label: "Lyon", order: 1, isCorrect: false },
    ],
  },
  false,
);
assert.equal(payloadLeaksCorrection(hidden), false);
assert.equal(hidden.explanation, undefined);

const ranking = buildAdvancedQuizRanking(
  [
    {
      id: "a1",
      participantKey: "p1",
      status: "COMPLETED",
      official: true,
      isTest: false,
      score: 100,
      correctCount: 1,
      correctTimeMs: 4000,
    },
    {
      id: "a2",
      participantKey: "p2",
      status: "COMPLETED",
      official: true,
      isTest: false,
      score: 100,
      correctCount: 1,
      correctTimeMs: 4000,
    },
    {
      id: "a3",
      participantKey: "p3",
      status: "INCOMPLETE",
      official: false,
      isTest: false,
      score: 200,
      correctCount: 2,
      correctTimeMs: 1000,
    },
    {
      id: "a4",
      participantKey: "p4",
      status: "COMPLETED",
      official: true,
      isTest: true,
      score: 300,
      correctCount: 3,
      correctTimeMs: 500,
    },
  ],
  { playMode: "COMPETITION", isTest: false },
);
assert.equal(ranking.length, 2);
assert.equal(ranking[0].rank, 1);
assert.equal(ranking[1].rank, 1);
assert.equal(ranking[0].tied, true);

const kept = markAttemptDisqualification(ranking[0], true);
assert.equal(kept.score, ranking[0].score);

assert.equal(
  evaluateSetConsultationMode({
    currentMode: "LIVE",
    nextMode: "SELF_SERVICE",
    advancedQuizRunning: true,
  }).ok,
  false,
);

const where = landingFeedResultPollsWhere({
  id: "evt",
  consultationMode: "LIVE",
});
assert.deepEqual(where.advancedQuizQuestion, { is: null });

assert.match(voteSrc, /appartient à un quiz avancé/);
assert.match(serverSrc, /advancedQuizQuestion: \{ is: null \}/);
assert.match(serverSrc, /registerAdvancedQuizRoutes/);
assert.match(
  readFileSync(join(here, "../lib/advancedQuizRoutes.js"), "utf8"),
  /ADVANCED_QUIZ_PLAY_DISABLED/,
);
assert.match(workspaceSrc, /Créer un quiz/);
assert.match(workspaceSrc, /Ajouter une question/);
assert.doesNotMatch(workspaceSrc, /window\.prompt/);

assert.equal(
  excludeAdvancedQuizMemberPolls([
    { id: "1" },
    { id: "2", advancedQuizQuestion: { id: "m" } },
  ]).length,
  1,
);

const prisma = new PrismaClient();
const stamp = Date.now();

async function main() {
  const user = await prisma.user.create({
    data: { email: `v1i-${stamp}@example.test` },
  });
  const event = await prisma.event.create({
    data: {
      userId: user.id,
      title: "V1I",
      slug: `v1i-${stamp}`,
      status: "LIVE",
      liveState: "WAITING",
      voteState: "OPEN",
      isLiveConsumed: false,
      participantsUsed: 0,
    },
  });

  const independent = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Quiz indépendant",
      question: "Quiz indépendant",
      type: "QUIZ",
      status: "ACTIVE",
      order: 0,
      options: {
        create: [
          { label: "A", order: 0, isCorrect: true },
          { label: "B", order: 1, isCorrect: false },
        ],
      },
    },
    include: { options: true },
  });

  const created = await createAdvancedQuiz(prisma, {
    eventId: event.id,
    title: "Culture",
  });
  assert.equal(created.ok, true);
  assert.equal(created.quiz.correctionPolicy, "AFTER_EACH_QUESTION");
  assert.equal(created.quiz.playMode, "KNOWLEDGE");
  assert.equal(created.quiz.defaultPoints, 100);
  assert.equal(created.quiz.timerEnabled, false);
  assert.equal(created.quiz.shuffleAnswers, false);
  assert.equal(created.quiz.shuffleQuestions, false);
  assert.equal(created.quiz.maxAttempts, 1);
  assert.equal(created.quiz.allowTrainingAttempts, false);
  assert.equal(created.quiz.rankingVisibility, "PARTICIPANTS");
  assert.equal(created.quiz.rankingPublishMode, "AUTO");
  const quizId = created.quiz.id;

  const savedPolicy = await updateAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId,
    body: { correctionPolicy: "AFTER_QUIZ" },
  });
  assert.equal(savedPolicy.ok, true);
  assert.equal(savedPolicy.quiz.correctionPolicy, "AFTER_QUIZ");
  const keptPolicy = await updateAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId,
    body: { title: "Culture" },
  });
  assert.equal(keptPolicy.ok, true);
  assert.equal(keptPolicy.quiz.correctionPolicy, "AFTER_QUIZ");

  const q1 = await createMemberQuestion(prisma, {
    eventId: event.id,
    quizId,
    body: {
      question: "2+2 ?",
      options: ["3", "4", "5"],
      correctOrders: [1],
      explanation: "Addition",
    },
  });
  assert.equal(q1.ok, true);
  const q2 = await createMemberQuestion(prisma, {
    eventId: event.id,
    quizId,
    body: {
      question: "Pairs",
      options: ["2", "3", "4"],
      correctOrders: [0, 2],
    },
  });
  assert.equal(q2.ok, true);

  const memberPolls = await prisma.poll.findMany({
    where: { eventId: event.id, advancedQuizQuestion: { isNot: null } },
  });
  assert.equal(memberPolls.length, 2);
  assert.equal(memberPolls.every((poll) => poll.status === "DRAFT"), true);

  const voteMember = await submitVote(prisma, {
    pollId: memberPolls[0].id,
    optionIds: [independent.options[0].id],
    voterSessionId: "session-member",
  });
  assert.equal(voteMember.ok, false);

  const independentVote = await submitVote(prisma, {
    pollId: independent.id,
    optionIds: [
      independent.options.find((option) => option.isCorrect).id,
      independent.options.find((option) => !option.isCorrect).id,
    ],
    voterSessionId: "session-indep",
  });
  assert.equal(independentVote.ok, false);
  assert.match(String(independentVote.message || ""), /Une seule réponse/);

  const ready = await transitionAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId,
    action: "READY",
  });
  assert.equal(ready.ok, true);

  const launchedBlocked = await transitionAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId,
    action: "LAUNCH",
  });
  assert.equal(launchedBlocked.ok, false);
  assert.equal(launchedBlocked.status, 403);
  assert.equal(launchedBlocked.code, "ADVANCED_QUIZ_PLAY_DISABLED");
  const stillReady = await prisma.advancedQuiz.findUnique({ where: { id: quizId } });
  assert.equal(stillReady.status, "READY");
  await prisma.advancedQuiz.update({
    where: { id: quizId },
    data: { status: "RUNNING", startedAt: new Date(), stoppedEarly: false },
  });

  const locked = await updateAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId,
    body: { defaultPoints: 40 },
  });
  assert.equal(locked.ok, false);

  const lockedQuestion = await createMemberQuestion(prisma, {
    eventId: event.id,
    quizId,
    body: {
      question: "Interdit",
      options: ["A", "B"],
      correctOrders: [0],
    },
  });
  assert.equal(lockedQuestion.ok, false);

  await prisma.advancedQuiz.update({
    where: { id: quizId },
    data: {
      playMode: "COMPETITION",
      timerEnabled: true,
      defaultTimerSec: 20,
      correctionPolicy: "NEVER",
      shuffleAnswers: true,
    },
  });

  const refused = await startOrResumeAttempt(prisma, {
    quizId,
    participantKey: "public",
  });
  assert.equal(refused.status, 403);

  const started = await startOrResumeAttempt(prisma, {
    quizId,
    participantKey: "player-1",
    allowEngine: true,
    isTest: true,
    consultationMode: "SELF_SERVICE",
  });
  assert.equal(started.ok, true);
  const attemptId = started.attempt.id;

  const opened = await openCurrentQuestion(prisma, { attemptId });
  assert.equal(opened.ok, true);
  const expiresAt = opened.attempt.questionExpiresAt;
  const resumed = await openCurrentQuestion(prisma, { attemptId });
  assert.equal(resumed.resumed, true);
  assert.equal(
    new Date(resumed.attempt.questionExpiresAt).getTime(),
    new Date(expiresAt).getTime(),
  );

  const reveal = participantRevealState(opened.quiz, opened.attempt, false);
  const view = buildParticipantQuestionView(
    opened.quiz,
    opened.attempt,
    opened.question,
    reveal,
  );
  assert.equal(payloadLeaksCorrection(view), false);

  const current = opened.question;
  const correctIds = current.poll.options
    .filter((option) => option.isCorrect)
    .map((option) => option.id);
  const first = await submitAttemptAnswer(prisma, {
    attemptId,
    questionId: current.id,
    optionIds: correctIds,
    now: new Date(new Date(opened.attempt.questionOpenedAt).getTime() + 1000),
  });
  assert.equal(first.ok, true);
  assert.equal(first.answer.correct, true);
  assert.ok(first.answer.points > 100);

  const dup = await submitAttemptAnswer(prisma, {
    attemptId,
    questionId: current.id,
    optionIds: correctIds,
  });
  assert.equal(dup.alreadySubmitted, true);

  const [raceA, raceB] = await Promise.all([
    openCurrentQuestion(prisma, { attemptId }).then((openedNext) =>
      submitAttemptAnswer(prisma, {
        attemptId,
        optionIds: openedNext.question.poll.options
          .filter((option) => option.isCorrect)
          .map((option) => option.id),
      }),
    ),
    openCurrentQuestion(prisma, { attemptId }).then((openedNext) =>
      submitAttemptAnswer(prisma, {
        attemptId,
        optionIds: openedNext.question.poll.options
          .filter((option) => option.isCorrect)
          .map((option) => option.id),
      }),
    ),
  ]);
  const raceOk = [raceA, raceB].filter((row) => row.ok).length;
  const raceBlocked = [raceA, raceB].filter(
    (row) => row.alreadySubmitted || row.status === 409,
  ).length;
  assert.equal(raceOk, 1);
  assert.equal(raceBlocked, 1);

  const after = await prisma.event.findUnique({
    where: { id: event.id },
    select: { participantsUsed: true },
  });
  assert.equal(after.participantsUsed, 0);

  const copy = await duplicateAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId,
  });
  assert.equal(copy.ok, true);
  assert.equal(copy.quiz.status, "DRAFT");
  const copyAttempts = await prisma.advancedQuizAttempt.count({
    where: { quizId: copy.quiz.id },
  });
  assert.equal(copyAttempts, 0);

  const playlist = await reorderEventPlaylist(prisma, {
    eventId: event.id,
    items: [
      { kind: "quiz", id: copy.quiz.id },
      { kind: "poll", id: independent.id },
      { kind: "quiz", id: quizId },
    ],
  });
  assert.equal(playlist.ok, false);

  await transitionAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId,
    action: "STOP",
  });

  const playlistOk = await reorderEventPlaylist(prisma, {
    eventId: event.id,
    items: [
      { kind: "quiz", id: copy.quiz.id },
      { kind: "poll", id: independent.id },
      { kind: "quiz", id: quizId },
    ],
  });
  assert.equal(playlistOk.ok, true);

  const closed = await closeQuizParticipation(prisma, { quizId });
  assert.ok(closed.finalizeDeadlineAt.getTime() > Date.now());

  const training = await prisma.advancedQuizAttempt.create({
    data: {
      quizId,
      isTest: true,
      participantKey: "late",
      attemptNumber: 1,
      status: "IN_PROGRESS",
      questionOrder: [],
      optionOrders: {},
      finalizeDeadlineAt: new Date(Date.now() - 1000),
    },
  });
  const finalized = await finalizeExpiredIncompleteAttempts(prisma, { quizId });
  assert.ok(finalized.count >= 1);
  const incomplete = await prisma.advancedQuizAttempt.findUnique({
    where: { id: training.id },
  });
  assert.equal(incomplete.status, "INCOMPLETE");

  const target = await prisma.event.create({
    data: {
      userId: user.id,
      title: "Copie",
      slug: `v1i-copy-${stamp}`,
    },
  });
  await prisma.$transaction((tx) =>
    copyAdvancedQuizzesForDuplicate(tx, event.id, target.id),
  );
  const copiedQuizzes = await prisma.advancedQuiz.findMany({
    where: { eventId: target.id },
    include: { attempts: true, questions: true },
  });
  assert.ok(copiedQuizzes.length >= 1);
  assert.equal(copiedQuizzes.every((quiz) => quiz.status === "DRAFT"), true);
  assert.equal(copiedQuizzes.every((quiz) => quiz.attempts.length === 0), true);
  const copiedIndependent = await prisma.poll.count({
    where: { eventId: target.id, advancedQuizQuestion: { is: null } },
  });
  assert.equal(copiedIndependent, 0);

  await prisma.advancedQuiz.update({
    where: { id: quizId },
    data: { status: "RUNNING" },
  });
  await prisma.$transaction((tx) => resetAdvancedQuizzesOnStartReal(tx, event.id));
  const afterReset = await prisma.advancedQuiz.findUnique({ where: { id: quizId } });
  assert.equal(afterReset.status, "READY");
  const realAttempts = await prisma.advancedQuizAttempt.count({
    where: { quizId, isTest: false },
  });
  assert.equal(realAttempts, 0);

  const expireQuiz = await createAdvancedQuiz(prisma, {
    eventId: event.id,
    title: "Chrono",
  });
  await createMemberQuestion(prisma, {
    eventId: event.id,
    quizId: expireQuiz.quiz.id,
    body: { question: "Vite", options: ["A", "B"], correctOrders: [0] },
  });
  await updateAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId: expireQuiz.quiz.id,
    body: { playMode: "TIMED", defaultTimerSec: 10 },
  });
  await transitionAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId: expireQuiz.quiz.id,
    action: "READY",
  });
  const timedLaunchBlocked = await transitionAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId: expireQuiz.quiz.id,
    action: "LAUNCH",
  });
  assert.equal(timedLaunchBlocked.ok, false);
  await prisma.advancedQuiz.update({
    where: { id: expireQuiz.quiz.id },
    data: { status: "RUNNING", startedAt: new Date(), stoppedEarly: false },
  });
  const timedAttempt = await startOrResumeAttempt(prisma, {
    quizId: expireQuiz.quiz.id,
    participantKey: "timer",
    allowEngine: true,
    isTest: true,
  });
  const timedOpen = await openCurrentQuestion(prisma, {
    attemptId: timedAttempt.attempt.id,
  });
  const expired = await expireCurrentQuestion(prisma, {
    attemptId: timedAttempt.attempt.id,
    now: new Date(new Date(timedOpen.attempt.questionExpiresAt).getTime() + 5),
  });
  assert.equal(expired.ok, true);
  assert.equal(expired.answer.points, 0);
  assert.equal(expired.answer.expired, true);

  await prisma.event.delete({ where: { id: target.id } });
  await prisma.event.delete({ where: { id: event.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log("ok — V1I.A+B quiz avancé");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
