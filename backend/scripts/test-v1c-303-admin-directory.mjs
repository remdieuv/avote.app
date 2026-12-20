/**
 * V1C.3.03 — contrat annuaire, suspension, restriction et non-exposition.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { parseUserListQuery, parseOrganizerListQuery } = require("../lib/adminDirectory.js");
const { isProfilePubliclyVisible } = require("../lib/organizerProfiles.js");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");
const migration = readFileSync(join(root, "prisma/migrations/20261220190000_admin_accounts_v1c_303/migration.sql"), "utf8");
const server = readFileSync(join(root, "server.js"), "utf8");
const directory = readFileSync(join(root, "lib/adminDirectory.js"), "utf8");
const auth = readFileSync(join(root, "lib/authSession.js"), "utf8");

assert.match(schema, /accountSuspendedAt DateTime\?/);
assert.match(schema, /publicVisibilityRestrictedAt DateTime\?/);
assert.doesNotMatch(migration, /UPDATE "User"|UPDATE "OrganizerProfile"|DELETE FROM|DROP TABLE/);
assert.equal(parseUserListQuery({}).pageSize, 25);
assert.equal(parseUserListQuery({ pageSize: "50" }).pageSize, 50);
assert.equal(parseUserListQuery({ pageSize: "10" }).pageSize, 25);
assert.equal(parseOrganizerListQuery({ pageSize: "100" }).pageSize, 100);

assert.equal(isProfilePubliclyVisible({ isPublic: true }), true);
assert.equal(isProfilePubliclyVisible({ isPublic: true, publicVisibilityRestrictedAt: new Date() }), false);
assert.equal(isProfilePubliclyVisible({ isPublic: false }), false);

assert.match(server, /app\.get\("\/internal\/users\/:userId"/);
assert.match(server, /app\.get\("\/internal\/organizers"/);
assert.match(server, /ACCOUNT_SUSPENDED/);
assert.match(server, /deletion-preview/);
assert.doesNotMatch(server, /app\.delete\("\/internal\/users/);
assert.match(auth, /account_suspended/);
assert.doesNotMatch(directory, /passwordHash|adminTotpSecretEnc|debugToken/);
assert.match(directory, /deletionDeferred: true/);
assert.match(directory, /ACTIVE_EVENT/);

console.log("ok — annuaire, suspension, restriction et suppression différée");
