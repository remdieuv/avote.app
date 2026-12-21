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
const {
  isPollPubliclyExposable,
  PUBLIC_POLL_SURFACE,
} = require("../lib/publicPollVisibility.js");
const { isPollOpenForVotes } = require("../lib/pollDescription.js");
const { canAcceptSelfServiceVote } = require("../lib/consultationMode.js");
const { loadJournalAutoItems } = require("../lib/miniSiteJournal.js");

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

test("DRAFT absente des résultats publics Live", () => {
  assert.equal(
    isPollPubliclyExposable({
      event: { consultationMode: "LIVE" },
      poll: { id: pollId, status: "DRAFT", type: "SINGLE_CHOICE" },
      surface: PUBLIC_POLL_SURFACE.LANDING_FEED_RESULT,
    }),
    false,
  );
});

test("ouverture Live : DRAFT hors antenne n’est pas ouverte au vote", () => {
  assert.equal(
    isPollOpenForVotes({
      consultationMode: "LIVE",
      voteState: "CLOSED",
      activePollId: pollId,
      pollId,
      pollStatus: "DRAFT",
      pollType: "SINGLE_CHOICE",
      canAcceptSelfServiceVote,
    }),
    false,
  );
  assert.equal(
    isPollOpenForVotes({
      consultationMode: "LIVE",
      voteState: "OPEN",
      activePollId: pollId,
      pollId,
      pollStatus: "ACTIVE",
      pollType: "SINGLE_CHOICE",
      canAcceptSelfServiceVote,
    }),
    true,
  );
});

test("Libre-service : DRAFT sélectionnée n’est pas ouverte au vote", () => {
  assert.equal(
    isPollOpenForVotes({
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      pollId,
      pollStatus: "DRAFT",
      pollType: "SINGLE_CHOICE",
      selectedPollIds: [pollId],
      canAcceptSelfServiceVote,
    }),
    false,
  );
});

try {
  const poll = {
    id: pollId,
    title: "T",
    question: "Question jamais lancée ?",
    type: "SINGLE_CHOICE",
    status: "DRAFT",
    leadEnabled: false,
    landingResultHidden: false,
    quizRevealed: false,
    createdAt: new Date("2026-12-20T10:00:00Z"),
    updatedAt: new Date("2026-12-20T10:00:00Z"),
    options: [
      { id: "o1", label: "A", order: 0, isCorrect: false },
      { id: "o2", label: "B", order: 1, isCorrect: false },
    ],
    votes: [],
  };
  const items = await loadJournalAutoItems(
    { poll: { findMany: async () => [poll] } },
    {
      id: "e1",
      consultationMode: "LIVE",
      isLiveConsumed: true,
      liveState: "waiting",
    },
  );
  assert.equal(items.length, 0);
  console.log("ok — Journal : une DRAFT n’est pas publiée");
} catch (e) {
  failed += 1;
  console.error("FAIL — Journal : une DRAFT n’est pas publiée");
  console.error(e);
}

test("source : ajout live DRAFT, journal inchangé, delete transactionnel", () => {
  const server = readFileSync(join(here, "../server.js"), "utf8");
  assert.match(server, /const initialPollStatus = "DRAFT"/);
  assert.doesNotMatch(server, /eventIsSelfService \? "DRAFT" : "CLOSED"/);
  assert.match(server, /if \(launchNow\)/);
  assert.match(server, /data: \{ status: "ACTIVE" \}/);
  assert.match(server, /contestDraws: true/);
  assert.match(server, /collectArticleReferencedPollIds/);
  const deleteHandler = server.slice(server.indexOf('app.delete("/polls/:pollId"'));
  const refuseAt = deleteHandler.indexOf("if (!applied.ok)");
  const emitAt = deleteHandler.indexOf("await emitEventLiveUpdated(io, poll.eventId)");
  assert.ok(refuseAt > 0 && emitAt > refuseAt);
  const journal = readFileSync(join(here, "../lib/miniSiteJournal.js"), "utf8");
  assert.match(journal, /status: \{ in: \["ACTIVE", "CLOSED"\] \}/);
  const visibility = readFileSync(
    join(here, "../lib/publicPollVisibility.js"),
    "utf8",
  );
  assert.match(visibility, /status: "CLOSED"/);
  const antennaLock = readFileSync(join(here, "../lib/liveAntennaLock.js"), "utf8");
  assert.match(antennaLock, /function resolveNextAntennaPoll/);
  assert.match(
    antennaLock,
    /\.filter\(\(poll\) => poll && poll\.status !== "ARCHIVED"\)/,
  );
  const nextPoll = readFileSync(join(here, "../server.js"), "utf8");
  assert.match(nextPoll, /resolveNextAntennaPoll\(event\.polls, event\.activePollId\)/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll GQ.3.2.1 article reference tests passed.");
