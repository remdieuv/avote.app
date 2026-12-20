/**
 * V1C.3.01A — journal administratif : normalisation, accès, migration.
 * Exécution : node backend/scripts/test-v1c-301a-admin-journal.mjs
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  normalizeAdminJournalEntry,
  parseAdminJournalQuery,
  recordAdminJournal,
} = require("../lib/adminJournal.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

test("normalise une entrée minimale", () => {
  const row = normalizeAdminJournalEntry({
    actorUserId: "admin1",
    action: "USER_ROLE_CHANGE",
    targetType: "USER",
    targetId: "user2",
    previousValue: "USER",
    newValue: "ADMIN",
    result: "SUCCESS",
  });
  assert.equal(row.action, "USER_ROLE_CHANGE");
  assert.equal(row.previousValue, "USER");
  assert.equal(row.reason, null);
});

test("refuse un champ mot de passe ou jeton", () => {
  assert.throws(
    () =>
      normalizeAdminJournalEntry({
        actorUserId: "admin1",
        action: "USER_ROLE_CHANGE",
        targetType: "USER",
        result: "SUCCESS",
        password: "x",
      }),
    /ADMIN_JOURNAL_FORBIDDEN_FIELD/,
  );
  assert.throws(
    () =>
      normalizeAdminJournalEntry({
        actorUserId: "admin1",
        action: "USER_ROLE_CHANGE",
        targetType: "USER",
        result: "SUCCESS",
        newValue: "Bearer abc.def",
      }),
    /ADMIN_JOURNAL_FORBIDDEN_VALUE/,
  );
});

test("pagination serveur bornée", () => {
  const parsed = parseAdminJournalQuery({ page: "0", pageSize: "999", result: "NOPE" });
  assert.equal(parsed.page, 1);
  assert.equal(parsed.pageSize, 50);
  assert.equal(parsed.result, null);
});

await testAsync("écriture append-only via create uniquement", async () => {
  const calls = [];
  const db = {
    adminJournalEntry: {
      create: async ({ data }) => {
        calls.push(data);
        return { id: "j1", ...data };
      },
    },
  };
  await recordAdminJournal(db, {
    actorUserId: "admin1",
    action: "EVENT_ARTICLE_LIMIT",
    targetType: "EVENT",
    targetId: "evt1",
    previousValue: "10",
    newValue: "20",
    result: "SUCCESS",
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].result, "SUCCESS");
});

test("route journal protégée et sans mutation", () => {
  const src = readFileSync(join(root, "server.js"), "utf8");
  assert.match(src, /app\.get\("\/internal\/admin-journal", requireAuth, requireAdmin/);
  assert.doesNotMatch(src, /app\.(patch|put|delete)\("\/internal\/admin-journal/);
  assert.match(src, /action: "USER_ROLE_CHANGE"/);
  assert.match(src, /action: "USER_PUBLIC_IDENTITY_RECTIFY"/);
  assert.match(src, /action: "EVENT_ARTICLE_LIMIT"/);
  assert.doesNotMatch(src, /action: "ACTIVATION/);
});

test("migration additive présente", () => {
  const dir = join(root, "prisma/migrations/20261220120000_admin_journal_v1c_301a/migration.sql");
  assert.equal(existsSync(dir), true);
  const sql = readFileSync(dir, "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "AdminJournalEntry"/);
  assert.doesNotMatch(sql, /\bDROP\b|\bDELETE FROM\b|\bALTER TABLE\b/);
  const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");
  assert.match(schema, /model AdminJournalEntry/);
  assert.match(schema, /model ActivationLedger/);
  assert.match(schema, /model ModerationDecision/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nV1C.3.01A journal — tous les tests OK");
