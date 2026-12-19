/**
 * V1B Lot 3 — liste des contributions du compte, permissions, identité, isolation.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  mapOwnContributionJson,
  listOwnContributions,
  mapCommentPublicJson,
} = require("../lib/eventComments.js");
const {
  mapPublicIdentityOwnerJson,
  updatePublicDisplayName,
} = require("../lib/publicIdentity.js");

const here = dirname(fileURLToPath(import.meta.url));
const routesSrc = readFileSync(
  join(here, "../lib/eventCommentsRoutes.js"),
  "utf8",
);
const commentsSrc = readFileSync(join(here, "../lib/eventComments.js"), "utf8");
const schemaSrc = readFileSync(join(here, "../prisma/schema.prisma"), "utf8");
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");

let failed = 0;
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
    console.error(`FAIL — ${name}`, e);
  }
  return Promise.resolve();
}

test("GET /me/contributions : auth, moteur EE.1, pas de second modèle", () => {
  assert.match(routesSrc, /app\.get\("\/me\/contributions", requireAuth/);
  assert.match(routesSrc, /listOwnContributions/);
  assert.match(commentsSrc, /authorUserId: userId/);
  assert.doesNotMatch(schemaSrc, /model ParticipantContribution/);
  assert.match(schemaSrc, /model EventComment/);
  const voteBlock = schemaSrc.slice(
    schemaSrc.indexOf("model Vote {"),
    schemaSrc.indexOf("model LeadCapture"),
  );
  assert.doesNotMatch(voteBlock, /userId/);
});

test("mapping contribution : permissions existantes, pas d’id privé", () => {
  const row = {
    id: "c1",
    eventId: "e1",
    context: "EVENT",
    articleId: null,
    photoId: null,
    parentId: null,
    body: "Bonjour",
    status: "PUBLISHED",
    authorUserId: "u1",
    authorKind: "PARTICIPANT",
    author: { publicDisplayName: "Camille" },
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    event: {
      id: "e1",
      title: "Forum",
      slug: "forum",
      exchangesGeneralMode: "OPEN",
      exchangesJournalMode: "OFF",
    },
  };
  const mapped = mapOwnContributionJson(row, {
    viewerUserId: "u1",
    publicationAccessible: true,
  });
  assert.equal(mapped.isOwnComment, true);
  assert.equal(mapped.canEdit, true);
  assert.equal(mapped.canDelete, true);
  assert.equal(mapped.event.title, "Forum");
  assert.equal(mapped.publicationPath, "/e/forum/echanges");
  assert.equal(mapped.kind, "COMMENT");
  assert.equal(mapped.authorUserId, undefined);
  assert.doesNotMatch(JSON.stringify(mapped), /u1/);

  const closed = mapOwnContributionJson(
    {
      ...row,
      event: { ...row.event, exchangesGeneralMode: "CLOSED" },
    },
    { viewerUserId: "u1", publicationAccessible: true },
  );
  assert.equal(closed.canEdit, false);
  assert.equal(closed.canDelete, true);

  const hidden = mapOwnContributionJson(
    { ...row, status: "HIDDEN" },
    { viewerUserId: "u1", publicationAccessible: false },
  );
  assert.equal(hidden.canEdit, false);
  assert.equal(hidden.canDelete, true);
  assert.equal(hidden.publicationPath, null);

  const stranger = mapCommentPublicJson(
    { ...row, status: "PENDING" },
    { viewerUserId: "other" },
  );
  assert.equal(stranger, null);
});

test("réponse : kind REPLY et contexte article", () => {
  const mapped = mapOwnContributionJson(
    {
      id: "r1",
      eventId: "e1",
      context: "ARTICLE",
      articleId: "a1",
      photoId: null,
      parentId: "c1",
      body: "Réponse",
      status: "PENDING",
      authorUserId: "u1",
      authorKind: "PARTICIPANT",
      author: { publicDisplayName: "Camille" },
      createdAt: new Date("2026-12-02T10:00:00.000Z"),
      article: { id: "a1", title: "Actu", status: "PUBLISHED" },
      event: {
        id: "e1",
        title: "Forum",
        slug: "forum",
        exchangesGeneralMode: "OPEN",
        exchangesJournalMode: "OPEN",
      },
    },
    { viewerUserId: "u1", publicationAccessible: true },
  );
  assert.equal(mapped.kind, "REPLY");
  assert.equal(mapped.contextTitle, "Actu");
  assert.match(mapped.publicationPath, /journal\/a1/);
});

await test("liste scopée au compte, total réel, accès publication", async () => {
  const prisma = {
    eventComment: {
      count: async ({ where }) => {
        assert.equal(where.authorUserId, "user-1");
        return 2;
      },
      findMany: async ({ where }) => {
        assert.equal(where.authorUserId, "user-1");
        return [
          {
            id: "c1",
            eventId: "e1",
            context: "PHOTO",
            articleId: null,
            photoId: "p1",
            parentId: null,
            body: "Moment",
            status: "PUBLISHED",
            authorUserId: "user-1",
            authorKind: "PARTICIPANT",
            author: { publicDisplayName: "Camille" },
            createdAt: new Date("2026-12-03T10:00:00.000Z"),
            photo: { id: "p1", caption: "Souvenir", url: "/x.jpg" },
            event: {
              id: "e1",
              title: "Fête",
              slug: "fete",
              landingEnabled: true,
              userId: "orga",
              inviteEnabled: false,
              exchangesGeneralMode: "OPEN",
              exchangesJournalMode: "OPEN",
            },
          },
          {
            id: "c2",
            eventId: "e2",
            context: "EVENT",
            parentId: "c0",
            body: "Privé",
            status: "PUBLISHED",
            authorUserId: "user-1",
            authorKind: "PARTICIPANT",
            author: { publicDisplayName: "Camille" },
            createdAt: new Date("2026-12-02T10:00:00.000Z"),
            event: {
              id: "e2",
              title: "Privé",
              slug: "prive",
              landingEnabled: true,
              userId: "orga",
              inviteEnabled: true,
              exchangesGeneralMode: "OPEN",
              exchangesJournalMode: "OPEN",
            },
          },
        ];
      },
    },
  };
  const listed = await listOwnContributions(prisma, {
    userId: "user-1",
    resolveLandingAccess: async (event) => ({
      allowed: event.id === "e1",
    }),
  });
  assert.equal(listed.ok, true);
  assert.equal(listed.total, 2);
  assert.equal(listed.contributions.length, 2);
  assert.equal(listed.contributions[0].publicationPath.includes("moment=p1"), true);
  assert.equal(listed.contributions[1].publicationPath, null);
  assert.equal(listed.events.length, 2);
});

test("identité publique : délai 30 jours, e-mail hors vue publique", () => {
  const recent = mapPublicIdentityOwnerJson({
    publicDisplayName: "Camille",
    publicDisplayNameUpdatedAt: new Date(),
  });
  assert.equal(recent.canChangePublicDisplayName, false);
  assert.ok(recent.nextPublicDisplayNameChangeAt);
  assert.equal(recent.email, undefined);
  assert.match(serverSrc, /app\.get\("\/me\/public-identity", requireAuth/);
  assert.match(serverSrc, /app\.patch\("\/me\/public-identity", requireAuth/);
  assert.equal(typeof updatePublicDisplayName, "function");
});

test("recours existants inchangés", () => {
  assert.match(routesSrc, /app\.get\("\/me\/moderation-appeals", requireAuth/);
  assert.match(routesSrc, /app\.get\("\/me\/moderation-decisions", requireAuth/);
});

if (failed) process.exit(1);
console.log("\nTous les tests V1B Lot 3 backend OK");
