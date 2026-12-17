/**
 * EE.0.5 — socle identité publique participant.
 * Exécution : node scripts/test-public-identity-ee05.mjs
 * DB non requise pour les tests unitaires (sauf stubs prisma mémoire).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));

const {
  PUBLIC_DISPLAY_NAME_MIN,
  PUBLIC_DISPLAY_NAME_MAX,
  PUBLIC_DISPLAY_NAME_COOLDOWN_MS,
  EMAIL_VERIFY_OBSERVED,
  normalizePublicDisplayName,
  normalizePublicDisplayNameKey,
  publicAvatarInitials,
  computePublicDisplayNameChangeWindow,
  mapPublicIdentityOwnerJson,
  mapPublicIdentityPublicJson,
  mapOfficialOrganizerPublicJson,
  assertCanPublishWithPublicIdentity,
  updatePublicDisplayName,
  adminRectifyPublicDisplayName,
  resolveOfficialOrganizerIdentity,
} = require("../lib/publicIdentity.js");

const { mapUserProfileJson } = require("../lib/userProfile.js");
const { buildPersonalDataPayload } = require("../lib/personalDataExport.js");

let failed = 0;

/** @param {string} name @param {() => void | Promise<void>} fn */
function test(name, fn) {
  try {
    const ret = fn();
    if (ret && typeof ret.then === "function") {
      return ret
        .then(() => console.log(`ok — ${name}`))
        .catch((e) => {
          failed += 1;
          console.error(`FAIL — ${name}`);
          console.error(e);
        });
    }
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

/**
 * Prisma mémoire minimal pour updatePublicDisplayName / orga.
 */
function createMemoryPrisma(seedUsers = {}, seedEvents = {}) {
  /** @type {Record<string, any>} */
  const users = { ...seedUsers };
  /** @type {Record<string, any>} */
  const events = { ...seedEvents };

  const api = {
    user: {
      findUnique: async ({ where, select }) => {
        const u = users[where.id];
        if (!u) return null;
        if (!select) return { ...u };
        /** @type {Record<string, unknown>} */
        const out = {};
        for (const k of Object.keys(select)) {
          if (select[k]) out[k] = u[k] ?? null;
        }
        return out;
      },
      update: async ({ where, data, select }) => {
        const u = users[where.id];
        if (!u) {
          const err = new Error("P2025");
          /** @type {any} */ (err).code = "P2025";
          throw err;
        }
        Object.assign(u, data);
        if (!select) return { ...u };
        /** @type {Record<string, unknown>} */
        const out = {};
        for (const k of Object.keys(select)) {
          if (select[k]) out[k] = u[k] ?? null;
        }
        return out;
      },
    },
    event: {
      findUnique: async ({ where, select }) => {
        const e = events[where.id];
        if (!e) return null;
        if (!select) return { ...e };
        /** @type {Record<string, unknown>} */
        const out = {};
        for (const k of Object.keys(select)) {
          if (k === "organizerProfile" && select[k]) {
            out.organizerProfile = e.organizerProfile ?? null;
            continue;
          }
          if (select[k]) out[k] = e[k] ?? null;
        }
        return out;
      },
    },
    $queryRaw: async () => [{ id: "locked" }],
    $transaction: async (fn) => fn(api),
  };
  return { api, users, events };
}

async function run() {
  await test("migration SQL additive publicDisplayName", () => {
    const sql = fs.readFileSync(
      path.join(
        root,
        "prisma/migrations/20261217120000_public_identity_ee05/migration.sql",
      ),
      "utf8",
    );
    assert.match(sql, /ADD COLUMN IF NOT EXISTS "publicDisplayName"/);
    assert.match(sql, /ADD COLUMN IF NOT EXISTS "publicDisplayNameUpdatedAt"/);
    assert.doesNotMatch(sql, /DROP\s+TABLE/i);
    assert.doesNotMatch(sql, /DROP\s+COLUMN/i);
    assert.doesNotMatch(sql, /UPDATE\s+"User"/i);
  });

  await test("schema.prisma champs EE.0.5", () => {
    const src = fs.readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
    assert.match(src, /publicDisplayName\s+String\?/);
    assert.match(src, /publicDisplayNameUpdatedAt\s+DateTime\?/);
    // Aucune relation User → Vote / voterSessionId
    const userBlock = src.slice(src.indexOf("model User {"), src.indexOf("\nmodel ", src.indexOf("model User {") + 1));
    assert.doesNotMatch(userBlock, /voterSessionId/);
    assert.doesNotMatch(userBlock, /Vote\[\]/);
    assert.doesNotMatch(userBlock, /LeadCapture/);
  });

  await test("normalizePublicDisplayName — longueur et trim", () => {
    assert.equal(normalizePublicDisplayName("A").ok, false);
    assert.equal(normalizePublicDisplayName("Ab").ok, true);
    assert.equal(normalizePublicDisplayName("  Jean   Dupont  ").value, "Jean Dupont");
    const long = "x".repeat(PUBLIC_DISPLAY_NAME_MAX + 1);
    assert.equal(normalizePublicDisplayName(long).ok, false);
    assert.equal(PUBLIC_DISPLAY_NAME_MIN, 2);
    assert.equal(PUBLIC_DISPLAY_NAME_MAX, 30);
  });

  await test("normalizePublicDisplayName — accents chiffres OK", () => {
    const r = normalizePublicDisplayName("Élève 42");
    assert.equal(r.ok, true);
    assert.equal(r.value, "Élève 42");
  });

  await test("normalizePublicDisplayName — refuse emoji email URL HTML contrôle", () => {
    assert.equal(normalizePublicDisplayName("Cool 😀").ok, false);
    assert.equal(normalizePublicDisplayName("a@b.com").ok, false);
    assert.equal(normalizePublicDisplayName("voir https://x.fr").ok, false);
    assert.equal(normalizePublicDisplayName("<script>x").ok, false);
    assert.equal(normalizePublicDisplayName("ab\u0001c").ok, false);
  });

  await test("normalizePublicDisplayName — appellations réservées", () => {
    assert.equal(normalizePublicDisplayName("Organisateur").code, "RESERVED");
    assert.equal(normalizePublicDisplayName("Administrateur AVOTE").code, "RESERVED");
    assert.equal(normalizePublicDisplayName("  admin  ").code, "RESERVED");
    assert.equal(normalizePublicDisplayName("Équipe AVOTE").code, "RESERVED");
    assert.equal(normalizePublicDisplayNameKey("Organisateur"), "organisateur");
  });

  await test("publicAvatarInitials — depuis pseudo seulement", () => {
    assert.equal(publicAvatarInitials("Ada Lovelace"), "AL");
    assert.equal(publicAvatarInitials("Rémi"), "RÉ");
    assert.equal(publicAvatarInitials(null), null);
    assert.equal(publicAvatarInitials(""), null);
  });

  await test("cooldown 30 j — 1ʳᵉ définition immédiate", () => {
    const now = new Date("2026-06-01T12:00:00.000Z");
    const first = computePublicDisplayNameChangeWindow(
      { publicDisplayName: null, publicDisplayNameUpdatedAt: null },
      { now },
    );
    assert.equal(first.canChange, true);
    assert.equal(first.isFirstDefinition, true);

    const recent = computePublicDisplayNameChangeWindow(
      {
        publicDisplayName: "Ada",
        publicDisplayNameUpdatedAt: new Date("2026-05-20T12:00:00.000Z"),
      },
      { now },
    );
    assert.equal(recent.canChange, false);
    assert.ok(recent.nextAllowedAt);
    assert.equal(
      recent.nextAllowedAt.getTime(),
      new Date("2026-05-20T12:00:00.000Z").getTime() +
        PUBLIC_DISPLAY_NAME_COOLDOWN_MS,
    );

    const old = computePublicDisplayNameChangeWindow(
      {
        publicDisplayName: "Ada",
        publicDisplayNameUpdatedAt: new Date("2026-04-01T12:00:00.000Z"),
      },
      { now },
    );
    assert.equal(old.canChange, true);
  });

  await test("mapPublicIdentity* whitelist — pas d’e-mail / privé / User.id", () => {
    const owner = mapPublicIdentityOwnerJson({
      publicDisplayName: "Ada L",
      publicDisplayNameUpdatedAt: new Date("2026-01-01T00:00:00.000Z"),
      email: "secret@x.com",
      firstName: "Secret",
    });
    assert.equal(owner.publicDisplayName, "Ada L");
    assert.equal(owner.hasPublicIdentity, true);
    assert.equal(Object.prototype.hasOwnProperty.call(owner, "email"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(owner, "firstName"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(owner, "voterSessionId"), false);

    const pub = mapPublicIdentityPublicJson({
      id: "u1",
      publicDisplayName: "Ada L",
      email: "secret@x.com",
    });
    // EE.0.5.1 — UNIQUEMENT publicDisplayName + publicAvatarInitials
    assert.deepEqual(Object.keys(pub).sort(), [
      "publicAvatarInitials",
      "publicDisplayName",
    ]);
    assert.equal(Object.prototype.hasOwnProperty.call(pub, "userId"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(pub, "id"), false);
    assert.equal(mapPublicIdentityPublicJson({ id: "u1", publicDisplayName: null }), null);

    const orgaPub = mapOfficialOrganizerPublicJson({
      displayName: "Mairie Demo",
      slug: "mairie-demo",
      type: "ORGANIZATION",
      imageUrl: null,
      ownerUserId: "SHOULD_NOT_APPEAR",
      actorUserId: "SHOULD_NOT_APPEAR",
    });
    assert.deepEqual(Object.keys(orgaPub).sort(), [
      "displayName",
      "imageUrl",
      "kind",
      "slug",
      "type",
    ]);
    const dumped = JSON.stringify(orgaPub);
    assert.doesNotMatch(dumped, /SHOULD_NOT_APPEAR/);
    assert.doesNotMatch(dumped, /userId|ownerUserId|actorUserId/);
  });

  await test("assertCanPublishWithPublicIdentity — gates", () => {
    assert.equal(assertCanPublishWithPublicIdentity(null).code, "AUTH_REQUIRED");
    assert.equal(
      assertCanPublishWithPublicIdentity({
        id: "u1",
        emailVerifiedAt: null,
        publicDisplayName: "Ada",
      }).code,
      "EMAIL_NOT_VERIFIED",
    );
    assert.equal(
      assertCanPublishWithPublicIdentity({
        id: "u1",
        emailVerifiedAt: new Date(),
        publicDisplayName: null,
      }).code,
      "PUBLIC_IDENTITY_REQUIRED",
    );
    const ok = assertCanPublishWithPublicIdentity({
      id: "u1",
      emailVerifiedAt: new Date(),
      publicDisplayName: "Ada L",
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.publicDisplayName, "Ada L");
  });

  await test("updatePublicDisplayName — 1ʳᵉ puis cooldown + bypass admin", async () => {
    const now = new Date("2026-06-01T12:00:00.000Z");
    const { api, users } = createMemoryPrisma({
      u1: {
        id: "u1",
        role: "USER",
        publicDisplayName: null,
        publicDisplayNameUpdatedAt: null,
      },
    });

    const first = await updatePublicDisplayName(api, {
      userId: "u1",
      publicDisplayName: "Ada L",
      now,
    });
    assert.equal(first.ok, true);
    assert.equal(users.u1.publicDisplayName, "Ada L");

    const blocked = await updatePublicDisplayName(api, {
      userId: "u1",
      publicDisplayName: "Ada Deux",
      now: new Date("2026-06-10T12:00:00.000Z"),
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, "PUBLIC_DISPLAY_NAME_COOLDOWN");

    const forced = await updatePublicDisplayName(api, {
      userId: "u1",
      publicDisplayName: "Ada Deux",
      now: new Date("2026-06-10T12:00:00.000Z"),
      bypassAdmin: true,
    });
    assert.equal(forced.ok, true);
    assert.equal(users.u1.publicDisplayName, "Ada Deux");
  });

  await test("adminRectifyPublicDisplayName — refuse non-ADMIN", async () => {
    const { api } = createMemoryPrisma({
      admin: { id: "admin", role: "ADMIN", publicDisplayName: null },
      user: {
        id: "user",
        role: "USER",
        publicDisplayName: "Old",
        publicDisplayNameUpdatedAt: new Date(),
      },
      actor: { id: "actor", role: "USER" },
    });
    const denied = await adminRectifyPublicDisplayName(api, {
      actorUserId: "actor",
      targetUserId: "user",
      publicDisplayName: "New Name",
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.status, 403);

    const ok = await adminRectifyPublicDisplayName(api, {
      actorUserId: "admin",
      targetUserId: "user",
      publicDisplayName: "New Name",
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.identity.publicDisplayName, "New Name");
  });

  await test("resolveOfficialOrganizerIdentity — ownership + limites", async () => {
    const { api } = createMemoryPrisma(
      {
        owner: { id: "owner", role: "USER" },
        other: { id: "other", role: "USER" },
        admin: { id: "admin", role: "ADMIN" },
      },
      {
        e1: {
          id: "e1",
          userId: "owner",
          organizerProfileId: "p1",
          organizerProfile: {
            id: "p1",
            ownerUserId: "owner",
            displayName: "Mairie Demo",
            slug: "mairie-demo",
            type: "ORGANIZATION",
            imageUrl: null,
            isPublic: true,
          },
        },
        e2: {
          id: "e2",
          userId: "owner",
          organizerProfileId: null,
          organizerProfile: null,
        },
      },
    );

    const denied = await resolveOfficialOrganizerIdentity(api, {
      eventId: "e1",
      userId: "other",
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.code, "NOT_EVENT_OWNER");
    assert.equal(denied.limits.collaboratorsSupported, false);

    const noProfile = await resolveOfficialOrganizerIdentity(api, {
      eventId: "e2",
      userId: "owner",
    });
    assert.equal(noProfile.ok, false);
    assert.equal(noProfile.code, "NO_ORGANIZER_PROFILE");

    const ok = await resolveOfficialOrganizerIdentity(api, {
      eventId: "e1",
      userId: "owner",
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.organizerProfile.displayName, "Mairie Demo");
    assert.ok(ok.public);
    assert.equal(ok.public.displayName, "Mairie Demo");
    assert.equal(Object.prototype.hasOwnProperty.call(ok.public, "actorUserId"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(ok.public, "userId"), false);
    // actorUserId reste interne uniquement
    assert.equal(ok.actorUserId, "owner");

    const asAdmin = await resolveOfficialOrganizerIdentity(api, {
      eventId: "e1",
      userId: "admin",
    });
    assert.equal(asAdmin.ok, true);
    assert.equal(asAdmin.isPlatformAdmin, true);
  });

  await test("mapUserProfileJson expose identité publique sans casser privé", () => {
    const json = mapUserProfileJson({
      id: "u1",
      email: "a@b.c",
      firstName: "Privé",
      lastName: "Nom",
      publicDisplayName: "Pseudo Public",
      publicDisplayNameUpdatedAt: new Date("2026-01-01T00:00:00.000Z"),
      emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    assert.equal(json.firstName, "Privé");
    assert.equal(json.publicDisplayName, "Pseudo Public");
    assert.equal(json.hasPublicIdentity, true);
    assert.equal(json.publicAvatarInitials, "PP");
  });

  await test("export RGPD inclut publicDisplayName, exclut votes", () => {
    const payload = buildPersonalDataPayload({
      user: {
        id: "u1",
        email: "a@example.com",
        firstName: "Ada",
        lastName: "L",
        publicDisplayName: "AdaPublic",
        publicDisplayNameUpdatedAt: new Date("2026-02-01T00:00:00Z"),
        emailVerifiedAt: new Date("2026-01-01T00:00:00Z"),
        createdAt: new Date("2026-01-01T00:00:00Z"),
        updatedAt: new Date("2026-01-02T00:00:00Z"),
        eventCredits: 0,
        passwordHash: "SECRET",
      },
      billingProfile: null,
      organizerProfiles: [],
      templates: [],
      events: [],
      payments: [],
      activations: [],
      favorites: [],
      following: [],
      consents: [],
    });
    assert.equal(
      payload.informationsPersonnelles.publicDisplayName,
      "AdaPublic",
    );
    assert.ok(payload.informationsPersonnelles.publicDisplayNameUpdatedAt);
    assert.equal(
      Object.prototype.hasOwnProperty.call(payload, "votes"),
      false,
    );
    // EE.1 peut exposer `commentaires` (liste vide ici) — jamais les votes anonymes.
    if (Object.prototype.hasOwnProperty.call(payload, "commentaires")) {
      assert.ok(Array.isArray(payload.commentaires));
    }
    const dumped = JSON.stringify(payload);
    assert.doesNotMatch(dumped, /SECRET/);
    assert.doesNotMatch(dumped, /voterSessionId/);
  });

  await test("routes server.js EE.0.5 présentes ; pas de snapshot auteur", () => {
    const src = fs.readFileSync(path.join(root, "server.js"), "utf8");
    assert.match(src, /\/me\/public-identity/);
    assert.match(src, /\/internal\/users\/:userId\/public-identity/);
    // EE.1 enregistre EventComment — autorisé ; pas de authorDisplayNameSnapshot.
    assert.doesNotMatch(src, /authorDisplayNameSnapshot/);
  });

  await test("emailActions invalide VERIFY + emailVerifiedAt au change e-mail", () => {
    const src = fs.readFileSync(path.join(root, "lib/emailActions.js"), "utf8");
    assert.match(src, /scope:\s*"VERIFY_EMAIL"/);
    assert.match(src, /invalide aussi les VERIFY_EMAIL/);
    assert.match(src, /userData\.emailVerifiedAt\s*=\s*null/);
    assert.match(src, /buildPriorEmailVerifiedAtMeta/);
    assert.match(
      src,
      /target !== normalizeEmail\(user\.email\)/,
    );
    // EE.0.5.1 bis — ne jamais restaurer emailVerifiedAt: now à l’annulation
    assert.match(src, /resolveEmailVerifiedAtForCancel/);
    assert.doesNotMatch(src, /emailVerifiedAt:\s*now/);
  });

  await test("cancelEmailChange restaure l’état antérieur emailVerifiedAt (pas now)", () => {
    const {
      buildPriorEmailVerifiedAtMeta,
      parsePriorEmailVerifiedAtFromMeta,
      resolveEmailVerifiedAtForCancel,
    } = require("../lib/emailActions.js");

    // 1er passage : compte déjà vérifié → snapshot ISO
    const verifiedAt = new Date("2026-01-15T10:00:00.000Z");
    const metaVerified = buildPriorEmailVerifiedAtMeta(false, verifiedAt);
    assert.equal(metaVerified.priorEmailVerifiedAt, verifiedAt.toISOString());

    // 1er passage : compte non vérifié → snapshot null explicite
    const metaUnverified = buildPriorEmailVerifiedAtMeta(false, null);
    assert.equal(
      Object.prototype.hasOwnProperty.call(metaUnverified, "priorEmailVerifiedAt"),
      true,
    );
    assert.equal(metaUnverified.priorEmailVerifiedAt, null);

    // Renvoi (déjà pending) → pas de nouveau snapshot
    assert.deepEqual(buildPriorEmailVerifiedAtMeta(true, null), {});

    const parsedNull = parsePriorEmailVerifiedAtFromMeta(
      JSON.stringify({ priorEmailVerifiedAt: null, pendingEmail: "x@y.z" }),
    );
    assert.equal(parsedNull.found, true);
    assert.equal(parsedNull.value, null);

    const parsedDate = parsePriorEmailVerifiedAtFromMeta(
      JSON.stringify({
        priorEmailVerifiedAt: "2026-01-15T10:00:00.000Z",
      }),
    );
    assert.equal(parsedDate.found, true);
    assert.equal(
      parsedDate.value && parsedDate.value.toISOString(),
      "2026-01-15T10:00:00.000Z",
    );

    // Annulation compte non vérifié → reste null (pas de now)
    assert.equal(
      resolveEmailVerifiedAtForCancel([
        { metaJson: JSON.stringify({ priorEmailVerifiedAt: null }) },
      ]),
      null,
    );

    // Annulation compte vérifié → restaure la date exacte
    const restored = resolveEmailVerifiedAtForCancel([
      { metaJson: JSON.stringify({ pendingEmail: "a@b.c" }) }, // sans snapshot
      {
        metaJson: JSON.stringify({
          priorEmailVerifiedAt: "2026-01-15T10:00:00.000Z",
        }),
      },
    ]);
    assert.ok(restored instanceof Date);
    assert.equal(restored.toISOString(), "2026-01-15T10:00:00.000Z");

    // Sans aucune activité → null (ne jamais inventer une vérif)
    assert.equal(resolveEmailVerifiedAtForCancel([]), null);
  });

  await test("écarts verify documentés (24h / 60s / 5/h)", () => {
    assert.equal(EMAIL_VERIFY_OBSERVED.tokenTtlMs, 24 * 60 * 60 * 1000);
    assert.equal(EMAIL_VERIFY_OBSERVED.resendCooldownMs, 60 * 1000);
    assert.equal(EMAIL_VERIFY_OBSERVED.ipRateLimitMax, 20);
    // EE.3 complète le plafond 5/h — plus d’écart brief sur ce point.
    assert.equal(EMAIL_VERIFY_OBSERVED.maxPerHourPerAccount, 5);
    assert.equal(EMAIL_VERIFY_OBSERVED.gapsVsBrief.length, 0);
  });

  await test("frontend helpers + PublicIdentityAvatar existent ; AccountAvatar intact", () => {
    const feRoot = path.join(root, "../frontend");
    const helper = fs.readFileSync(
      path.join(feRoot, "lib/publicIdentity.js"),
      "utf8",
    );
    assert.match(helper, /publicAvatarInitials/);
    assert.doesNotMatch(helper, /\bfirstName\b|\blastName\b|\bphotoUrl\b/);

    const pubAvatar = fs.readFileSync(
      path.join(feRoot, "components/account/PublicIdentityAvatar.jsx"),
      "utf8",
    );
    assert.match(pubAvatar, /PublicIdentityAvatar/);
    assert.doesNotMatch(pubAvatar, /\bphotoUrl\b/);
    assert.doesNotMatch(pubAvatar, /from ["']@\/components\/account\/AccountAvatar/);

    const privAvatar = fs.readFileSync(
      path.join(feRoot, "components/account/AccountAvatar.jsx"),
      "utf8",
    );
    assert.match(privAvatar, /accountUserInitials/);
    assert.doesNotMatch(privAvatar, /publicDisplayName/);

    const nav = fs.readFileSync(path.join(feRoot, "lib/accountNav.js"), "utf8");
    assert.doesNotMatch(nav, /Mes contributions/);
    assert.doesNotMatch(nav, /public-identity/);
  });

  await test("Vote / LeadCapture restent sans userId", () => {
    const src = fs.readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
    const voteStart = src.indexOf("model Vote {");
    const voteEnd = src.indexOf("\nmodel ", voteStart + 1);
    const voteBlock = src.slice(voteStart, voteEnd);
    assert.match(voteBlock, /voterSessionId/);
    assert.doesNotMatch(voteBlock, /userId/);

    const leadStart = src.indexOf("model LeadCapture {");
    const leadEnd = src.indexOf("\nmodel ", leadStart + 1);
    const leadBlock = src.slice(leadStart, leadEnd);
    assert.match(leadBlock, /voterSessionId/);
    assert.doesNotMatch(leadBlock, /userId/);
  });

  if (failed > 0) {
    console.error(`\n${failed} test(s) échoué(s)`);
    process.exit(1);
  }
  console.log("\nTous les tests EE.0.5 OK");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
