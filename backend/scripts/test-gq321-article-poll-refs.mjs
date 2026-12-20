/**
 * GQ.3.2.1 — références éditoriales exactes (blocs question / résultat).
 * Exécution : node backend/scripts/test-gq321-article-poll-refs.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  articleDocReferencesPollId,
  collectArticleReferencedPollIds,
} = require("../lib/eventArticles.js");
const { mapRegieEventPollJson } = require("../lib/regieEventPollJson.js");

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

const pollId = "poll_abc123";

test("bloc question : référence exacte", () => {
  const doc = {
    type: "doc",
    content: [{ type: "articleQuestion", attrs: { pollId } }],
  };
  assert.equal(articleDocReferencesPollId(doc, pollId), true);
});

test("bloc résultat : référence exacte", () => {
  const doc = {
    type: "doc",
    content: [{ type: "articleResult", attrs: { pollId } }],
  };
  assert.equal(articleDocReferencesPollId(doc, pollId), true);
});

test("structure imbriquée : référence détectée", () => {
  const doc = {
    type: "doc",
    content: [
      {
        type: "listItem",
        content: [
          {
            type: "articleQuestion",
            attrs: { pollId },
          },
        ],
      },
    ],
  };
  assert.equal(articleDocReferencesPollId(doc, pollId), true);
});

test("occurrence textuelle : aucun faux blocage", () => {
  const doc = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: `Voir la question ${pollId}` }],
      },
    ],
  };
  assert.equal(articleDocReferencesPollId(doc, pollId), false);
  assert.deepEqual(collectArticleReferencedPollIds(doc), []);
});

test("autre pollId : pas de confusion", () => {
  const doc = {
    type: "doc",
    content: [{ type: "articleQuestion", attrs: { pollId: "poll_other" } }],
  };
  assert.equal(articleDocReferencesPollId(doc, pollId), false);
});

test("projection organisateur expose contestDrawsCount et articleReferenced", () => {
  const json = mapRegieEventPollJson(
    {
      id: pollId,
      title: "Q",
      question: "Q",
      contestWinnerCount: 1,
      order: 0,
      status: "DRAFT",
      type: "SINGLE_CHOICE",
      options: [],
      articleReferenced: true,
      _count: { votes: 0, leads: 0, contestWinners: 0, contestDraws: 2 },
    },
    {},
  );
  assert.equal(json.contestDrawsCount, 2);
  assert.equal(json.articleReferenced, true);
});

test("source : ajout live DRAFT, journal inchangé, delete transactionnel", () => {
  const server = readFileSync(join(here, "../server.js"), "utf8");
  assert.match(server, /const initialPollStatus = "DRAFT"/);
  assert.doesNotMatch(server, /eventIsSelfService \? "DRAFT" : "CLOSED"/);
  assert.match(server, /contestDraws: true/);
  assert.match(server, /collectArticleReferencedPollIds/);
  const journal = readFileSync(join(here, "../lib/miniSiteJournal.js"), "utf8");
  assert.match(journal, /JOURNAL_AUTO_RESULT/);
  const visibility = readFileSync(
    join(here, "../lib/publicPollVisibility.js"),
    "utf8",
  );
  assert.match(visibility, /status: "CLOSED"/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll GQ.3.2.1 article reference tests passed.");
