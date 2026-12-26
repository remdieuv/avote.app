/**
 * V1B Lot 2 — participations compte, confidentialité, invitations existantes.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  mapParticipationEventCard,
  parseParticipationFilter,
  filterParticipations,
  findAcceptedVoteEventId,
  recordAccountParticipationFromAcceptedVote,
  recordAccountEventParticipation,
} = require("../lib/eventParticipations.js");

const here = dirname(fileURLToPath(import.meta.url));
const schemaSrc = readFileSync(join(here, "../prisma/schema.prisma"), "utf8");
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");
const voteBlock = schemaSrc.slice(
  schemaSrc.indexOf("model Vote {"),
  schemaSrc.indexOf("model LeadCapture"),
);
const migrationSrc = readFileSync(
  join(
    here,
    "../prisma/migrations/20261218130000_event_participation_v1b_lot2/migration.sql",
  ),
  "utf8",
);

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

test("Vote inchangé : pas de userId", () => {
  assert.match(voteBlock, /voterSessionId/);
  assert.doesNotMatch(voteBlock, /userId/);
});

test("EventParticipation sans lien de vote", () => {
  assert.match(schemaSrc, /model EventParticipation/);
  const block = schemaSrc.slice(
    schemaSrc.indexOf("model EventParticipation"),
    schemaSrc.indexOf("model Vote"),
  );
  assert.doesNotMatch(block, /voterSessionId|optionId|pollId/);
  assert.match(migrationSrc, /CREATE TABLE IF NOT EXISTS "EventParticipation"/);
  assert.doesNotMatch(migrationSrc, /ALTER TABLE "Vote"/);
});

test("vote connecté enregistre la participation après succès, sans bloquer le vote", () => {
  assert.match(serverSrc, /recordAccountEventParticipation/);
  assert.match(serverSrc, /app\.get\("\/me\/participations", requireAuth/);
  const voteIdx = serverSrc.indexOf('"/polls/:pollId/vote"');
  const recordIdx = serverSrc.indexOf("recordAccountEventParticipation", voteIdx);
  assert.ok(voteIdx > 0 && recordIdx > voteIdx);
  assert.match(serverSrc.slice(recordIdx, recordIdx + 400), /\.catch\(/);
});

test("POST /me/participations : auth, Origin, limiteur existant, hors vote", () => {
  const postIdx = serverSrc.indexOf('app.post(\n  "/me/participations"');
  assert.ok(postIdx > 0);
  const block = serverSrc.slice(postIdx, postIdx + 1600);
  assert.match(block, /requireAuth/);
  assert.match(block, /accountParticipationLimiter/);
  assert.doesNotMatch(block, /minisiteResultsLimiter/);
  assert.match(block, /assertSameOriginMutation/);
  assert.match(
    serverSrc,
    /const accountParticipationLimiter = rateLimit\(\{\s*windowMs: 60 \* 1000,\s*max: 120,/,
  );
  assert.match(
    serverSrc,
    /const minisiteResultsLimiter = rateLimit\(\{\s*windowMs: 60 \* 1000,\s*max: 120,/,
  );
  assert.match(block, /recordAccountParticipationFromAcceptedVote/);
  assert.doesNotMatch(block, /voteIpBurstLimiter|voteSessionLimiter/);
  assert.doesNotMatch(block, /console\.error\([^)]*voterSessionId/);
  assert.doesNotMatch(block, /console\.error\([^)]*userId/);
  const voteBlock = serverSrc.slice(
    serverSrc.indexOf('"/polls/:pollId/vote"'),
    serverSrc.indexOf('app.post("/polls/:pollId/leads"'),
  );
  assert.match(voteBlock, /optionalAuth/);
  assert.match(voteBlock, /voteIpBurstLimiter/);
  assert.match(voteBlock, /voteSessionLimiter/);
  assert.doesNotMatch(voteBlock, /recordAccountParticipationFromAcceptedVote/);
});

test("pas de backfill rétroactif", () => {
  assert.doesNotMatch(serverSrc, /eventParticipation\.createMany/);
  assert.doesNotMatch(migrationSrc, /INSERT INTO "EventParticipation"/);
});

test("invitations existantes restent scopées au compte", () => {
  assert.match(serverSrc, /app\.get\("\/me\/invitations", requireAuth/);
  assert.match(serverSrc, /where: \{ userId: req\.userId \}/);
});

test("carte participation : accès conditionnels, pas de vote", () => {
  const live = mapParticipationEventCard({
    id: "e1",
    title: "Live",
    slug: "live",
    liveState: "voting",
    isLiveConsumed: true,
    landingEnabled: true,
    miniSiteTabResults: true,
    startsAt: new Date("2026-12-01T10:00:00.000Z"),
    organizerProfile: {
      slug: "orga",
      displayName: "Orga",
      isPublic: true,
    },
  });
  assert.equal(live.joinPath, "/join/live");
  assert.equal(live.resultsPath, "/e/live/resultats");
  assert.equal(live.landingPath, "/e/live");
  assert.equal(live.organizer.displayName, "Orga");
  assert.equal(live.statusLabel, "En cours");

  const closed = mapParticipationEventCard({
    id: "e2",
    title: "Fin",
    slug: "fin",
    liveState: "FINISHED",
    isLiveConsumed: true,
    landingEnabled: true,
    miniSiteTabResults: false,
  });
  assert.equal(closed.joinPath, null);
  assert.equal(closed.resultsPath, null);
  assert.equal(closed.statusLabel, "Terminée");
});

async function testAsync(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

function mockPrisma({ voteRow, upserts }) {
  const api = {
    vote: {
      findFirst: async (args) => {
        mockPrisma.lastFind = args;
        return voteRow;
      },
    },
    pollRanking: {
      findFirst: async () => null,
    },
    pollContribution: {
      findFirst: async () => null,
    },
    eventParticipation: {
      upsert: async (args) => {
        upserts.push(args);
        return {
          userId: args.create.userId,
          eventId: args.create.eventId,
          participatedAt: new Date("2026-12-19T12:00:00.000Z"),
        };
      },
    },
    $executeRaw: async () => 1,
    $transaction: async (fn) => fn(api),
  };
  return api;
}

await testAsync("preuve vote accepté : eventId sans lire le choix", async () => {
  const prisma = mockPrisma({
    voteRow: { poll: { eventId: "evt-1" } },
    upserts: [],
  });
  const eventId = await findAcceptedVoteEventId(prisma, "poll-1", "sess-1");
  assert.equal(eventId, "evt-1");
  assert.deepEqual(mockPrisma.lastFind.select, {
    poll: { select: { eventId: true } },
  });
  assert.equal(mockPrisma.lastFind.select.optionId, undefined);
  assert.deepEqual(mockPrisma.lastFind.where, {
    pollId: "poll-1",
    voterSessionId: "sess-1",
  });
});

await testAsync("vote connecté accepté enregistre userId + eventId", async () => {
  const upserts = [];
  const prisma = mockPrisma({
    voteRow: { poll: { eventId: "evt-1" } },
    upserts,
  });
  const row = await recordAccountParticipationFromAcceptedVote(
    prisma,
    "user-1",
    "poll-1",
    "sess-1",
  );
  assert.equal(row.userId, "user-1");
  assert.equal(row.eventId, "evt-1");
  assert.equal(upserts.length, 1);
  assert.deepEqual(upserts[0].create, { userId: "user-1", eventId: "evt-1" });
  assert.deepEqual(upserts[0].update, {});
  assert.equal(upserts[0].create.voterSessionId, undefined);
  assert.equal(upserts[0].create.optionId, undefined);
});

await testAsync("preuve invalide : aucun enregistrement", async () => {
  const upserts = [];
  const prisma = mockPrisma({ voteRow: null, upserts });
  const row = await recordAccountParticipationFromAcceptedVote(
    prisma,
    "user-1",
    "poll-1",
    "sess-inconnu",
  );
  assert.equal(row, null);
  assert.equal(upserts.length, 0);
});

await testAsync("absence de doublon : upsert idempotent", async () => {
  const upserts = [];
  const prisma = mockPrisma({
    voteRow: { poll: { eventId: "evt-1" } },
    upserts,
  });
  await recordAccountEventParticipation(prisma, "user-1", "evt-1", {
    pollId: "poll-1",
    voterSessionId: "sess-1",
    kind: "vote",
  });
  await recordAccountEventParticipation(prisma, "user-1", "evt-1", {
    pollId: "poll-1",
    voterSessionId: "sess-1",
    kind: "vote",
  });
  assert.equal(upserts.length, 2);
  assert.deepEqual(upserts[0].where, {
    userId_eventId: { userId: "user-1", eventId: "evt-1" },
  });
  assert.deepEqual(upserts[1].update, {});
});

test("filtres Toutes / En cours / Terminées", () => {
  const rows = [
    { statusLabel: "En cours", discoverCategory: "live" },
    { statusLabel: "Terminée", discoverCategory: "finished" },
  ];
  assert.equal(parseParticipationFilter("finished"), "finished");
  assert.equal(filterParticipations(rows, "all").length, 2);
  assert.equal(filterParticipations(rows, "ongoing").length, 1);
  assert.equal(filterParticipations(rows, "finished").length, 1);
});

if (failed) process.exit(1);
console.log("\nTous les tests V1B Lot 2 participations OK");
