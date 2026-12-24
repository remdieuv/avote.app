/**
 * V1I.C.1 — capacité, grâce et concurrence du Quiz avancé Libre-service.
 * node backend/scripts/test-v1i-c1-quiz-securisation.mjs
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
} = require("../lib/advancedQuizService.js");
const { submitVote } = require("../lib/submitVote.js");
const { submitRanking } = require("../lib/submitRanking.js");
const { submitContribution } = require("../lib/submitContribution.js");
const { buildAdvancedQuizRanking } = require("../lib/advancedQuizRanking.js");
const {
  startParticipantAttempt,
  getParticipantPlay,
  submitParticipantAnswer,
  continueParticipantPlay,
  openSelfServiceQuiz,
  closeSelfServiceQuiz,
  getParticipantQuizHome,
} = require("../lib/advancedQuizPlay.js");
const { SS_FINALIZE_GRACE_MS } = require("../lib/advancedQuizScoring.js");

const prisma = new PrismaClient();
const stamp = Date.now();

function reqFor(userId = null) {
  return { userId, cookies: {}, query: {}, headers: {} };
}

async function used(eventId) {
  const row = await prisma.event.findUnique({
    where: { id: eventId },
    select: { participantsUsed: true },
  });
  return Number(row?.participantsUsed || 0);
}

async function makeReadyQuiz(eventId, title, extras = {}) {
  const created = await createAdvancedQuiz(prisma, { eventId, title });
  assert.equal(created.ok, true);
  const quizId = created.quiz.id;
  await updateAdvancedQuiz(prisma, {
    eventId,
    quizId,
    body: {
      playMode: "KNOWLEDGE",
      identityMode: extras.identityMode || "GENERATED_PSEUDO",
      correctionPolicy: extras.correctionPolicy || "AFTER_EACH_QUESTION",
    },
  });
  const q1 = await createMemberQuestion(prisma, {
    eventId,
    quizId,
    body: {
      question: "2+2 ?",
      options: ["3", "4"],
      correctOrders: [1],
    },
  });
  assert.equal(q1.ok, true);
  const ready = await transitionAdvancedQuiz(prisma, {
    eventId,
    quizId,
    action: "READY",
  });
  assert.equal(ready.ok, true);
  const opened = await openSelfServiceQuiz(prisma, { eventId, quizId });
  assert.equal(opened.ok, true, opened.error);
  return quizId;
}

async function makeEvent(ownerId, suffix, extras = {}) {
  return prisma.event.create({
    data: {
      userId: ownerId,
      title: `V1I.C.1 ${suffix}`,
      slug: `v1ic1-${suffix}-${stamp}`,
      status: "LIVE",
      liveState: "WAITING",
      voteState: "CLOSED",
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      isLiveConsumed: true,
      visibility: "PRIVATE",
      participantsUsed: extras.participantsUsed ?? 0,
      participantsLimit: extras.participantsLimit ?? 10,
    },
  });
}

async function correctOptionId(questionId) {
  const question = await prisma.advancedQuizQuestion.findUnique({
    where: { id: questionId },
    include: { poll: { include: { options: true } } },
  });
  return question.poll.options.find((option) => option.isCorrect).id;
}

async function main() {
  process.env.AVOTE_ADVANCED_QUIZ_SS_PLAY = "1";

  const owner = await prisma.user.create({
    data: { email: `v1ic1-owner-${stamp}@example.test` },
  });
  const verified = await prisma.user.create({
    data: {
      email: `v1ic1-verified-${stamp}@example.test`,
      emailVerifiedAt: new Date(),
      publicDisplayName: "Camille",
    },
  });
  const counted = await prisma.user.create({
    data: {
      email: `v1ic1-counted-${stamp}@example.test`,
      emailVerifiedAt: new Date(),
      publicDisplayName: "Lou",
    },
  });

  const fullEvent = await makeEvent(owner.id, "full", {
    participantsUsed: 1,
    participantsLimit: 1,
  });
  const accountQuiz = await makeReadyQuiz(fullEvent.id, "Compte", {
    identityMode: "VERIFIED_ACCOUNT",
  });
  const noSession = await startParticipantAttempt(prisma, {
    slug: fullEvent.slug,
    quizId: accountQuiz,
    intent: "start",
    userId: verified.id,
    req: reqFor(verified.id),
  });
  assert.equal(noSession.ok, false);
  assert.equal(await used(fullEvent.id), 1);
  const withSessionFull = await startParticipantAttempt(prisma, {
    slug: fullEvent.slug,
    quizId: accountQuiz,
    voterSessionId: "sess-full",
    intent: "start",
    userId: verified.id,
    req: reqFor(verified.id),
  });
  assert.equal(withSessionFull.ok, false);
  assert.equal(withSessionFull.code, "LIMIT_REACHED");
  assert.equal(await used(fullEvent.id), 1);

  const countedEvent = await makeEvent(owner.id, "counted", {
    participantsUsed: 1,
    participantsLimit: 1,
  });
  const countedQuiz = await makeReadyQuiz(countedEvent.id, "Deja compte", {
    identityMode: "VERIFIED_ACCOUNT",
  });
  const countedQuiz2 = await makeReadyQuiz(countedEvent.id, "Deja compte 2", {
    identityMode: "VERIFIED_ACCOUNT",
  });
  await prisma.advancedQuizAttempt.create({
    data: {
      quizId: countedQuiz,
      isTest: false,
      participantKey: `user:${counted.id}`,
      userId: counted.id,
      voterSessionId: "sess-old",
      displayName: "Lou",
      identityMode: "VERIFIED_ACCOUNT",
      attemptNumber: 1,
      status: "COMPLETED",
      official: true,
      questionOrder: [],
      optionOrders: {},
    },
  });
  const already = await startParticipantAttempt(prisma, {
    slug: countedEvent.slug,
    quizId: countedQuiz2,
    voterSessionId: "sess-new-device",
    intent: "start",
    userId: counted.id,
    req: reqFor(counted.id),
  });
  assert.equal(already.ok, true, already.error);
  assert.equal(await used(countedEvent.id), 1);

  const openEvent = await makeEvent(owner.id, "open", { participantsLimit: 10 });
  const anonQuiz = await makeReadyQuiz(openEvent.id, "Anonyme");
  const pseudoQuiz = await makeReadyQuiz(openEvent.id, "Pseudo", {
    identityMode: "CHOSEN_PSEUDO",
  });
  const verifiedQuiz = await makeReadyQuiz(openEvent.id, "Verifie", {
    identityMode: "VERIFIED_ACCOUNT",
  });

  const anon = await startParticipantAttempt(prisma, {
    slug: openEvent.slug,
    quizId: anonQuiz,
    voterSessionId: "sess-anon",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(anon.ok, true, anon.error);
  assert.equal(await used(openEvent.id), 1);

  const pseudo = await startParticipantAttempt(prisma, {
    slug: openEvent.slug,
    quizId: pseudoQuiz,
    voterSessionId: "sess-anon",
    chosenPseudo: "Nina",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(pseudo.ok, true, pseudo.error);
  assert.equal(await used(openEvent.id), 1);

  const verifiedStart = await startParticipantAttempt(prisma, {
    slug: openEvent.slug,
    quizId: verifiedQuiz,
    voterSessionId: "sess-v1",
    intent: "start",
    userId: verified.id,
    req: reqFor(verified.id),
  });
  assert.equal(verifiedStart.ok, true, verifiedStart.error);
  assert.equal(await used(openEvent.id), 2);
  const otherDevice = await startParticipantAttempt(prisma, {
    slug: openEvent.slug,
    quizId: verifiedQuiz,
    voterSessionId: "sess-v2",
    intent: "resume",
    userId: verified.id,
    req: reqFor(verified.id),
  });
  assert.equal(otherDevice.ok, true, otherDevice.error);
  assert.equal(otherDevice.resumed, true);
  assert.equal(otherDevice.play.attemptId, verifiedStart.play.attemptId);
  assert.equal(await used(openEvent.id), 2);

  const voteEvent = await makeEvent(owner.id, "vote", { participantsLimit: 5 });
  const voteQuiz = await makeReadyQuiz(voteEvent.id, "Vote puis quiz");
  const votePoll = await prisma.poll.create({
    data: {
      eventId: voteEvent.id,
      title: "Vote",
      question: "Vote",
      type: "SINGLE_CHOICE",
      status: "ACTIVE",
      order: 50,
      options: {
        create: [
          { label: "A", order: 0 },
          { label: "B", order: 1 },
        ],
      },
    },
    include: { options: true },
  });
  await prisma.event.update({
    where: { id: voteEvent.id },
    data: { selfServiceSelectedPollIds: [votePoll.id] },
  });
  const voted = await submitVote(prisma, {
    pollId: votePoll.id,
    optionIds: [votePoll.options[0].id],
    voterSessionId: "sess-vote",
  });
  assert.equal(voted.ok, true, voted.message);
  assert.equal(await used(voteEvent.id), 1);
  const quizAfterVote = await startParticipantAttempt(prisma, {
    slug: voteEvent.slug,
    quizId: voteQuiz,
    voterSessionId: "sess-vote",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(quizAfterVote.ok, true, quizAfterVote.error);
  assert.equal(await used(voteEvent.id), 1);

  const quizFirstEvent = await makeEvent(owner.id, "quizfirst", { participantsLimit: 5 });
  const quizFirst = await makeReadyQuiz(quizFirstEvent.id, "Quiz puis vote");
  const quizThenVoteStart = await startParticipantAttempt(prisma, {
    slug: quizFirstEvent.slug,
    quizId: quizFirst,
    voterSessionId: "sess-qv",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(quizThenVoteStart.ok, true, quizThenVoteStart.error);
  assert.equal(await used(quizFirstEvent.id), 1);
  const voteAfterPoll = await prisma.poll.create({
    data: {
      eventId: quizFirstEvent.id,
      title: "Apres quiz",
      question: "Apres quiz",
      type: "SINGLE_CHOICE",
      status: "ACTIVE",
      order: 51,
      options: {
        create: [
          { label: "A", order: 0 },
          { label: "B", order: 1 },
        ],
      },
    },
    include: { options: true },
  });
  const rankingPoll = await prisma.poll.create({
    data: {
      eventId: quizFirstEvent.id,
      title: "Classement",
      question: "Classement",
      type: "RANKING",
      status: "ACTIVE",
      order: 52,
      options: {
        create: [
          { label: "A", order: 0 },
          { label: "B", order: 1 },
        ],
      },
    },
    include: { options: true },
  });
  const contribPoll = await prisma.poll.create({
    data: {
      eventId: quizFirstEvent.id,
      title: "Texte",
      question: "Texte",
      type: "OPEN_TEXT",
      status: "ACTIVE",
      order: 53,
    },
  });
  await prisma.event.update({
    where: { id: quizFirstEvent.id },
    data: {
      selfServiceSelectedPollIds: [voteAfterPoll.id, rankingPoll.id, contribPoll.id],
    },
  });
  const voteAfter = await submitVote(prisma, {
    pollId: voteAfterPoll.id,
    optionIds: [voteAfterPoll.options[0].id],
    voterSessionId: "sess-qv",
  });
  assert.equal(voteAfter.ok, true, voteAfter.message);
  const rankAfter = await submitRanking(prisma, {
    pollId: rankingPoll.id,
    orderedOptionIds: rankingPoll.options.map((option) => option.id),
    voterSessionId: "sess-qv",
  });
  assert.equal(rankAfter.ok, true, rankAfter.message);
  const contribAfter = await submitContribution(prisma, {
    pollId: contribPoll.id,
    text: "Bonjour",
    voterSessionId: "sess-qv",
  });
  assert.equal(contribAfter.ok, true, contribAfter.message);
  assert.equal(await used(quizFirstEvent.id), 1);

  const multiQuiz = await makeReadyQuiz(quizFirstEvent.id, "Second quiz");
  const secondQuiz = await startParticipantAttempt(prisma, {
    slug: quizFirstEvent.slug,
    quizId: multiQuiz,
    voterSessionId: "sess-qv",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(secondQuiz.ok, true, secondQuiz.error);
  assert.equal(await used(quizFirstEvent.id), 1);

  const raceEvent = await makeEvent(owner.id, "race", { participantsLimit: 5 });
  const raceQuiz = await makeReadyQuiz(raceEvent.id, "Concurrent");
  const same = await Promise.all([
    startParticipantAttempt(prisma, {
      slug: raceEvent.slug,
      quizId: raceQuiz,
      voterSessionId: "sess-same",
      intent: "start",
      req: reqFor(),
    }),
    startParticipantAttempt(prisma, {
      slug: raceEvent.slug,
      quizId: raceQuiz,
      voterSessionId: "sess-same",
      intent: "start",
      req: reqFor(),
    }),
  ]);
  assert.equal(same.filter((row) => row.ok).length, 2);
  const sameAttempts = await prisma.advancedQuizAttempt.count({
    where: { quizId: raceQuiz, participantKey: "session:sess-same" },
  });
  assert.equal(sameAttempts, 1);
  assert.equal(await used(raceEvent.id), 1);

  const lastEvent = await makeEvent(owner.id, "last", {
    participantsUsed: 0,
    participantsLimit: 1,
  });
  const lastQuiz = await makeReadyQuiz(lastEvent.id, "Derniere place");
  const lastRace = await Promise.all([
    startParticipantAttempt(prisma, {
      slug: lastEvent.slug,
      quizId: lastQuiz,
      voterSessionId: "sess-p1",
      intent: "start",
      req: reqFor(),
    }),
    startParticipantAttempt(prisma, {
      slug: lastEvent.slug,
      quizId: lastQuiz,
      voterSessionId: "sess-p2",
      intent: "start",
      req: reqFor(),
    }),
  ]);
  assert.equal(lastRace.filter((row) => row.ok).length, 1);
  assert.equal(lastRace.filter((row) => row.code === "LIMIT_REACHED").length, 1);
  assert.equal(await used(lastEvent.id), 1);

  const failEvent = await makeEvent(owner.id, "failcreate", { participantsLimit: 5 });
  const failQuiz = await makeReadyQuiz(failEvent.id, "Echec creation");
  const originalTransaction = prisma.$transaction.bind(prisma);
  prisma.$transaction = async (fn, options) =>
    originalTransaction(async (tx) => {
      const originalCreate = tx.advancedQuizAttempt.create.bind(tx.advancedQuizAttempt);
      tx.advancedQuizAttempt.create = async () => {
        throw new Error("creation failed");
      };
      try {
        return await fn(tx);
      } finally {
        tx.advancedQuizAttempt.create = originalCreate;
      }
    }, options);
  let createFailed = false;
  try {
    await startParticipantAttempt(prisma, {
      slug: failEvent.slug,
      quizId: failQuiz,
      voterSessionId: "sess-fail",
      intent: "start",
      req: reqFor(),
    });
  } catch {
    createFailed = true;
  }
  prisma.$transaction = originalTransaction;
  assert.equal(createFailed, true);
  assert.equal(await used(failEvent.id), 0);
  const failAttempts = await prisma.advancedQuizAttempt.count({
    where: { quizId: failQuiz },
  });
  assert.equal(failAttempts, 0);

  const graceEvent = await makeEvent(owner.id, "grace", { participantsLimit: 5 });
  const graceQuiz = await makeReadyQuiz(graceEvent.id, "Grace", {
    correctionPolicy: "AFTER_EACH_QUESTION",
  });
  const graceStart = await startParticipantAttempt(prisma, {
    slug: graceEvent.slug,
    quizId: graceQuiz,
    voterSessionId: "sess-grace",
    intent: "start",
    req: reqFor(),
  });
  assert.equal(graceStart.ok, true, graceStart.error);
  const closed = await closeSelfServiceQuiz(prisma, {
    eventId: graceEvent.id,
    quizId: graceQuiz,
  });
  assert.equal(closed.ok, true);
  const afterDeadline = new Date(Date.now() + SS_FINALIZE_GRACE_MS + 2000);

  const continueExpired = await continueParticipantPlay(prisma, {
    slug: graceEvent.slug,
    quizId: graceQuiz,
    attemptId: graceStart.play.attemptId,
    voterSessionId: "sess-grace",
    now: afterDeadline,
    req: reqFor(),
  });
  assert.equal(continueExpired.ok, false);
  assert.match(String(continueExpired.error || ""), /délai/);
  const afterContinue = await prisma.advancedQuizAttempt.findUnique({
    where: { id: graceStart.play.attemptId },
    include: { answers: true },
  });
  assert.equal(afterContinue.status, "INCOMPLETE");
  assert.equal(afterContinue.official, false);
  assert.equal(afterContinue.answers.length, 0);
  assert.equal(afterContinue.score, 0);

  const playExpired = await getParticipantPlay(prisma, {
    slug: graceEvent.slug,
    quizId: graceQuiz,
    attemptId: graceStart.play.attemptId,
    voterSessionId: "sess-grace",
    now: afterDeadline,
    req: reqFor(),
  });
  assert.equal(playExpired.ok, true);
  assert.equal(playExpired.play.incomplete, true);
  assert.equal(playExpired.play.graceExpired, true);
  assert.equal(playExpired.play.question, undefined);

  const answerExpired = await submitParticipantAnswer(prisma, {
    slug: graceEvent.slug,
    quizId: graceQuiz,
    attemptId: graceStart.play.attemptId,
    voterSessionId: "sess-grace",
    questionId: graceStart.play.question.id,
    optionIds: [await correctOptionId(graceStart.play.question.id)],
    now: afterDeadline,
    req: reqFor(),
  });
  assert.equal(answerExpired.ok, false);
  const stillIncomplete = await prisma.advancedQuizAttempt.findUnique({
    where: { id: graceStart.play.attemptId },
    include: { answers: true },
  });
  assert.equal(stillIncomplete.answers.length, 0);
  assert.equal(stillIncomplete.score, 0);

  const resumeExpired = await startParticipantAttempt(prisma, {
    slug: graceEvent.slug,
    quizId: graceQuiz,
    voterSessionId: "sess-grace",
    intent: "resume",
    now: afterDeadline,
    req: reqFor(),
  });
  assert.equal(resumeExpired.ok, false);

  const homeExpired = await getParticipantQuizHome(prisma, {
    slug: graceEvent.slug,
    quizId: graceQuiz,
    voterSessionId: "sess-grace",
    now: afterDeadline,
    req: reqFor(),
  });
  assert.equal(homeExpired.ok, true);
  assert.equal(homeExpired.home.canResume, false);

  delete process.env.AVOTE_ADVANCED_QUIZ_SS_PLAY;
  const flagOff = await continueParticipantPlay(prisma, {
    slug: graceEvent.slug,
    quizId: graceQuiz,
    attemptId: graceStart.play.attemptId,
    voterSessionId: "sess-grace",
    now: afterDeadline,
    req: reqFor(),
  });
  assert.equal(flagOff.ok, false);
  process.env.AVOTE_ADVANCED_QUIZ_SS_PLAY = "1";
  const flagOn = await continueParticipantPlay(prisma, {
    slug: graceEvent.slug,
    quizId: graceQuiz,
    attemptId: graceStart.play.attemptId,
    voterSessionId: "sess-grace",
    now: afterDeadline,
    req: reqFor(),
  });
  assert.equal(flagOn.ok, false);
  const afterFlag = await prisma.advancedQuizAttempt.findUnique({
    where: { id: graceStart.play.attemptId },
  });
  assert.equal(afterFlag.status, "INCOMPLETE");
  assert.equal(afterFlag.official, false);

  const ranking = buildAdvancedQuizRanking([afterFlag], {
    playMode: "KNOWLEDGE",
    isTest: false,
  });
  assert.equal(ranking.length, 0);

  const voteOnly = await makeEvent(owner.id, "voteonly", { participantsLimit: 3 });
  const onlyPoll = await prisma.poll.create({
    data: {
      eventId: voteOnly.id,
      title: "Seul",
      question: "Seul",
      type: "SINGLE_CHOICE",
      status: "ACTIVE",
      order: 1,
      options: {
        create: [
          { label: "A", order: 0 },
          { label: "B", order: 1 },
        ],
      },
    },
    include: { options: true },
  });
  await prisma.event.update({
    where: { id: voteOnly.id },
    data: { selfServiceSelectedPollIds: [onlyPoll.id] },
  });
  const voteOnlyRes = await submitVote(prisma, {
    pollId: onlyPoll.id,
    optionIds: [onlyPoll.options[0].id],
    voterSessionId: "sess-only",
  });
  assert.equal(voteOnlyRes.ok, true, voteOnlyRes.message);
  assert.equal(await used(voteOnly.id), 1);

  console.log("OK — V1I.C.1 sécurisation capacité, grâce, concurrence");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
