/**
 * EE.2 — capacités publiques échanges + flag Accueil + injection onglet.
 * Exécution : node backend/scripts/test-exchanges-ee2-minisite.mjs
 *
 * EE.6 — modes événementiels seuls (plus de verrou global).
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  mapMiniSiteExchangesPublic,
  withExchangesMiniSiteTab,
  getPublicCommentCounts,
  listAllPublicRootComments,
  resolveCommentTarget,
} = require("../lib/eventComments.js");
const { miniSiteApiFields } = require("../lib/miniSite.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");
const migration = readFileSync(
  join(root, "prisma/migrations/20261217180000_ee2_minisite_latest_exchanges/migration.sql"),
  "utf8",
);
const server = readFileSync(join(root, "server.js"), "utf8");

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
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

await test("schéma + migration additive miniSiteShowLatestExchanges", () => {
  assert.match(
    schema,
    /miniSiteShowLatestExchanges\s+Boolean\s+@default\(false\)/,
  );
  assert.match(
    migration,
    /ADD COLUMN IF NOT EXISTS "miniSiteShowLatestExchanges"/,
  );
  assert.doesNotMatch(migration, /DROP COLUMN|DELETE FROM/i);
});

await test("EE.6 — modes OFF : capacités sans onglet public", () => {
  const off = mapMiniSiteExchangesPublic({
    exchangesGeneralMode: "OFF",
    exchangesJournalMode: "OFF",
    miniSiteShowLatestExchanges: true,
  });
  assert.equal(off?.available, true);
  assert.equal(off?.general, null);
  assert.equal(off?.journal, null);
  assert.equal(off?.homeLatest, false);
});

await test("capacités effectives OPEN/CLOSED + homeLatest", () => {
  const open = mapMiniSiteExchangesPublic({
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "CLOSED",
    miniSiteShowLatestExchanges: true,
  });
  assert.deepEqual(open?.general, { status: "open" });
  assert.deepEqual(open?.journal, { status: "closed" });
  assert.equal(open?.homeLatest, true);

  const homeOff = mapMiniSiteExchangesPublic({
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "OPEN",
    miniSiteShowLatestExchanges: false,
  });
  assert.equal(homeOff?.homeLatest, false);
});

await test("onglet Échanges après Journal / avant À propos", () => {
  const base = miniSiteApiFields(
    {
      miniSiteTabResults: true,
      miniSiteTabJournal: true,
      miniSiteTabGallery: true,
      miniSiteTabAbout: true,
    },
    { allowOptionalTabs: false },
  );
  const withTab = withExchangesMiniSiteTab(base.tabs, {
    available: true,
    general: { status: "open" },
    journal: null,
    homeLatest: false,
  });
  const ids = withTab.map((t) => t.id);
  assert.ok(ids.includes("echanges"));
  const j = ids.indexOf("journal");
  const e = ids.indexOf("echanges");
  const a = ids.indexOf("a-propos");
  assert.ok(j >= 0 && e === j + 1);
  assert.ok(a < 0 || e < a);

  const noTab = withExchangesMiniSiteTab(base.tabs, null);
  assert.ok(!noTab.some((t) => t.id === "echanges"));

  const generalOff = withExchangesMiniSiteTab(base.tabs, {
    available: true,
    general: null,
    journal: { status: "open" },
    homeLatest: false,
  });
  assert.ok(generalOff.some((t) => t.id === "echanges"));
});

await test("EE.6.3 — fil ALL, compteurs publics et routes", () => {
  const lib = readFileSync(join(root, "lib/eventComments.js"), "utf8");
  const routes = readFileSync(join(root, "lib/eventCommentsRoutes.js"), "utf8");
  assert.match(lib, /listAllPublicRootComments/);
  assert.match(lib, /getPublicCommentCounts/);
  assert.match(lib, /status: "PUBLISHED"/);
  assert.match(routes, /comments\/counts/);
  assert.match(routes, /context === "ALL"/);
  assert.match(routes, /context === "ARTICLE" && !articleIdQuery/);
  assert.match(routes, /context === "PHOTO" && !photoIdQuery/);
  assert.match(routes, /forPublicRead: true/);
  assert.match(routes, /ARTICLE_REQUIRED|resolveCommentTarget/);
  assert.match(lib, /Pas de Socket\.IO/);
  assert.match(lib, /eventComment\.groupBy/);
  assert.doesNotMatch(
    lib.slice(
      lib.indexOf("async function getPublicCommentCounts"),
      lib.indexOf("function commentPublicInclude"),
    ),
    /eventComment\.findMany/,
  );
});

await test("EE.6.3 — compteurs publics excluent le non visible", async () => {
  const rows = [
        {
          id: "r1",
          context: "EVENT",
          articleId: null,
          photoId: null,
          parentId: null,
          status: "PUBLISHED",
          deletedBy: null,
          article: null,
          photo: null,
        },
        {
          id: "p1",
          context: "EVENT",
          articleId: null,
          photoId: null,
          parentId: null,
          status: "PENDING",
          deletedBy: null,
          article: null,
          photo: null,
        },
        {
          id: "a1",
          context: "ARTICLE",
          articleId: "art-public",
          photoId: null,
          parentId: null,
          status: "PUBLISHED",
          deletedBy: null,
          article: { status: "PUBLISHED", commentsClosed: false },
          photo: null,
        },
        {
          id: "a2",
          context: "ARTICLE",
          articleId: "art-draft",
          photoId: null,
          parentId: null,
          status: "PUBLISHED",
          deletedBy: null,
          article: { status: "DRAFT", commentsClosed: false },
          photo: null,
        },
        {
          id: "rep-ok",
          context: "ARTICLE",
          articleId: "art-public",
          photoId: null,
          parentId: "a1",
          status: "PUBLISHED",
          deletedBy: null,
          article: { status: "PUBLISHED", commentsClosed: false },
          photo: null,
        },
        {
          id: "rep-hidden-parent",
          context: "EVENT",
          articleId: null,
          photoId: null,
          parentId: "hidden-root",
          status: "PUBLISHED",
          deletedBy: null,
          article: null,
          photo: null,
        },
        {
          id: "hidden-root",
          context: "EVENT",
          articleId: null,
          photoId: null,
          parentId: null,
          status: "HIDDEN",
          deletedBy: null,
          article: null,
          photo: null,
        },
        {
          id: "del-root",
          context: "EVENT",
          articleId: null,
          photoId: null,
          parentId: null,
          status: "DELETED",
          deletedBy: "AUTHOR",
          article: null,
          photo: null,
        },
        {
          id: "del-reply",
          context: "EVENT",
          articleId: null,
          photoId: null,
          parentId: "del-root",
          status: "PUBLISHED",
          deletedBy: null,
          article: null,
          photo: null,
        },
  ];
  const byId = new Map(rows.map((row) => [row.id, row]));
  function matchesContext(row, where) {
    const clauses = Array.isArray(where.OR) ? where.OR : [];
    return clauses.some((clause) => {
      if (clause.context && row.context !== clause.context) return false;
      if (clause.context === "ARTICLE" && row.article?.status !== "PUBLISHED") {
        return false;
      }
      if (clause.context === "PHOTO" && !row.photoId) return false;
      return true;
    });
  }
  function parentVisible(parent) {
    if (!parent || parent.parentId) return false;
    if (parent.status === "PUBLISHED") return true;
    return (
      parent.status === "DELETED" &&
      parent.deletedBy === "AUTHOR" &&
      rows.some((row) => row.parentId === parent.id && row.status === "PUBLISHED")
    );
  }
  const prisma = {
    eventComment: {
      groupBy: async ({ where }) => {
        const matched = rows.filter((row) => {
          if (row.eventId && row.eventId !== where.eventId) return false;
          if (!matchesContext(row, where)) return false;
          if (where.parentId === null && row.parentId) return false;
          if (where.parentId?.not === null && !row.parentId) return false;
          if (where.status && row.status !== where.status) return false;
          if (where.parent) {
            const parent = byId.get(row.parentId);
            if (!parentVisible(parent)) return false;
          }
          return true;
        });
        /** @type {Map<string, any>} */
        const groups = new Map();
        for (const row of matched) {
          const key = `${row.context}|${row.articleId || ""}|${row.photoId || ""}`;
          const current = groups.get(key) || {
            context: row.context,
            articleId: row.articleId,
            photoId: row.photoId,
            _count: { _all: 0 },
          };
          current._count._all += 1;
          groups.set(key, current);
        }
        return [...groups.values()];
      },
    },
    eventArticle: {
      findMany: async () => [
        { id: "art-public", commentsClosed: false },
        { id: "art-closed-empty", commentsClosed: true },
      ],
    },
    eventLandingPhoto: {
      findMany: async () => [{ id: "moment-closed-empty", commentsClosed: true }],
    },
  };
  const counts = await getPublicCommentCounts(prisma, {
    event: {
      id: "evt",
      exchangesGeneralMode: "OPEN",
      exchangesJournalMode: "OPEN",
    },
  });
  assert.equal(counts.totalVisible, 4);
  assert.equal(counts.articles["art-public"].count, 2);
  assert.equal(counts.articles["art-draft"], undefined);
  assert.equal(counts.articles["art-closed-empty"].count, 0);
  assert.equal(counts.articles["art-closed-empty"].commentsClosed, true);
  assert.equal(counts.photos["moment-closed-empty"].count, 0);
  assert.equal(counts.photos["moment-closed-empty"].commentsClosed, true);

  const journalOff = await getPublicCommentCounts(prisma, {
    event: {
      id: "evt",
      exchangesGeneralMode: "CLOSED",
      exchangesJournalMode: "OFF",
    },
  });
  assert.equal(journalOff.totalVisible, 2);
  assert.equal(journalOff.anyOpen, false);
  assert.equal(journalOff.articles["art-public"], undefined);
});

await test("EE.6.3.1 — filtres agrégés sans identifiant, discussion individuelle inchangée", async () => {
  /** @type {any[]} */
  const seen = [];
  const prisma = {
    eventComment: {
      findMany: async ({ where }) => {
        seen.push(where);
        return [];
      },
    },
  };
  const event = {
    id: "evt",
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "OPEN",
  };
  const articles = await listAllPublicRootComments(prisma, {
    event,
    category: "ARTICLE",
    slug: "demo",
  });
  assert.equal(articles.ok, true);
  assert.equal(seen[0].OR.length, 1);
  assert.equal(seen[0].OR[0].context, "ARTICLE");
  assert.equal(seen[0].OR[0].article.status, "PUBLISHED");

  const moments = await listAllPublicRootComments(prisma, {
    event,
    category: "PHOTO",
    slug: "demo",
  });
  assert.equal(moments.ok, true);
  assert.equal(seen[1].OR.length, 1);
  assert.equal(seen[1].OR[0].context, "PHOTO");

  const missingArticle = await resolveCommentTarget(prisma, {
    event,
    context: "ARTICLE",
    articleId: null,
    forPublicRead: true,
  });
  assert.equal(missingArticle.ok, false);
  assert.equal(missingArticle.code, "ARTICLE_REQUIRED");
  assert.equal(missingArticle.error, "Article requis.");

  const missingPhoto = await resolveCommentTarget(prisma, {
    event,
    context: "PHOTO",
    photoId: null,
    forPublicRead: true,
  });
  assert.equal(missingPhoto.ok, false);
  assert.equal(missingPhoto.code, "PHOTO_REQUIRED");
  assert.equal(missingPhoto.error, "Moment requis.");
});

await test("landing branche mapMiniSiteExchangesPublic + withExchangesMiniSiteTab", () => {
  assert.match(server, /mapMiniSiteExchangesPublic/);
  assert.match(server, /withExchangesMiniSiteTab/);
  assert.doesNotMatch(
    server,
    /AVOTE_EE1_EXCHANGES_ENABLED.*landing|landing.*AVOTE_EE1_EXCHANGES_ENABLED/,
  );
});

await test("listRootComments expose variant latest (sans pin)", () => {
  const lib = readFileSync(
    join(root, "lib/eventComments.js"),
    "utf8",
  );
  assert.match(lib, /variant === "latest"/);
  assert.match(lib, /limitCap = variant === "latest" \? 3/);
  const routes = readFileSync(
    join(root, "lib/eventCommentsRoutes.js"),
    "utf8",
  );
  assert.match(routes, /targetCommentsClosed/);
  assert.match(routes, /variant === "latest"/);
});

await test("capacités : pas de nom de variable d’env dans le JSON public", () => {
  const caps = mapMiniSiteExchangesPublic({
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "OPEN",
    miniSiteShowLatestExchanges: false,
  });
  const json = JSON.stringify(caps);
  assert.doesNotMatch(json, /AVOTE_EE1_EXCHANGES_ENABLED/);
  assert.doesNotMatch(json, /runtime/i);
  assert.doesNotMatch(json, /verrou/i);
  const lib = readFileSync(join(root, "lib/eventComments.js"), "utf8");
  assert.doesNotMatch(lib, /AVOTE_EE1_EXCHANGES_ENABLED/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) EE.2 backend en échec`);
  process.exit(1);
}
console.log("\nTous les tests EE.2 mini-site backend OK");
