/**
 * PERF.4.3 — mutualisation des statuts de participation.
 * Exécution : node backend/scripts/test-perf-4-3-participation-batch.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  PARTICIPATION_BATCH_MAX,
  parseParticipationPollIds,
  parseVoterSessionId,
  loadEventParticipationStatuses,
} = require("../lib/pollParticipationStatus.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const serverSrc = readFileSync(join(root, "server.js"), "utf8");
const helperSrc = readFileSync(join(root, "lib/pollParticipationStatus.js"), "utf8");
const submitVoteSrc = readFileSync(join(root, "lib/submitVote.js"), "utf8");
const submitRankingSrc = readFileSync(join(root, "lib/submitRanking.js"), "utf8");
const submitContributionSrc = readFileSync(join(root, "lib/submitContribution.js"), "utf8");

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

function polls(n, prefix = "p") {
  return Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
}

function createDb(state) {
  const calls = [];
  const db = {
    calls,
    event: {
      async findUnique({ where }) {
        calls.push("event.findUnique");
        return state.events.find((row) => row.id === where.id) || null;
      },
    },
    poll: {
      async findMany({ where }) {
        calls.push("poll.findMany");
        const ids = new Set(where.id.in);
        return state.polls.filter((poll) => {
          if (!ids.has(poll.id)) return false;
          if (poll.eventId !== where.eventId) return false;
          if (where.advancedQuizQuestion?.is === null && poll.advancedQuizMember) {
            return false;
          }
          return true;
        });
      },
    },
    vote: {
      async findMany({ where }) {
        calls.push("vote.findMany");
        const ids = new Set(where.pollId.in);
        return state.votes
          .filter(
            (row) =>
              ids.has(row.pollId) && row.voterSessionId === where.voterSessionId,
          )
          .map((row) => ({ pollId: row.pollId }));
      },
    },
    pollRanking: {
      async findMany({ where }) {
        calls.push("pollRanking.findMany");
        const ids = new Set(where.pollId.in);
        return state.rankings
          .filter(
            (row) =>
              ids.has(row.pollId) && row.voterSessionId === where.voterSessionId,
          )
          .map((row) => ({ pollId: row.pollId }));
      },
    },
    pollContribution: {
      async findMany({ where }) {
        calls.push("pollContribution.findMany");
        const ids = new Set(where.pollId.in);
        return state.contributions
          .filter(
            (row) =>
              ids.has(row.pollId) && row.voterSessionId === where.voterSessionId,
          )
          .map((row) => ({ pollId: row.pollId }));
      },
    },
  };
  return db;
}

const TYPES = [
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "YES_NO",
  "CONTEST_ENTRY",
  "RATING",
  "QUIZ",
  "RANKING",
  "OPEN_TEXT",
  "WORD_CLOUD",
];

await test("session neuve : aucun statut positif", async () => {
  const db = createDb({
    events: [{ id: "evt-a" }],
    polls: polls(6).map((id) => ({ id, eventId: "evt-a", type: "SINGLE_CHOICE" })),
    votes: [],
    rankings: [],
    contributions: [],
  });
  const result = await loadEventParticipationStatuses(db, {
    eventId: "evt-a",
    voterSessionId: "sess-new",
    pollIds: polls(6),
  });
  assert.equal(result.ok, true);
  assert.equal(result.statuses.length, 6);
  assert.equal(
    result.statuses.every((row) => row.participated === false),
    true,
  );
});

await test("session existante déjà participante", async () => {
  const db = createDb({
    events: [{ id: "evt-a" }],
    polls: polls(6).map((id) => ({ id, eventId: "evt-a" })),
    votes: [{ pollId: "p1", voterSessionId: "sess-old" }],
    rankings: [],
    contributions: [],
  });
  const result = await loadEventParticipationStatuses(db, {
    eventId: "evt-a",
    voterSessionId: "sess-old",
    pollIds: polls(6),
  });
  assert.equal(result.statuses.find((row) => row.pollId === "p1")?.participated, true);
  assert.equal(result.statuses.find((row) => row.pollId === "p2")?.participated, false);
});

await test("tous les types concernés : vote, classement, contribution", async () => {
  const typePolls = TYPES.map((type, i) => ({
    id: `t${i + 1}`,
    eventId: "evt-a",
    type,
  }));
  const db = createDb({
    events: [{ id: "evt-a" }],
    polls: typePolls,
    votes: [
      { pollId: "t1", voterSessionId: "sess-types" },
      { pollId: "t2", voterSessionId: "sess-types" },
      { pollId: "t3", voterSessionId: "sess-types" },
      { pollId: "t4", voterSessionId: "sess-types" },
      { pollId: "t5", voterSessionId: "sess-types" },
      { pollId: "t6", voterSessionId: "sess-types" },
    ],
    rankings: [{ pollId: "t7", voterSessionId: "sess-types" }],
    contributions: [
      { pollId: "t8", voterSessionId: "sess-types" },
      { pollId: "t9", voterSessionId: "sess-types" },
    ],
  });
  const result = await loadEventParticipationStatuses(db, {
    eventId: "evt-a",
    voterSessionId: "sess-types",
    pollIds: typePolls.map((poll) => poll.id),
  });
  assert.equal(result.ok, true);
  assert.equal(result.statuses.length, TYPES.length);
  assert.equal(
    result.statuses.every((row) => row.participated === true),
    true,
  );
});

for (const size of [6, 20, 50, 100]) {
  await test(`catalogue ${size} questions : une lecture groupée, 5 accès`, async () => {
    const ids = polls(size);
    const db = createDb({
      events: [{ id: "evt-a" }],
      polls: ids.map((id) => ({ id, eventId: "evt-a" })),
      votes: [{ pollId: ids[0], voterSessionId: "sess-n" }],
      rankings: [],
      contributions: [],
    });
    const started = Date.now();
    const result = await loadEventParticipationStatuses(db, {
      eventId: "evt-a",
      voterSessionId: "sess-n",
      pollIds: ids,
    });
    const elapsed = Date.now() - started;
    assert.equal(result.ok, true);
    assert.equal(result.statuses.length, size);
    assert.deepEqual(db.calls, [
      "event.findUnique",
      "poll.findMany",
      "vote.findMany",
      "pollRanking.findMany",
      "pollContribution.findMany",
    ]);
    assert.equal(db.calls.length, 5);
    assert.ok(elapsed < 1000);
  });
}

await test("identifiants invalides rejetés", async () => {
  assert.equal(parseVoterSessionId("").ok, false);
  assert.equal(parseVoterSessionId("x".repeat(81)).ok, false);
  assert.equal(parseParticipationPollIds(["ok", ""]).ok, false);
  assert.equal(parseParticipationPollIds("p1").ok, false);
  const tooMany = polls(PARTICIPATION_BATCH_MAX + 1);
  assert.equal(parseParticipationPollIds(tooMany).ok, false);
  const db = createDb({
    events: [{ id: "evt-a" }],
    polls: [],
    votes: [],
    rankings: [],
    contributions: [],
  });
  const result = await loadEventParticipationStatuses(db, {
    eventId: "evt-a",
    voterSessionId: "sess",
    pollIds: ["", "p1"],
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 400);
});

await test("questions d’un autre événement omises", async () => {
  const db = createDb({
    events: [{ id: "evt-a" }, { id: "evt-b" }],
    polls: [
      { id: "a1", eventId: "evt-a" },
      { id: "b1", eventId: "evt-b" },
    ],
    votes: [{ pollId: "b1", voterSessionId: "sess-x" }],
    rankings: [],
    contributions: [],
  });
  const result = await loadEventParticipationStatuses(db, {
    eventId: "evt-a",
    voterSessionId: "sess-x",
    pollIds: ["a1", "b1"],
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.statuses, [{ pollId: "a1", participated: false }]);
});

await test("membre de quiz avancé omis", async () => {
  const db = createDb({
    events: [{ id: "evt-a" }],
    polls: [
      { id: "q1", eventId: "evt-a" },
      { id: "member", eventId: "evt-a", advancedQuizMember: true },
    ],
    votes: [{ pollId: "member", voterSessionId: "sess-x" }],
    rankings: [],
    contributions: [],
  });
  const result = await loadEventParticipationStatuses(db, {
    eventId: "evt-a",
    voterSessionId: "sess-x",
    pollIds: ["q1", "member"],
  });
  assert.deepEqual(result.statuses, [{ pollId: "q1", participated: false }]);
});

await test("autre participant : aucun statut croisé", async () => {
  const db = createDb({
    events: [{ id: "evt-a" }],
    polls: [{ id: "p1", eventId: "evt-a" }],
    votes: [{ pollId: "p1", voterSessionId: "sess-other" }],
    rankings: [],
    contributions: [],
  });
  const result = await loadEventParticipationStatuses(db, {
    eventId: "evt-a",
    voterSessionId: "sess-self",
    pollIds: ["p1"],
  });
  assert.deepEqual(result.statuses, [{ pollId: "p1", participated: false }]);
  assert.equal(JSON.stringify(result).includes("sess-other"), false);
  assert.equal(JSON.stringify(result).includes("voterSessionId"), false);
});

await test("événement introuvable", async () => {
  const db = createDb({
    events: [],
    polls: [],
    votes: [],
    rankings: [],
    contributions: [],
  });
  const result = await loadEventParticipationStatuses(db, {
    eventId: "missing",
    voterSessionId: "sess",
    pollIds: ["p1"],
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 404);
});

await test("endpoint individuel conservé ; endpoint groupé ajouté", () => {
  assert.match(serverSrc, /\/polls\/:pollId\/participation-status/);
  assert.match(serverSrc, /\/events\/:eventId\/participation-status/);
  assert.match(serverSrc, /participated: Boolean\(vote \|\| ranking/);
  assert.match(helperSrc, /distinct: \["pollId"\]/);
  assert.equal(helperSrc.includes("vote.create"), false);
});

await test("anti-double vote inchangé", () => {
  assert.match(submitVoteSrc, /Vous avez déjà voté pour ce sondage/);
  assert.match(submitRankingSrc, /déjà classé|P2002/);
  assert.match(submitContributionSrc, /P2002|déjà/);
});

await test("modes TEST et RÉEL : le helper lit l’état courant, sans règle de vote", () => {
  assert.equal(helperSrc.includes("isLiveConsumed"), false);
  assert.equal(helperSrc.includes("start-real"), false);
  assert.match(serverSrc, /resetAdvancedQuizzesOnStartReal|start-real/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests PERF.4.3 backend OK");
