/**
 * RESET.3.1 — reset quiz avancés TEST → RÉEL sur PostgreSQL jetable.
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
  if (host !== "localhost" && host !== "127.0.0.1") return null;
  if (!db || db === "avote" || /prod|staging/i.test(db)) return null;
  return url;
}

const dbUrl = localTestDatabaseUrl();
if (!dbUrl) {
  console.error("FAIL — DATABASE_URL locale de test obligatoire.");
  process.exit(1);
}

const { PrismaClient } = require("@prisma/client");
const {
  resetAdvancedQuizzesOnStartReal,
  transitionAdvancedQuiz,
} = require("../lib/advancedQuizService.js");
const { startParticipantAttempt } = require("../lib/advancedQuizPlay.js");

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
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

async function createQuiz(eventId, playMode, status, title) {
  const quiz = await prisma.advancedQuiz.create({
    data: {
      eventId,
      title,
      status,
      playMode,
      defaultPoints: 80,
      timerEnabled: playMode !== "KNOWLEDGE",
      defaultTimerSec: playMode === "KNOWLEDGE" ? null : 15,
      selfServiceVisible: status === "DRAFT" ? false : true,
      startedAt: status === "RUNNING" || status === "FINISHED" ? new Date() : null,
      finishedAt: status === "FINISHED" ? new Date() : null,
      participationClosedAt: status === "FINISHED" ? new Date() : null,
      participationOpen: status === "RUNNING",
    },
  });
  const poll = await prisma.poll.create({
    data: {
      eventId,
      title,
      question: title,
      type: "QUIZ",
      status: "ACTIVE",
      options: {
        create: [
          { label: "A", order: 0, isCorrect: true },
          { label: "B", order: 1 },
        ],
      },
    },
    include: { options: true },
  });
  const question = await prisma.advancedQuizQuestion.create({
    data: { quizId: quiz.id, pollId: poll.id, position: 1, points: 80 },
  });
  if (status === "RUNNING" || status === "FINISHED") {
    const run = await prisma.advancedQuizRun.create({
      data: { quizId: quiz.id, isTest: true },
    });
    const attempt = await prisma.advancedQuizAttempt.create({
      data: {
        quizId: quiz.id,
        runId: run.id,
        isTest: true,
        participantKey: `session:${title}`,
        voterSessionId: `sess-${title}`,
        attemptNumber: 1,
        status: "COMPLETED",
        official: true,
        questionOrder: [question.id],
        optionOrders: {},
        score: 80,
      },
    });
    await prisma.advancedQuizAnswer.create({
      data: {
        attemptId: attempt.id,
        questionId: question.id,
        pollId: poll.id,
        optionIds: [poll.options[0].id],
        correct: true,
        points: 80,
      },
    });
  }
  return { quiz, poll, question };
}

const user = await prisma.user.create({
  data: { email: `reset31-${stamp}@example.test` },
});
const other = await prisma.user.create({
  data: { email: `reset31-other-${stamp}@example.test` },
});

async function seedEvent(ownerId, label) {
  const event = await prisma.event.create({
    data: {
      userId: ownerId,
      title: `RESET31 ${label}`,
      slug: `reset31-${label}-${stamp}`,
      isLiveConsumed: false,
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
    },
  });
  const quizzes = {};
  for (const mode of ["KNOWLEDGE", "TIMED", "COMPETITION"]) {
    quizzes[`${mode}-RUNNING`] = await createQuiz(
      event.id,
      mode,
      "RUNNING",
      `${mode}-RUNNING`,
    );
    quizzes[`${mode}-FINISHED`] = await createQuiz(
      event.id,
      mode,
      "FINISHED",
      `${mode}-FINISHED`,
    );
  }
  quizzes.DRAFT = await createQuiz(event.id, "KNOWLEDGE", "DRAFT", "DRAFT");
  quizzes.READY = await createQuiz(event.id, "KNOWLEDGE", "READY", "READY");
  return { event, quizzes };
}

const fixtureA = await seedEvent(user.id, "a");
const fixtureB = await seedEvent(other.id, "b");

await test("start-real : RUNNING et FINISHED reviennent à READY, DRAFT et READY inchangés", async () => {
  await prisma.$transaction(async (tx) => {
    await resetAdvancedQuizzesOnStartReal(tx, fixtureA.event.id);
    await tx.event.update({
      where: { id: fixtureA.event.id },
      data: { isLiveConsumed: true, consumedAt: new Date() },
    });
  });

  for (const mode of ["KNOWLEDGE", "TIMED", "COMPETITION"]) {
    for (const status of ["RUNNING", "FINISHED"]) {
      const row = await prisma.advancedQuiz.findUnique({
        where: { id: fixtureA.quizzes[`${mode}-${status}`].quiz.id },
      });
      assert.equal(row.status, "READY", `${mode} ${status}`);
      assert.equal(row.playMode, mode);
      assert.equal(row.defaultPoints, 80);
      assert.equal(row.startedAt, null);
      assert.equal(row.finishedAt, null);
      assert.equal(row.participationClosedAt, null);
      assert.equal(row.participationOpen, false);
      assert.equal(row.selfServiceVisible, true);
      assert.equal(
        await prisma.advancedQuizAttempt.count({
          where: { quizId: row.id, isTest: true },
        }),
        0,
      );
      assert.equal(
        await prisma.advancedQuizRun.count({
          where: { quizId: row.id, isTest: true },
        }),
        0,
      );
      const question = await prisma.advancedQuizQuestion.findUnique({
        where: { id: fixtureA.quizzes[`${mode}-${status}`].question.id },
      });
      assert.equal(question.points, 80);
      const poll = await prisma.poll.findUnique({
        where: { id: fixtureA.quizzes[`${mode}-${status}`].poll.id },
        include: { options: true },
      });
      assert.equal(poll.status, "DRAFT");
      assert.equal(poll.options.find((o) => o.isCorrect)?.label, "A");
    }
  }

  const draft = await prisma.advancedQuiz.findUnique({
    where: { id: fixtureA.quizzes.DRAFT.quiz.id },
  });
  const ready = await prisma.advancedQuiz.findUnique({
    where: { id: fixtureA.quizzes.READY.quiz.id },
  });
  assert.equal(draft.status, "DRAFT");
  assert.equal(draft.selfServiceVisible, false);
  assert.equal(ready.status, "READY");
});

await test("isolation : l’autre événement conserve RUNNING et FINISHED", async () => {
  const running = await prisma.advancedQuiz.findUnique({
    where: { id: fixtureB.quizzes["KNOWLEDGE-RUNNING"].quiz.id },
  });
  const finished = await prisma.advancedQuiz.findUnique({
    where: { id: fixtureB.quizzes["TIMED-FINISHED"].quiz.id },
  });
  assert.equal(running.status, "RUNNING");
  assert.equal(finished.status, "FINISHED");
  assert.equal(
    await prisma.advancedQuizAttempt.count({
      where: { quizId: running.id, isTest: true },
    }),
    1,
  );
});

await test("après RÉEL : l’organisateur peut lancer et une session peut participer", async () => {
  const quizId = fixtureA.quizzes["COMPETITION-FINISHED"].quiz.id;
  await prisma.advancedQuiz.update({
    where: { id: quizId },
    data: { participationOpen: true, selfServiceVisible: true },
  });
  const launched = await transitionAdvancedQuiz(prisma, {
    eventId: fixtureA.event.id,
    quizId,
    action: "LAUNCH",
    allowLaunch: true,
  });
  assert.equal(launched.ok, true, launched.error);
  assert.equal(launched.quiz.status, "RUNNING");
  await prisma.event.update({
    where: { id: fixtureA.event.id },
    data: { isLiveConsumed: true, participantsLimit: 50 },
  });
  const started = await startParticipantAttempt(prisma, {
    slug: fixtureA.event.slug,
    quizId,
    voterSessionId: "sess-real-31",
    displayName: "Reel",
    req: { headers: {} },
  });
  assert.equal(started.ok, true, started.error);
  const attempt = await prisma.advancedQuizAttempt.findFirst({
    where: { quizId, voterSessionId: "sess-real-31" },
  });
  assert.ok(attempt);
  assert.equal(attempt.isTest, false);
});

await prisma.$disconnect();
if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests RESET.3.1 quiz PostgreSQL OK");
