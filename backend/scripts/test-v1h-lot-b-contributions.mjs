/**
 * V1H Lot B — contributions, confidentialité, modération, nuage.
 * node backend/scripts/test-v1h-lot-b-contributions.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const { submitContribution } = require("../lib/submitContribution.js");
const {
  validateContributionText,
  normalizeWordTerm,
  loadContributionResults,
  openTextResultsFromRows,
} = require("../lib/openContribution.js");
const { isSelfServiceCatalogType } = require("../lib/consultationMode.js");
const { rankingResultsFromRows } = require("../lib/ratingRanking.js");
const { pollLogicalType } = require("../lib/pollTypeMapping.js");

assert.equal(isSelfServiceCatalogType("OPEN_TEXT"), true);
assert.equal(isSelfServiceCatalogType("WORD_CLOUD"), true);
assert.equal(isSelfServiceCatalogType("CONTEST_ENTRY"), false);
assert.equal(pollLogicalType({ type: "OPEN_TEXT" }), "OPEN_TEXT");
assert.equal(validateContributionText("OPEN_TEXT", "   ").ok, false);
assert.equal(validateContributionText("OPEN_TEXT", "a".repeat(501)).ok, false);
assert.equal(validateContributionText("WORD_CLOUD", "a".repeat(31)).ok, false);
assert.equal(normalizeWordTerm("  Été   Clair "), "été clair");
assert.notEqual(normalizeWordTerm("ete"), normalizeWordTerm("été"));

const ranking = rankingResultsFromRows(
  [
    { id: "a", label: "A" },
    { id: "b", label: "B" },
  ],
  [
    { voterSessionId: "s", optionId: "a", position: 1 },
    { voterSessionId: "s", optionId: "b", position: 2 },
  ],
);
assert.equal(ranking.participantCount, 1);
assert.equal(ranking.ranking[0].points, 2);

const prisma = new PrismaClient();
const stamp = Date.now();

async function main() {
  const user = await prisma.user.create({
    data: {
      email: `lotb-${stamp}@example.test`,
    },
  });
  const event = await prisma.event.create({
    data: {
      userId: user.id,
      title: "Lot B",
      slug: `lot-b-${stamp}`,
      status: "LIVE",
      liveState: "VOTING",
      voteState: "OPEN",
      displayState: "QUESTION",
      isLiveConsumed: true,
    },
  });
  const privatePoll = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Privé",
      question: "Votre avis ?",
      type: "OPEN_TEXT",
      openTextPublic: false,
      status: "ACTIVE",
    },
  });
  const publicPoll = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Public",
      question: "Un mot ?",
      type: "OPEN_TEXT",
      openTextPublic: true,
      status: "ACTIVE",
      order: 1,
    },
  });
  const cloud = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Nuage",
      question: "Un mot",
      type: "WORD_CLOUD",
      status: "ACTIVE",
      order: 2,
    },
  });

  const first = await submitContribution(prisma, {
    pollId: privatePoll.id,
    text: "  Texte   privé ",
    voterSessionId: "sess-a",
  });
  assert.equal(first.ok, true);
  const dup = await submitContribution(prisma, {
    pollId: privatePoll.id,
    text: "Autre",
    voterSessionId: "sess-a",
  });
  assert.equal(dup.alreadyVoted, true);

  const privatePublic = await loadContributionResults(prisma, privatePoll, {
    publicView: true,
  });
  assert.equal(privatePublic.openTextResults.items.length, 0);
  assert.equal(privatePublic.openTextResults.contributionCount, null);
  const privateOrga = await loadContributionResults(prisma, privatePoll, {
    publicView: false,
  });
  assert.equal(privateOrga.openTextResults.items[0].text, "Texte privé");

  await submitContribution(prisma, {
    pollId: publicPoll.id,
    text: "À publier",
    voterSessionId: "sess-b",
  });
  let pub = await loadContributionResults(prisma, publicPoll, { publicView: true });
  assert.equal(pub.openTextResults.items.length, 0);
  const pending = await prisma.pollContribution.findFirst({
    where: { pollId: publicPoll.id },
  });
  await prisma.pollContribution.update({
    where: { id: pending.id },
    data: { status: "APPROVED" },
  });
  pub = await loadContributionResults(prisma, publicPoll, { publicView: true });
  assert.equal(pub.openTextResults.items[0].text, "À publier");
  await prisma.pollContribution.update({
    where: { id: pending.id },
    data: { status: "HIDDEN" },
  });
  pub = await loadContributionResults(prisma, publicPoll, { publicView: true });
  assert.equal(pub.openTextResults.items.length, 0);
  await prisma.pollContribution.update({
    where: { id: pending.id },
    data: { status: "APPROVED" },
  });

  await submitContribution(prisma, {
    pollId: cloud.id,
    text: "Soleil",
    voterSessionId: "sess-c",
  });
  await submitContribution(prisma, {
    pollId: cloud.id,
    text: "  soleil ",
    voterSessionId: "sess-d",
  });
  await submitContribution(prisma, {
    pollId: cloud.id,
    text: "Lune",
    voterSessionId: "sess-e",
  });
  let cloudPub = await loadContributionResults(prisma, cloud, { publicView: true });
  assert.equal(cloudPub.wordCloudResults.terms.length, 0);
  await prisma.pollWordTerm.update({
    where: {
      pollId_normalizedTerm: { pollId: cloud.id, normalizedTerm: "soleil" },
    },
    data: { status: "APPROVED" },
  });
  cloudPub = await loadContributionResults(prisma, cloud, { publicView: true });
  assert.equal(cloudPub.wordCloudResults.terms.length, 1);
  assert.equal(cloudPub.wordCloudResults.terms[0].count, 2);
  await submitContribution(prisma, {
    pollId: cloud.id,
    text: "SOLEIL",
    voterSessionId: "sess-f",
  });
  cloudPub = await loadContributionResults(prisma, cloud, { publicView: true });
  assert.equal(cloudPub.wordCloudResults.terms[0].count, 3);
  await prisma.pollWordTerm.update({
    where: {
      pollId_normalizedTerm: { pollId: cloud.id, normalizedTerm: "soleil" },
    },
    data: { status: "HIDDEN" },
  });
  cloudPub = await loadContributionResults(prisma, cloud, { publicView: true });
  assert.equal(cloudPub.wordCloudResults.terms.length, 0);
  await prisma.pollWordTerm.update({
    where: {
      pollId_normalizedTerm: { pollId: cloud.id, normalizedTerm: "soleil" },
    },
    data: { status: "APPROVED" },
  });
  const orga = await loadContributionResults(prisma, cloud, { publicView: false });
  assert.equal(orga.wordCloudResults.distinctCount, 2);
  const originals = await prisma.pollContribution.findMany({
    where: { pollId: cloud.id, normalizedTerm: "soleil" },
    select: { text: true },
  });
  assert.deepEqual(
    originals.map((row) => row.text).sort(),
    ["SOLEIL", "Soleil", "soleil"],
  );

  const leaked = openTextResultsFromRows(
    [{ id: "x", text: "caché", status: "PENDING", voterSessionId: "nope" }],
    { publicView: true, openTextPublic: true },
  );
  assert.equal(JSON.stringify(leaked).includes("nope"), false);
  assert.equal(leaked.items.length, 0);

  await prisma.event.delete({ where: { id: event.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log("ok — contributions, confidentialité, modération, nuage");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
