/**
 * V1A Lot 5 — garde-fou migration additive sécurité compte.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));
const mig = path.join(
  root,
  "prisma/migrations/20261214180000_account_security_lot5/migration.sql",
);
const schema = path.join(root, "prisma/schema.prisma");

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

test("migration SQL additive IF NOT EXISTS", () => {
  const sql = fs.readFileSync(mig, "utf8");
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "emailVerifiedAt"/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "pendingEmail"/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "authTokenVersion"/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "AuthSession"/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "EmailActionToken"/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS "SecurityActivity"/);
  assert.match(sql, /EmailActionScope/);
  assert.doesNotMatch(sql, /DROP\s+COLUMN/i);
  assert.doesNotMatch(sql, /DROP\s+TABLE/i);
});

test("schema.prisma Lot 5", () => {
  const src = fs.readFileSync(schema, "utf8");
  assert.match(src, /emailVerifiedAt\s+DateTime\?/);
  assert.match(src, /pendingEmail\s+String\?/);
  assert.match(src, /authTokenVersion\s+Int\s+@default\(0\)/);
  assert.match(src, /model AuthSession/);
  assert.match(src, /model EmailActionToken/);
  assert.match(src, /model SecurityActivity/);
  assert.match(src, /enum EmailActionScope/);
  assert.match(src, /VERIFY_EMAIL/);
  assert.match(src, /CONFIRM_EMAIL_CHANGE/);
});

if (failed) process.exit(1);
console.log("\nMigration Lot 5 OK");
