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
