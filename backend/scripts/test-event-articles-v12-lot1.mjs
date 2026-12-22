/**
 * V1.2 Lot 1 — blocs articleResult (sanitize, gate clôture, strip public).
 * Exécution : node backend/scripts/test-event-articles-v12-lot1.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  ARTICLE_QUESTION_NODE,
  ARTICLE_RESULT_MAX,
  ARTICLE_RESULT_NODE,
  sanitizeArticleBodyDoc,
  stripArticleQuestionNodes,
  collectArticleResultPollIds,
  collectArticleQuestionPollIds,
  assertArticleResultPollsForEvent,
  canInsertArticleResults,
  isArticleResultCompatiblePoll,
  isArticleResultSelectablePoll,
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

await test("constantes articleResult centralisées", () => {
  assert.equal(ARTICLE_RESULT_MAX, 10);
  assert.equal(ARTICLE_RESULT_NODE, "articleResult");
  assert.match(articlesLib, /const ARTICLE_RESULT_MAX = 10/);
  assert.equal(
    isArticleResultCompatiblePoll({ type: "RANKING", status: "CLOSED" }),
    true,
  );
  assert.equal(
    isArticleResultCompatiblePoll({ type: "OPEN_TEXT", status: "CLOSED" }),
    false,
  );
  assert.equal(
    isArticleResultCompatiblePoll({
      type: "SINGLE_CHOICE",
      leadEnabled: true,
      status: "CLOSED",
    }),
    false,
  );
  assert.equal(
    isArticleResultCompatiblePoll({
      type: "CONTEST_ENTRY",
      leadEnabled: true,
      status: "CLOSED",
    }),
    true,
  );
});

await test("canInsertArticleResults = FINISHED && isLocked", () => {
  assert.equal(canInsertArticleResults({ liveState: "FINISHED", isLocked: true }), true);
  assert.equal(canInsertArticleResults({ liveState: "finished", isLocked: true }), true);
  assert.equal(canInsertArticleResults({ liveState: "FINISHED", isLocked: false }), false);
  assert.equal(canInsertArticleResults({ liveState: "LIVE", isLocked: true }), false);
  assert.equal(canInsertArticleResults({ liveState: "PREPARING", isLocked: false }), false);
  assert.equal(canInsertArticleResults(null), false);
});

await test("sanitize accepte articleResult sans bodyText", () => {
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Intro" }] },
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "poll_res1" } },
      { type: "paragraph", content: [{ type: "text", text: "Suite" }] },
    ],
  };
  const ok = sanitizeArticleBodyDoc(doc);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.resultPollIds, ["poll_res1"]);
  assert.match(ok.bodyText, /Intro/);
  assert.match(ok.bodyText, /Suite/);
  assert.doesNotMatch(ok.bodyText, /poll_res1/);
  assert.doesNotMatch(ok.bodyText, /Résultats/);
});

await test("coexistence articleQuestion + articleResult même pollId", () => {
  const ok = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "same" } },
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "same" } },
    ],
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.questionPollIds, ["same"]);
  assert.deepEqual(ok.resultPollIds, ["same"]);
});

await test("sanitize refuse doublons résultats et attrs extra", () => {
  const badAttrs = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      {
        type: ARTICLE_RESULT_NODE,
        attrs: { pollId: "p1", title: "fuite" },
      },
    ],
  });
  assert.equal(badAttrs.ok, false);
  assert.equal(badAttrs.code, "ARTICLE_RESULT_INVALID");

  const dup = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "same" } },
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "same" } },
    ],
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.code, "ARTICLE_RESULT_DUPLICATE");
});

await test("sanitize refuse une 11e résultat", () => {
  const content = [];
  for (let i = 0; i < 11; i += 1) {
    content.push({
      type: ARTICLE_RESULT_NODE,
      attrs: { pollId: `poll_${i}` },
    });
  }
  const bad = sanitizeArticleBodyDoc({ type: "doc", content });
  assert.equal(bad.ok, false);
  assert.equal(bad.code, "ARTICLE_RESULT_LIMIT");
});

await test("assert résultats : mauvais événement / type ; orphelin nouveau refusé", async () => {
  const fakeDb = {
    poll: {
      async findMany({ where }) {
        const ids = where.id.in;
        return ids
          .filter((id) => id === "mine" || id === "foreign" || id === "ranking")
          .map((id) => ({
            id,
            eventId: id === "foreign" ? "evtOTHER" : "evt1",
            type: id === "ranking" ? "RANKING" : "SINGLE_CHOICE",
            leadEnabled: false,
            status: "CLOSED",
          }));
      },
    },
  };
  const orphan = await assertArticleResultPollsForEvent(fakeDb, "evt1", ["gone"]);
  assert.equal(orphan.ok, false);
  assert.equal(orphan.code, "ARTICLE_RESULT_MISSING");

  const retained = await assertArticleResultPollsForEvent(
    fakeDb,
    "evt1",
    ["gone"],
    { retainedOrphanPollIds: ["gone"] },
  );
  assert.equal(retained.ok, true);
  assert.deepEqual(retained.orphanPollIds, ["gone"]);

  const wrong = await assertArticleResultPollsForEvent(fakeDb, "evt1", ["foreign"]);
  assert.equal(wrong.ok, false);
  assert.equal(wrong.code, "ARTICLE_RESULT_WRONG_EVENT");

  const typeBad = await assertArticleResultPollsForEvent(fakeDb, "evt1", [
    "ranking",
  ]);
  assert.equal(typeBad.ok, true);
  const typeBadOpen = await assertArticleResultPollsForEvent(
    {
      poll: {
        async findMany() {
          return [
            {
              id: "open",
              eventId: "evt1",
              type: "OPEN_TEXT",
              leadEnabled: false,
              status: "CLOSED",
            },
          ];
        },
      },
    },
    "evt1",
    ["open"],
  );
  assert.equal(typeBadOpen.ok, false);
  assert.equal(typeBadOpen.code, "ARTICLE_RESULT_TYPE");

  const ok = await assertArticleResultPollsForEvent(fakeDb, "evt1", ["mine"]);
  assert.equal(ok.ok, true);
});

await test("strip public retire articleResult (aucune fuite pollId)", () => {
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Hello" }] },
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "secretResult" } },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "q1" } },
    ],
  };
  const stripped = stripArticleQuestionNodes(doc);
  assert.equal(collectArticleResultPollIds(stripped).length, 0);
  assert.equal(collectArticleQuestionPollIds(stripped).length, 0);
  assert.equal(JSON.stringify(stripped).includes("secretResult"), false);
  assert.equal(JSON.stringify(stripped).includes(ARTICLE_RESULT_NODE), false);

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
    JSON.stringify(publicDetail.bodyDoc).includes("secretResult"),
    false,
  );
  assert.equal(
    JSON.stringify(publicDetail.bodyDoc).includes(ARTICLE_RESULT_NODE),
    false,
  );
});

await test("sélecteur : indépendant miniSiteTabResults ; respecte landingResultHidden", () => {
  const event = {
    liveState: "FINISHED",
    landingKeepResultsAfter: true,
    consultationMode: "LIVE",
  };
  const poll = {
    id: "p1",
    type: "SINGLE_CHOICE",
    status: "CLOSED",
    leadEnabled: false,
    landingResultHidden: false,
  };
  assert.equal(isArticleResultSelectablePoll({ event, poll }), true);
  assert.equal(
    isArticleResultSelectablePoll({
      event: { ...event, miniSiteTabResults: false },
      poll,
    }),
    true,
  );
  assert.equal(
    isArticleResultSelectablePoll({
      event,
      poll: { ...poll, landingResultHidden: true },
    }),
    false,
  );
  assert.equal(
    isArticleResultSelectablePoll({
      event: { ...event, landingKeepResultsAfter: false },
      poll,
    }),
    false,
  );
});

await test("server.js gate canInsert + assertArticleResultPollsForEvent", () => {
  assert.match(server, /canInsertArticleResults/);
  assert.match(server, /assertArticleResultPollsForEvent/);
  assert.match(server, /ARTICLE_RESULT_LOCKED/);
});

await test("articles V1 / V1.1 restent valides", () => {
  const v1 = sanitizeArticleBodyDoc({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Ancien", marks: [{ type: "bold" }] }],
      },
    ],
  });
  assert.equal(v1.ok, true);
  assert.deepEqual(v1.resultPollIds, []);

  const v11 = sanitizeArticleBodyDoc({
    type: "doc",
    content: [{ type: ARTICLE_QUESTION_NODE, attrs: { pollId: "qOnly" } }],
  });
  assert.equal(v11.ok, true);
  assert.deepEqual(v11.questionPollIds, ["qOnly"]);
  assert.deepEqual(v11.resultPollIds, []);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.2 Lot 1 articles backend OK");
