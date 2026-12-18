/**
 * V1B Lot 1 — préférence d’espace (défauts, patch, surface API).
 * Exécution : node backend/scripts/test-v1b-lot1-preferred-space.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  parsePreferredSpace,
  resolvePreferredSpace,
  defaultPreferredSpaceForNewAccount,
  parsePreferredSpacePatch,
} = require("../lib/preferredSpace.js");
const { mapUserProfileJson } = require("../lib/userProfile.js");

const here = dirname(fileURLToPath(import.meta.url));
const schemaSrc = readFileSync(join(here, "../prisma/schema.prisma"), "utf8");
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");
const migrationSrc = readFileSync(
  join(
    here,
    "../prisma/migrations/20261218120000_user_preferred_space_v1b_lot1/migration.sql",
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

test("parse / resolve : organizer par défaut, participant explicite", () => {
  assert.equal(parsePreferredSpace("participant"), "PARTICIPANT");
  assert.equal(parsePreferredSpace("ORGANIZER"), "ORGANIZER");
  assert.equal(parsePreferredSpace("nope"), null);
  assert.equal(resolvePreferredSpace(null), "ORGANIZER");
  assert.equal(resolvePreferredSpace("PARTICIPANT"), "PARTICIPANT");
  assert.equal(defaultPreferredSpaceForNewAccount(), "PARTICIPANT");
});

test("parsePreferredSpacePatch whitelist", () => {
  assert.equal(parsePreferredSpacePatch({ preferredSpace: "PARTICIPANT" }).ok, true);
  assert.equal(parsePreferredSpacePatch({ space: "organizer" }).preferredSpace, "ORGANIZER");
  assert.equal(parsePreferredSpacePatch({ preferredSpace: "ADMIN" }).ok, false);
  assert.equal(parsePreferredSpacePatch(null).ok, false);
});

test("mapUserProfileJson expose preferredSpace sans en faire un rôle", () => {
  const json = mapUserProfileJson({
    id: "u1",
    email: "a@b.c",
    role: "USER",
    preferredSpace: "PARTICIPANT",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  });
  assert.equal(json.preferredSpace, "PARTICIPANT");
  assert.equal(json.role, "USER");
  const legacy = mapUserProfileJson({
    id: "u2",
    email: "b@b.c",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  });
  assert.equal(legacy.preferredSpace, "ORGANIZER");
});

test("schéma + migration additive, défaut ORGANIZER", () => {
  assert.match(schemaSrc, /enum PreferredSpace/);
  assert.match(schemaSrc, /preferredSpace PreferredSpace @default\(ORGANIZER\)/);
  assert.match(migrationSrc, /DEFAULT 'ORGANIZER'/);
  assert.match(migrationSrc, /ADD COLUMN IF NOT EXISTS "preferredSpace"/);
  assert.doesNotMatch(migrationSrc, /DROP /);
});

test("register = PARTICIPANT ; login / me / patch exposent l’espace", () => {
  assert.match(serverSrc, /preferredSpace: defaultPreferredSpaceForNewAccount\(\)/);
  assert.match(serverSrc, /app\.patch\("\/me\/preferred-space"/);
  assert.match(serverSrc, /preferredSpace: resolvePreferredSpace\(user\.preferredSpace\)/);
  assert.match(serverSrc, /preferredSpace: true/);
});

if (failed) process.exit(1);
console.log("\nTous les tests V1B Lot 1 preferred-space OK");
