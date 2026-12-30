/**
 * JUR.4.2 — droits, échéances, marketing, suppressions (unitaires / source).
 * Pas de DATABASE_URL requis.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));

const {
  addCalendarMonth,
  normalizeStatus,
  REQUEST_STATUS,
  OPEN_STATUSES,
} = require("../lib/personalDataRequests");
const { buildConsents, buildContactDefinition } = require("../lib/forms/formCapture");
const { CONFIRM_PHRASE, deleteOrganizerLead } = require("../lib/organizerLeadDeletion");
const {
  DELETE_CONFIRM_PHRASE,
  previewAccountDeletion,
  deletedEmailFor,
} = require("../lib/executeAccountDeletion");
const { DELETION_STATUS } = require("../lib/accountDeletionRequest");

let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

await test("échéance = 1 mois calendaire", () => {
  const due = addCalendarMonth(new Date("2026-01-31T10:00:00.000Z"));
  assert.equal(due.toISOString(), "2026-02-28T10:00:00.000Z");
  const due2 = addCalendarMonth(new Date("2026-03-15T08:30:00.000Z"));
  assert.equal(due2.toISOString(), "2026-04-15T08:30:00.000Z");
});

await test("PENDING historique → à traiter", () => {
  assert.equal(normalizeStatus("PENDING"), REQUEST_STATUS.TO_PROCESS);
  assert.equal(normalizeStatus("PROCESSED"), REQUEST_STATUS.COMPLETED);
  assert.ok(OPEN_STATUSES.includes("PENDING"));
  assert.equal(DELETION_STATUS.TO_PROCESS, "TO_PROCESS");
});

await test("migration additive JUR.4.2", () => {
  const sql = fs.readFileSync(
    path.join(root, "prisma/migrations/20261230140000_jur42_personal_data_rights/migration.sql"),
    "utf8",
  );
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "accountDeletedAt"/);
  assert.match(sql, /TO_PROCESS/);
  assert.match(sql, /ON DELETE SET NULL/);
  assert.match(sql, /AnonymizedPollResult/);
  assert.doesNotMatch(sql, /^\s*DROP TABLE/im);
  assert.doesNotMatch(sql, /^\s*DROP COLUMN/im);
  const schema = fs.readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
  assert.match(schema, /accountDeletedAt/);
  assert.match(schema, /model AnonymizedPollResult/);
  assert.match(schema, /onDelete: SetNull/);
});

await test("marketing : refus persisté si champ proposé", () => {
  const def = buildContactDefinition();
  def.fields.push({
    id: "fld_marketing",
    type: "consent",
    label: "J’accepte de recevoir des communications commerciales",
    required: false,
    order: 9,
    options: [],
    slot: null,
  });
  const refused = buildConsents(def, { fld_marketing: false }, {});
  assert.equal(refused.marketing.accepted, false);
  const accepted = buildConsents(def, { fld_marketing: true }, {});
  assert.equal(accepted.marketing.accepted, true);
  const absent = buildConsents(buildContactDefinition(), {}, {});
  assert.equal(absent.marketing, undefined);
});

await test("suppression contact : confirmation + isolation source", async () => {
  assert.equal(CONFIRM_PHRASE, "supprimer ce contact");
  const prisma = {
    leadCapture: {
      findFirst: async ({ where }) => {
        assert.equal(where.event.userId, "orga-1");
        return null;
      },
    },
  };
  const denied = await deleteOrganizerLead(prisma, {
    leadId: "lead-x",
    userId: "orga-1",
    confirmPhrase: "non",
  });
  assert.equal(denied.ok, false);
  const missing = await deleteOrganizerLead(prisma, {
    leadId: "lead-x",
    userId: "orga-1",
    confirmPhrase: "supprimer ce contact",
  });
  assert.equal(missing.status, 404);
  const src = fs.readFileSync(path.join(root, "lib/organizerLeadDeletion.js"), "utf8");
  assert.match(src, /event: \{ userId \}/);
  assert.doesNotMatch(src, /vote\.delete/i);
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(server, /app\.delete\("\/me\/leads\/:leadId"/);
  assert.match(server, /assertEventOwnedBy\(eventId, req.userId\)/);
});

await test("suppression compte : preview mock + protections source", async () => {
  assert.equal(DELETE_CONFIRM_PHRASE, "supprimer le compte");
  assert.equal(deletedEmailFor("abc"), "deleted-abc@deleted.invalid");
  const prisma = {
    user: {
      findUnique: async () => ({
        id: "u1",
        email: "a@example.com",
        role: "USER",
        accountDeletedAt: null,
        stripeCustomerId: "cus_1",
      }),
      count: async () => 2,
    },
    event: {
      findMany: async () => [{ id: "e1" }],
      count: async ({ where }) => (where.OR ? 0 : 1),
    },
    organizerProfile: { count: async () => 1 },
    eventParticipation: { count: async () => 0 },
    eventComment: { count: async () => 0 },
    payment: { count: async () => 2 },
    eventActivation: { count: async () => 1 },
    adminJournalEntry: { count: async () => 3 },
    leadCapture: { count: async () => 4 },
    vote: { count: async () => 10 },
    authSession: { count: async () => 1 },
  };
  const preview = await previewAccountDeletion(prisma, "u1");
  assert.equal(preview.deletionAvailable, true);
  assert.equal(preview.dependencies.payments, 2);
  assert.ok(preview.preserved.some((x) => /Facture/i.test(x)));
  const execSrc = fs.readFileSync(path.join(root, "lib/executeAccountDeletion.js"), "utf8");
  assert.match(execSrc, /landingEnabled: false/);
  assert.match(execSrc, /anonymizedPollResult/);
  assert.match(execSrc, /leadCapture\.deleteMany/);
  assert.match(execSrc, /LAST_ADMIN/);
  assert.match(execSrc, /ACTIVE_EVENT/);
  assert.doesNotMatch(execSrc, /prisma\.user\.delete\(/);
  assert.doesNotMatch(execSrc, /payment\.deleteMany/);
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(server, /\/internal\/users\/:userId\/delete-account/);
  assert.match(server, /parseCriticalIntervention/);
  assert.match(server, /requireAdmin/);
  assert.match(server, /\/internal\/personal-data\/requests/);
  assert.doesNotMatch(server, /FEATURE_.*RGPD|RGPD_.*FLAG/);
});

await test("refus motivé et prolongation : source module", () => {
  const src = fs.readFileSync(path.join(root, "lib/personalDataRequests.js"), "utf8");
  assert.match(src, /REFUSAL_REASON_REQUIRED/);
  assert.match(src, /EXTENSION_REASON_REQUIRED/);
  assert.match(src, /addCalendarMonth/);
});

if (failed) {
  console.error(`\n${failed} test(s) JUR.4.2 échoué(s)`);
  process.exit(1);
}
console.log("\nOK — JUR.4.2 droits et suppressions");
