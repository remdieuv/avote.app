/**
 * V1A Lot 2 — validation Postgres jetable (jamais prod).
 * DATABASE_URL obligatoire (ex. avote_lot5_test / socket local).
 *
 * Couvre :
 * - migration additive sur données pré-Lot 2 (PERSONAL/ORGANIZATION, event, follow)
 * - index partiel PERSONAL : refus clair si doublons historiques
 * - chaîne HTTP profil → discover-meta snapshot → slug alias / follows / privé / ownership
 * - conservation snapshot (about* + logoUrl) après delete profil + delete image profil
 * - confirmation flux préremplissage + champs mini-site consommés
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));

const hasDb = Boolean(String(process.env.DATABASE_URL || "").trim());
if (!hasDb) {
  console.error(
    "FAIL — DATABASE_URL requis pour Lot 2 DB (Postgres jetable locale, jamais prod).",
  );
  process.exit(1);
}
console.log("db-lot2 — DATABASE_URL présent (jetable), pas de skip");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "lot2-db-secret-min-16chars";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.MAIL_ALLOW_LOG = "1";
process.env.NODE_ENV = "test";

const { PrismaClient } = require("@prisma/client");
const { hashPassword } = require("../lib/auth");
const {
  buildEventAboutSnapshotFromProfile,
  buildMinisiteAbout,
} = (() => {
  const op = require("../lib/organizerProfiles");
  const about = require("../lib/miniSiteAbout");
  return {
    buildEventAboutSnapshotFromProfile: op.buildEventAboutSnapshotFromProfile,
    buildMinisiteAbout: about.buildMinisiteAbout,
  };
})();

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

const suffix = randomBytes(4).toString("hex");
const prisma = new PrismaClient();

const PORT = Number(process.env.LOT2_HTTP_PORT || 4012);
const BASE = `http://127.0.0.1:${PORT}`;
let child = null;

/** @type {{ id: string; email: string }} */
let owner;
/** @type {{ id: string; email: string }} */
let other;
/** @type {string} */
let personalId;
/** @type {string} */
let orgId;
/** @type {string} */
let eventId;
/** @type {string} */
let oldSlug;
/** @type {string} */
let followerId;

async function waitReady(ms = 25000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(`${BASE}/`);
      if (res.ok || res.status < 500) return;
    } catch {
      // retry
    }
    await sleep(200);
  }
  throw new Error("API Lot 2 non prête");
}

function cookieFromSetCookie(setCookie) {
  if (!setCookie) return "";
  const first = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  return String(first).split(";")[0];
}

function sqlEscape(s) {
  return String(s).replace(/'/g, "''");
}

/**
 * Seed pré-Lot 2 via SQL brut (colonnes Lot 2 absentes avant migrate).
 */
async function seedPreLot2() {
  const hash = await hashPassword("Password1!");
  const ownerEmail = `lot2-owner-${suffix}@example.com`;
  const otherEmail = `lot2-other-${suffix}@example.com`;
  const followerEmail = `lot2-follower-${suffix}@example.com`;
  const ownerRowId = `u_own_${suffix}`;
  const otherRowId = `u_oth_${suffix}`;
  const followerRowId = `u_fol_${suffix}`;
  personalId = `op_pers_${suffix}`;
  orgId = `op_org_${suffix}`;
  eventId = `ev_lot2_${suffix}`;
  oldSlug = `studio-pre-${suffix}`;
  const orgSlug = `asso-pre-${suffix}`;
  const eventSlug = `event-pre-${suffix}`;
  const followId = `of_pre_${suffix}`;
  const logoSnap = `https://cdn.example/lot2-pre-${suffix}-logo.png`;

  await prisma.$executeRawUnsafe(`
    INSERT INTO "User" (id, email, "passwordHash", provider, "createdAt", "updatedAt")
    VALUES
      ('${ownerRowId}', '${sqlEscape(ownerEmail)}', '${sqlEscape(hash)}', 'CREDENTIALS', NOW(), NOW()),
      ('${otherRowId}', '${sqlEscape(otherEmail)}', '${sqlEscape(hash)}', 'CREDENTIALS', NOW(), NOW()),
      ('${followerRowId}', '${sqlEscape(followerEmail)}', '${sqlEscape(hash)}', 'CREDENTIALS', NOW(), NOW())
  `);

  await prisma.$executeRawUnsafe(`
    INSERT INTO "OrganizerProfile" (
      id, "ownerUserId", type, slug, "displayName", bio, "imageUrl", "websiteUrl",
      "isPublic", "createdAt", "updatedAt"
    ) VALUES
      (
        '${personalId}', '${ownerRowId}', 'PERSONAL', 'perso-${suffix}',
        'Alex PréLot2', 'Bio perso', NULL, NULL, false, NOW(), NOW()
      ),
      (
        '${orgId}', '${ownerRowId}', 'ORGANIZATION', '${orgSlug}',
        'Studio PréLot2', 'Bio orga', '${sqlEscape(logoSnap)}',
        'https://studio-pre.example/', true, NOW(), NOW()
      )
  `);

  await prisma.$executeRawUnsafe(`
    INSERT INTO "Event" (
      id, "userId", title, slug, status, visibility, "organizerProfileId",
      "logoUrl", "aboutOrganizerName", "aboutBio", "landingEnabled",
      "createdAt", "updatedAt"
    ) VALUES (
      '${eventId}', '${ownerRowId}', 'Event PréLot2', '${eventSlug}',
      'DRAFT', 'PRIVATE', '${orgId}',
      NULL, NULL, NULL, true,
      NOW(), NOW()
    )
  `);

  await prisma.$executeRawUnsafe(`
    INSERT INTO "OrganizerFollow" (id, "userId", "organizerProfileId", "createdAt")
    VALUES ('${followId}', '${followerRowId}', '${orgId}', NOW())
  `);

  owner = { id: ownerRowId, email: ownerEmail };
  other = { id: otherRowId, email: otherEmail };
  followerId = followerRowId;

  return { logoSnap, orgSlug };
}

/** @type {boolean} */
let lot2AlreadyApplied = false;

await test("pré-Lot 2 : seed PERSONAL + ORGANIZATION + event + follow", async () => {
  const mig = await prisma.$queryRawUnsafe(`
    SELECT 1 AS ok FROM _prisma_migrations
    WHERE migration_name = '20261214200000_organizer_profiles_lot2'
    LIMIT 1
  `);
  lot2AlreadyApplied = Array.isArray(mig) && mig.length > 0;
  const cols = await prisma.$queryRawUnsafe(`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'OrganizerProfile'
      AND column_name IN ('organizationCategory','publicEmail','socialLinks')
  `);
  if (!lot2AlreadyApplied) {
    assert.equal(
      Array.isArray(cols) ? cols.length : 0,
      0,
      "DB doit être pré-Lot 2 (sans colonnes Lot 2) avant le premier migrate",
    );
  }
  await seedPreLot2();
  const counts = await prisma.$queryRawUnsafe(`
    SELECT
      (SELECT COUNT(*)::int FROM "OrganizerProfile" WHERE id IN ('${personalId}','${orgId}')) AS profiles,
      (SELECT COUNT(*)::int FROM "Event" WHERE id = '${eventId}') AS events,
      (SELECT COUNT(*)::int FROM "OrganizerFollow" WHERE "organizerProfileId" = '${orgId}') AS follows
  `);
  assert.equal(Number(counts[0].profiles), 2);
  assert.equal(Number(counts[0].events), 1);
  assert.equal(Number(counts[0].follows), 1);
});

await test("index partiel PERSONAL : doublons historiques → échec clair (rollback)", async () => {
  const dupId = `op_dup_${suffix}`;
  // Transaction isolée : retire temporairement l’index (si déjà migré),
  // crée un doublon, exécute le garde-fou migration, puis ROLLBACK.
  await prisma.$executeRawUnsafe(`BEGIN`);
  try {
    await prisma.$executeRawUnsafe(
      `DROP INDEX IF EXISTS "OrganizerProfile_ownerUserId_personal_unique"`,
    );
    await prisma.$executeRawUnsafe(`
      INSERT INTO "OrganizerProfile" (
        id, "ownerUserId", type, slug, "displayName", "isPublic", "createdAt", "updatedAt"
      ) VALUES (
        '${dupId}', '${owner.id}', 'PERSONAL', 'perso-dup-${suffix}',
        'Doublon PERSONAL', false, NOW(), NOW()
      )
    `);
    let failedAsExpected = false;
    let message = "";
    try {
      await prisma.$executeRawUnsafe(`
        DO $$
        DECLARE
          dup_owners int;
        BEGIN
          SELECT COUNT(*)::int INTO dup_owners
          FROM (
            SELECT "ownerUserId" FROM "OrganizerProfile"
            WHERE type = 'PERSONAL'
            GROUP BY "ownerUserId"
            HAVING COUNT(*) > 1
          ) d;
          IF dup_owners > 0 THEN
            RAISE EXCEPTION
              'Lot 2 OrganizerProfile: % compte(s) ont plusieurs profils PERSONAL — résoudre les doublons avant l’index unique partiel OrganizerProfile_ownerUserId_personal_unique',
              dup_owners;
          END IF;
          CREATE UNIQUE INDEX IF NOT EXISTS "OrganizerProfile_ownerUserId_personal_unique"
            ON "OrganizerProfile"("ownerUserId")
            WHERE "type" = 'PERSONAL';
        END $$;
      `);
    } catch (e) {
      failedAsExpected = true;
      message = String(e?.message || e);
    }
    assert.equal(failedAsExpected, true);
    assert.match(message, /plusieurs profils PERSONAL|Lot 2 OrganizerProfile/i);
  } finally {
    await prisma.$executeRawUnsafe(`ROLLBACK`);
  }
  const left = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS n FROM "OrganizerProfile" WHERE id = '${dupId}'`,
  );
  assert.equal(Number(left[0].n), 0);
  const idx = await prisma.$queryRawUnsafe(`
    SELECT indexname FROM pg_indexes
    WHERE indexname = 'OrganizerProfile_ownerUserId_personal_unique'
  `);
  // Index restauré par ROLLBACK s’il existait avant ; sinon sera recréé au migrate.
  if (lot2AlreadyApplied) {
    assert.equal(idx.length, 1);
  }
});

await test("migration SQL Lot 2 : garde-fou doublons PERSONAL présent", async () => {
  const sql = fs.readFileSync(
    path.join(
      root,
      "prisma/migrations/20261214200000_organizer_profiles_lot2/migration.sql",
    ),
    "utf8",
  );
  assert.match(sql, /plusieurs profils PERSONAL/);
  assert.match(sql, /OrganizerProfile_ownerUserId_personal_unique/);
  assert.match(sql, /dup_owners/);
});

await test("prisma migrate deploy Lot 2 sur données pré-Lot 2", async () => {
  if (!lot2AlreadyApplied) {
    const prismaBin = path.join(root, "node_modules/.bin/prisma");
    execFileSync(prismaBin, ["migrate", "deploy"], {
      cwd: root,
      env: {
        ...process.env,
        DATABASE_URL: process.env.DATABASE_URL,
        DIRECT_URL: process.env.DIRECT_URL || process.env.DATABASE_URL,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
  } else {
    console.log("  (migration Lot 2 déjà appliquée — skip deploy, vérifie schéma)");
  }
  const mig = await prisma.$queryRawUnsafe(`
    SELECT migration_name FROM _prisma_migrations
    WHERE migration_name = '20261214200000_organizer_profiles_lot2'
  `);
  assert.equal(mig.length, 1);

  const cols = await prisma.$queryRawUnsafe(`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'OrganizerProfile'
      AND column_name IN (
        'organizationCategory','publicEmail','publicPhone','city','countryCode','socialLinks'
      )
    ORDER BY column_name
  `);
  assert.equal(cols.length, 6);

  const idx = await prisma.$queryRawUnsafe(`
    SELECT indexname FROM pg_indexes
    WHERE indexname = 'OrganizerProfile_ownerUserId_personal_unique'
  `);
  assert.equal(idx.length, 1);

  // Données historiques conservées
  const preserved = await prisma.$queryRawUnsafe(`
    SELECT
      p.id,
      p.type::text AS type,
      p."displayName",
      e."organizerProfileId" AS event_org,
      (SELECT COUNT(*)::int FROM "OrganizerFollow" f WHERE f."organizerProfileId" = p.id) AS follows
    FROM "OrganizerProfile" p
    LEFT JOIN "Event" e ON e.id = '${eventId}'
    WHERE p.id IN ('${personalId}', '${orgId}')
    ORDER BY p.type
  `);
  assert.equal(preserved.length, 2);
  const byType = Object.fromEntries(preserved.map((r) => [r.type, r]));
  assert.equal(byType.ORGANIZATION.event_org, orgId);
  assert.equal(Number(byType.ORGANIZATION.follows), 1);
  assert.equal(byType.PERSONAL.displayName, "Alex PréLot2");
});

await test("flux réel préremplissage + champs mini-site consommés", async () => {
  // Création : admin/page.js envoie organizerProfileId sur POST /polls → snapshot serveur
  // Édition : discover-meta / EventStructuredInfoPanel / EventOrganizerSelect → pas de snapshot
  const createPage = fs.readFileSync(
    path.join(root, "../frontend/app/admin/page.js"),
    "utf8",
  );
  assert.match(createPage, /organizerProfileId:\s*createOrganizerProfileId/);

  const metaLib = fs.readFileSync(
    path.join(root, "../frontend/lib/eventDiscoverMeta.js"),
    "utf8",
  );
  assert.doesNotMatch(metaLib, /applyOrganizerAboutSnapshot:\s*true/);

  const serverSrc = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(serverSrc, /resolveOrganizerSnapshotForEventCreate/);
  assert.doesNotMatch(serverSrc, /applyOrganizerAboutSnapshot/);

  const profile = {
    displayName: "Studio PréLot2",
    bio: "Bio orga",
    websiteUrl: "https://studio-pre.example/",
    publicEmail: "hello@studio-pre.example",
    publicPhone: "+33600000001",
    imageUrl: "https://cdn.example/logo-snap.png",
    socialLinks: [{ network: "instagram", url: "https://instagram.com/studio" }],
  };
  const snap = buildEventAboutSnapshotFromProfile(
    profile,
    {
      aboutOrganizerName: null,
      aboutBio: null,
      aboutWebsite: null,
      aboutEmail: null,
      aboutPhone: null,
      aboutSocialLinks: null,
      logoUrl: null,
      miniSiteTabAbout: false,
    },
    { onlyEmpty: true },
  );
  const consumed = buildMinisiteAbout(
    {
      aboutOrganizerName: snap.aboutOrganizerName,
      aboutBio: snap.aboutBio,
      aboutWebsite: snap.aboutWebsite,
      aboutEmail: snap.aboutEmail,
      aboutPhone: snap.aboutPhone,
      aboutSocialLinks: snap.aboutSocialLinks,
      logoUrl: snap.logoUrl,
    },
    [],
    { slug: "x", resolveLogoUrl: (u) => u || null },
  );
  assert.equal(consumed.organizer.name, "Studio PréLot2");
  assert.equal(consumed.organizer.bio, "Bio orga");
  assert.ok(consumed.organizer.website);
  assert.equal(consumed.organizer.email, "hello@studio-pre.example");
  assert.equal(consumed.organizer.phone, "+33600000001");
  assert.equal(consumed.organizer.logoUrl, "https://cdn.example/logo-snap.png");
  assert.equal(consumed.organizer.socialLinks.length, 1);
  assert.equal(consumed.partners.length, 0);
});

await test("démarrer API Express locale", async () => {
  child = spawn(process.execPath, [path.join(root, "server.js")], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(PORT),
      DATABASE_URL: process.env.DATABASE_URL,
      DIRECT_URL: process.env.DIRECT_URL || process.env.DATABASE_URL,
      JWT_SECRET: process.env.JWT_SECRET,
      CLIENT_URL: process.env.CLIENT_URL,
      MAIL_ALLOW_LOG: "1",
      NODE_ENV: "test",
      ENABLE_TIMERS: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let bootLog = "";
  child.stdout.on("data", (d) => {
    bootLog += String(d);
  });
  child.stderr.on("data", (d) => {
    bootLog += String(d);
  });
  try {
    await waitReady();
  } catch (e) {
    console.error(bootLog.slice(-2500));
    throw e;
  }
});

async function login(email) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({ email, password: "Password1!" }),
  });
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 200, JSON.stringify(body));
  const setCookie = res.headers.getSetCookie?.() || [];
  const cookie =
    cookieFromSetCookie(setCookie) ||
    cookieFromSetCookie(res.headers.get("set-cookie"));
  assert.ok(cookie, "cookie session manquant");
  return { cookie, token: body.token, body };
}

/** @type {string | null} */
let createdEventId = null;

await test("enrichir profil + snapshot à la création POST /polls (pas discover-meta)", async () => {
  const { cookie } = await login(owner.email);
  const patchProfile = await fetch(`${BASE}/me/profiles/${orgId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: cookie,
    },
    body: JSON.stringify({
      organizationCategory: "ASSOCIATION",
      publicEmail: `contact-${suffix}@studio-pre.example`,
      publicPhone: "+33611223344",
      city: "Nantes",
      countryCode: "FR",
      socialLinks: [
        { network: "linkedin", url: "https://linkedin.com/company/studio-pre" },
      ],
      isPublic: true,
    }),
  });
  const profBody = await patchProfile.json().catch(() => ({}));
  assert.equal(patchProfile.status, 200, JSON.stringify(profBody));
  assert.equal(profBody.profile?.organizationCategory, "ASSOCIATION");

  // Ancien événement : champs about vides + association profil via discover-meta
  // → aucun préremplissage rétroactif (même champs vides).
  const linkOnly = await fetch(`${BASE}/events/${eventId}/discover-meta`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: cookie,
    },
    body: JSON.stringify({
      organizerProfileId: orgId,
      applyOrganizerAboutSnapshot: true, // flag client malveillant / legacy ignoré
    }),
  });
  assert.equal(linkOnly.status, 200, await linkOnly.text());
  const oldEv = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      organizerProfileId: true,
      aboutOrganizerName: true,
      aboutBio: true,
      aboutEmail: true,
      logoUrl: true,
      miniSiteTabAbout: true,
    },
  });
  assert.equal(oldEv.organizerProfileId, orgId);
  assert.equal(oldEv.aboutOrganizerName, null);
  assert.equal(oldEv.aboutBio, null);
  assert.equal(oldEv.aboutEmail, null);
  assert.equal(oldEv.logoUrl, null);
  assert.equal(oldEv.miniSiteTabAbout, false);

  // Vraie création : POST /polls + organizerProfileId → snapshot serveur
  const createRes = await fetch(`${BASE}/polls`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: cookie,
    },
    body: JSON.stringify({
      title: `Event Lot2 create ${suffix}`,
      organizerProfileId: orgId,
      polls: [
        {
          question: "Question snapshot Lot2 ?",
          type: "SINGLE_CHOICE",
          options: ["Oui", "Non"],
        },
      ],
    }),
  });
  const createBody = await createRes.json().catch(() => ({}));
  assert.equal(createRes.status, 201, JSON.stringify(createBody));
  createdEventId = createBody.eventId;
  assert.ok(createdEventId);

  const ev = await prisma.event.findUnique({
    where: { id: createdEventId },
    select: {
      organizerProfileId: true,
      aboutOrganizerName: true,
      aboutBio: true,
      aboutWebsite: true,
      aboutEmail: true,
      aboutPhone: true,
      aboutSocialLinks: true,
      logoUrl: true,
      miniSiteTabAbout: true,
    },
  });
  assert.equal(ev.organizerProfileId, orgId);
  assert.equal(ev.aboutOrganizerName, "Studio PréLot2");
  assert.equal(ev.aboutBio, "Bio orga");
  assert.ok(ev.aboutWebsite);
  assert.equal(ev.aboutEmail, `contact-${suffix}@studio-pre.example`);
  assert.equal(ev.aboutPhone, "+33611223344");
  assert.ok(ev.logoUrl && ev.logoUrl.includes("lot2-pre-"));
  assert.equal(ev.miniSiteTabAbout, true);
  assert.ok(Array.isArray(ev.aboutSocialLinks) && ev.aboutSocialLinks.length >= 1);

  // Parcours sans profil : création sans organizerProfileId → pas de snapshot
  const bareRes = await fetch(`${BASE}/polls`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: cookie,
    },
    body: JSON.stringify({
      title: `Event Lot2 bare ${suffix}`,
      polls: [
        {
          question: "Sans profil ?",
          type: "SINGLE_CHOICE",
          options: ["A", "B"],
        },
      ],
    }),
  });
  const bareBody = await bareRes.json().catch(() => ({}));
  assert.equal(bareRes.status, 201, JSON.stringify(bareBody));
  const bareEv = await prisma.event.findUnique({
    where: { id: bareBody.eventId },
    select: {
      organizerProfileId: true,
      aboutOrganizerName: true,
      logoUrl: true,
    },
  });
  assert.equal(bareEv.organizerProfileId, null);
  assert.equal(bareEv.aboutOrganizerName, null);
  assert.equal(bareEv.logoUrl, null);
});

await test("slug maîtrisé : alias + follow + page publique", async () => {
  const { cookie } = await login(owner.email);
  const current = await prisma.organizerProfile.findUnique({
    where: { id: orgId },
    select: { slug: true },
  });
  oldSlug = current.slug;
  const newSlug = `studio-post-${suffix}`;

  const patch = await fetch(`${BASE}/me/profiles/${orgId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: cookie,
    },
    body: JSON.stringify({ slug: newSlug }),
  });
  const body = await patch.json().catch(() => ({}));
  assert.equal(patch.status, 200, JSON.stringify(body));
  assert.equal(body.profile?.slug, newSlug);

  const alias = await prisma.organizerProfileSlugAlias.findUnique({
    where: { slug: oldSlug },
  });
  assert.ok(alias);
  assert.equal(alias.profileId, orgId);

  const viaAlias = await fetch(`${BASE}/organizers/${encodeURIComponent(oldSlug)}`);
  const aliasBody = await viaAlias.json().catch(() => ({}));
  assert.equal(viaAlias.status, 200, JSON.stringify(aliasBody));
  assert.equal(aliasBody.profile?.canonicalSlug, newSlug);
  assert.equal(aliasBody.profile?.resolvedViaAlias, oldSlug);
  assert.equal(aliasBody.profile?.publicEmail, `contact-${suffix}@studio-pre.example`);
  assert.equal(aliasBody.profile?.ownerUserId, undefined);

  const followStill = await prisma.organizerFollow.count({
    where: { userId: followerId, organizerProfileId: orgId },
  });
  assert.equal(followStill, 1);
});

await test("confidentialité : profil privé → 404 public ; ownership", async () => {
  const { cookie: ownerCookie } = await login(owner.email);
  const hide = await fetch(`${BASE}/me/profiles/${orgId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: ownerCookie,
    },
    body: JSON.stringify({ isPublic: false }),
  });
  assert.equal(hide.status, 200);

  const pub = await fetch(
    `${BASE}/organizers/${encodeURIComponent(`studio-post-${suffix}`)}`,
  );
  assert.equal(pub.status, 404);

  const { cookie: otherCookie } = await login(other.email);
  const steal = await fetch(`${BASE}/me/profiles/${orgId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: otherCookie,
    },
    body: JSON.stringify({ displayName: "Hack" }),
  });
  assert.equal(steal.status, 404);

  const stealEvent = await fetch(`${BASE}/events/${eventId}/discover-meta`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: otherCookie,
    },
    body: JSON.stringify({ organizerProfileId: orgId }),
  });
  assert.ok([403, 404].includes(stealEvent.status));

  // Remettre public pour la suite
  await fetch(`${BASE}/me/profiles/${orgId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: ownerCookie,
    },
    body: JSON.stringify({ isPublic: true }),
  });
});

await test("image profil : delete ne casse pas le snapshot event (pas de destroy médias)", async () => {
  assert.ok(createdEventId, "événement créé avec snapshot requis");
  const before = await prisma.event.findUnique({
    where: { id: createdEventId },
    select: { logoUrl: true, aboutOrganizerName: true, aboutEmail: true },
  });
  assert.ok(before.logoUrl);

  const { cookie } = await login(owner.email);
  // Remplace puis supprime l’image profil (URL distincte du snapshot)
  await prisma.organizerProfile.update({
    where: { id: orgId },
    data: { imageUrl: `https://cdn.example/lot2-replaced-${suffix}.png` },
  });
  const del = await fetch(`${BASE}/me/profiles/${orgId}/image`, {
    method: "DELETE",
    headers: {
      Origin: process.env.CLIENT_URL,
      Cookie: cookie,
    },
  });
  const delBody = await del.json().catch(() => ({}));
  assert.equal(del.status, 200, JSON.stringify(delBody));
  assert.equal(delBody.profile?.imageUrl, null);

  const after = await prisma.event.findUnique({
    where: { id: createdEventId },
    select: { logoUrl: true, aboutOrganizerName: true, aboutEmail: true },
  });
  assert.equal(after.logoUrl, before.logoUrl);
  assert.equal(after.aboutOrganizerName, before.aboutOrganizerName);
  assert.equal(after.aboutEmail, before.aboutEmail);

  // Contrôle code : DELETE image profil ne destroy pas Cloudinary
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  const marker = 'app.delete("/me/profiles/:profileId/image"';
  const idx = server.indexOf(marker);
  assert.ok(idx >= 0, "route DELETE image profil absente");
  const block = server.slice(idx, idx + 900);
  assert.doesNotMatch(block, /destroyCloudinary/);
});

await test("unicité PERSONAL concurrente (2e create → 409)", async () => {
  const { cookie } = await login(owner.email);
  const res = await fetch(`${BASE}/me/profiles`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      Cookie: cookie,
    },
    body: JSON.stringify({
      type: "personal",
      displayName: "Second Perso",
      isPublic: false,
    }),
  });
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 409, JSON.stringify(body));
  assert.equal(body.code, "PERSONAL_PROFILE_EXISTS");
});

await test("suppression profil : SetNull event + snapshot conservé ; follows retirés", async () => {
  assert.ok(createdEventId, "événement créé avec snapshot requis");
  const before = await prisma.event.findUnique({
    where: { id: createdEventId },
    select: {
      organizerProfileId: true,
      aboutOrganizerName: true,
      aboutBio: true,
      aboutEmail: true,
      logoUrl: true,
      aboutSocialLinks: true,
    },
  });
  assert.equal(before.organizerProfileId, orgId);
  assert.ok(before.aboutOrganizerName);
  assert.ok(before.logoUrl);

  const { cookie } = await login(owner.email);
  const del = await fetch(`${BASE}/me/profiles/${orgId}`, {
    method: "DELETE",
    headers: {
      Origin: process.env.CLIENT_URL,
      Cookie: cookie,
    },
  });
  const delBody = await del.json().catch(() => ({}));
  assert.equal(del.status, 200, JSON.stringify(delBody));

  const after = await prisma.event.findUnique({
    where: { id: createdEventId },
    select: {
      organizerProfileId: true,
      aboutOrganizerName: true,
      aboutBio: true,
      aboutEmail: true,
      logoUrl: true,
      aboutSocialLinks: true,
    },
  });
  assert.equal(after.organizerProfileId, null);
  assert.equal(after.aboutOrganizerName, before.aboutOrganizerName);
  assert.equal(after.aboutBio, before.aboutBio);
  assert.equal(after.aboutEmail, before.aboutEmail);
  assert.equal(after.logoUrl, before.logoUrl);
  assert.deepEqual(after.aboutSocialLinks, before.aboutSocialLinks);

  // Ancien événement (champs vides) : lien SetNull, about restent null
  const oldAfter = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      organizerProfileId: true,
      aboutOrganizerName: true,
      logoUrl: true,
    },
  });
  assert.equal(oldAfter.organizerProfileId, null);
  assert.equal(oldAfter.aboutOrganizerName, null);
  assert.equal(oldAfter.logoUrl, null);

  const follows = await prisma.organizerFollow.count({
    where: { organizerProfileId: orgId },
  });
  assert.equal(follows, 0);

  const aliases = await prisma.organizerProfileSlugAlias.count({
    where: { profileId: orgId },
  });
  assert.equal(aliases, 0);
});

// Cleanup spawned API + seeded rows (best-effort)
async function cleanup() {
  if (child && !child.killed) {
    child.kill("SIGTERM");
  }
  try {
    if (owner?.id) {
      await prisma.event.deleteMany({ where: { userId: owner.id } });
    } else if (eventId) {
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.organizerFollow.deleteMany({
      where: { userId: { in: [followerId, owner?.id, other?.id].filter(Boolean) } },
    });
    await prisma.organizerProfileSlugAlias.deleteMany({
      where: { profileId: { in: [personalId, orgId].filter(Boolean) } },
    });
    await prisma.organizerProfile.deleteMany({
      where: { id: { in: [personalId, orgId].filter(Boolean) } },
    });
    if (owner?.id || other?.id || followerId) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: [owner?.id, other?.id, followerId].filter(Boolean),
          },
        },
      });
    }
  } catch (e) {
    console.warn("cleanup warning:", e?.message || e);
  }
  await prisma.$disconnect();
}

await cleanup();

if (failed > 0) {
  console.error(`\n${failed} test(s) Lot 2 DB en échec`);
  process.exit(1);
}
console.log("\nTous les tests organizer-profiles Lot 2 DB OK");
console.log(
  "Portée : migrate pré-Lot2 + index doublons + HTTP snapshot/slug/privé/ownership/delete/image (Postgres jetable).",
);
console.log(
  "Préremplissage : POST /polls (création) uniquement ; discover-meta / édition ne remplissent jamais (même vides).",
);
console.log(
  "Mini-site consomme : aboutOrganizerName/bio/website/email/phone/socialLinks + event.logoUrl (pas partenaires).",
);
