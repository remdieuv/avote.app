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
const {
  interpretCloudinaryDestroyResult,
  sanitizeCloudinaryError,
} = require("../lib/cloudinary");
const {
  destroyTrackedCloudinaryAsset,
  retryPendingCloudinaryDeletion,
  inferCloudinaryResourceType,
} = require("../lib/pendingCloudinaryDeletion");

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
  const pendingSql = fs.readFileSync(
    path.join(root, "prisma/migrations/20261230160000_jur42_pending_cloudinary_deletion/migration.sql"),
    "utf8",
  );
  assert.match(pendingSql, /CREATE TABLE IF NOT EXISTS "PendingCloudinaryDeletion"/);
  assert.match(pendingSql, /"publicId"/);
  assert.match(pendingSql, /"resourceType"/);
  assert.doesNotMatch(pendingSql, /^\s*DROP TABLE/im);
  assert.doesNotMatch(pendingSql, /^\s*DROP COLUMN/im);
  assert.match(schema, /model PendingCloudinaryDeletion/);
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
  assert.match(execSrc, /destroyTrackedCloudinaryAsset/);
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(server, /\/internal\/users\/:userId\/delete-account/);
  assert.match(server, /parseCriticalIntervention/);
  assert.match(server, /requireAdmin/);
  assert.match(server, /\/internal\/personal-data\/requests/);
  assert.match(server, /\/internal\/personal-data\/pending-cloudinary-deletions/);
  assert.match(server, /pending-cloudinary-deletions\/:id\/retry/);
  assert.match(server, /parseSensitiveIntervention/);
  assert.doesNotMatch(server, /FEATURE_.*RGPD|RGPD_.*FLAG/);
});

await test("refus motivé et prolongation : source module", () => {
  const src = fs.readFileSync(path.join(root, "lib/personalDataRequests.js"), "utf8");
  assert.match(src, /REFUSAL_REASON_REQUIRED/);
  assert.match(src, /EXTENSION_REASON_REQUIRED/);
  assert.match(src, /addCalendarMonth/);
});

function createPendingPrisma() {
  const rows = [];
  const journal = [];
  return {
    rows,
    journal,
    pendingCloudinaryDeletion: {
      upsert: async ({ where, create, update }) => {
        const key = where.publicId_resourceType;
        const existing = rows.find(
          (r) => r.publicId === key.publicId && r.resourceType === key.resourceType,
        );
        if (existing) {
          existing.lastError = update.lastError;
          existing.userId = update.userId;
          existing.attemptCount += update.attemptCount.increment;
          existing.updatedAt = new Date();
          return existing;
        }
        const row = {
          id: `pcd-${rows.length + 1}`,
          ...create,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        rows.push(row);
        return row;
      },
      findUnique: async ({ where }) => rows.find((r) => r.id === where.id) || null,
      delete: async ({ where }) => {
        const idx = rows.findIndex((r) => r.id === where.id);
        if (idx < 0) throw new Error("missing");
        return rows.splice(idx, 1)[0];
      },
      update: async ({ where, data }) => {
        const row = rows.find((r) => r.id === where.id);
        if (!row) throw new Error("missing");
        if (data.lastError !== undefined) row.lastError = data.lastError;
        if (data.attemptCount?.increment) row.attemptCount += data.attemptCount.increment;
        row.updatedAt = new Date();
        return row;
      },
      count: async () => rows.length,
      findMany: async () => rows.slice(),
    },
    adminJournalEntry: {
      create: async ({ data }) => {
        journal.push(data);
        return { id: `j-${journal.length}`, ...data };
      },
    },
  };
}

await test("Cloudinary : ok et not found confirment l’absence", () => {
  assert.deepEqual(interpretCloudinaryDestroyResult(null, { result: "ok" }), {
    ok: true,
    absent: false,
    error: null,
  });
  assert.deepEqual(interpretCloudinaryDestroyResult(null, { result: "not found" }), {
    ok: false,
    absent: true,
    error: null,
  });
  const failed = interpretCloudinaryDestroyResult({ message: "timeout api_secret=abcd" }, null);
  assert.equal(failed.ok, false);
  assert.equal(failed.absent, false);
  assert.match(failed.error, /\[redacted\]/);
  assert.doesNotMatch(sanitizeCloudinaryError("api_key=xyz boom"), /xyz/);
  assert.equal(inferCloudinaryResourceType("protected://avote/events/e1/lp-1"), "authenticated");
  assert.equal(inferCloudinaryResourceType("https://res.cloudinary.com/demo/image/upload/v1/x.jpg"), "upload");
});

await test("échec Cloudinary : conserve publicId et journal FAILURE", async () => {
  const prisma = createPendingPrisma();
  const outcome = await destroyTrackedCloudinaryAsset(prisma, {
    publicId: "avote/events/e1/lp-1",
    resourceType: "authenticated",
    userId: "user-1",
    actorUserId: "admin-1",
    destroyFn: async () => ({ ok: false, absent: false, error: "cloudinary timeout" }),
  });
  assert.equal(outcome.cleared, false);
  assert.equal(prisma.rows.length, 1);
  assert.equal(prisma.rows[0].publicId, "avote/events/e1/lp-1");
  assert.equal(prisma.rows[0].resourceType, "authenticated");
  assert.equal(prisma.rows[0].userId, "user-1");
  assert.equal(prisma.journal.length, 1);
  assert.equal(prisma.journal[0].action, "CLOUDINARY_MEDIA_DELETE");
  assert.equal(prisma.journal[0].result, "FAILURE");
  assert.equal(prisma.journal[0].technicalRef, "avote/events/e1/lp-1");
});

await test("succès Cloudinary ou déjà absent : aucune ligne résiduelle", async () => {
  const prisma = createPendingPrisma();
  const ok = await destroyTrackedCloudinaryAsset(prisma, {
    publicId: "avote/events/e1/lp-2",
    resourceType: "upload",
    userId: "user-1",
    actorUserId: "admin-1",
    destroyFn: async () => ({ ok: true, absent: false, error: null }),
  });
  const absent = await destroyTrackedCloudinaryAsset(prisma, {
    publicId: "avote/events/e1/lp-3",
    resourceType: "upload",
    userId: "user-1",
    actorUserId: "admin-1",
    destroyFn: async () => ({ ok: false, absent: true, error: null }),
  });
  assert.equal(ok.cleared, true);
  assert.equal(absent.cleared, true);
  assert.equal(prisma.rows.length, 0);
  assert.equal(prisma.journal.length, 0);
});

await test("relance admin : succès retire la ligne, échec la conserve", async () => {
  const prisma = createPendingPrisma();
  await destroyTrackedCloudinaryAsset(prisma, {
    publicId: "avote/users/u1/ua-1",
    resourceType: "authenticated",
    userId: "user-1",
    actorUserId: "admin-1",
    destroyFn: async () => ({ ok: false, absent: false, error: "temporary" }),
  });
  const pendingId = prisma.rows[0].id;
  const failedRetry = await retryPendingCloudinaryDeletion(prisma, {
    id: pendingId,
    actorUserId: "admin-1",
    reason: "relance manuelle",
    destroyFn: async () => ({ ok: false, absent: false, error: "still failing" }),
  });
  assert.equal(failedRetry.ok, false);
  assert.equal(failedRetry.deleted, false);
  assert.equal(prisma.rows.length, 1);
  assert.equal(prisma.rows[0].lastError, "still failing");
  assert.equal(prisma.journal.at(-1).action, "CLOUDINARY_MEDIA_DELETE_RETRY");
  assert.equal(prisma.journal.at(-1).result, "FAILURE");

  const successRetry = await retryPendingCloudinaryDeletion(prisma, {
    id: pendingId,
    actorUserId: "admin-1",
    reason: "relance manuelle",
    destroyFn: async () => ({ ok: true, absent: false, error: null }),
  });
  assert.equal(successRetry.ok, true);
  assert.equal(successRetry.deleted, true);
  assert.equal(prisma.rows.length, 0);
  assert.equal(prisma.journal.at(-1).result, "SUCCESS");
  assert.equal(prisma.journal.at(-1).technicalRef, "avote/users/u1/ua-1");
});

if (failed) {
  console.error(`\n${failed} test(s) JUR.4.2 échoué(s)`);
  process.exit(1);
}
console.log("\nOK — JUR.4.2 droits et suppressions");
