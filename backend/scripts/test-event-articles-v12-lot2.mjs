/**
 * V1.2 Lot 2 — affichage public articleResult + agrégats (indépendant onglet Résultats).
 * Exécution : node backend/scripts/test-event-articles-v12-lot2.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  ARTICLE_QUESTION_NODE,
  ARTICLE_RESULT_NODE,
  filterArticleQuestionNodesByPollIds,
  collectArticleResultPollIds,
  collectArticleQuestionPollIds,
  mapPublicArticleDetail,
  resolvePublicArticleResults,
  isArticleResultSelectablePoll,
  ARTICLE_STATUS,
} = require("../lib/eventArticles.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const articlesLib = readFileSync(join(root, "lib/eventArticles.js"), "utf8");
const journalLib = readFileSync(join(root, "lib/miniSiteJournal.js"), "utf8");
const server = readFileSync(join(root, "server.js"), "utf8");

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

const finishedEvent = {
  id: "evt1",
  liveState: "FINISHED",
  isLocked: true,
  isLiveConsumed: true,
  landingKeepResultsAfter: true,
  consultationMode: "SELF_SERVICE",
  selfServiceSelectedPollIds: ["res1", "hidden1", "q1"],
};

await test("filter conserve articleResult exposables (Lot 2)", () => {
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Intro" }] },
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "res1" } },
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "secret" } },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "q1" } },
    ],
  };
  const filtered = filterArticleQuestionNodesByPollIds(
    doc,
    new Set(["q1"]),
    new Set(["res1"]),
  );
  assert.deepEqual(collectArticleResultPollIds(filtered), ["res1"]);
  assert.deepEqual(collectArticleQuestionPollIds(filtered), ["q1"]);
  assert.equal(JSON.stringify(filtered).includes("secret"), false);
});

await test("filter sans allowedResultPollIds strip encore les résultats (compat)", () => {
  const doc = {
    type: "doc",
    content: [
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "res1" } },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "q1" } },
    ],
  };
  const filtered = filterArticleQuestionNodesByPollIds(doc, new Set(["q1"]));
  assert.equal(collectArticleResultPollIds(filtered).length, 0);
  assert.deepEqual(collectArticleQuestionPollIds(filtered), ["q1"]);
});

await test("mapPublicArticleDetail expose résultats filtrés", () => {
  const detail = mapPublicArticleDetail(
    {
      id: "a1",
      status: ARTICLE_STATUS.PUBLISHED,
      title: "T",
      dek: null,
      bodyText: "x",
      bodyDoc: {
        type: "doc",
        content: [
          { type: ARTICLE_RESULT_NODE, attrs: { pollId: "res1" } },
          { type: ARTICLE_RESULT_NODE, attrs: { pollId: "hidden" } },
        ],
      },
      coverUrl: null,
      publishedAt: new Date().toISOString(),
    },
    {
      exposablePollIds: new Set(),
      exposableResultPollIds: new Set(["res1"]),
    },
  );
  assert.ok(detail);
  assert.deepEqual(collectArticleResultPollIds(detail.bodyDoc), ["res1"]);
  assert.equal(JSON.stringify(detail.bodyDoc).includes("hidden"), false);
});

await test("resolvePublicArticleResults : indépendant miniSiteTabResults + masque hidden", async () => {
  assert.match(articlesLib, /resolvePublicArticleResults/);
  assert.match(articlesLib, /buildPublicResultPayload/);
  assert.doesNotMatch(
    articlesLib.slice(articlesLib.indexOf("async function resolvePublicArticleResults")),
    /miniSiteTabResults/,
  );

  const fakeDb = {
    poll: {
      async findMany({ where }) {
        const ids = where.id.in;
        return ids
          .filter((id) => id === "res1" || id === "hidden1")
          .map((id) => ({
            id,
            title: id,
            question: `Q ${id}`,
            type: "SINGLE_CHOICE",
            status: "CLOSED",
            order: 0,
            leadEnabled: false,
            landingResultHidden: id === "hidden1",
            quizRevealed: false,
            updatedAt: new Date(),
            createdAt: new Date(),
            options: [
              { id: `${id}_a`, label: "A", order: 0, isCorrect: false, imageUrl: null },
              { id: `${id}_b`, label: "B", order: 1, isCorrect: false, imageUrl: null },
            ],
          }));
      },
    },
    async $queryRaw(strings) {
      const sql = Array.isArray(strings) ? strings.join(" ") : String(strings || "");
      if (sql.includes("GROUP BY")) {
        return [
          { optionId: "res1_a", count: 10 },
          { optionId: "res1_b", count: 5 },
        ];
      }
      if (sql.includes("votersCount")) {
        return [{ votersCount: 15, voteCount: 15 }];
      }
      return [];
    },
  };

  const resolved = await resolvePublicArticleResults(fakeDb, finishedEvent, {
    type: "doc",
    content: [
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "res1" } },
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "hidden1" } },
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "gone" } },
    ],
  });
  assert.equal(resolved.exposableResultPollIds.has("res1"), true);
  assert.equal(resolved.exposableResultPollIds.has("hidden1"), false);
  assert.ok(resolved.resultsByPollId.res1);
  assert.equal(resolved.resultsByPollId.res1.respondents, 15);
  assert.equal(resolved.resultsByPollId.res1.sharePath, null);
  assert.equal(resolved.resultsByPollId.hidden1, undefined);

  assert.equal(
    isArticleResultSelectablePoll({
      event: { ...finishedEvent, miniSiteTabResults: false },
      poll: {
        id: "res1",
        type: "SINGLE_CHOICE",
        status: "CLOSED",
        leadEnabled: false,
        landingResultHidden: false,
      },
    }),
    true,
  );
});

await test("journal detail branche articleResults", () => {
  assert.match(journalLib, /resolvePublicArticleResults/);
  assert.match(journalLib, /articleResults/);
  assert.match(journalLib, /exposableResultPollIds/);
});

await test("server journal gate charge landingKeepResultsAfter", () => {
  assert.match(server, /landingKeepResultsAfter:\s*true/);
  const journalAccess = server.slice(
    server.indexOf("async function resolveMinisiteJournalAccess"),
    server.indexOf("async function resolveMinisiteJournalAccess") + 1200,
  );
  assert.match(journalAccess, /landingKeepResultsAfter/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.2 Lot 2 articles backend OK");
