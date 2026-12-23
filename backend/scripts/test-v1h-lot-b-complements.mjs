/**
 * V1H Lot B — signalement, export, pagination.
 * node backend/scripts/test-v1h-lot-b-complements.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const { submitContribution } = require("../lib/submitContribution.js");
const {
  loadContributionAggregates,
  loadContributionExportRows,
  loadContributionResults,
} = require("../lib/openContribution.js");
const {
  reportPublicContribution,
  reporterKeyFor,
} = require("../lib/contributionReports.js");
const { buildAnalysisCsv } = require("../lib/eventAnalyticsExportCsv.js");

const prisma = new PrismaClient();
const stamp = Date.now();

async function main() {
  const user = await prisma.user.create({
    data: { email: `lotb-plus-${stamp}@example.test` },
  });
  const event = await prisma.event.create({
    data: {
      userId: user.id,
      title: "Lot B compléments",
      slug: `lot-b-plus-${stamp}`,
      isLiveConsumed: true,
      voteState: "OPEN",
      liveState: "VOTING",
    },
  });
  const privatePoll = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Privé",
      question: "Privé ?",
      type: "OPEN_TEXT",
      openTextPublic: false,
      status: "ACTIVE",
    },
  });
  const publicPoll = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Public",
      question: "Public ?",
      type: "OPEN_TEXT",
      openTextPublic: true,
      status: "ACTIVE",
    },
  });
  const cloud = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Nuage",
      question: "Mot ?",
      type: "WORD_CLOUD",
      status: "ACTIVE",
    },
  });

  await submitContribution(prisma, {
    pollId: privatePoll.id,
    text: "Secret organisateur",
    voterSessionId: "priv-1",
  });
  const privateReport = await reportPublicContribution(prisma, {
    pollId: privatePoll.id,
    contributionId: "missing",
    reason: "contenu inadapté",
    voterSessionId: "viewer-1",
  });
  assert.equal(privateReport.status, 404);

  await submitContribution(prisma, {
    pollId: publicPoll.id,
    text: "Texte publié",
    voterSessionId: "pub-1",
  });
  const pending = await prisma.pollContribution.findFirst({ where: { pollId: publicPoll.id } });
  const pendingReport = await reportPublicContribution(prisma, {
    pollId: publicPoll.id,
    contributionId: pending.id,
    reason: "contenu inadapté",
    voterSessionId: "viewer-1",
  });
  assert.equal(pendingReport.status, 404);
  await prisma.pollContribution.update({
    where: { id: pending.id },
    data: { status: "APPROVED" },
  });
  const first = await reportPublicContribution(prisma, {
    pollId: publicPoll.id,
    contributionId: pending.id,
    reason: "contenu inadapté",
    voterSessionId: "viewer-1",
  });
  assert.equal(first.ok, true);
  const again = await reportPublicContribution(prisma, {
    pollId: publicPoll.id,
    contributionId: pending.id,
    reason: "contenu inadapté",
    voterSessionId: "viewer-1",
  });
  assert.equal(again.status, 409);
  const stored = await prisma.pollContributionReport.findFirst({
    where: { pollId: publicPoll.id },
  });
  assert.equal(stored.reporterKey, reporterKeyFor({ voterSessionId: "viewer-1" }));
  assert.equal(JSON.stringify(stored).includes("viewer-1"), false);

  for (let i = 0; i < 52; i += 1) {
    await submitContribution(prisma, {
      pollId: cloud.id,
      text: `Terme${String(i).padStart(2, "0")}`,
      voterSessionId: `cloud-${i}`,
    });
  }
  await prisma.pollWordTerm.updateMany({
    where: { pollId: cloud.id },
    data: { status: "APPROVED" },
  });
  const aggregates = await loadContributionAggregates(prisma, cloud);
  assert.equal(aggregates.participantCount, 52);
  assert.equal(aggregates.wordCloudResults.terms.length, 50);
  assert.equal(aggregates.wordCloudResults.distinctCount, 52);
  assert.equal(JSON.stringify(aggregates).includes("cloud-"), false);

  const openAgg = await loadContributionAggregates(prisma, {
    ...publicPoll,
    openTextPublic: true,
  });
  assert.equal(openAgg.openTextResults.items.length, 0);
  assert.equal(openAgg.openTextResults.approvedCount, 1);

  const page = await prisma.pollContribution.findMany({
    where: { pollId: cloud.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 41,
    select: { id: true, text: true },
  });
  assert.equal(page.length, 41);

  const exports = await loadContributionExportRows(prisma, [
    { ...privatePoll, question: "Privé ?" },
    { ...publicPoll, question: "Public ?" },
    { ...cloud, question: "Mot ?" },
  ]);
  const privateRows = exports.filter((row) => row.question === "Privé ?");
  assert.equal(privateRows[0].text, "Secret organisateur");
  assert.equal(privateRows[0].status, "PRIVATE");
  const cloudRows = exports.filter((row) => row.kind === "word_cloud");
  assert.equal(cloudRows.length, 52);
  assert.ok(cloudRows.every((row) => row.percent !== ""));
  const csv = buildAnalysisCsv({
    event: { title: "Lot B" },
    scope: { scope: "complet", filtersSummary: "Aucun" },
    generatedAt: new Date(),
    contributionExports: exports,
  });
  assert.match(csv.body, /Secret organisateur/);
  assert.match(csv.body, /Terme00/);
  assert.equal(csv.body.includes("priv-1"), false);
  assert.equal(csv.body.includes("voterSessionId"), false);

  const publicView = await loadContributionResults(prisma, privatePoll, { publicView: true });
  assert.equal(publicView.openTextResults.items.length, 0);

  await prisma.event.delete({ where: { id: event.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log("ok — signalement, export, agrégats et pagination");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
