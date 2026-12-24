/**
 * V1I.A+B.4 — défauts, statut Prêt et protection du lancement.
 * node backend/scripts/test-v1i-ab4-quiz-finitions.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const {
  validateReady,
  createAdvancedQuiz,
  updateAdvancedQuiz,
  createMemberQuestion,
  transitionAdvancedQuiz,
} = require("../lib/advancedQuizService.js");

const here = dirname(fileURLToPath(import.meta.url));
const routes = readFileSync(join(here, "../lib/advancedQuizRoutes.js"), "utf8");
const service = readFileSync(join(here, "../lib/advancedQuizService.js"), "utf8");
const server = readFileSync(join(here, "../server.js"), "utf8");
const schema = readFileSync(join(here, "../prisma/schema.prisma"), "utf8");

assert.match(routes, /action === "LAUNCH"/);
assert.match(routes, /ADVANCED_QUIZ_PLAY_DISABLED/);
assert.match(service, /if \(!input.allowLaunch\)/);
assert.match(server, /advancedQuizPlayEnabled: false/);
assert.match(schema, /rankingVisibility String\s+@default\("PRIVATE"\)/);
assert.match(schema, /rankingPublishMode String\s+@default\("MANUAL"\)/);
assert.match(service, /rankingVisibility: "PARTICIPANTS"/);
assert.match(service, /rankingPublishMode: "AUTO"/);

const validQuestion = {
  timerSec: null,
  poll: {
    options: [
      { isCorrect: true },
      { isCorrect: false },
    ],
  },
};

assert.equal(
  validateReady({ title: "Quiz", questions: [], playMode: "KNOWLEDGE" }),
  "Ajoutez au moins une question.",
);
assert.equal(
  validateReady({
    title: "",
    questions: [validQuestion],
    playMode: "KNOWLEDGE",
  }),
  "Le titre du quiz est obligatoire.",
);
assert.equal(
  validateReady({
    title: "Quiz",
    playMode: "KNOWLEDGE",
    questions: [validQuestion],
  }),
  null,
);
assert.equal(
  validateReady({
    title: "Quiz",
    playMode: "TIMED",
    timerEnabled: true,
    defaultTimerSec: null,
    questions: [validQuestion],
  }),
  "Définissez une durée de chronomètre.",
);
assert.equal(
  validateReady({
    title: "Quiz",
    playMode: "TIMED",
    timerEnabled: true,
    defaultTimerSec: 20,
    questions: [validQuestion],
  }),
  null,
);
assert.equal(
  validateReady({
    title: "Quiz",
    playMode: "COMPETITION",
    timerEnabled: true,
    defaultTimerSec: null,
    questions: [{ ...validQuestion, timerSec: 25 }],
  }),
  null,
);
assert.equal(
  validateReady({
    title: "Quiz",
    playMode: "TIMED",
    timerEnabled: true,
    defaultTimerSec: 20,
    questions: [{ ...validQuestion, timerSec: 2 }],
  }) != null,
  true,
);

const prisma = new PrismaClient();
const stamp = Date.now();

async function main() {
  const user = await prisma.user.create({
    data: { email: `v1i-ab4-${stamp}@example.test` },
  });
  const event = await prisma.event.create({
    data: {
      userId: user.id,
      title: "V1I AB4",
      slug: `v1i-ab4-${stamp}`,
    },
  });

  const created = await createAdvancedQuiz(prisma, {
    eventId: event.id,
    title: "Nouveau",
  });
  assert.equal(created.ok, true);
  assert.equal(created.quiz.playMode, "KNOWLEDGE");
  assert.equal(created.quiz.defaultPoints, 100);
  assert.equal(created.quiz.timerEnabled, false);
  assert.equal(created.quiz.defaultTimerSec, null);
  assert.equal(created.quiz.shuffleAnswers, false);
  assert.equal(created.quiz.shuffleQuestions, false);
  assert.equal(created.quiz.correctionPolicy, "AFTER_EACH_QUESTION");
  assert.equal(created.quiz.maxAttempts, 1);
  assert.equal(created.quiz.allowTrainingAttempts, false);
  assert.equal(created.quiz.rankingVisibility, "PARTICIPANTS");
  assert.equal(created.quiz.rankingPublishMode, "AUTO");

  const emptyReady = await transitionAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId: created.quiz.id,
    action: "READY",
  });
  assert.equal(emptyReady.ok, false);

  const saved = await updateAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId: created.quiz.id,
    body: {
      title: "Nouveau",
      playMode: "TIMED",
      defaultPoints: 80,
      defaultTimerSec: 25,
      shuffleAnswers: true,
      rankingVisibility: "PRIVATE",
      rankingPublishMode: "MANUAL",
      correctionPolicy: "AFTER_QUIZ",
    },
  });
  assert.equal(saved.ok, true);
  assert.equal(saved.quiz.playMode, "TIMED");
  assert.equal(saved.quiz.defaultPoints, 80);
  assert.equal(saved.quiz.defaultTimerSec, 25);
  assert.equal(saved.quiz.shuffleAnswers, true);
  assert.equal(saved.quiz.rankingVisibility, "PRIVATE");
  assert.equal(saved.quiz.rankingPublishMode, "MANUAL");
  assert.equal(saved.quiz.correctionPolicy, "AFTER_QUIZ");

  const kept = await updateAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId: created.quiz.id,
    body: { title: "Nouveau titre" },
  });
  assert.equal(kept.ok, true);
  assert.equal(kept.quiz.rankingVisibility, "PRIVATE");
  assert.equal(kept.quiz.rankingPublishMode, "MANUAL");
  assert.equal(kept.quiz.correctionPolicy, "AFTER_QUIZ");
  assert.equal(kept.quiz.defaultTimerSec, 25);

  await createMemberQuestion(prisma, {
    eventId: event.id,
    quizId: created.quiz.id,
    body: { question: "Q", options: ["A", "B"], correctOrders: [0] },
  });
  const ready = await transitionAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId: created.quiz.id,
    action: "READY",
  });
  assert.equal(ready.ok, true);
  const launch = await transitionAdvancedQuiz(prisma, {
    eventId: event.id,
    quizId: created.quiz.id,
    action: "LAUNCH",
  });
  assert.equal(launch.ok, false);
  assert.equal(launch.status, 403);
  const afterLaunch = await prisma.advancedQuiz.findUnique({
    where: { id: created.quiz.id },
  });
  assert.equal(afterLaunch.status, "READY");

  await prisma.event.delete({ where: { id: event.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log("ok — V1I.A+B.4 protections Quiz avancé");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
