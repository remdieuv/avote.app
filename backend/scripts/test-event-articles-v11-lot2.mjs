/**
 * V1.1 Lot 2 — participation publique articles (filtrage exposable).
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  ARTICLE_QUESTION_NODE,
  ARTICLE_STATUS,
  filterArticleQuestionNodesByPollIds,
  isArticleQuestionPubliclyExposable,
  mapPublicArticleDetail,
  resolvePublicArticleInteractive,
  stripArticleQuestionNodes,
} = require("../lib/eventArticles.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const journalLib = readFileSync(join(root, "lib/miniSiteJournal.js"), "utf8");
const server = readFileSync(join(root, "server.js"), "utf8");

let failed = 0;
function test(name, fn) {
  return Promise.resolve()
    .then(() => fn())
    .then(() => console.log(`ok — ${name}`))
    .catch((e) => {
      failed += 1;
      console.error(`FAIL — ${name}`);
      console.error(e);
    });
}

const liveEvent = {
  id: "evt1",
  consultationMode: "LIVE",
  selfServiceSelectedPollIds: [],
};
const ssEvent = {
  id: "evt1",
  consultationMode: "SELF_SERVICE",
  selfServiceSelectedPollIds: ["sel1", "sel2"],
};

await test("landingResultHidden n’empêche pas l’exposabilité participation", () => {
  assert.equal(
    isArticleQuestionPubliclyExposable({
      event: liveEvent,
      poll: {
        id: "p1",
        type: "SINGLE_CHOICE",
        status: "ACTIVE",
        landingResultHidden: true,
        leadEnabled: false,
      },
    }),
    true,
  );
  assert.equal(
    isArticleQuestionPubliclyExposable({
      event: ssEvent,
      poll: {
        id: "sel1",
        type: "QUIZ",
        status: "ACTIVE",
        landingResultHidden: true,
        leadEnabled: false,
      },
    }),
    true,
  );
});

await test("SS hors sélection / DRAFT / type exclu → non exposable", () => {
  assert.equal(
    isArticleQuestionPubliclyExposable({
      event: ssEvent,
      poll: { id: "other", type: "SINGLE_CHOICE", status: "ACTIVE" },
    }),
    false,
  );
  assert.equal(
    isArticleQuestionPubliclyExposable({
      event: liveEvent,
      poll: { id: "p1", type: "SINGLE_CHOICE", status: "DRAFT" },
    }),
    false,
  );
  assert.equal(
    isArticleQuestionPubliclyExposable({
      event: liveEvent,
      poll: { id: "p1", type: "WORD_CLOUD", status: "ACTIVE" },
    }),
    false,
  );
});

await test("filter bodyDoc : conserve exposables, retire les autres pollId", () => {
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "A" }] },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "keep" } },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "drop" } },
      { type: "paragraph", content: [{ type: "text", text: "B" }] },
    ],
  };
  const filtered = filterArticleQuestionNodesByPollIds(doc, new Set(["keep"]));
  const json = JSON.stringify(filtered);
  assert.match(json, /"pollId":"keep"/);
  assert.doesNotMatch(json, /drop/);
  assert.match(json, /"text":"A"/);
});

await test("mapPublicArticleDetail avec Set exposable", () => {
  const detail = mapPublicArticleDetail(
    {
      id: "a1",
      status: ARTICLE_STATUS.PUBLISHED,
      title: "T",
      dek: null,
      bodyText: "Hello",
      bodyDoc: {
        type: "doc",
        content: [
          { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "ok" } },
          { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "no" } },
        ],
      },
      coverUrl: null,
      publishedAt: new Date().toISOString(),
    },
    { exposablePollIds: new Set(["ok"]) },
  );
  assert.ok(detail);
  assert.match(JSON.stringify(detail.bodyDoc), /"pollId":"ok"/);
  assert.doesNotMatch(JSON.stringify(detail.bodyDoc), /"pollId":"no"/);
});

await test("mapPublic sans exposablePollIds → strip total (défaut sûr)", () => {
  const detail = mapPublicArticleDetail({
    id: "a1",
    status: ARTICLE_STATUS.PUBLISHED,
    title: "T",
    dek: null,
    bodyText: "Hello",
    bodyDoc: {
      type: "doc",
      content: [{ type: ARTICLE_QUESTION_NODE, attrs: { pollId: "secret" } }],
    },
    coverUrl: null,
    publishedAt: new Date().toISOString(),
  });
  assert.doesNotMatch(JSON.stringify(detail.bodyDoc), /secret/);
  assert.equal(
    JSON.stringify(stripArticleQuestionNodes(detail.bodyDoc)).includes(
      ARTICLE_QUESTION_NODE,
    ),
    false,
  );
});

await test("resolvePublicArticleInteractive : orphelin + mauvais event ignorés", async () => {
  const fakeDb = {
    poll: {
      async findMany({ where }) {
        return [
          {
            id: "keep",
            type: "SINGLE_CHOICE",
            status: "ACTIVE",
            leadEnabled: false,
            landingResultHidden: true,
          },
          {
            id: "draft",
            type: "SINGLE_CHOICE",
            status: "DRAFT",
            leadEnabled: false,
            landingResultHidden: false,
          },
        ].filter((p) => where.id.in.includes(p.id));
      },
    },
  };
  const doc = {
    type: "doc",
    content: [
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "keep" } },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "draft" } },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "gone" } },
    ],
  };
  const resolved = await resolvePublicArticleInteractive(fakeDb, liveEvent, doc);
  // Lot 4 : liveEvent sans SELF_SERVICE → pas d’inline / pas d’exposable public.
  assert.deepEqual([...resolved.exposablePollIds], []);
  assert.equal(resolved.participation.eventId, "evt1");
  assert.equal(resolved.participation.articleInlineEnabled, false);
  assert.equal(resolved.participation.hasStoredQuestions, true);
  assert.equal(resolved.participation.interactiveSync, false);

  const ssResolveEvent = {
    ...liveEvent,
    consultationMode: "SELF_SERVICE",
    selfServiceOpen: true,
    selfServiceSelectedPollIds: ["keep"],
  };
  const resolvedSs = await resolvePublicArticleInteractive(
    fakeDb,
    ssResolveEvent,
    doc,
  );
  assert.deepEqual([...resolvedSs.exposablePollIds], ["keep"]);
  assert.equal(resolvedSs.participation.articleInlineEnabled, true);
  assert.equal(resolvedSs.participation.interactiveSync, true);
});

await test("journal détail + axes participation branchés", () => {
  assert.match(journalLib, /resolvePublicArticleInteractive/);
  assert.match(journalLib, /participation:/);
  assert.match(server, /voteState:\s*true/);
  assert.match(server, /activePollId:\s*true/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.1 Lot 2 articles backend OK");
