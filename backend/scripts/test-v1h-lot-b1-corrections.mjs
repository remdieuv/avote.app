/**
 * V1H Lot B.1 — statistiques, filtres et pourcentages.
 * node backend/scripts/test-v1h-lot-b1-corrections.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const { submitContribution } = require("../lib/submitContribution.js");
const { loadContributionAggregates } = require("../lib/openContribution.js");
const { loadContributionExportRows } = require("../lib/openContribution.js");

const prisma = new PrismaClient();
const stamp = Date.now();

async function main() {
  const user = await prisma.user.create({
    data: { email: `lotb1-${stamp}@example.test` },
  });
  const event = await prisma.event.create({
    data: {
      userId: user.id,
      title: "Lot B1",
      slug: `lot-b1-${stamp}`,
      isLiveConsumed: true,
      voteState: "OPEN",
    },
  });
  const cloud = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "Nuage",
      question: "Un mot",
      type: "WORD_CLOUD",
      status: "ACTIVE",
    },
  });
  const words = ["Solidarité", "Solidarité", "Fleurie", "Sécurité"];
  for (let i = 0; i < words.length; i += 1) {
    await submitContribution(prisma, {
      pollId: cloud.id,
      text: words[i],
      voterSessionId: `b1-${i}`,
    });
  }
  await prisma.pollWordTerm.updateMany({
    where: { pollId: cloud.id },
    data: { status: "APPROVED" },
  });
  const aggregates = await loadContributionAggregates(prisma, cloud);
  assert.equal(aggregates.participantCount, 4);
  assert.equal(aggregates.wordCloudResults.distinctCount, 3);
  assert.equal(aggregates.wordCloudResults.approvedOccurrences, 4);
  const byName = Object.fromEntries(
    aggregates.wordCloudResults.terms.map((term) => [term.displayText, term]),
  );
  assert.equal(byName["Solidarité"].count, 2);
  assert.equal(byName["Solidarité"].percent, 50);
  assert.equal(byName.Fleurie.percent, 25);
  assert.equal(byName["Sécurité"].percent, 25);

  const before = await loadContributionAggregates(prisma, cloud);
  await prisma.pollWordTerm.update({
    where: {
      pollId_normalizedTerm: { pollId: cloud.id, normalizedTerm: "fleurie" },
    },
    data: { status: "HIDDEN" },
  });
  const hidden = await loadContributionAggregates(prisma, cloud);
  assert.equal(hidden.wordCloudResults.terms.some((term) => term.term === "fleurie"), false);
  await prisma.pollWordTerm.update({
    where: {
      pollId_normalizedTerm: { pollId: cloud.id, normalizedTerm: "fleurie" },
    },
    data: { status: "APPROVED" },
  });
  const restored = await loadContributionAggregates(prisma, cloud);
  assert.equal(restored.wordCloudResults.terms.some((term) => term.term === "fleurie"), true);
  assert.equal(before.wordCloudResults.approvedOccurrences, 4);

  const exported = await loadContributionExportRows(prisma, [cloud]);
  assert.equal(exported.length, 3);

  await prisma.event.delete({ where: { id: event.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log("ok — statistiques, pourcentages, masquage et export");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
