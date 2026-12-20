/**
 * V1.1 Lot 1 — blocs articleQuestion (sanitize, orphelins, strip public).
 * Exécution : node backend/scripts/test-event-articles-v11-lot1.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  ARTICLE_QUESTION_MAX,
  ARTICLE_QUESTION_NODE,
  ARTICLE_QUESTION_COMPATIBLE_TYPES,
  sanitizeArticleBodyDoc,
  stripArticleQuestionNodes,
  collectArticleQuestionPollIds,
  assertArticleQuestionPollsForEvent,
  isArticleQuestionCompatiblePoll,
  mapPublicArticleDetail,
  ARTICLE_STATUS,
} = require("../lib/eventArticles.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const server = readFileSync(join(root, "server.js"), "utf8");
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

await test("constante ARTICLE_QUESTION_MAX = 10 centralisée", () => {
  assert.equal(ARTICLE_QUESTION_MAX, 10);
  assert.match(articlesLib, /const ARTICLE_QUESTION_MAX = 10/);
  assert.ok(ARTICLE_QUESTION_COMPATIBLE_TYPES.includes("SINGLE_CHOICE"));
  assert.ok(ARTICLE_QUESTION_COMPATIBLE_TYPES.includes("CONTEST_ENTRY"));
  assert.ok(ARTICLE_QUESTION_COMPATIBLE_TYPES.includes("QUIZ"));
  assert.equal(isArticleQuestionCompatiblePoll({ type: "OPEN_TEXT" }), false);
  assert.equal(
    isArticleQuestionCompatiblePoll({ type: "SINGLE_CHOICE", status: "ARCHIVED" }),
    false,
  );
});

await test("sanitize accepte articleQuestion pollId seul", () => {
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Intro" }] },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "poll_abc1" } },
      { type: "paragraph", content: [{ type: "text", text: "Suite" }] },
    ],
  };
  const ok = sanitizeArticleBodyDoc(doc);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.questionPollIds, ["poll_abc1"]);
  assert.match(ok.bodyText, /Intro/);
  assert.match(ok.bodyText, /Suite/);
  assert.doesNotMatch(ok.bodyText, /poll_abc1/);
  assert.equal(
    ok.bodyDoc.content.some((n) => n.type === ARTICLE_QUESTION_NODE),
    true,
  );
});

await test("sanitize refuse attrs supplémentaires et doublons", () => {
  const badAttrs = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      {
        type: ARTICLE_QUESTION_NODE,
        attrs: { pollId: "p1", title: "fuite" },
      },
    ],
  });
  assert.equal(badAttrs.ok, false);

  const dup = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "same" } },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "same" } },
    ],
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.code, "ARTICLE_QUESTION_DUPLICATE");
});

await test("sanitize refuse une 11e question", () => {
  const content = [];
  for (let i = 0; i < 11; i += 1) {
    content.push({
      type: ARTICLE_QUESTION_NODE,
      attrs: { pollId: `poll_${i}` },
    });
  }
  const bad = sanitizeArticleBodyDoc({ type: "doc", content });
  assert.equal(bad.ok, false);
  assert.equal(bad.code, "ARTICLE_QUESTION_LIMIT");

  const ten = [];
  for (let i = 0; i < 10; i += 1) {
    ten.push({ type: ARTICLE_QUESTION_NODE, attrs: { pollId: `ok_${i}` } });
  }
  const ok = sanitizeArticleBodyDoc({ type: "doc", content: ten });
  assert.equal(ok.ok, true);
  assert.equal(ok.questionPollIds.length, 10);
});

await test("assert : mauvais événement refusé ; orphelin nouveau refusé", async () => {
  const fakeDb = {
    poll: {
      async findMany({ where }) {
        const ids = where.id.in;
        return ids
          .filter((id) => id === "mine" || id === "foreign")
          .map((id) => ({
            id,
            eventId: id === "mine" ? "evt1" : "evtOTHER",
            type: "SINGLE_CHOICE",
            leadEnabled: false,
            status: "ACTIVE",
          }));
      },
    },
  };
  const orphan = await assertArticleQuestionPollsForEvent(fakeDb, "evt1", [
    "gone",
  ]);
  assert.equal(orphan.ok, false);
  assert.equal(orphan.code, "ARTICLE_QUESTION_MISSING");

  const retained = await assertArticleQuestionPollsForEvent(
    fakeDb,
    "evt1",
    ["gone"],
    { retainedOrphanPollIds: ["gone"] },
  );
  assert.equal(retained.ok, true);
  assert.deepEqual(retained.orphanPollIds, ["gone"]);

  const wrong = await assertArticleQuestionPollsForEvent(fakeDb, "evt1", [
    "foreign",
  ]);
  assert.equal(wrong.ok, false);
  assert.equal(wrong.code, "ARTICLE_QUESTION_WRONG_EVENT");

  const ok = await assertArticleQuestionPollsForEvent(fakeDb, "evt1", ["mine"]);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.orphanPollIds, []);
});

await test("strip public retire articleQuestion sans toucher au texte", () => {
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Hello" }] },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "secretPoll" } },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Titre" }],
      },
    ],
  };
  const stripped = stripArticleQuestionNodes(doc);
  assert.equal(
    collectArticleQuestionPollIds(stripped).length,
    0,
  );
  assert.equal(
    JSON.stringify(stripped).includes("secretPoll"),
    false,
  );
  assert.equal(
    stripped.content.some((n) => n.type === "paragraph"),
    true,
  );

  const publicDetail = mapPublicArticleDetail({
    id: "a1",
    status: ARTICLE_STATUS.PUBLISHED,
    title: "T",
    dek: null,
    bodyText: "Hello",
    bodyDoc: doc,
    coverUrl: null,
    publishedAt: new Date().toISOString(),
  });
  assert.ok(publicDetail);
  assert.equal(
    JSON.stringify(publicDetail.bodyDoc).includes("secretPoll"),
    false,
  );
  assert.equal(
    JSON.stringify(publicDetail.bodyDoc).includes(ARTICLE_QUESTION_NODE),
    false,
  );
});

await test("server.js branche assertArticleQuestionPollsForEvent", () => {
  assert.match(server, /assertArticleQuestionPollsForEvent/);
  assert.match(articlesLib, /stripArticleQuestionNodes/);
});

await test("articles V1 sans question restent valides", () => {
  const ok = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Ancien article", marks: [{ type: "bold" }] }],
      },
    ],
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.questionPollIds, []);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.1 Lot 1 articles backend OK");
