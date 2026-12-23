/**
 * V1I.A+B — isolation serveur des questions membres du Quiz avancé.
 * node backend/scripts/test-v1i-ab-member-isolation.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const {
  pollIsAdvancedQuizMember,
  resolveAdvancedQuizMember,
  independentActivePollId,
  excludeAdvancedQuizMemberPolls,
} = require("../lib/advancedQuizIsolation.js");
const {
  createAdvancedQuiz,
  createMemberQuestion,
  resetAdvancedQuizzesOnStartReal,
} = require("../lib/advancedQuizService.js");
const { applyEventPollsReorder } = require("../lib/reorderEventPolls.js");
const { buildMinisiteResultDetail } = require("../lib/miniSiteResults.js");
const { submitVote } = require("../lib/submitVote.js");
const { startOrResumeAttempt } = require("../lib/advancedQuizEngine.js");
const { evaluateSetConsultationMode } = require("../lib/consultationMode.js");
const { buildNormalizeLivePollsPlan } = require("../lib/consultationMode.js");

const here = dirname(fileURLToPath(import.meta.url));
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");

assert.match(serverSrc, /refuseClassicRegieOnAdvancedQuizMember/);
assert.match(serverSrc, /advancedQuizQuestion: \{ is: null \}/);
assert.match(serverSrc, /slugActivePollId/);
assert.equal(
  (serverSrc.match(/refuseClassicRegieOnAdvancedQuizMember/g) || []).length >= 6,
  true,
);

const plan = buildNormalizeLivePollsPlan({
  polls: [{ id: "indep", status: "DRAFT", order: 0 }],
  activePollId: "member-active",
});
assert.equal(plan.activePollId, "indep");

const emptyPlan = buildNormalizeLivePollsPlan({
  polls: [],
  activePollId: "member-active",
});
assert.equal(emptyPlan.activePollId, null);

assert.equal(
  evaluateSetConsultationMode({
    currentMode: "LIVE",
    nextMode: "SELF_SERVICE",
    advancedQuizRunning: true,
  }).ok,
  false,
);

const prisma = new PrismaClient();
const stamp = Date.now();

async function main() {
  const user = await prisma.user.create({
    data: { email: `v1i-iso-${stamp}@example.test` },
  });

  const quizOnly = await prisma.event.create({
    data: {
      userId: user.id,
      title: "Quiz seul",
      slug: `v1i-iso-quiz-${stamp}`,
      status: "LIVE",
      consultationMode: "LIVE",
      voteState: "OPEN",
    },
  });
  const quizOnlyCreated = await createAdvancedQuiz(prisma, {
    eventId: quizOnly.id,
    title: "Seul",
  });
  const quizOnlyQuestion = await createMemberQuestion(prisma, {
    eventId: quizOnly.id,
    quizId: quizOnlyCreated.quiz.id,
    body: { question: "Membre seul", options: ["A", "B"], correctOrders: [0] },
  });
  assert.equal(quizOnlyQuestion.ok, true);
  const quizOnlyMember = await prisma.advancedQuizQuestion.findFirst({
    where: { quizId: quizOnlyCreated.quiz.id },
  });
  await prisma.poll.update({
    where: { id: quizOnlyMember.pollId },
    data: { status: "ACTIVE" },
  });
  await prisma.event.update({
    where: { id: quizOnly.id },
    data: { activePollId: quizOnlyMember.pollId },
  });
  assert.equal(await pollIsAdvancedQuizMember(prisma, quizOnlyMember.pollId), true);
  assert.equal(
    await resolveAdvancedQuizMember(prisma, { id: quizOnlyMember.pollId }),
    true,
  );
  const quizOnlyIndependent = await prisma.poll.findMany({
    where: { eventId: quizOnly.id, advancedQuizQuestion: { is: null } },
  });
  assert.equal(quizOnlyIndependent.length, 0);
  assert.equal(
    independentActivePollId(
      quizOnlyMember.pollId,
      new Set([quizOnlyMember.pollId]),
    ),
    null,
  );

  const mixed = await prisma.event.create({
    data: {
      userId: user.id,
      title: "Mixte",
      slug: `v1i-iso-mix-${stamp}`,
      status: "LIVE",
      consultationMode: "LIVE",
      voteState: "OPEN",
      liveState: "WAITING",
    },
  });
  const independent = await prisma.poll.create({
    data: {
      eventId: mixed.id,
      title: "Quiz indépendant",
      question: "Quiz indépendant",
      type: "QUIZ",
      status: "ACTIVE",
      order: 0,
      options: {
        create: [
          { label: "Oui", order: 0, isCorrect: true },
          { label: "Non", order: 1, isCorrect: false },
        ],
      },
    },
    include: { options: true },
  });
  const created = await createAdvancedQuiz(prisma, {
    eventId: mixed.id,
    title: "Mixte quiz",
  });
  await createMemberQuestion(prisma, {
    eventId: mixed.id,
    quizId: created.quiz.id,
    body: { question: "Membre", options: ["A", "B"], correctOrders: [0, 1] },
  });
  const member = await prisma.advancedQuizQuestion.findFirst({
    where: { quizId: created.quiz.id },
    include: { poll: { include: { options: true } } },
  });

  await prisma.poll.update({
    where: { id: member.pollId },
    data: { status: "CLOSED", quizRevealed: true },
  });
  const publicMember = await prisma.poll.findFirst({
    where: {
      id: member.pollId,
      eventId: mixed.id,
      status: { in: ["CLOSED", "ACTIVE"] },
      advancedQuizQuestion: { is: null },
    },
  });
  assert.equal(publicMember, null);

  const detail = await buildMinisiteResultDetail(
    prisma,
    { id: mixed.id, consultationMode: "LIVE" },
    member.pollId,
    { slug: mixed.slug, organizerAccess: true },
  );
  assert.equal(detail.ok, false);
  assert.equal(detail.status, 404);

  const voteMember = await submitVote(prisma, {
    pollId: member.pollId,
    optionIds: [member.poll.options[0].id],
    voterSessionId: "iso-member",
  });
  assert.equal(voteMember.ok, false);

  const voteIndependentMulti = await submitVote(prisma, {
    pollId: independent.id,
    optionIds: independent.options.map((option) => option.id),
    voterSessionId: "iso-indep",
  });
  assert.equal(voteIndependentMulti.ok, false);
  assert.match(String(voteIndependentMulti.message || ""), /Une seule réponse/);

  const reorder = await applyEventPollsReorder(prisma, {
    eventId: mixed.id,
    pollIdsOrdered: [independent.id],
  });
  assert.equal(reorder.ok, true);
  assert.equal(
    reorder.polls.some((poll) => poll.id === member.pollId),
    false,
  );

  const analyticsPolls = await prisma.poll.findMany({
    where: { eventId: mixed.id, advancedQuizQuestion: { is: null } },
    select: { id: true },
  });
  assert.deepEqual(
    analyticsPolls.map((poll) => poll.id),
    [independent.id],
  );

  await prisma.advancedQuiz.update({
    where: { id: created.quiz.id },
    data: { status: "RUNNING", startedAt: new Date() },
  });
  await prisma.advancedQuizAttempt.create({
    data: {
      quizId: created.quiz.id,
      isTest: true,
      participantKey: "test-player",
      attemptNumber: 1,
      questionOrder: [],
      optionOrders: {},
    },
  });
  await prisma.advancedQuizAttempt.create({
    data: {
      quizId: created.quiz.id,
      isTest: false,
      participantKey: "real-player",
      attemptNumber: 1,
      questionOrder: [],
      optionOrders: {},
    },
  });
  await prisma.$transaction((tx) => resetAdvancedQuizzesOnStartReal(tx, mixed.id));
  const memberAfter = await prisma.poll.findUnique({ where: { id: member.pollId } });
  assert.equal(memberAfter.status, "DRAFT");
  assert.equal(memberAfter.quizRevealed, false);
  const quizAfter = await prisma.advancedQuiz.findUnique({
    where: { id: created.quiz.id },
  });
  assert.equal(quizAfter.status, "READY");
  assert.equal(quizAfter.title, "Mixte quiz");
  const testAttempts = await prisma.advancedQuizAttempt.count({
    where: { quizId: created.quiz.id, isTest: true },
  });
  const realAttempts = await prisma.advancedQuizAttempt.count({
    where: { quizId: created.quiz.id, isTest: false },
  });
  assert.equal(testAttempts, 0);
  assert.equal(realAttempts, 1);

  const playBlocked = await startOrResumeAttempt(prisma, {
    quizId: created.quiz.id,
    participantKey: "public",
  });
  assert.equal(playBlocked.status, 403);

  const listed = excludeAdvancedQuizMemberPolls([
    { id: independent.id },
    { id: member.pollId, advancedQuizQuestion: { id: member.id } },
  ]);
  assert.equal(listed.length, 1);

  await prisma.event.delete({ where: { id: quizOnly.id } });
  await prisma.event.delete({ where: { id: mixed.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log("ok — isolation questions membres Quiz avancé");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
