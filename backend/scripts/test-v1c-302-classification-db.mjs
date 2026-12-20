/**
 * V1C.3.02 — migration et classification sur une base PostgreSQL de test.
 * DATABASE_URL=postgresql://avote:avote@127.0.0.1:5432/avote_class_test node backend/scripts/test-v1c-302-classification-db.mjs
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";

const require = createRequire(import.meta.url);
const { prisma } = require("../lib/prisma.js");
const { applyDataClassification } = require("../lib/dataClassification.js");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "prisma/migrations");
const target = "20261220180000_data_classification_v1c_302";
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL requis");
  process.exit(1);
}

function psql(sql) {
  const result = spawnSync("psql", [databaseUrl, "-v", "ON_ERROR_STOP=1", "-c", sql], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "psql failed");
  }
  return result.stdout;
}

function applySqlFile(file) {
  const result = spawnSync("psql", [databaseUrl, "-v", "ON_ERROR_STOP=1", "-f", file], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`${file}\n${result.stderr || result.stdout}`);
  }
}

const folders = readdirSync(migrationsDir)
  .filter((name) => name !== "migration_lock.toml")
  .sort();

for (const folder of folders) {
  if (folder === target) break;
  applySqlFile(join(migrationsDir, folder, "migration.sql"));
}

psql(`
  INSERT INTO "User" (id, email, "updatedAt")
  VALUES ('hist_user_v1c302', 'hist-v1c302@example.test', NOW());
  INSERT INTO "Event" (id, title, slug, "userId", "updatedAt")
  VALUES ('hist_event_v1c302', 'Événement historique', 'hist-v1c302', 'hist_user_v1c302', NOW());
`);

applySqlFile(join(migrationsDir, target, "migration.sql"));

const historicalUser = psql(`SELECT "dataClassification" FROM "User" WHERE id = 'hist_user_v1c302';`);
const historicalEvent = psql(`SELECT "dataClassification" FROM "Event" WHERE id = 'hist_event_v1c302';`);
assert.match(historicalUser, /UNCLASSIFIED/);
assert.match(historicalEvent, /UNCLASSIFIED/);

const defaults = psql(`
  SELECT column_default FROM information_schema.columns
  WHERE table_name = 'User' AND column_name = 'dataClassification';
`);
assert.match(defaults, /REAL/);

const stamp = Date.now();
const owner = await prisma.user.create({
  data: { email: `new-owner-${stamp}@example.test` },
});
const other = await prisma.user.create({
  data: { email: `new-other-${stamp}@example.test` },
});
assert.equal(owner.dataClassification, "REAL");

const event = await prisma.event.create({
  data: {
    title: "Nouvel événement",
    slug: `new-event-${stamp}`,
    userId: owner.id,
    isLiveConsumed: false,
  },
});
assert.equal(event.dataClassification, "REAL");
assert.equal(event.isLiveConsumed, false);

const admin = await prisma.user.create({
  data: { email: `admin-${stamp}@example.test`, role: "ADMIN" },
});

const userChange = await applyDataClassification(prisma, {
  kind: "user",
  ids: [owner.id],
  classification: "INTERNAL_TEST",
  actorUserId: admin.id,
  reason: "compte de test interne",
});
assert.equal(userChange.updated, 1);

const eventAfterUser = await prisma.event.findUnique({
  where: { id: event.id },
  select: { dataClassification: true, isLiveConsumed: true, status: true },
});
assert.equal(eventAfterUser.dataClassification, "REAL");
assert.equal(eventAfterUser.isLiveConsumed, false);

const liveEvent = await prisma.event.update({
  where: { id: event.id },
  data: { isLiveConsumed: true, dataClassification: "DEMO" },
  select: { isLiveConsumed: true, dataClassification: true },
});
assert.equal(liveEvent.isLiveConsumed, true);
assert.equal(liveEvent.dataClassification, "DEMO");

const untouched = await prisma.event.create({
  data: { title: "Non sélectionné", slug: `keep-${stamp}`, userId: other.id },
});

const bulk = await applyDataClassification(prisma, {
  kind: "event",
  ids: [event.id],
  classification: "UNCLASSIFIED",
  actorUserId: admin.id,
  reason: "retour historique non classé",
});
assert.equal(bulk.updated, 1);

const kept = await prisma.event.findUnique({
  where: { id: untouched.id },
  select: { dataClassification: true },
});
assert.equal(kept.dataClassification, "REAL");

const ownerAfterEvent = await prisma.user.findUnique({
  where: { id: owner.id },
  select: { dataClassification: true },
});
assert.equal(ownerAfterEvent.dataClassification, "INTERNAL_TEST");

const journal = await prisma.adminJournalEntry.findMany({
  where: { actorUserId: admin.id, result: "SUCCESS" },
  orderBy: { createdAt: "asc" },
});
assert.equal(journal.length, 2);
assert.equal(journal[0].previousValue, "REAL");
assert.equal(journal[0].newValue, "INTERNAL_TEST");
assert.equal(journal[0].targetId, owner.id);
assert.equal(journal[1].targetId, event.id);
assert.equal(journal[1].newValue, "UNCLASSIFIED");

let missingFailed = false;
try {
  await applyDataClassification(prisma, {
    kind: "user",
    ids: [owner.id, "missing-user-id"],
    classification: "DEMO",
    actorUserId: admin.id,
    reason: "identifiant absent",
  });
} catch (error) {
  missingFailed = error?.code === "NOT_FOUND";
}
assert.equal(missingFailed, true);
const ownerStill = await prisma.user.findUnique({
  where: { id: owner.id },
  select: { dataClassification: true },
});
assert.equal(ownerStill.dataClassification, "INTERNAL_TEST");

await prisma.$disconnect();
console.log("ok — historique non classé, créations réelles, indépendance et journal");
