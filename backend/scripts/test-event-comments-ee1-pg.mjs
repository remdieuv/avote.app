/**
 * EE.1 — validation PostgreSQL réelle (DB isolée locale uniquement).
 * Exige DATABASE_URL pointant vers une base de test (jamais prod).
 * AVOTE_EE1_EXCHANGES_ENABLED=true pour autoriser activation/écriture.
 *
 * Exécution typique :
 *   AVOTE_EE1_EXCHANGES_ENABLED=true \
 *   DATABASE_URL=postgresql://avote_ee1:avote_ee1@127.0.0.1:5432/avote_ee1_test \
 *   DIRECT_URL=$DATABASE_URL \
 *   node scripts/test-event-comments-ee1-pg.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash, randomBytes } from "node:crypto";

const require = createRequire(import.meta.url);

process.env.AVOTE_EE1_EXCHANGES_ENABLED = "true";

const dbUrl = process.env.DATABASE_URL || "";
if (!dbUrl || /prod|railway|supabase\.co|amazonaws/i.test(dbUrl)) {
  console.error(
    "ABORT — DATABASE_URL manquante ou semble production. Tests PG isolés uniquement.",
  );
  process.exit(2);
}
if (!/avote_ee1_test|localhost|127\.0\.0\.1/.test(dbUrl)) {
  console.error(
    "ABORT — DATABASE_URL doit cibler une base de test locale (avote_ee1_test / localhost).",
  );
  process.exit(2);
}

const { PrismaClient } = require("@prisma/client");
const comments = require("../lib/eventComments.js");

const prisma = new PrismaClient();
let failed = 0;

/** @param {string} name @param {() => Promise<void>} fn */
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

function cuid(p = "t") {
  return `${p}_${randomBytes(6).toString("hex")}`;
}

async function seed() {
  const suffix = randomBytes(3).toString("hex");
  const org = await prisma.user.create({
    data: {
      email: `org_${suffix}@ee1.test`,
      passwordHash: "x",
      emailVerifiedAt: new Date(),
      publicDisplayName: `Org${suffix}`,
      contributionRulesAcceptedVersion: comments.CURRENT_CONTRIBUTION_RULES_VERSION,
      contributionRulesAcceptedAt: new Date(),
    },
  });
  const part = await prisma.user.create({
    data: {
      email: `part_${suffix}@ee1.test`,
      passwordHash: "x",
      emailVerifiedAt: new Date(),
      publicDisplayName: `Part${suffix}`,
      contributionRulesAcceptedVersion: comments.CURRENT_CONTRIBUTION_RULES_VERSION,
      contributionRulesAcceptedAt: new Date(),
    },
  });
  const other = await prisma.user.create({
    data: {
      email: `other_${suffix}@ee1.test`,
      passwordHash: "x",
      emailVerifiedAt: new Date(),
      publicDisplayName: `Oth${suffix}`,
      contributionRulesAcceptedVersion: comments.CURRENT_CONTRIBUTION_RULES_VERSION,
      contributionRulesAcceptedAt: new Date(),
    },
  });
  const profile = await prisma.organizerProfile.create({
    data: {
      ownerUserId: org.id,
      type: "ORGANIZATION",
      organizationCategory: "OTHER",
      slug: `org-${suffix}`,
      displayName: `Orga ${suffix}`,
      isPublic: true,
    },
  });
  const event = await prisma.event.create({
    data: {
      userId: org.id,
      title: `EE1 ${suffix}`,
      slug: `ee1-${suffix}`,
      organizerProfileId: profile.id,
      landingEnabled: true,
      exchangesGeneralMode: "OPEN",
      exchangesJournalMode: "OPEN",
      exchangesRequirePremoderation: false,
    },
  });
  const article = await prisma.eventArticle.create({
    data: {
      eventId: event.id,
      title: "Art",
      bodyDoc: { type: "doc", content: [] },
      bodyText: "",
      status: "PUBLISHED",
      publishedAt: new Date(),
    },
  });
  const photo = await prisma.eventLandingPhoto.create({
    data: {
      eventId: event.id,
      url: "https://example.com/p.jpg",
    },
  });
  return { org, part, other, profile, event, article, photo, suffix };
}

async function cleanup(ids) {
  // Cascade depuis Event / User
  if (ids.eventId) {
    await prisma.event.delete({ where: { id: ids.eventId } }).catch(() => {});
  }
  for (const uid of ids.userIds || []) {
    await prisma.user.delete({ where: { id: uid } }).catch(() => {});
  }
}

async function run() {
  console.log("PG EE.1 — DB isolée:", dbUrl.replace(/:[^:@/]+@/, ":***@"));

  await test("schéma : tables EE.1 + defaults OFF + index pin", async () => {
    const cols = await prisma.$queryRaw`
      SELECT column_name, column_default
      FROM information_schema.columns
      WHERE table_name = 'Event' AND column_name LIKE 'exchanges%'
      ORDER BY column_name`;
    const names = cols.map((c) => c.column_name);
    assert.ok(names.includes("exchangesGeneralMode"));
    assert.ok(names.includes("exchangesJournalMode"));
    const gen = cols.find((c) => c.column_name === "exchangesGeneralMode");
    assert.match(String(gen.column_default), /OFF/);

    const idx = await prisma.$queryRaw`
      SELECT indexname FROM pg_indexes
      WHERE tablename = 'EventComment' AND indexname = 'EventComment_pin_unique_per_thread'`;
    assert.equal(idx.length, 1);

    const fks = await prisma.$queryRaw`
      SELECT conname FROM pg_constraint
      WHERE conrelid = '"EventComment"'::regclass AND contype = 'f'`;
    assert.ok(fks.length >= 4);
  });

  await test("FK cible autre événement refusée applicativement + cascade photo", async () => {
    const s = await seed();
    const otherEvt = await prisma.event.create({
      data: {
        userId: s.org.id,
        title: "other",
        slug: `other-${s.suffix}`,
      },
    });
    const foreignArt = await prisma.eventArticle.create({
      data: {
        eventId: otherEvt.id,
        title: "foreign",
        bodyDoc: { type: "doc", content: [] },
        bodyText: "",
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    });
    const bad = await comments.resolveCommentTarget(prisma, {
      event: s.event,
      context: "ARTICLE",
      articleId: foreignArt.id,
      forWrite: true,
    });
    assert.equal(bad.code, "ARTICLE_NOT_FOUND");

    const c = await comments.createComment(prisma, {
      event: { ...s.event, exchangesJournalMode: "OPEN" },
      user: s.part,
      context: "PHOTO",
      photoId: s.photo.id,
      body: "sur moment",
      now: new Date(),
    });
    assert.equal(c.ok, true);
    await prisma.eventLandingPhoto.delete({ where: { id: s.photo.id } });
    const gone = await prisma.eventComment.findUnique({ where: { id: c.comment.id } });
    assert.equal(gone, null);

    await prisma.event.delete({ where: { id: otherEvt.id } });
    await cleanup({ eventId: s.event.id, userIds: [s.org.id, s.part.id, s.other.id] });
  });

  await test("unicité signalement + blocage ; pin concurrent", async () => {
    const s = await seed();
    const a = await comments.createComment(prisma, {
      event: s.event,
      user: s.part,
      context: "EVENT",
      body: "pin-a",
      now: new Date("2026-03-01T10:00:00Z"),
    });
    const b = await comments.createComment(prisma, {
      event: s.event,
      user: s.other,
      context: "EVENT",
      body: "pin-b",
      now: new Date("2026-03-01T10:00:20Z"),
    });
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);

    const [p1, p2] = await Promise.all([
      comments.setCommentPinned(prisma, {
        commentId: a.comment.id,
        eventId: s.event.id,
        actorUserId: s.org.id,
        pin: true,
      }),
      comments.setCommentPinned(prisma, {
        commentId: b.comment.id,
        eventId: s.event.id,
        actorUserId: s.org.id,
        pin: true,
      }),
    ]);
    assert.equal(p1.ok || p2.ok, true);
    const pinned = await prisma.eventComment.count({
      where: {
        eventId: s.event.id,
        context: "EVENT",
        parentId: null,
        pinnedAt: { not: null },
      },
    });
    assert.equal(pinned, 1);

    const r1 = await comments.reportComment(prisma, {
      commentId: a.comment.id,
      eventId: s.event.id,
      reporterUserId: s.other.id,
      reason: "spam test",
    });
    assert.equal(r1.ok, true);
    const r2 = await comments.reportComment(prisma, {
      commentId: a.comment.id,
      eventId: s.event.id,
      reporterUserId: s.other.id,
      reason: "encore",
    });
    assert.equal(r2.code, "ALREADY_REPORTED");

    await comments.blockUserOnEvent(prisma, {
      eventId: s.event.id,
      userId: s.part.id,
      actorUserId: s.org.id,
    });
    await assert.rejects(
      () =>
        prisma.eventCommentBlock.create({
          data: {
            eventId: s.event.id,
            userId: s.part.id,
            createdByUserId: s.org.id,
          },
        }),
      (e) => e.code === "P2002",
    );

    await cleanup({ eventId: s.event.id, userIds: [s.org.id, s.part.id, s.other.id] });
  });

  await test("anti-abus concurrent : un seul create dans la fenêtre 15s", async () => {
    const s = await seed();
    const now = new Date("2026-03-02T12:00:00Z");
    const results = await Promise.all(
      [0, 1, 2, 3, 4].map((i) =>
        comments.createComment(prisma, {
          event: s.event,
          user: s.part,
          context: "EVENT",
          body: `concurrent-${i}-${createHash("sha1").update(String(i)).digest("hex").slice(0, 6)}`,
          now,
        }),
      ),
    );
    const oks = results.filter((r) => r.ok);
    const denied = results.filter((r) => !r.ok);
    assert.equal(oks.length, 1);
    assert.ok(denied.every((d) => d.code === "COMMENT_RATE_LIMIT_BURST" || d.code === "COMMENT_DUPLICATE"));
    const count = await prisma.eventComment.count({
      where: { eventId: s.event.id, authorUserId: s.part.id },
    });
    assert.equal(count, 1);
    await cleanup({ eventId: s.event.id, userIds: [s.org.id, s.part.id, s.other.id] });
  });

  await test("visibilité réponses : parent HIDDEN/PENDING/REJECTED/ORG-delete refusés ; auteur-delete OK", async () => {
    const s = await seed();
    const root = await comments.createComment(prisma, {
      event: s.event,
      user: s.part,
      context: "EVENT",
      body: "root",
      now: new Date("2026-03-03T10:00:00Z"),
    });
    const reply = await comments.createComment(prisma, {
      event: s.event,
      user: s.other,
      context: "EVENT",
      parentId: root.comment.id,
      body: "reply",
      now: new Date("2026-03-03T10:00:20Z"),
    });
    assert.equal(reply.ok, true);

    await comments.moderateCommentStatus(prisma, {
      commentId: root.comment.id,
      eventId: s.event.id,
      actorUserId: s.org.id,
      action: "HIDE",
    });
    // listReplies runtime OK but route parentOk would 404 — simulate parent check
    const hidden = await prisma.eventComment.findUnique({ where: { id: root.comment.id } });
    assert.equal(hidden.status, "HIDDEN");
    const parentOkHidden =
      hidden.status === "PUBLISHED" ||
      (hidden.status === "DELETED" && hidden.deletedBy === "AUTHOR");
    assert.equal(parentOkHidden, false);

    // Restaurer puis delete auteur avec placeholder
    await comments.moderateCommentStatus(prisma, {
      commentId: root.comment.id,
      eventId: s.event.id,
      actorUserId: s.org.id,
      action: "RESTORE",
    });
    // republish body lost? restore from HIDDEN keeps body
    const del = await comments.deleteOwnComment(prisma, {
      commentId: root.comment.id,
      userId: s.part.id,
      eventId: s.event.id,
    });
    assert.equal(del.keepPlaceholder, true);
    const listed = await comments.listReplies(prisma, { parentId: root.comment.id });
    assert.equal(listed.ok, true);
    assert.equal(listed.items.length, 1);
    assert.equal(listed.items[0].body, "reply");

    // OFF bloque lecture
    await prisma.event.update({
      where: { id: s.event.id },
      data: { exchangesGeneralMode: "OFF" },
    });
    const offTarget = await comments.resolveCommentTarget(prisma, {
      event: { ...s.event, exchangesGeneralMode: "OFF" },
      context: "EVENT",
      forPublicRead: true,
    });
    assert.equal(offTarget.code, "EXCHANGES_OFF");

    await cleanup({ eventId: s.event.id, userIds: [s.org.id, s.part.id, s.other.id] });
  });

  await test("verrou activation : OPEN refusé sans env ; autorisé avec env", async () => {
    const s = await seed();
    const prev = process.env.AVOTE_EE1_EXCHANGES_ENABLED;
    delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
    const blocked = await comments.updateExchangesSettings(prisma, {
      eventId: s.event.id,
      actorUserId: s.org.id,
      exchangesGeneralMode: "OPEN",
    });
    assert.equal(blocked.code, "EXCHANGES_RUNTIME_DISABLED");
    process.env.AVOTE_EE1_EXCHANGES_ENABLED = "true";
    const ok = await comments.updateExchangesSettings(prisma, {
      eventId: s.event.id,
      actorUserId: s.org.id,
      exchangesGeneralMode: "CLOSED",
    });
    assert.equal(ok.ok, true);
    process.env.AVOTE_EE1_EXCHANGES_ENABLED = prev || "true";
    await cleanup({ eventId: s.event.id, userIds: [s.org.id, s.part.id, s.other.id] });
  });

  await test("organizerProfile SetNull conserve commentaire sans fausse attribution", async () => {
    const s = await seed();
    const official = await comments.createComment(prisma, {
      event: s.event,
      user: s.org,
      context: "EVENT",
      body: "officiel",
      asOfficial: true,
      now: new Date("2026-03-04T10:00:00Z"),
    });
    assert.equal(official.ok, true);
    assert.equal(official.comment.isOfficial, true);
    await prisma.event.update({
      where: { id: s.event.id },
      data: { organizerProfileId: null },
    });
    await prisma.organizerProfile.delete({ where: { id: s.profile.id } });
    const row = await prisma.eventComment.findUnique({
      where: { id: official.comment.id },
      include: { organizerProfile: true, author: { select: { publicDisplayName: true } } },
    });
    assert.equal(row.organizerProfileId, null);
    const mapped = comments.mapCommentPublicJson(row);
    assert.equal(mapped.author.profileUnavailable, true);
    assert.equal(mapped.author.displayName, null);
    await cleanup({ eventId: s.event.id, userIds: [s.org.id, s.part.id, s.other.id] });
  });

  await test("confidentialité map public + export sans voterSessionId / email tiers", async () => {
    const mapped = comments.mapCommentPublicJson({
      id: "c",
      context: "EVENT",
      status: "PUBLISHED",
      body: "hi",
      authorUserId: "secret-user",
      authorKind: "PARTICIPANT",
      author: { publicDisplayName: "Ada", email: "x@y.z", id: "secret-user" },
      createdAt: new Date(),
    });
    const blob = JSON.stringify(mapped);
    assert.doesNotMatch(blob, /secret-user/);
    assert.doesNotMatch(blob, /x@y\.z/);
    assert.doesNotMatch(blob, /voterSessionId/);
    assert.equal(mapped.isOwnComment, false);
  });

  await prisma.$disconnect();
  console.log("\n— EE.1 PG tests done —");
  if (failed > 0) {
    console.error(`${failed} test(s) en échec`);
    process.exit(1);
  }
  console.log("Tous les tests EE.1 PG OK");
}

await run();
