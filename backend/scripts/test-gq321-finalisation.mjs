/**
 * GQ.3.2.1 — finalisation : références orphelines, verrous, réorganisation.
 * Exécution : node backend/scripts/test-gq321-finalisation.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  ARTICLE_POLL_UNAVAILABLE_ERROR,
  assertArticleQuestionPollsForEvent,
  assertArticleResultPollsForEvent,
  collectArticleQuestionPollIds,
  collectArticleResultPollIds,
} = require("../lib/eventArticles.js");
const { applyEventPollsReorder } = require("../lib/reorderEventPolls.js");
const { evaluatePlaylistDeleteGuards } = require("../lib/playlistPollGuards.js");

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0;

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

function fakePollDb(rows) {
  return {
    poll: {
      async findMany({ where }) {
        const ids = where.id.in;
        return rows.filter((row) => ids.includes(row.id));
      },
    },
  };
}

const polls = [
  {
    id: "mine",
    eventId: "evt1",
    type: "SINGLE_CHOICE",
    leadEnabled: false,
    status: "CLOSED",
  },
  {
    id: "foreign",
    eventId: "evtOTHER",
    type: "SINGLE_CHOICE",
    leadEnabled: false,
    status: "CLOSED",
  },
];

await test("nouvelle référence valide : autorisée", async () => {
  const db = fakePollDb(polls);
  const question = await assertArticleQuestionPollsForEvent(db, "evt1", ["mine"]);
  const result = await assertArticleResultPollsForEvent(db, "evt1", ["mine"]);
  assert.equal(question.ok, true);
  assert.equal(result.ok, true);
});

await test("nouvelle référence inexistante : refusée", async () => {
  const db = fakePollDb(polls);
  const question = await assertArticleQuestionPollsForEvent(db, "evt1", ["gone"]);
  const result = await assertArticleResultPollsForEvent(db, "evt1", ["gone"]);
  assert.equal(question.ok, false);
  assert.equal(result.ok, false);
  assert.equal(question.error, ARTICLE_POLL_UNAVAILABLE_ERROR);
  assert.equal(result.error, ARTICLE_POLL_UNAVAILABLE_ERROR);
});

await test("référence vers un autre événement : refusée", async () => {
  const db = fakePollDb(polls);
  const question = await assertArticleQuestionPollsForEvent(db, "evt1", [
    "foreign",
  ]);
  const result = await assertArticleResultPollsForEvent(db, "evt1", ["foreign"]);
  assert.equal(question.ok, false);
  assert.equal(question.code, "ARTICLE_QUESTION_WRONG_EVENT");
  assert.equal(result.ok, false);
  assert.equal(result.code, "ARTICLE_RESULT_WRONG_EVENT");
});

await test("orphelin historique inchangé : modification non liée autorisée", async () => {
  const previous = {
    type: "doc",
    content: [
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [{ type: "articleQuestion", attrs: { pollId: "gone" } }],
          },
        ],
      },
      { type: "paragraph", content: [{ type: "text", text: "Texte modifié" }] },
    ],
  };
  const retained = collectArticleQuestionPollIds(previous);
  const gate = await assertArticleQuestionPollsForEvent(
    fakePollDb(polls),
    "evt1",
    retained,
    { retainedOrphanPollIds: retained },
  );
  assert.equal(gate.ok, true);
  assert.deepEqual(gate.orphanPollIds, ["gone"]);
});

await test("retrait d’une référence orpheline : autorisé", async () => {
  const gate = await assertArticleQuestionPollsForEvent(
    fakePollDb(polls),
    "evt1",
    [],
    { retainedOrphanPollIds: ["gone"] },
  );
  assert.equal(gate.ok, true);
});

await test("nouvelle référence orpheline : refusée même si un autre orphelin était présent", async () => {
  const question = await assertArticleQuestionPollsForEvent(
    fakePollDb(polls),
    "evt1",
    ["gone", "other-gone"],
    { retainedOrphanPollIds: ["gone"] },
  );
  assert.equal(question.ok, false);
  assert.equal(question.code, "ARTICLE_QUESTION_MISSING");

  const moved = await assertArticleResultPollsForEvent(
    fakePollDb(polls),
    "evt1",
    ["gone"],
    { retainedOrphanPollIds: collectArticleResultPollIds({
      type: "doc",
      content: [{ type: "articleQuestion", attrs: { pollId: "gone" } }],
    }) },
  );
  assert.equal(moved.ok, false);
  assert.equal(moved.code, "ARTICLE_RESULT_MISSING");
});

await test("occurrence textuelle : pas une référence conservée", () => {
  const doc = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Question gone" }],
      },
    ],
  };
  assert.deepEqual(collectArticleQuestionPollIds(doc), []);
  assert.deepEqual(collectArticleResultPollIds(doc), []);
});

await test("suppression d’une question référencée : toujours refusée", () => {
  const gate = evaluatePlaylistDeleteGuards({
    isLocked: false,
    isLiveConsumed: true,
    isActivePoll: false,
    articleReferenced: true,
    status: "DRAFT",
    voteCount: 0,
  });
  assert.equal(gate.ok, false);
  assert.equal(gate.code, "POLL_REFERENCED_IN_ARTICLE");
});

function reorderFake(initialIds) {
  const state = {
    polls: initialIds.map((id, order) => ({ id, order })),
    locked: false,
  };
  const tx = {
    async $queryRaw() {
      state.locked = true;
      return [{ id: "evt1", activePollId: "a", isLocked: false }];
    },
    poll: {
      async findMany() {
        assert.equal(state.locked, true);
        return state.polls
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((p) => ({ id: p.id, order: p.order }));
      },
      async update({ where, data }) {
        const row = state.polls.find((p) => p.id === where.id);
        if (!row) throw new Error("missing poll");
        row.order = data.order;
        return row;
      },
    },
  };
  return {
    state,
    prisma: {
      async $transaction(fn) {
        return fn(tx);
      },
    },
  };
}

await test("réorganisation : permutation obsolète refusée après verrou", async () => {
  const fake = reorderFake(["a", "c"]);
  const applied = await applyEventPollsReorder(fake.prisma, {
    eventId: "evt1",
    pollIdsOrdered: ["c", "b", "a"],
  });
  assert.equal(applied.ok, false);
  assert.equal(applied.status, 409);
  assert.deepEqual(
    fake.state.polls.map((p) => p.id),
    ["a", "c"],
  );
  assert.equal(applied.activePollId, "a");
});

await test("réorganisation : ordre valide conserve les questions et l’antenne", async () => {
  const fake = reorderFake(["a", "b", "c"]);
  const applied = await applyEventPollsReorder(fake.prisma, {
    eventId: "evt1",
    pollIdsOrdered: ["c", "a", "b"],
  });
  assert.equal(applied.ok, true);
  assert.deepEqual(
    applied.polls.map((p) => p.id),
    ["c", "a", "b"],
  );
  assert.deepEqual(
    applied.polls.map((p) => p.order),
    [0, 1, 2],
  );
  assert.equal(applied.activePollId, "a");
});

await test("source : verrous article, suppression sans restauration activePollId", () => {
  const server = readFileSync(join(here, "../server.js"), "utf8");
  const createAt = server.indexOf('app.post("/events/:eventId/articles"');
  const patchAt = server.indexOf('app.patch(\n  "/events/:eventId/articles/:articleId"');
  const createSlice = server.slice(createAt, patchAt);
  assert.match(createSlice, /FOR UPDATE/);
  assert.ok(
    createSlice.indexOf("FOR UPDATE") <
      createSlice.indexOf("assertArticleQuestionPollsForEvent"),
  );
  const patchSlice = server.slice(patchAt, patchAt + 9000);
  assert.match(patchSlice, /EventArticle/);
  assert.match(patchSlice, /retainedOrphanPollIds/);
  assert.ok(
    patchSlice.indexOf("FOR UPDATE") <
      patchSlice.indexOf("assertArticleQuestionPollsForEvent"),
  );

  const deleteAt = server.indexOf('app.delete("/polls/:pollId"');
  const deleteSlice = server.slice(deleteAt, deleteAt + 2500);
  assert.doesNotMatch(deleteSlice, /activePollId: activeBefore/);
  assert.match(deleteSlice, /emitEventLiveUpdated/);

  const reorderSrc = readFileSync(join(here, "../lib/reorderEventPolls.js"), "utf8");
  assert.match(reorderSrc, /FOR UPDATE/);
  assert.ok(
    reorderSrc.indexOf("FOR UPDATE") <
      reorderSrc.indexOf("validateFullPollOrder(currentIds"),
  );
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll GQ.3.2.1 finalisation tests passed.");
