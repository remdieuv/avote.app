/**
 * RESET.2 — wipe TEST → RÉEL sur PostgreSQL isolé.
 * DATABASE_URL doit pointer vers 127.0.0.1 / localhost et une base de test.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function localTestDatabaseUrl() {
  const url = String(process.env.DATABASE_URL || "");
  if (!url) return null;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname;
  const db = parsed.pathname.replace(/^\//, "");
  const local = host === "localhost" || host === "127.0.0.1";
  if (!local) return null;
  if (!db || db === "avote" || /prod|staging/i.test(db)) return null;
  return url;
}

const dbUrl = localTestDatabaseUrl();
if (!dbUrl) {
  console.error(
    "FAIL — DATABASE_URL locale de test obligatoire (127.0.0.1, base jetable, jamais prod/staging).",
  );
  process.exit(1);
}

const { PrismaClient } = require("@prisma/client");
const {
  wipeStartRealParticipationData,
  wipeReplayTestPollParticipation,
} = require("../lib/startRealEventReset.js");
const { resetAdvancedQuizzesOnStartReal } = require("../lib/advancedQuizService.js");
const { syncParticipantsUsedFromVotes } = require("../lib/participantCapacity.js");
const { submitRanking } = require("../lib/submitRanking.js");
const { submitContribution } = require("../lib/submitContribution.js");
const { loadEventParticipationStatuses } = require("../lib/pollParticipationStatus.js");
const {
  recordAccountEventParticipation,
} = require("../lib/eventParticipations.js");

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
const prismaB = new PrismaClient({ datasources: { db: { url: dbUrl } } });
const stamp = Date.now();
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

async function createEventWithPolls(userId, label) {
  const event = await prisma.event.create({
    data: {
      userId,
      title: `RESET2 ${label}`,
      slug: `reset2-${label}-${stamp}`,
      status: "LIVE",
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      isLiveConsumed: false,
      voteState: "OPEN",
      liveState: "VOTING",
      participantsUsed: 3,
      participantsLimit: 50,
    },
  });
  const types = [
    ["SINGLE_CHOICE", "sc"],
    ["MULTIPLE_CHOICE", "mc"],
    ["YES_NO", "yn"],
    ["RATING", "rt"],
    ["QUIZ", "qz"],
    ["CONTEST_ENTRY", "ct"],
    ["RANKING", "rk"],
    ["OPEN_TEXT", "ot"],
    ["WORD_CLOUD", "wc"],
  ];
  const polls = {};
  let order = 0;
  for (const [type, key] of types) {
    const poll = await prisma.poll.create({
      data: {
        eventId: event.id,
        title: key,
        question: `Q ${key}`,
        type,
        status: "ACTIVE",
        order: order++,
        leadEnabled: type === "CONTEST_ENTRY",
        options: {
          create: [
            { label: "A", order: 0, isCorrect: type === "QUIZ" },
            { label: "B", order: 1 },
          ],
        },
      },
      include: { options: true },
    });
    polls[key] = poll;
  }
  const archived = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "arch",
      question: "archived",
      type: "SINGLE_CHOICE",
      status: "ARCHIVED",
      order: 99,
      options: { create: [{ label: "A", order: 0 }] },
    },
    include: { options: true },
  });
  polls.arch = archived;

  const quizzes = {};
  const members = {};
  const modes = [
    ["KNOWLEDGE", "knowledge", "RUNNING"],
    ["TIMED", "timed", "RUNNING"],
    ["COMPETITION", "competition", "RUNNING"],
  ];
  let memberOrder = 50;
  for (const [playMode, key, status] of modes) {
    const quiz = await prisma.advancedQuiz.create({
      data: {
        eventId: event.id,
        title: `Quiz ${key} ${label}`,
        status,
        playMode,
        defaultPoints: 100,
        timerEnabled: playMode !== "KNOWLEDGE",
        defaultTimerSec: playMode === "KNOWLEDGE" ? null : 20,
      },
    });
    const memberPoll = await prisma.poll.create({
      data: {
        eventId: event.id,
        title: `member-${key}`,
        question: `membre ${key}`,
        type: "QUIZ",
        status: "ACTIVE",
        order: memberOrder++,
        options: {
          create: [
            { label: "A", order: 0, isCorrect: true },
            { label: "B", order: 1 },
          ],
        },
      },
      include: { options: true },
    });
    const member = await prisma.advancedQuizQuestion.create({
      data: {
        quizId: quiz.id,
        pollId: memberPoll.id,
        position: 1,
      },
    });
    quizzes[key] = quiz;
    members[key] = { poll: memberPoll, question: member };
    polls[`member_${key}`] = memberPoll;
  }
  polls.member = members.knowledge.poll;

  return {
    event,
    polls,
    quiz: quizzes.knowledge,
    quizzes,
    member: members.knowledge.question,
    members,
  };
}

async function seedParticipation(userId, fixture, session) {
  const { event, polls, quizzes, members } = fixture;
  for (const key of ["sc", "mc", "yn", "rt", "qz", "ct", "arch"]) {
    await prisma.vote.create({
      data: {
        pollId: polls[key].id,
        optionId: polls[key].options[0].id,
        voterSessionId: session,
      },
    });
  }
  for (const key of ["knowledge", "timed", "competition"]) {
    await prisma.vote.create({
      data: {
        pollId: members[key].poll.id,
        optionId: members[key].poll.options[0].id,
        voterSessionId: session,
      },
    });
  }
  await prisma.pollRanking.create({
    data: {
      pollId: polls.rk.id,
      optionId: polls.rk.options[0].id,
      voterSessionId: session,
      position: 1,
    },
  });
  await prisma.pollRanking.create({
    data: {
      pollId: polls.rk.id,
      optionId: polls.rk.options[1].id,
      voterSessionId: session,
      position: 2,
    },
  });
  const contribution = await prisma.pollContribution.create({
    data: {
      pollId: polls.ot.id,
      voterSessionId: session,
      text: "texte test",
      status: "APPROVED",
    },
  });
  const word = await prisma.pollContribution.create({
    data: {
      pollId: polls.wc.id,
      voterSessionId: session,
      text: "Nuage",
      normalizedTerm: "nuage",
      status: "APPROVED",
    },
  });
  const term = await prisma.pollWordTerm.create({
    data: {
      pollId: polls.wc.id,
      normalizedTerm: "nuage",
      displayText: "Nuage",
      status: "APPROVED",
    },
  });
  await prisma.pollContributionReport.create({
    data: {
      pollId: polls.ot.id,
      contributionId: contribution.id,
      targetKey: `c:${contribution.id}`,
      reporterKey: "rep-1",
      reason: "spam",
    },
  });
  await prisma.pollContributionReport.create({
    data: {
      pollId: polls.wc.id,
      wordTermId: term.id,
      contributionId: word.id,
      targetKey: `t:${term.id}`,
      reporterKey: "rep-2",
      reason: "spam",
    },
  });
  await prisma.leadCapture.create({
    data: {
      eventId: event.id,
      pollId: polls.ct.id,
      voterSessionId: session,
      email: `lead-${session}@example.test`,
    },
  });
  const draw = await prisma.contestDraw.create({
    data: {
      pollId: polls.ct.id,
      eventId: event.id,
      createdByUserId: userId,
      winnerCount: 1,
      eligibleCountAtDraw: 1,
    },
  });
  await prisma.contestDrawWinner.create({
    data: {
      drawId: draw.id,
      pollId: polls.ct.id,
      voterSessionId: session,
      firstName: "Test",
    },
  });
  await prisma.eventParticipation.create({
    data: { userId, eventId: event.id },
  });
  await prisma.eventComment.create({
    data: {
      eventId: event.id,
      authorUserId: userId,
      context: "EVENT",
      body: "commentaire mini-site",
    },
  });
  for (const key of ["knowledge", "timed", "competition"]) {
    const quiz = quizzes[key];
    const member = members[key];
    const run = await prisma.advancedQuizRun.create({
      data: { quizId: quiz.id, isTest: true },
    });
    const attempt = await prisma.advancedQuizAttempt.create({
      data: {
        quizId: quiz.id,
        runId: run.id,
        isTest: true,
        participantKey: `session:${session}`,
        voterSessionId: session,
        attemptNumber: 1,
        status: "COMPLETED",
        official: true,
        questionOrder: [member.question.id],
        optionOrders: {},
        score: 100,
      },
    });
    await prisma.advancedQuizAnswer.create({
      data: {
        attemptId: attempt.id,
        questionId: member.question.id,
        pollId: member.poll.id,
        optionIds: [member.poll.options[0].id],
        correct: true,
        points: 100,
      },
    });
  }
}

async function countEventParticipation(eventId) {
  const polls = await prisma.poll.findMany({
    where: { eventId },
    select: { id: true },
  });
  const pollIds = polls.map((p) => p.id);
  const [
    votes,
    rankings,
    contributions,
    terms,
    reports,
    leads,
    draws,
    winners,
    participations,
    comments,
    attempts,
  ] = await Promise.all([
    prisma.vote.count({ where: { pollId: { in: pollIds } } }),
    prisma.pollRanking.count({ where: { pollId: { in: pollIds } } }),
    prisma.pollContribution.count({ where: { pollId: { in: pollIds } } }),
    prisma.pollWordTerm.count({ where: { pollId: { in: pollIds } } }),
    prisma.pollContributionReport.count({ where: { pollId: { in: pollIds } } }),
    prisma.leadCapture.count({ where: { eventId } }),
    prisma.contestDraw.count({ where: { eventId } }),
    prisma.contestDrawWinner.count({ where: { pollId: { in: pollIds } } }),
    prisma.eventParticipation.count({ where: { eventId } }),
    prisma.eventComment.count({ where: { eventId } }),
    prisma.advancedQuizAttempt.count({
      where: { quiz: { eventId }, isTest: true },
    }),
  ]);
  return {
    votes,
    rankings,
    contributions,
    terms,
    reports,
    leads,
    draws,
    winners,
    participations,
    comments,
    attempts,
  };
}

const user = await prisma.user.create({
  data: { email: `reset2-${stamp}@example.test` },
});
const otherUser = await prisma.user.create({
  data: { email: `reset2-other-${stamp}@example.test` },
});

const fixtureA = await createEventWithPolls(user.id, "a");
const fixtureB = await createEventWithPolls(otherUser.id, "b");
await seedParticipation(user.id, fixtureA, "sess-a");
await seedParticipation(otherUser.id, fixtureB, "sess-b");

await test("préconditions : données TEST présentes sur les deux événements", async () => {
  const a = await countEventParticipation(fixtureA.event.id);
  assert.ok(a.votes > 0);
  assert.ok(a.rankings > 0);
  assert.ok(a.contributions > 0);
  assert.ok(a.terms > 0);
  assert.ok(a.reports > 0);
  assert.equal(a.participations, 1);
  assert.equal(a.comments, 1);
  assert.equal(a.attempts, 3);
});

await test("wipe start-real : plus aucune participation TEST, config et commentaires conservés", async () => {
  const pollIds = (
    await prisma.poll.findMany({
      where: { eventId: fixtureA.event.id },
      select: { id: true },
    })
  ).map((p) => p.id);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${fixtureA.event.id} FOR UPDATE`;
    await tx.$executeRaw`SELECT 1 FROM "Poll" WHERE "eventId" = ${fixtureA.event.id} FOR UPDATE`;
    await resetAdvancedQuizzesOnStartReal(tx, fixtureA.event.id);
    await wipeStartRealParticipationData(tx, {
      eventId: fixtureA.event.id,
      pollIds,
    });
    await syncParticipantsUsedFromVotes(tx, fixtureA.event.id);
    await tx.event.update({
      where: { id: fixtureA.event.id },
      data: { isLiveConsumed: true, consumedAt: new Date() },
    });
  });

  const a = await countEventParticipation(fixtureA.event.id);
  assert.deepEqual(
    {
      votes: a.votes,
      rankings: a.rankings,
      contributions: a.contributions,
      terms: a.terms,
      reports: a.reports,
      leads: a.leads,
      draws: a.draws,
      winners: a.winners,
      participations: a.participations,
      attempts: a.attempts,
    },
    {
      votes: 0,
      rankings: 0,
      contributions: 0,
      terms: 0,
      reports: 0,
      leads: 0,
      draws: 0,
      winners: 0,
      participations: 0,
      attempts: 0,
    },
  );
  assert.equal(a.comments, 1);
  const event = await prisma.event.findUnique({
    where: { id: fixtureA.event.id },
  });
  assert.equal(event.participantsUsed, 0);
  assert.equal(event.title, "RESET2 a");
  const rankingPoll = await prisma.poll.findUnique({
    where: { id: fixtureA.polls.rk.id },
    include: { options: true },
  });
  assert.equal(rankingPoll.question, "Q rk");
  assert.equal(rankingPoll.options.length, 2);
  const quizzes = await prisma.advancedQuiz.findMany({
    where: { eventId: fixtureA.event.id },
    orderBy: { title: "asc" },
  });
  assert.equal(quizzes.length, 3);
  assert.deepEqual(
    quizzes.map((q) => q.playMode).sort(),
    ["COMPETITION", "KNOWLEDGE", "TIMED"],
  );
  for (const quiz of quizzes) {
    assert.equal(quiz.defaultPoints, 100);
    assert.equal(
      await prisma.advancedQuizQuestion.count({ where: { quizId: quiz.id } }),
      1,
    );
    assert.equal(
      await prisma.advancedQuizAnswer.count({
        where: { attempt: { quizId: quiz.id } },
      }),
      0,
    );
    assert.equal(
      await prisma.advancedQuizRun.count({
        where: { quizId: quiz.id, isTest: true },
      }),
      0,
    );
  }
});

await test("isolation : l’autre événement conserve ses données TEST", async () => {
  const b = await countEventParticipation(fixtureB.event.id);
  assert.ok(b.votes > 0);
  assert.ok(b.rankings > 0);
  assert.ok(b.contributions > 0);
  assert.equal(b.participations, 1);
});

await test("même session peut reclasser et recontribuer ; statuts groupés à false puis true", async () => {
  await prisma.poll.update({
    where: { id: fixtureA.polls.rk.id },
    data: { status: "ACTIVE" },
  });
  await prisma.poll.update({
    where: { id: fixtureA.polls.ot.id },
    data: { status: "ACTIVE" },
  });
  await prisma.event.update({
    where: { id: fixtureA.event.id },
    data: {
      voteState: "OPEN",
      selfServiceOpen: true,
      consultationMode: "SELF_SERVICE",
      selfServiceSelectedPollIds: [
        fixtureA.polls.rk.id,
        fixtureA.polls.ot.id,
      ],
    },
  });
  const before = await loadEventParticipationStatuses(prisma, {
    eventId: fixtureA.event.id,
    voterSessionId: "sess-a",
    pollIds: [fixtureA.polls.rk.id, fixtureA.polls.ot.id],
  });
  assert.equal(before.ok, true);
  assert.equal(
    before.statuses.every((row) => row.participated === false),
    true,
  );
  const ranking = await submitRanking(prisma, {
    pollId: fixtureA.polls.rk.id,
    orderedOptionIds: [
      fixtureA.polls.rk.options[0].id,
      fixtureA.polls.rk.options[1].id,
    ],
    voterSessionId: "sess-a",
  });
  assert.equal(ranking.ok, true);
  const contribution = await submitContribution(prisma, {
    pollId: fixtureA.polls.ot.id,
    text: "texte reel",
    voterSessionId: "sess-a",
  });
  assert.equal(contribution.ok, true);
  const after = await loadEventParticipationStatuses(prisma, {
    eventId: fixtureA.event.id,
    voterSessionId: "sess-a",
    pollIds: [fixtureA.polls.rk.id, fixtureA.polls.ot.id],
  });
  assert.equal(
    after.statuses.every((row) => row.participated === true),
    true,
  );
});

await test("rollback : un échec de transaction conserve les données", async () => {
  const before = await countEventParticipation(fixtureB.event.id);
  await assert.rejects(() =>
    prisma.$transaction(async (tx) => {
      const pollIds = (
        await tx.poll.findMany({
          where: { eventId: fixtureB.event.id },
          select: { id: true },
        })
      ).map((p) => p.id);
      await wipeStartRealParticipationData(tx, {
        eventId: fixtureB.event.id,
        pollIds,
      });
      throw new Error("boom");
    }),
  );
  const after = await countEventParticipation(fixtureB.event.id);
  assert.equal(after.votes, before.votes);
  assert.equal(after.rankings, before.rankings);
  assert.equal(after.contributions, before.contributions);
});

await test("rejeu TEST : contributions, termes et signalements de la seule question", async () => {
  const otherPollId = fixtureB.polls.ot.id;
  const target = fixtureB.polls.wc.id;
  const beforeOther = await prisma.pollContribution.count({
    where: { pollId: otherPollId },
  });
  await prisma.$transaction(async (tx) => {
    await wipeReplayTestPollParticipation(tx, target);
    await tx.vote.deleteMany({ where: { pollId: target } });
    await syncParticipantsUsedFromVotes(tx, fixtureB.event.id);
  });
  assert.equal(
    await prisma.pollContribution.count({ where: { pollId: target } }),
    0,
  );
  assert.equal(await prisma.pollWordTerm.count({ where: { pollId: target } }), 0);
  assert.equal(
    await prisma.pollContributionReport.count({ where: { pollId: target } }),
    0,
  );
  assert.equal(
    await prisma.pollContribution.count({ where: { pollId: otherPollId } }),
    beforeOther,
  );
});

await test("écritures concurrentes : le verrou Poll attend la transaction de vote", async () => {
  const event = await prisma.event.create({
    data: {
      userId: user.id,
      title: "RESET2 lock",
      slug: `reset2-lock-${stamp}`,
      isLiveConsumed: false,
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
    },
  });
  const poll = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "lock",
      question: "lock",
      type: "SINGLE_CHOICE",
      status: "ACTIVE",
      options: { create: [{ label: "A", order: 0 }] },
    },
    include: { options: true },
  });
  let released = false;
  let shareHeld;
  const shareReady = new Promise((resolve) => {
    shareHeld = resolve;
  });
  const voteTx = prismaB.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Poll" WHERE "id" = ${poll.id} FOR SHARE`;
    shareHeld();
    await tx.vote.create({
      data: {
        pollId: poll.id,
        optionId: poll.options[0].id,
        voterSessionId: "sess-lock",
      },
    });
    await new Promise((r) => setTimeout(r, 250));
    released = true;
  });
  await shareReady;
  const started = Date.now();
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Poll" WHERE "eventId" = ${event.id} FOR UPDATE`;
    assert.equal(released, true);
    await wipeStartRealParticipationData(tx, {
      eventId: event.id,
      pollIds: [poll.id],
    });
  });
  await voteTx;
  assert.ok(Date.now() - started >= 150);
  assert.equal(await prisma.vote.count({ where: { pollId: poll.id } }), 0);
});

await test("écriture compte retardée : pas de recréation après wipe", async () => {
  const event = await prisma.event.create({
    data: {
      userId: user.id,
      title: "RESET2 delayed",
      slug: `reset2-delayed-${stamp}`,
      isLiveConsumed: false,
    },
  });
  const poll = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "delayed",
      question: "delayed",
      type: "SINGLE_CHOICE",
      status: "ACTIVE",
      options: { create: [{ label: "A", order: 0 }] },
    },
    include: { options: true },
  });
  await prisma.vote.create({
    data: {
      pollId: poll.id,
      optionId: poll.options[0].id,
      voterSessionId: "sess-delayed",
    },
  });
  await prisma.eventParticipation.create({
    data: { userId: user.id, eventId: event.id },
  });

  let wipeLocked;
  const wipeReady = new Promise((resolve) => {
    wipeLocked = resolve;
  });
  const wipeTx = prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${event.id} FOR UPDATE`;
    wipeLocked();
    await new Promise((r) => setTimeout(r, 200));
    await wipeStartRealParticipationData(tx, {
      eventId: event.id,
      pollIds: [poll.id],
    });
    await tx.event.update({
      where: { id: event.id },
      data: { isLiveConsumed: true, consumedAt: new Date() },
    });
  });
  await wipeReady;
  const delayed = recordAccountEventParticipation(
    prismaB,
    user.id,
    event.id,
    {
      pollId: poll.id,
      voterSessionId: "sess-delayed",
      kind: "vote",
    },
  );
  await wipeTx;
  const recorded = await delayed;
  assert.equal(recorded, null);
  assert.equal(
    await prisma.eventParticipation.count({ where: { eventId: event.id } }),
    0,
  );
  assert.equal(await prisma.vote.count({ where: { pollId: poll.id } }), 0);
});

await prisma.$disconnect();
await prismaB.$disconnect();

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests RESET.2 PostgreSQL OK");
