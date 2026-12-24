/**
 * V1I.C.3 — persistance d’ordre, catalogue public, ouverture / fermeture.
 * node backend/scripts/test-v1i-c3-regie-playlist.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const {
  createAdvancedQuiz,
  createMemberQuestion,
  updateAdvancedQuiz,
  transitionAdvancedQuiz,
  reorderEventPlaylist,
  listEventQuizzes,
} = require("../lib/advancedQuizService.js");
const {
  listParticipantQuizzes,
  openSelfServiceQuiz,
  closeSelfServiceQuiz,
} = require("../lib/advancedQuizPlay.js");
const { buildSelfServiceCatalog } = require("../lib/consultationMode.js");

const prisma = new PrismaClient();
const stamp = Date.now();

function reqFor() {
  return { userId: null, cookies: {}, query: {}, headers: {} };
}

async function makeReadyQuiz(eventId, title) {
  const created = await createAdvancedQuiz(prisma, { eventId, title });
  assert.equal(created.ok, true, created.error);
  const quizId = created.quiz.id;
  await updateAdvancedQuiz(prisma, {
    eventId,
    quizId,
    body: { playMode: "KNOWLEDGE", correctionPolicy: "AFTER_EACH_QUESTION" },
  });
  const member = await createMemberQuestion(prisma, {
    eventId,
    quizId,
    body: {
      question: `${title} interne`,
      options: ["A", "B"],
      correctOrders: [0],
    },
  });
  assert.equal(member.ok, true, member.error);
  const ready = await transitionAdvancedQuiz(prisma, {
    eventId,
    quizId,
    action: "READY",
  });
  assert.equal(ready.ok, true, ready.error);
  return { quizId, memberPollId: member.pollId };
}

async function main() {
  const owner = await prisma.user.create({
    data: { email: `v1ic3-owner-${stamp}@example.test` },
  });
  const event = await prisma.event.create({
    data: {
      userId: owner.id,
      title: "V1I.C.3",
      slug: `v1ic3-${stamp}`,
      status: "LIVE",
      liveState: "WAITING",
      voteState: "CLOSED",
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      isLiveConsumed: true,
      visibility: "PRIVATE",
      participantsLimit: 20,
    },
  });

  const pollA = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Question A",
      question: "Question A",
      type: "SINGLE_CHOICE",
      status: "ACTIVE",
      order: 0,
      options: {
        create: [
          { label: "Oui", order: 0 },
          { label: "Non", order: 1 },
        ],
      },
    },
  });
  const pollB = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Question B",
      question: "Question B",
      type: "SINGLE_CHOICE",
      status: "DRAFT",
      order: 2,
      options: {
        create: [
          { label: "Oui", order: 0 },
          { label: "Non", order: 1 },
        ],
      },
    },
  });
  const quiz = await makeReadyQuiz(event.id, "Quiz bloc");
  await prisma.advancedQuiz.update({
    where: { id: quiz.quizId },
    data: { playlistOrder: 1 },
  });
  await prisma.event.update({
    where: { id: event.id },
    data: { selfServiceSelectedPollIds: [pollA.id] },
  });

  const listed = await listEventQuizzes(prisma, event.id);
  assert.equal(listed.length, 1);
  assert.ok(Array.isArray(listed[0].questions));
  const memberIds = listed[0].questions.map((row) => row.pollId);
  assert.equal(memberIds.includes(pollA.id), false);

  const independent = await prisma.poll.findMany({
    where: { eventId: event.id, advancedQuizQuestion: { is: null } },
    select: { id: true },
  });
  assert.equal(independent.length, 2);
  assert.equal(
    independent.some((row) => memberIds.includes(row.id)),
    false,
  );

  const dragQuestionAcrossQuiz = await reorderEventPlaylist(prisma, {
    eventId: event.id,
    items: [
      { kind: "poll", id: pollA.id },
      { kind: "poll", id: pollB.id },
      { kind: "quiz", id: quiz.quizId },
    ],
  });
  assert.equal(dragQuestionAcrossQuiz.ok, true, dragQuestionAcrossQuiz.error);
  const afterDragPolls = await prisma.poll.findMany({
    where: { eventId: event.id, advancedQuizQuestion: { is: null } },
    orderBy: { order: "asc" },
  });
  const afterDragQuiz = await prisma.advancedQuiz.findUnique({
    where: { id: quiz.quizId },
  });
  const afterDragReload = await prisma.event.findUnique({
    where: { id: event.id },
    select: { id: true },
  });
  assert.ok(afterDragReload);
  assert.equal(afterDragPolls[0].id, pollA.id);
  assert.equal(afterDragPolls[0].order, 0);
  assert.equal(afterDragPolls[1].id, pollB.id);
  assert.equal(afterDragPolls[1].order, 1);
  assert.equal(afterDragQuiz.playlistOrder, 2);

  const moveQuestion = await reorderEventPlaylist(prisma, {
    eventId: event.id,
    items: [
      { kind: "poll", id: pollA.id },
      { kind: "poll", id: pollB.id },
      { kind: "quiz", id: quiz.quizId },
    ],
  });
  assert.equal(moveQuestion.ok, true, moveQuestion.error);

  const afterQuestion = await prisma.poll.findMany({
    where: { eventId: event.id, advancedQuizQuestion: { is: null } },
    orderBy: { order: "asc" },
  });
  const quizAfterQuestion = await prisma.advancedQuiz.findUnique({
    where: { id: quiz.quizId },
  });
  assert.equal(afterQuestion[0].id, pollA.id);
  assert.equal(afterQuestion[0].order, 0);
  assert.equal(afterQuestion[1].id, pollB.id);
  assert.equal(afterQuestion[1].order, 1);
  assert.equal(quizAfterQuestion.playlistOrder, 2);

  const moveQuiz = await reorderEventPlaylist(prisma, {
    eventId: event.id,
    items: [
      { kind: "quiz", id: quiz.quizId },
      { kind: "poll", id: pollA.id },
      { kind: "poll", id: pollB.id },
    ],
  });
  assert.equal(moveQuiz.ok, true, moveQuiz.error);
  const quizMoved = await prisma.advancedQuiz.findUnique({
    where: { id: quiz.quizId },
  });
  const pollsMoved = await prisma.poll.findMany({
    where: { eventId: event.id, advancedQuizQuestion: { is: null } },
    orderBy: { order: "asc" },
  });
  assert.equal(quizMoved.playlistOrder, 0);
  assert.equal(pollsMoved[0].order, 1);
  assert.equal(pollsMoved[1].order, 2);

  const beforeOpen = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
  });
  assert.equal(beforeOpen.quizzes.length, 0);

  const opened = await openSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: quiz.quizId,
  });
  assert.equal(opened.ok, true, opened.error);
  assert.equal(opened.quiz.participationOpen, true);

  const catalogQuizzes = await listParticipantQuizzes(prisma, {
    slug: event.slug,
    req: reqFor(),
  });
  assert.equal(catalogQuizzes.quizzes.length, 1);
  assert.equal(catalogQuizzes.quizzes[0].id, quiz.quizId);
  assert.equal(catalogQuizzes.quizzes[0].playlistOrder, 0);

  const publicPolls = await prisma.poll.findMany({
    where: { eventId: event.id, advancedQuizQuestion: { is: null } },
    orderBy: { order: "asc" },
  });
  const catalogPolls = buildSelfServiceCatalog({
    polls: publicPolls,
    selfServiceOpen: true,
    selectedPollIds: [pollA.id],
  });
  assert.deepEqual(
    catalogPolls.map((row) => row.id),
    [pollA.id],
  );
  assert.equal(
    catalogPolls.some((row) => memberIds.includes(row.id)),
    false,
  );

  const closed = await closeSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: quiz.quizId,
  });
  assert.equal(closed.ok, true, closed.error);
  assert.equal(closed.quiz.participationOpen, false);

  const reopen = await openSelfServiceQuiz(prisma, {
    eventId: event.id,
    quizId: quiz.quizId,
  });
  assert.equal(reopen.ok, false);

  const noQuizEvent = await prisma.event.create({
    data: {
      userId: owner.id,
      title: "Sans quiz",
      slug: `v1ic3-plain-${stamp}`,
      status: "LIVE",
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      isLiveConsumed: true,
      visibility: "PRIVATE",
    },
  });
  const plainPoll = await prisma.poll.create({
    data: {
      eventId: noQuizEvent.id,
      title: "Seule",
      question: "Seule",
      type: "SINGLE_CHOICE",
      status: "ACTIVE",
      order: 0,
      options: { create: [{ label: "A", order: 0 }, { label: "B", order: 1 }] },
    },
  });
  await prisma.event.update({
    where: { id: noQuizEvent.id },
    data: { selfServiceSelectedPollIds: [plainPoll.id] },
  });
  const plainQuizzes = await listParticipantQuizzes(prisma, {
    slug: noQuizEvent.slug,
    req: reqFor(),
  });
  assert.equal(plainQuizzes.quizzes.length, 0);
  const plainCatalog = buildSelfServiceCatalog({
    polls: [plainPoll],
    selfServiceOpen: true,
    selectedPollIds: [plainPoll.id],
  });
  assert.equal(plainCatalog.length, 1);
  assert.equal(plainCatalog[0].id, plainPoll.id);

  const persisted = await prisma.advancedQuiz.findUnique({
    where: { id: quiz.quizId },
    select: { playlistOrder: true, status: true },
  });
  assert.equal(persisted.playlistOrder, 0);
  assert.equal(persisted.status, "RUNNING");

  console.log("OK — V1I.C.3 persistance, catalogue, ouverture");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
