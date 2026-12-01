/**
 * Lot 1 — Articles Journal (socle : schéma, validation TipTap, quota, API).
 * Exécution : node backend/scripts/test-event-articles-lot1.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  ARTICLE_STATUS,
  DEFAULT_ARTICLE_LIMIT,
  MAX_ARTICLE_LIMIT,
  ARTICLE_TITLE_MAX,
  ARTICLE_DEK_MAX,
  ARTICLE_BODY_TEXT_MAX,
  EMPTY_TIP_TAP_DOC,
  PUBLIC_ARTICLE_LIST_SELECT,
  ADMIN_ARTICLE_LIST_SELECT,
  resolveArticleLimit,
  parseArticleLimitInput,
  canCreateArticle,
  nextPublishFields,
  nextHideFields,
  normalizeArticleTitleInput,
  normalizeArticleDekInput,
  normalizeCoverPublicIdInput,
  normalizeArticleCoverUrlInput,
  sanitizeArticleBodyDoc,
  sanitizeHttpHref,
  excerptArticleText,
  articleSharePath,
  mapPublicArticleListItem,
  mapArticleAdminJson,
} = require("../lib/eventArticles.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");
const migration = readFileSync(
  join(root, "prisma/migrations/20261201120000_event_articles_lot1/migration.sql"),
  "utf8",
);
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

await test("schéma + migration additive EventArticle / articleLimit", () => {
  assert.match(schema, /enum EventArticleStatus/);
  assert.match(schema, /model EventArticle/);
  assert.match(schema, /articleLimit\s+Int\s+@default\(10\)/);
  assert.match(schema, /bodyDoc\s+Json/);
  assert.match(schema, /coverCloudinaryPublicId\s+String\?/);
  assert.match(schema, /publishedAt\s+DateTime\?/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS "articleLimit"/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "EventArticle"/);
  assert.match(migration, /EventArticleStatus/);
  assert.doesNotMatch(migration, /DROP TABLE|DELETE FROM/i);
  // Actualités courtes intactes
  assert.match(schema, /model EventLandingMessage/);
  assert.match(journalLib, /JOURNAL_TITLE_MAX/);
  assert.match(journalLib, /JOURNAL_BODY_MAX/);
});

await test("resolveArticleLimit + parseArticleLimitInput", () => {
  assert.equal(DEFAULT_ARTICLE_LIMIT, 10);
  assert.equal(resolveArticleLimit(null), 10);
  assert.equal(resolveArticleLimit({}), 10);
  assert.equal(resolveArticleLimit({ articleLimit: 25 }), 25);
  assert.equal(resolveArticleLimit({ articleLimit: 999 }), MAX_ARTICLE_LIMIT);
  assert.equal(resolveArticleLimit({ articleLimit: 0 }), 10);
  assert.equal(parseArticleLimitInput(10).ok, true);
  assert.equal(parseArticleLimitInput(0).ok, false);
  assert.equal(parseArticleLimitInput(501).ok, false);
});

await test("quota : 10 OK, 11e bloqué ; suppression libère", () => {
  assert.equal(canCreateArticle(0, 10), true);
  assert.equal(canCreateArticle(9, 10), true);
  assert.equal(canCreateArticle(10, 10), false);
  assert.equal(canCreateArticle(10, 11), true);
});

await test("publishedAt stable après masquage / republication", () => {
  const first = new Date("2026-12-01T08:00:00.000Z");
  const pub1 = nextPublishFields({ publishedAt: null }, first);
  assert.equal(pub1.status, ARTICLE_STATUS.PUBLISHED);
  assert.equal(pub1.publishedAt.toISOString(), first.toISOString());

  const hide = nextHideFields();
  assert.equal(hide.status, ARTICLE_STATUS.HIDDEN);

  const later = new Date("2026-12-15T12:00:00.000Z");
  const pub2 = nextPublishFields({ publishedAt: first }, later);
  assert.equal(pub2.publishedAt.toISOString(), first.toISOString());
  assert.notEqual(pub2.publishedAt.toISOString(), later.toISOString());
});

await test("titre / chapô / couverture : bornes", () => {
  assert.equal(ARTICLE_TITLE_MAX, 200);
  assert.equal(ARTICLE_DEK_MAX, 500);
  assert.equal(normalizeArticleTitleInput(""), undefined);
  assert.equal(normalizeArticleTitleInput("  Hello  "), "Hello");
  assert.equal(normalizeArticleTitleInput("x".repeat(250)).length, 200);
  assert.equal(normalizeArticleDekInput(null), null);
  assert.equal(normalizeArticleDekInput("  chapô  "), "chapô");
  assert.equal(normalizeCoverPublicIdInput("avote/events/x/img"), "avote/events/x/img");
  assert.equal(normalizeCoverPublicIdInput("bad id!"), undefined);
  assert.equal(
    normalizeArticleCoverUrlInput("https://cdn.example/a.jpg"),
    "https://cdn.example/a.jpg",
  );
  assert.equal(
    normalizeArticleCoverUrlInput("protected://avote/events/x/img"),
    "protected://avote/events/x/img",
  );
  assert.equal(normalizeArticleCoverUrlInput("javascript:alert(1)"), undefined);
});

await test("sanitizeArticleBodyDoc : allowlist + texte", () => {
  const empty = sanitizeArticleBodyDoc(null);
  assert.equal(empty.ok, true);
  assert.equal(empty.bodyDoc.type, "doc");
  assert.equal(empty.bodyText, "");

  const ok = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Titre" }],
      },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Hello ", marks: [{ type: "bold" }] },
          {
            type: "text",
            text: "monde",
            marks: [
              {
                type: "link",
                attrs: { href: "https://avote.app" },
              },
            ],
          },
        ],
      },
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Item" }],
              },
            ],
          },
        ],
      },
    ],
  });
  assert.equal(ok.ok, true);
  assert.match(ok.bodyText, /Titre/);
  assert.match(ok.bodyText, /Hello/);
  assert.match(ok.bodyText, /monde/);
  assert.match(ok.bodyText, /Item/);
});

await test("sanitize : rejette image, script, lien dangereux, marks inconnus", () => {
  const img = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "image", attrs: { src: "https://x/a.png" } },
        ],
      },
    ],
  });
  assert.equal(img.ok, false);

  const jsLink = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "x",
            marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
          },
        ],
      },
    ],
  });
  assert.equal(jsLink.ok, false);

  const badMark = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: "x", marks: [{ type: "underline" }] },
        ],
      },
    ],
  });
  assert.equal(badMark.ok, false);

  assert.equal(sanitizeHttpHref("https://ok.example"), "https://ok.example/");
  assert.equal(sanitizeHttpHref("javascript:alert(1)"), null);
});

await test("plafond texte 30 000", () => {
  const huge = "a".repeat(ARTICLE_BODY_TEXT_MAX + 1);
  const res = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: huge }],
      },
    ],
  });
  assert.equal(res.ok, false);
  assert.equal(res.code, "ARTICLE_BODY_TEXT_TOO_LONG");
});

await test("projections publiques sans bodyDoc ; brouillon non exposé", () => {
  assert.equal(PUBLIC_ARTICLE_LIST_SELECT.bodyDoc, undefined);
  assert.equal(ADMIN_ARTICLE_LIST_SELECT.bodyDoc, undefined);
  assert.ok(Object.prototype.hasOwnProperty.call(PUBLIC_ARTICLE_LIST_SELECT, "bodyText"));

  const draft = mapPublicArticleListItem({
    id: "a1",
    title: "Secret",
    dek: null,
    bodyText: "brouillon",
    status: ARTICLE_STATUS.DRAFT,
    coverUrl: null,
    publishedAt: null,
    createdAt: new Date(),
  });
  assert.equal(draft, null);

  const hidden = mapPublicArticleListItem({
    id: "a2",
    title: "Masqué",
    bodyText: "x",
    status: ARTICLE_STATUS.HIDDEN,
    publishedAt: new Date(),
    createdAt: new Date(),
  });
  assert.equal(hidden, null);

  const pub = mapPublicArticleListItem(
    {
      id: "a3",
      title: "Publié",
      dek: "Chapô utile",
      bodyText: "Corps long ".repeat(40),
      status: ARTICLE_STATUS.PUBLISHED,
      coverUrl: "https://cdn/c.jpg",
      publishedAt: new Date("2026-12-01T10:00:00.000Z"),
      createdAt: new Date("2026-11-30T10:00:00.000Z"),
    },
    { slug: "fete" },
  );
  assert.ok(pub);
  assert.equal(pub.type, "article");
  assert.equal(pub.title, "Publié");
  assert.equal(pub.dek, "Chapô utile");
  assert.equal(pub.excerpt, "Chapô utile");
  assert.equal(pub.sharePath, "/e/fete/journal/a3");
  assert.equal(Object.prototype.hasOwnProperty.call(pub, "bodyDoc"), false);
  assert.equal(articleSharePath("fete", "a3"), "/e/fete/journal/a3");
  assert.match(excerptArticleText("Bonjour le monde", 7), /…/);
});

await test("mapArticleAdminJson : détail avec bodyDoc, liste sans", () => {
  const row = {
    id: "a1",
    eventId: "e1",
    title: "T",
    dek: null,
    bodyDoc: EMPTY_TIP_TAP_DOC,
    bodyText: "",
    status: ARTICLE_STATUS.DRAFT,
    coverUrl: null,
    coverCloudinaryPublicId: null,
    publishedAt: null,
    createdByUserId: "u1",
    createdAt: new Date("2026-12-01T09:00:00.000Z"),
    updatedAt: new Date("2026-12-01T09:00:00.000Z"),
  };
  const full = mapArticleAdminJson(row, { includeBodyDoc: true });
  assert.ok(full.bodyDoc);
  const list = mapArticleAdminJson(row, { includeBodyDoc: false });
  assert.equal(list.bodyDoc, undefined);
});

await test("server : routes admin articles + quota FOR UPDATE + pas d’API publique articles", () => {
  assert.match(server, /\/events\/:eventId\/articles/);
  assert.match(server, /\/events\/:eventId\/articles\/:articleId\/publish/);
  assert.match(server, /\/events\/:eventId\/articles\/:articleId\/hide/);
  assert.match(server, /ARTICLE_LIMIT/);
  assert.match(server, /FOR UPDATE/);
  assert.match(server, /canCreateArticle/);
  assert.match(server, /nextPublishFields/);
  assert.match(server, /sanitizeArticleBodyDoc/);
  assert.match(server, /\/internal\/events\/:eventId\/article-limit/);
  assert.match(server, /requireAdmin/);
  // Pas d’endpoint public slug pour articles (Lot 1)
  assert.doesNotMatch(
    server,
    /\/events\/slug\/:slug\/landing\/articles/,
  );
  assert.doesNotMatch(
    server,
    /buildMinisiteJournalArticle|mapPublicArticleListItem\(/,
  );
  // Actualités inchangées
  assert.match(server, /\/events\/:eventId\/landing\/messages/);
  assert.match(server, /JOURNAL_BODY_MAX|JOURNAL_TITLE_MAX/);
});

await test("lib articles : pas d’images inline / pas de table", () => {
  assert.doesNotMatch(articlesLib, /"image"|tableRow|youtube|video/);
  assert.match(articlesLib, /ALLOWED_NODE_TYPES/);
  assert.match(articlesLib, /bulletList/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 1 articles OK");
