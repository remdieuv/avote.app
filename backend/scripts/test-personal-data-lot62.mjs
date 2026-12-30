/**
 * V1A Lot 6.2 — export données perso, consentements, demande suppression.
 * Hors prod ; DB non requise pour ces tests unitaires.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import JSZip from "jszip";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "lot62-test-secret-min-16-chars";
process.env.NODE_ENV = process.env.NODE_ENV || "test";
process.env.MAIL_ALLOW_LOG = "1";

const {
  EXPORT_SCHEMA_VERSION,
  buildPersonalDataPayload,
  buildPersonalDataZipBuffer,
  listAccountConsents,
} = require("../lib/personalDataExport");
const {
  DELETION_STATUS,
  STAFF_INBOX,
  createAccountDeletionRequest,
} = require("../lib/accountDeletionRequest");
const {
  buildAccountDeletionRequestStaffEmail,
  buildAccountDeletionRequestUserEmail,
} = require("../lib/mail");
const { hashPassword } = require("../lib/auth");

let failed = 0;
function test(name, fn) {
  try {
    const ret = fn();
    if (ret && typeof ret.then === "function") {
      return ret
        .then(() => console.log(`ok — ${name}`))
        .catch((e) => {
          failed += 1;
          console.error(`FAIL — ${name}`, e);
        });
    }
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

async function run() {
  await test("migration SQL additive AccountDeletionRequest", () => {
    const sql = fs.readFileSync(
      path.join(
        root,
        "prisma/migrations/20261216180000_account_deletion_request_lot62/migration.sql",
      ),
      "utf8",
    );
    assert.match(sql, /CREATE TABLE IF NOT EXISTS "AccountDeletionRequest"/);
    assert.match(sql, /ON DELETE CASCADE/);
    assert.doesNotMatch(sql, /DROP\s+TABLE/i);
    assert.doesNotMatch(sql, /DROP\s+COLUMN/i);
  });

  await test("schema.prisma modèle AccountDeletionRequest", () => {
    const src = fs.readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
    assert.match(src, /model AccountDeletionRequest/);
    assert.match(src, /accountDeletionRequests/);
    assert.match(src, /status\s+String\s+@default\("TO_PROCESS"\)/);
    assert.match(src, /requestKind/);
    assert.match(src, /dueAt/);
  });

  await test("listAccountConsents vide (pas de marketing/notif inventé)", () => {
    assert.deepEqual(listAccountConsents(), []);
  });

  await test("payload export : structure + exclusions secrets", async () => {
    const payload = buildPersonalDataPayload({
      user: {
        id: "u1",
        email: "a@example.com",
        firstName: "Ada",
        lastName: "Lovelace",
        phone: null,
        countryCode: "FR",
        photoUrl: "cldauth:x",
        provider: "CREDENTIALS",
        role: "USER",
        emailVerifiedAt: new Date("2026-01-01T00:00:00Z"),
        lastLoginAt: null,
        createdAt: new Date("2026-01-01T00:00:00Z"),
        updatedAt: new Date("2026-01-02T00:00:00Z"),
        eventCredits: 2,
        passwordHash: "SHOULD_NOT_APPEAR",
        stripeCustomerId: "cus_secret",
      },
      billingProfile: {
        clientType: "individual",
        legalName: "Ada",
        firstName: "Ada",
        lastName: "Lovelace",
        companyName: null,
        siret: null,
        vatNumber: null,
        addressLine1: "1 rue",
        addressLine2: null,
        postalCode: "35000",
        city: "Rennes",
        countryCode: "FR",
        billingEmail: "a@example.com",
        createdAt: new Date("2026-01-01T00:00:00Z"),
        updatedAt: new Date("2026-01-01T00:00:00Z"),
      },
      organizerProfiles: [
        {
          id: "p1",
          type: "PERSONAL",
          slug: "ada",
          displayName: "Ada",
          bio: null,
          imageUrl: "img",
          websiteUrl: null,
          organizationCategory: null,
          publicEmail: null,
          publicPhone: null,
          city: null,
          countryCode: null,
          socialLinks: null,
          isPublic: true,
          createdAt: new Date("2026-01-01T00:00:00Z"),
          updatedAt: new Date("2026-01-01T00:00:00Z"),
        },
      ],
      templates: [],
      events: [
        {
          id: "e1",
          title: "Demo",
          slug: "demo",
          status: "PUBLISHED",
          visibility: "PUBLIC",
          city: "Rennes",
          startsAt: null,
          liveState: null,
          isLiveConsumed: false,
          eventPlanType: null,
          participantsLimit: 50,
          participantsUsed: 0,
          landingEnabled: true,
          organizerProfileId: "p1",
          createdAt: new Date("2026-01-01T00:00:00Z"),
          updatedAt: new Date("2026-01-01T00:00:00Z"),
        },
      ],
      payments: [
        {
          id: "pay1",
          kind: "activation",
          amount: 1900,
          credits: 1,
          quantity: 1,
          currency: "EUR",
          packSize: 50,
          capacity: 50,
          offerCode: "P50",
          eventId: null,
          invoiceNumber: "INV-1",
          invoicePdfUrl: "https://example.com/inv.pdf",
          stripeSessionId: "cs_secret",
          createdAt: new Date("2026-01-01T00:00:00Z"),
        },
      ],
      activations: [],
      favorites: [],
      following: [],
      consents: [],
      exportedAt: "2026-12-16T12:00:00.000Z",
    });

    assert.equal(payload.schemaVersion, EXPORT_SCHEMA_VERSION);
    assert.equal(payload.informationsPersonnelles.email, "a@example.com");
    assert.equal(payload.informationsPersonnelles.hasProfilePhoto, true);
    assert.equal(payload.profilsOrganisateurs.length, 1);
    assert.equal(payload.evenements[0].title, "Demo");
    assert.match(payload.evenements[0].note, /sans votes/i);
    assert.equal(payload.historiqueAchats[0].invoiceNumber, "INV-1");
    assert.equal(payload.historiqueAchats[0].hasInvoicePdf, true);
    const blob = JSON.stringify(payload);
    assert.doesNotMatch(blob, /passwordHash|SHOULD_NOT_APPEAR|cus_secret|cs_secret/);
    assert.doesNotMatch(blob, /stripeSessionId|stripeCustomerId/);

    const zipBuf = await buildPersonalDataZipBuffer(payload);
    assert.ok(Buffer.isBuffer(zipBuf));
    assert.ok(zipBuf.length > 100);
    const zip = await JSZip.loadAsync(zipBuf);
    const names = Object.keys(zip.files);
    for (const f of [
      "README.txt",
      "informations-personnelles.json",
      "profils-organisateurs.json",
      "modeles-evenements.json",
      "evenements.json",
      "historique-achats.json",
      "historique-activations.json",
      "favoris.json",
      "organisateurs-suivis.json",
      "consentements.json",
      "export-complet.json",
    ]) {
      assert.ok(names.includes(f), `manque ${f}`);
    }
  });

  await test("mails demande suppression : staff + user, pas de secrets", () => {
    assert.equal(STAFF_INBOX, "contact@avote.app");
    assert.equal(DELETION_STATUS.PENDING, "PENDING");
    const staff = buildAccountDeletionRequestStaffEmail({
      requestId: "req_1",
      userId: "u1",
      email: "a@example.com",
      eventsCount: 2,
      organizerProfilesCount: 1,
      unusedActivations: 3,
      note: "Merci",
      createdAt: "2026-12-16T12:00:00.000Z",
    });
    assert.equal(staff.to, "contact@avote.app");
    assert.match(staff.subject, /suppression/i);
    assert.match(staff.text, /manuel/);
    assert.doesNotMatch(staff.text, /password|hash/i);

    const user = buildAccountDeletionRequestUserEmail({
      email: "a@example.com",
      requestId: "req_1",
    });
    assert.equal(user.to, "a@example.com");
    assert.match(user.text, /req_1/);
    assert.match(user.text, /manuellement/);
  });

  await test("createAccountDeletionRequest : phrase + mdp requis (mock prisma)", async () => {
    const passwordHash = await hashPassword("CorrectHorse1");
    /** @type {any} */
    const prisma = {
      user: {
        findUnique: async () => ({
          id: "u1",
          email: "a@example.com",
          firstName: "Ada",
          lastName: null,
          passwordHash,
          provider: "CREDENTIALS",
          _count: { events: 1, organizerProfiles: 0, eventActivations: 0 },
        }),
      },
      accountDeletionRequest: {
        findFirst: async () => null,
        create: async ({ data }) => ({
          id: "req_new",
          status: data.status,
          createdAt: new Date("2026-12-16T12:00:00.000Z"),
        }),
      },
      eventActivation: {
        count: async () => 2,
      },
    };

    const badPhrase = await createAccountDeletionRequest(prisma, {
      userId: "u1",
      password: "CorrectHorse1",
      confirmPhrase: "oui",
    });
    assert.equal(badPhrase.ok, false);
    assert.equal(badPhrase.status, 400);

    const badPass = await createAccountDeletionRequest(prisma, {
      userId: "u1",
      password: "wrong",
      confirmPhrase: "supprimer mon compte",
    });
    assert.equal(badPass.ok, false);
    assert.equal(badPass.status, 401);

    const ok = await createAccountDeletionRequest(prisma, {
      userId: "u1",
      password: "CorrectHorse1",
      confirmPhrase: "Supprimer mon compte",
      note: "Au revoir",
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.alreadyPending, false);
    assert.equal(ok.request.id, "req_new");
  });

  await test("routes server.js Lot 6.2 présentes, pas de delete auto", () => {
    const src = fs.readFileSync(path.join(root, "server.js"), "utf8");
    assert.match(src, /\/me\/personal-data\/export\.zip/);
    assert.match(src, /\/me\/personal-data\/consents/);
    assert.match(src, /\/me\/personal-data\/deletion-request/);
    assert.match(src, /collectAndBuildPersonalDataZip/);
    assert.match(src, /createAccountDeletionRequest/);
    assert.doesNotMatch(
      src,
      /prisma\.user\.delete\([\s\S]{0,80}personal-data/,
    );
  });

  if (failed) {
    console.error(`\n${failed} test(s) échoué(s)`);
    process.exit(1);
  }
  console.log("\nLot 6.2 personal-data OK");
}

run();
