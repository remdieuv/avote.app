/**
 * GQ.5 — filtres et répartition des questions.
 *
 * Exécution : node frontend/scripts/test-gq5-filters.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { QUESTION_TYPE_META } from "../lib/createEventForm.js";
import {
  countLandingQuestions,
  countLandingQuestionsByType,
  filterLandingQuestions,
  landingQuestionFiltersAreDefault,
  landingQuestionsViewIsFiltered,
} from "../lib/landingQuestions.js";
import {
  LANDING_QUESTIONS_FILTER_REORDER_HINT,
  LANDING_QUESTIONS_SEARCH_REORDER_HINT,
  landingQuestionReorderAvailability,
} from "../lib/landingQuestionReorder.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
let failed = 0;

/** @param {string} name @param {() => void | Promise<void>} fn */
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

const polls = [
  {
    id: "a",
    order: 1,
    type: "SINGLE_CHOICE",
    status: "ACTIVE",
    question: "Quelle équipe ?",
    description: "Choix",
    voteCount: 2,
  },
  {
    id: "b",
    order: 2,
    type: "OPEN_TEXT",
    status: "ACTIVE",
    question: "Un mot libre",
    description: "Contribution",
    voteCount: 0,
  },
  {
    id: "c",
    order: 3,
    type: "QUIZ",
    status: "CLOSED",
    question: "Capitale",
    description: "Quiz",
    voteCount: 4,
  },
  {
    id: "d",
    order: 4,
    type: "WORD_CLOUD",
    status: "DRAFT",
    question: "Nuage",
    description: "",
    voteCount: 0,
  },
];

const liveEvent = {
  consultationMode: "live",
  activePollId: "a",
  voteState: "open",
  isLocked: false,
};

await test("exécuté — compteurs globaux et répartition par type", () => {
  const counters = countLandingQuestions(polls);
  assert.deepEqual(counters, { total: 4, withoutVotes: 2, withVotes: 2 });
  const rows = countLandingQuestionsByType(polls);
  assert.equal(rows.length, QUESTION_TYPE_META.length);
  assert.deepEqual(
    rows.map((row) => row.type),
    QUESTION_TYPE_META.map((item) => item.type),
  );
  assert.equal(rows.find((row) => row.type === "SINGLE_CHOICE")?.count, 1);
  assert.equal(rows.find((row) => row.type === "OPEN_TEXT")?.count, 1);
  assert.equal(rows.find((row) => row.type === "QUIZ")?.count, 1);
  assert.equal(rows.find((row) => row.type === "WORD_CLOUD")?.count, 1);
  assert.equal(rows.find((row) => row.type === "RATING")?.count, 0);
  assert.equal(rows.find((row) => row.type === "RATING")?.label, "Échelle de notation");
});

await test("exécuté — filtres cumulables avec la recherche", () => {
  const byType = filterLandingQuestions(polls, "", { type: "OPEN_TEXT" });
  assert.deepEqual(
    byType.map((poll) => poll.id),
    ["b"],
  );
  const open = filterLandingQuestions(polls, "", { status: "OPEN" }, liveEvent);
  assert.deepEqual(
    open.map((poll) => poll.id),
    ["a"],
  );
  const closed = filterLandingQuestions(polls, "", { status: "CLOSED" }, liveEvent);
  assert.deepEqual(
    closed.map((poll) => poll.id),
    ["b", "c", "d"],
  );
  const without = filterLandingQuestions(polls, "", { votes: "WITHOUT" });
  assert.deepEqual(
    without.map((poll) => poll.id),
    ["b", "d"],
  );
  const combined = filterLandingQuestions(
    polls,
    "nuage",
    { type: "WORD_CLOUD", votes: "WITHOUT", status: "CLOSED" },
    liveEvent,
  );
  assert.deepEqual(
    combined.map((poll) => poll.id),
    ["d"],
  );
  assert.equal(
    filterLandingQuestions(polls, "introuvable", { type: "QUIZ" }).length,
    0,
  );
});

await test("exécuté — les compteurs restent indépendants des filtres", () => {
  const filtered = filterLandingQuestions(polls, "", { votes: "WITH" });
  assert.equal(filtered.length, 2);
  assert.deepEqual(countLandingQuestions(polls), {
    total: 4,
    withoutVotes: 2,
    withVotes: 2,
  });
  assert.equal(countLandingQuestionsByType(polls).find((row) => row.type === "QUIZ")?.count, 1);
});

await test("exécuté — réinitialisation et vue filtrée", () => {
  assert.equal(landingQuestionFiltersAreDefault({}), true);
  assert.equal(landingQuestionsViewIsFiltered("", {}), false);
  assert.equal(landingQuestionsViewIsFiltered("mot", {}), true);
  assert.equal(landingQuestionsViewIsFiltered("", { type: "QUIZ" }), true);
  const reset = filterLandingQuestions(polls, "", {
    type: "ALL",
    status: "ALL",
    votes: "ALL",
  });
  assert.equal(reset.length, polls.length);
});

await test("exécuté — réordonnancement bloqué par recherche ou filtre", () => {
  const search = landingQuestionReorderAvailability({
    count: 3,
    searchActive: true,
  });
  assert.equal(search.canMove, false);
  assert.equal(search.reason, LANDING_QUESTIONS_SEARCH_REORDER_HINT);
  const filtered = landingQuestionReorderAvailability({
    count: 3,
    filterActive: true,
  });
  assert.equal(filtered.canMove, false);
  assert.equal(filtered.reason, LANDING_QUESTIONS_FILTER_REORDER_HINT);
  const both = landingQuestionReorderAvailability({
    count: 3,
    searchActive: true,
    filterActive: true,
  });
  assert.equal(both.canMove, false);
  assert.equal(both.reason, LANDING_QUESTIONS_FILTER_REORDER_HINT);
  const clear = landingQuestionReorderAvailability({ count: 3 });
  assert.equal(clear.canMove, true);
});

await test("source — page Gestion des questions, sans toucher au module Quiz", () => {
  const workspace = readFileSync(
    join(root, "components/admin/LandingQuestionsWorkspace.jsx"),
    "utf8",
  );
  const helpers = readFileSync(join(root, "lib/landingQuestions.js"), "utf8");
  assert.match(workspace, /Répartition par type/);
  assert.match(workspace, /QuestionTypeIcon/);
  assert.match(workspace, /countLandingQuestionsByType/);
  assert.match(workspace, /QUESTION_TYPE_META|typeCounts/);
  assert.match(workspace, /Tous les types/);
  assert.match(workspace, /Ouverte au vote/);
  assert.match(workspace, /Non ouverte au vote/);
  assert.match(workspace, /Réinitialiser les filtres/);
  assert.match(workspace, /Aucune question ne correspond aux critères/);
  assert.match(workspace, /filterActive: !filtersDefault/);
  assert.match(workspace, /resetFilters/);
  assert.match(helpers, /QUESTION_TYPE_META/);
  assert.doesNotMatch(helpers, /SINGLE_CHOICE.*MULTIPLE_CHOICE.*QUIZ/);
  assert.doesNotMatch(workspace, /from "@\/components\/quiz/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests GQ.5 OK");
