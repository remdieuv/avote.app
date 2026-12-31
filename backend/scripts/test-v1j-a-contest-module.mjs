/**
 * V1J.A — module Concours : création, modification, persistance, compatibilité.
 * node backend/scripts/test-v1j-a-contest-module.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const {
  summarizePrizes,
  buildContestRulesTemplate,
  contestReadiness,
  applyContestConfigPatch,
  RULES_DISCLAIMER,
  parseBulkContestQuestions,
  minScoreChoices,
  reconcileMinScore,
} = require("../lib/contestModule.js");
const {
  createContest,
  updateContest,
  createContestQuestion,
  deleteContestQuestion,
  importContestQuestions,
  validateContestRules,
  markContestReady,
  listEventContests,
  copyContestsForDuplicate,
} = require("../lib/contestService.js");

const here = dirname(fileURLToPath(import.meta.url));
const schemaSrc = readFileSync(join(here, "../prisma/schema.prisma"), "utf8");
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");
const migrationSrc = readFileSync(
  join(here, "../prisma/migrations/20261231170000_v1j_a_contest_module/migration.sql"),
  "utf8",
);

assert.match(schemaSrc, /enum PollType \{[\s\S]*CONTEST_ENTRY/);
assert.match(schemaSrc, /model Contest \{/);
assert.match(schemaSrc, /contestPrize String\?/);
assert.match(schemaSrc, /model ContestDraw \{/);
assert.doesNotMatch(migrationSrc, /ALTER TABLE "Poll"/);
assert.doesNotMatch(migrationSrc, /DROP /);
assert.match(serverSrc, /registerContestRoutes/);
assert.match(serverSrc, /copyContestsForDuplicate/);
assert.match(serverSrc, /contests: await listEventContests/);
assert.doesNotMatch(serverSrc, /CONTEST_MODULE_ENABLED/);

const incomplete = summarizePrizes([
  { quantity: 2, valueCents: 1500 },
  { quantity: 1, valueCents: null },
]);
assert.equal(incomplete.prizeCount, 3);
assert.equal(incomplete.totalValueComplete, false);
assert.equal(incomplete.totalValueCents, null);

const complete = summarizePrizes([
  { quantity: 2, valueCents: 1500 },
  { quantity: 1, valueCents: 1000 },
]);
assert.equal(complete.prizeCount, 3);
assert.equal(complete.totalValueCents, 4000);
assert.equal(complete.totalValueComplete, true);

const template = buildContestRulesTemplate({
  title: "Tombola",
  questionMode: "NONE",
  selectionMode: "FULL_DRAW",
  participationMode: "SINGLE",
  identityMode: "NOMINATIVE",
  collectContacts: true,
  scheduleMode: "MANUAL",
  onePrizePerWinner: true,
  retentionDays: 90,
  prizes: [{ name: "Panier", quantity: 1, attributionOrder: 0, substituteCount: 1 }],
  questions: [],
});
assert.match(template, /Tombola/);
assert.match(template, /gratuite/);
assert.match(template, /90 jours/);
assert.doesNotMatch(template, /juridiquement certifié/);
assert.match(template, /case d’acceptation/);
assert.match(template, /valeur unitaire|Lots/);
assert.equal(RULES_DISCLAIMER.includes("juridiquement certifié"), true);
assert.doesNotMatch(
  buildContestRulesTemplate({
    title: "Seuil",
    selectionMode: "MIN_SCORE",
    questionMode: "WITH_QUESTIONS",
    minScore: null,
    questions: [{ points: 1 }, { points: 1 }],
    prizes: [],
  }),
  /score minimum de 0/,
);
assert.equal(minScoreChoices([{ points: 1 }, { points: 1 }])[0].label.includes("1 bonne réponse sur 2"), true);
assert.equal(reconcileMinScore({ selectionMode: "MIN_SCORE", minScore: 4, questions: [{ points: 1 }] }), 1);
const bulk = parseBulkContestQuestions(
  "Capitale ?\n* Paris\nLyon\n\n2 + 2 ?\n* 4\n5",
);
assert.equal(bulk.ok, true);
assert.equal(bulk.questions.length, 2);
assert.equal(bulk.questions[0].options[0].isCorrect, true);

const noneScore = applyContestConfigPatch(
  {
    title: "A",
    questionMode: "NONE",
    selectionMode: "FULL_DRAW",
    participationMode: "SINGLE",
    identityMode: "NOMINATIVE",
    collectContacts: true,
    scheduleMode: "MANUAL",
    formDefinition: { fields: [] },
  },
  { questionMode: "NONE", selectionMode: "MIN_SCORE" },
);
assert.equal(noneScore.ok, true);
assert.equal(noneScore.data.selectionMode, "FULL_DRAW");

const readyMissing = contestReadiness({
  title: "A",
  prizes: [],
  questions: [],
  questionMode: "NONE",
  rulesText: "",
});
assert.equal(readyMissing.ok, false);

const prisma = new PrismaClient();
const stamp = Date.now();

async function main() {
  const user = await prisma.user.create({
    data: { email: `v1ja-${stamp}@example.test` },
  });
  const event = await prisma.event.create({
    data: {
      userId: user.id,
      title: "V1J.A",
      slug: `v1ja-${stamp}`,
      status: "LIVE",
      liveState: "WAITING",
      voteState: "CLOSED",
    },
  });

  const legacy = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Ancien concours",
      question: "Participer ?",
      type: "CONTEST_ENTRY",
      leadEnabled: true,
      contestPrize: "Lot historique",
      contestWinnerCount: 2,
      status: "DRAFT",
      order: 0,
      options: {
        create: [
          { label: "Oui", order: 0 },
          { label: "Non", order: 1 },
        ],
      },
    },
  });

  const created = await createContest(prisma, {
    eventId: event.id,
    title: "Concours module",
  });
  assert.equal(created.ok, true);
  assert.equal(created.contest.status, "DRAFT");
  assert.equal(created.contest.freeParticipation, true);
  assert.equal(created.contest.accountRequired, false);
  assert.equal(created.contest.retentionDays, 90);
  assert.equal(created.contest.onePrizePerWinner, true);
  assert.ok(created.contest.formDefinition);
  assert.ok(created.contest.rulesText);

  const updated = await updateContest(prisma, {
    eventId: event.id,
    contestId: created.contest.id,
    body: {
      title: "Concours modifié",
      questionMode: "WITH_QUESTIONS",
      selectionMode: "MIN_SCORE",
      minScore: 2,
      participationMode: "MULTIPLE",
      maxParticipations: 3,
      identityMode: "NOMINATIVE",
      prizes: [
        {
          name: "Vélo",
          quantity: 2,
          description: "VTT",
          valueEuros: "150",
          attributionOrder: 0,
          substituteCount: 1,
        },
        {
          name: "Casque",
          quantity: 1,
          valueEuros: "40,5",
          attributionOrder: 1,
          substituteCount: 0,
        },
      ],
    },
  });
  assert.equal(updated.ok, true, updated.error);
  assert.equal(updated.contest.title, "Concours modifié");
  assert.equal(updated.contest.prizeCount, 3);
  assert.equal(updated.contest.totalValueComplete, true);
  assert.equal(updated.contest.totalValueCents, 34050);
  assert.equal(updated.contest.prizes.length, 2);

  const question = await createContestQuestion(prisma, {
    eventId: event.id,
    contestId: created.contest.id,
    body: {
      question: "Capitale de la France ?",
      points: 2,
      options: [
        { label: "Paris", isCorrect: true },
        { label: "Lyon", isCorrect: false },
      ],
    },
  });
  assert.equal(question.ok, true, question.error);
  assert.equal(question.contest.questionCount, 1);

  const imported = await importContestQuestions(prisma, {
    eventId: event.id,
    contestId: created.contest.id,
    body: {
      text: "Deuxième question ?\n* Oui\nNon",
    },
  });
  assert.equal(imported.ok, true, imported.error);
  assert.equal(imported.contest.questionCount, 2);
  assert.equal(imported.contest.questions[1].options.some((option) => option.isCorrect), true);

  const removed = await deleteContestQuestion(prisma, {
    eventId: event.id,
    contestId: created.contest.id,
    questionId: imported.contest.questions[1].id,
  });
  assert.equal(removed.ok, true, removed.error);
  assert.equal(removed.contest.questionCount, 1);
  assert.equal(removed.contest.minScore, 2);

  const reloaded = await prisma.contest.findUnique({
    where: { id: created.contest.id },
    include: { prizes: true, questions: true },
  });
  assert.equal(reloaded.title, "Concours modifié");
  assert.equal(reloaded.selectionMode, "MIN_SCORE");
  assert.equal(reloaded.prizes.length, 2);
  assert.equal(reloaded.questions.length, 1);
  assert.equal(reloaded.maxParticipations, 3);

  const listed = await listEventContests(prisma, event.id);
  assert.equal(listed.length, 1);

  const validated = await validateContestRules(prisma, {
    eventId: event.id,
    contestId: created.contest.id,
    body: {},
  });
  assert.equal(validated.ok, true, validated.error);
  assert.equal(validated.contest.rulesValidated, true);

  const ready = await markContestReady(prisma, {
    eventId: event.id,
    contestId: created.contest.id,
  });
  assert.equal(ready.ok, true, ready.error);
  assert.equal(ready.contest.status, "READY");

  const afterEdit = await updateContest(prisma, {
    eventId: event.id,
    contestId: created.contest.id,
    body: { description: "Nouvelle description" },
  });
  assert.equal(afterEdit.ok, true, afterEdit.error);
  assert.equal(afterEdit.contest.status, "DRAFT");
  assert.equal(afterEdit.contest.rulesValidated, false);

  const legacyReloaded = await prisma.poll.findUnique({ where: { id: legacy.id } });
  assert.equal(legacyReloaded.type, "CONTEST_ENTRY");
  assert.equal(legacyReloaded.contestPrize, "Lot historique");
  assert.equal(legacyReloaded.contestWinnerCount, 2);

  const target = await prisma.event.create({
    data: {
      userId: user.id,
      title: "Copie",
      slug: `v1ja-copy-${stamp}`,
    },
  });
  await prisma.$transaction((tx) =>
    copyContestsForDuplicate(tx, event.id, target.id),
  );
  const copied = await prisma.contest.findMany({
    where: { eventId: target.id },
    include: { prizes: true, questions: true },
  });
  assert.equal(copied.length, 1);
  assert.equal(copied[0].status, "DRAFT");
  assert.equal(copied[0].prizes.length, 2);
  assert.equal(copied[0].questions.length, 1);

  await prisma.event.delete({ where: { id: target.id } });
  await prisma.event.delete({ where: { id: event.id } });
  await prisma.user.delete({ where: { id: user.id } });
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log("ok — V1J.A module Concours");
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
