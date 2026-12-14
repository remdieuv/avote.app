/**
 * V1A Lot 1 — garde-fou migration additive User personal fields.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));
const mig = path.join(
  root,
  "prisma/migrations/20261214120000_user_personal_profile_lot1/migration.sql",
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
  for (const col of [
    "firstName",
    "lastName",
    "photoUrl",
    "phone",
    "countryCode",
    "lastLoginAt",
  ]) {
    assert.match(sql, new RegExp(`ADD COLUMN IF NOT EXISTS "${col}"`));
  }
  assert.doesNotMatch(sql, /DROP\s+COLUMN/i);
  assert.doesNotMatch(sql, /DELETE\s+FROM/i);
});

test("schema.prisma contient les champs Lot 1", () => {
  const src = fs.readFileSync(schema, "utf8");
  assert.match(src, /firstName\s+String\?/);
  assert.match(src, /lastName\s+String\?/);
  assert.match(src, /photoUrl\s+String\?/);
  assert.match(src, /phone\s+String\?/);
  assert.match(src, /countryCode\s+String\?/);
  assert.match(src, /lastLoginAt\s+DateTime\?/);
});

if (failed) process.exit(1);
console.log("\nMigration Lot 1 OK");
