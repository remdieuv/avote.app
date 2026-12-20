/**
 * V1C.3.02 — classification administrative : contrat, migration et non-exposition.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  parseDataClassification,
  parseClassificationFilter,
  parseClassificationIds,
  statisticalClassificationWhere,
  organizerProfileClassification,
} = require("../lib/dataClassification.js");
const { parseSensitiveIntervention } = require("../lib/adminIntervention.js");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");
const migration = readFileSync(
  join(root, "prisma/migrations/20261220180000_data_classification_v1c_302/migration.sql"),
  "utf8",
);
const server = readFileSync(join(root, "server.js"), "utf8");
const live = readFileSync(join(root, "lib/eventLiveSnapshot.js"), "utf8");
const discover = readFileSync(join(root, "lib/discoverEvents.js"), "utf8");
const profile = readFileSync(join(root, "lib/userProfile.js"), "utf8");

assert.match(schema, /enum DataClassification/);
assert.match(schema, /dataClassification DataClassification @default\(REAL\)/);
assert.equal(schema.includes("model OrganizerProfile"), true);
const organizerBlock = schema.slice(schema.indexOf("model OrganizerProfile"), schema.indexOf("model OrganizerProfileSlugAlias"));
assert.equal(organizerBlock.includes("dataClassification"), false);

const userDefaultAt = migration.indexOf(`ADD COLUMN IF NOT EXISTS "dataClassification"`);
const setDefaultAt = migration.indexOf(`SET DEFAULT 'REAL'`);
assert.ok(userDefaultAt > 0 && setDefaultAt > userDefaultAt);
assert.match(migration, /DEFAULT 'UNCLASSIFIED'/);
assert.doesNotMatch(migration, /DROP TABLE|DELETE FROM|UPDATE "User"|UPDATE "Event"/);

assert.equal(parseDataClassification("REAL").ok, true);
assert.equal(parseDataClassification("TEST").ok, false);
assert.equal(parseClassificationFilter("ALL").classification, null);
assert.equal(parseClassificationFilter("DEMO").classification, "DEMO");
assert.deepEqual(parseClassificationIds(["a", "a", " b ", 3]), ["a", "b"]);
assert.deepEqual(statisticalClassificationWhere(), { dataClassification: "REAL" });
assert.deepEqual(statisticalClassificationWhere("UNCLASSIFIED"), { dataClassification: "UNCLASSIFIED" });
assert.deepEqual(statisticalClassificationWhere("ALL"), {});
assert.equal(organizerProfileClassification("DEMO"), "DEMO");
assert.equal(organizerProfileClassification(null), "UNCLASSIFIED");

assert.equal(parseSensitiveIntervention({ confirm: true, reason: "classement manuel" }).ok, true);
assert.equal(parseSensitiveIntervention({ classification: "REAL" }).ok, false);

assert.match(server, /app\.get\("\/internal\/users", requireAuth, requireAdmin/);
assert.match(server, /app\.post\("\/internal\/users\/classification", requireAuth, requireAdmin/);
assert.match(server, /app\.patch\("\/internal\/users\/:userId\/classification", requireAuth, requireAdmin/);
assert.match(server, /app\.post\("\/internal\/events\/classification", requireAuth, requireAdmin/);
assert.match(server, /app\.patch\("\/internal\/events\/:eventId\/classification", requireAuth, requireAdmin/);
assert.match(server, /parseSensitiveIntervention\(req\.body\)/);

const statsStart = server.indexOf('app.get("/internal/stats"');
const statsEnd = server.indexOf('app.get("/internal/users"');
assert.ok(statsStart > 0 && statsEnd > statsStart);
assert.equal(server.slice(statsStart, statsEnd).includes("dataClassification"), false);

assert.equal(live.includes("dataClassification"), false);
assert.equal(discover.includes("dataClassification"), false);
assert.equal(profile.includes("dataClassification"), false);
const directory = readFileSync(join(root, "lib/adminDirectory.js"), "utf8");
assert.equal(directory.includes("classification: user.dataClassification"), true);
assert.match(server, /listAdminUsers/);

console.log("ok — classification, migration et non-exposition");
