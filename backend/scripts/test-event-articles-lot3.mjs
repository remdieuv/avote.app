/**
 * Lot 3 — diffusion publique articles dans le Journal.
 * Exécution : node backend/scripts/test-event-articles-lot3.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  ARTICLE_STATUS,
  PUBLIC_ARTICLE_LIST_SELECT,
  mapPublicArticleListItem,
  mapPublicArticleDetail,
  articleSharePath,
} = require("../lib/eventArticles.js");
const {
  buildMinisiteJournal,
  buildMinisiteJournalEntryDetail,
} = require("../lib/miniSiteJournal.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const server = readFileSync(join(root, "server.js"), "utf8");
const journalLib = readFileSync(join(root, "lib/miniSiteJournal.js"), "utf8");
const articlesLib = readFileSync(join(root, "lib/eventArticles.js"), "utf8");

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
function test(name, fn) {
  return Promise.resolve()
    .then(() => fn())
    .then(() => {
      console.log(`ok — ${name}`);
    })
    .catch((e) => {
      failed += 1;
      console.error(`FAIL — ${name}`);
      console.error(e);
    });
}

await test("select publique sans bodyDoc ; détail avec bodyDoc", () => {
  assert.equal(PUBLIC_ARTICLE_LIST_SELECT.bodyDoc, undefined);
  assert.match(articlesLib, /mapPublicArticleDetail/);
  // V1.1 : bodyDoc public filtré (exposable) ou strip total par défaut.
  assert.match(articlesLib, /filterArticleQuestionNodesByPollIds|stripArticleQuestionNodes/);
  assert.match(articlesLib, /exposablePollIds/);
});

await test("mapPublic : DRAFT / HIDDEN / sans publishedAt exclus", () => {
  assert.equal(
    mapPublicArticleListItem({
      id: "a",
      title: "X",
      status: ARTICLE_STATUS.DRAFT,
      bodyText: "secret",
      publishedAt: new Date(),
    }),
    null,
  );
  assert.equal(
    mapPublicArticleListItem({
      id: "a",
      title: "X",
      status: ARTICLE_STATUS.HIDDEN,
      bodyText: "secret",
      publishedAt: new Date(),
    }),
    null,
  );
  assert.equal(
    mapPublicArticleListItem({
      id: "a",
      title: "X",
      status: ARTICLE_STATUS.PUBLISHED,
      bodyText: "ok",
      publishedAt: null,
    }),
    null,
  );
  assert.equal(
    mapPublicArticleDetail({
      id: "a",
      title: "X",
      status: ARTICLE_STATUS.DRAFT,
      bodyText: "secret",
      bodyDoc: { type: "doc", content: [] },
      publishedAt: new Date(),
    }),
    null,
  );
});

await test("mapPublic PUBLISHED : excerpt + sharePath + pas de bodyDoc en liste", () => {
  const pubAt = new Date("2026-12-01T10:00:00.000Z");
  const item = mapPublicArticleListItem(
    {
      id: "art1",
      title: "  Titre  ",
      dek: null,
      bodyText: "Corps assez long pour excerpt automatique du journal public.",
      status: ARTICLE_STATUS.PUBLISHED,
      coverUrl: "protected://avote/events/e1/cover",
      coverCloudinaryPublicId: "avote/events/e1/cover",
      publishedAt: pubAt,
      createdAt: pubAt,
    },
    {
      slug: "mon-evt",
      resolveMediaUrl: (u, pid) =>
        u && pid ? `https://cdn.example/${pid}` : u,
    },
  );
  assert.ok(item);
  assert.equal(item.type, "article");
  assert.equal(item.title, "Titre");
  assert.ok(item.excerpt);
  assert.doesNotMatch(JSON.stringify(item), /bodyDoc/);
  assert.equal(item.sharePath, "/e/mon-evt/journal/art1");
  assert.equal(item.coverUrl, "https://cdn.example/avote/events/e1/cover");
  assert.equal(articleSharePath("mon-evt", "art1"), "/e/mon-evt/journal/art1");

  const detail = mapPublicArticleDetail(
    {
      id: "art1",
      title: "Titre",
      dek: "Chapô",
      bodyText: "Corps",
      bodyDoc: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Hello" }],
          },
        ],
      },
      status: ARTICLE_STATUS.PUBLISHED,
      publishedAt: pubAt,
      createdAt: pubAt,
    },
    { slug: "mon-evt" },
  );
  assert.ok(detail);
  assert.equal(detail.dek, "Chapô");
  assert.equal(detail.bodyDoc.type, "doc");
});

await test("Journal : chrono commune news + article (publishedAt)", async () => {
  const db = {
    eventLandingMessage: {
      findMany: async () => [
        {
          id: "m1",
          title: "News",
          body: "n",
          imageUrl: null,
          createdAt: new Date("2026-12-01T12:00:00Z"),
        },
      ],
    },
    eventArticle: {
      findMany: async ({ where }) => {
        assert.equal(where.status, ARTICLE_STATUS.PUBLISHED);
        assert.deepEqual(where.publishedAt, { not: null });
        return [
          {
            id: "a1",
            title: "Article récent",
            dek: "Chapô",
            bodyText: "Corps article",
            status: ARTICLE_STATUS.PUBLISHED,
            coverUrl: null,
            coverCloudinaryPublicId: null,
            publishedAt: new Date("2026-12-01T14:00:00Z"),
            createdAt: new Date("2026-11-01T10:00:00Z"),
          },
        ];
      },
    },
    eventLandingPhoto: { findMany: async () => [] },
    poll: { findMany: async () => [] },
  };
  const built = await buildMinisiteJournal(
    db,
    { id: "e", isLiveConsumed: true },
    { slug: "demo", limit: 3 },
  );
  assert.equal(built.items.length, 2);
  assert.equal(built.items[0].type, "article");
  assert.equal(built.items[0].article?.title, "Article récent");
  assert.equal(built.items[1].type, "news");
  assert.doesNotMatch(JSON.stringify(built.items[0]), /bodyDoc/);
});

await test("détail : article publié OK ; brouillon / masqué 404", async () => {
  const pubAt = new Date("2026-12-01T10:00:00Z");
  const published = {
    id: "a-pub",
    title: "Publié",
    dek: null,
    bodyText: "Texte",
    bodyDoc: { type: "doc", content: [{ type: "paragraph" }] },
    status: ARTICLE_STATUS.PUBLISHED,
    coverUrl: null,
    coverCloudinaryPublicId: null,
    publishedAt: pubAt,
    createdAt: pubAt,
  };

  const dbOk = {
    eventLandingMessage: { findFirst: async () => null },
    eventArticle: {
      findFirst: async ({ where }) => {
        assert.equal(where.status, ARTICLE_STATUS.PUBLISHED);
        return where.id === "a-pub" ? published : null;
      },
    },
    poll: { findMany: async () => [] },
  };
  const ok = await buildMinisiteJournalEntryDetail(
    dbOk,
    { id: "e", isLiveConsumed: true },
    "a-pub",
    { slug: "demo" },
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.payload.kind, "article");
  assert.equal(ok.payload.article.title, "Publié");
  assert.ok(ok.payload.article.bodyDoc);
  assert.ok(ok.payload.participation);

  const dbMissing = {
    eventLandingMessage: { findFirst: async () => null },
    eventArticle: { findFirst: async () => null },
  };
  const missing = await buildMinisiteJournalEntryDetail(
    dbMissing,
    { id: "e", isLiveConsumed: true },
    "draft-or-hidden",
    { slug: "demo" },
  );
  assert.equal(missing.ok, false);
  assert.equal(missing.status, 404);
  assert.equal(missing.code, "JOURNAL_ENTRY_NOT_FOUND");
});

await test("détail : actualité toujours prioritaire si même id (pas d’ambiguïté)", async () => {
  const db = {
    eventLandingMessage: {
      findFirst: async () => ({
        id: "same",
        title: "News",
        body: "body",
        imageUrl: null,
        createdAt: new Date(),
      }),
    },
    eventArticle: {
      findFirst: async () => {
        throw new Error("ne doit pas être appelé si news trouvée");
      },
    },
  };
  const built = await buildMinisiteJournalEntryDetail(
    db,
    { id: "e", isLiveConsumed: true },
    "same",
    { slug: "demo" },
  );
  assert.equal(built.ok, true);
  assert.equal(built.payload.kind, "news");
  assert.equal(built.payload.news.title, "News");
});

await test("server / journal : articles branchés, gate existante", () => {
  assert.match(server, /buildMinisiteJournalEntryDetail/);
  assert.match(journalLib, /eventArticle\.findMany/);
  assert.match(journalLib, /ARTICLE_STATUS\.PUBLISHED/);
  assert.match(journalLib, /mapPublicArticleListItem/);
  assert.match(journalLib, /mapPublicArticleDetail/);
  assert.match(server, /MINISITE_JOURNAL_DISABLED/);
  assert.match(server, /INVITE_REQUIRED/);
  // Pas de nouvelle migration Lot 3
  assert.doesNotMatch(server, /articles-lot3.*migrate/i);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 3 articles backend OK");
