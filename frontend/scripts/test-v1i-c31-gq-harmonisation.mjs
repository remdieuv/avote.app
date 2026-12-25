/**
 * V1I.C.3.1 — harmonisation Gestion des questions (fond quiz + numérotation mixte).
 * node frontend/scripts/test-v1i-c31-gq-harmonisation.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ADVANCED_QUIZ_TYPE,
  landingActivityDisplayPosition,
  landingPlaylistDisplayPositionMap,
  landingPlaylistKeys,
  mergeLandingPlaylist,
  moveLandingPlaylistKeys,
  swapLandingPlaylistItems,
  validateLandingPlaylistPermutation,
} from "../lib/advancedQuiz.js";
import {
  LANDING_QUESTION_FILTER_ALL,
  filterLandingQuestions,
  landingQuestionsViewIsFiltered,
  orderedLandingQuestions,
} from "../lib/landingQuestions.js";
import { landingQuestionReorderAvailability } from "../lib/landingQuestionReorder.js";
import {
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
} from "../lib/landingAdminTheme.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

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

const polls = [
  { id: "p1", order: 0, type: "SINGLE_CHOICE", question: "Question classique A", status: "CLOSED" },
  { id: "p2", order: 1, type: "SINGLE_CHOICE", question: "Question classique B", status: "CLOSED" },
  { id: "p3", order: 3, type: "OPEN_TEXT", question: "Question classique C", status: "CLOSED" },
  { id: "p4", order: 4, type: "SINGLE_CHOICE", question: "Question classique D", status: "CLOSED" },
];
const quizzes = [
  { id: "z1", playlistOrder: 2, title: "Quiz avancé", questions: [{ id: "m1" }] },
];

function numberedRows(playlist) {
  const positions = landingPlaylistDisplayPositionMap(playlist);
  return playlist.map((row) => ({
    kind: row.kind,
    id: row.id,
    position: landingActivityDisplayPosition(positions, row.kind, row.id),
  }));
}

function assertContinuous(rows) {
  const numbers = rows.map((row) => row.position);
  assert.deepEqual(
    numbers,
    numbers.map((_, index) => index + 1),
  );
  assert.equal(new Set(numbers).size, numbers.length);
}

function applyPersistedOrder(items, sourcePolls, sourceQuizzes) {
  const nextPolls = sourcePolls.map((poll) => ({ ...poll }));
  const nextQuizzes = sourceQuizzes.map((quiz) => ({ ...quiz }));
  items.forEach((item, index) => {
    if (item.kind === "poll") {
      const poll = nextPolls.find((row) => String(row.id) === String(item.id));
      if (poll) poll.order = index;
    } else {
      const quiz = nextQuizzes.find((row) => String(row.id) === String(item.id));
      if (quiz) quiz.playlistOrder = index;
    }
  });
  return { polls: nextPolls, quizzes: nextQuizzes };
}

function visibleGqItems({ polls: sourcePolls, quizzes: sourceQuizzes, typeFilter }) {
  const ordered = orderedLandingQuestions(sourcePolls);
  const quizList = Array.isArray(sourceQuizzes) ? sourceQuizzes : [];
  const filters = {
    type: typeFilter,
    status: LANDING_QUESTION_FILTER_ALL,
    votes: LANDING_QUESTION_FILTER_ALL,
  };
  const viewFiltered = landingQuestionsViewIsFiltered("", filters);
  const mixedView = quizList.length > 0 && !viewFiltered;
  if (mixedView) return mergeLandingPlaylist(ordered, quizList);
  if (typeFilter === ADVANCED_QUIZ_TYPE) {
    return quizList.map((quiz) => ({ kind: "quiz", id: String(quiz.id), quiz }));
  }
  return filterLandingQuestions(ordered, "", filters, {}).map((poll) => ({
    kind: "poll",
    id: String(poll.id),
    poll,
  }));
}

test("exécuté — numérotation continue sans doublon sur l’ordre mixte", () => {
  const merged = mergeLandingPlaylist(orderedLandingQuestions(polls), quizzes);
  const rows = numberedRows(merged);
  assert.deepEqual(
    rows.map((row) => `${row.position}:${row.kind}:${row.id}`),
    ["1:poll:p1", "2:poll:p2", "3:quiz:z1", "4:poll:p3", "5:poll:p4"],
  );
  assertContinuous(rows);
  const pollOnly = orderedLandingQuestions(polls).map((poll) => poll.landingPosition);
  assert.deepEqual(pollOnly, [1, 2, 3, 4]);
  assert.notDeepEqual(
    rows.filter((row) => row.kind === "poll").map((row) => row.position),
    pollOnly,
  );
});

test("exécuté — après déplacement par flèches, numéros recalés", () => {
  const merged = mergeLandingPlaylist(orderedLandingQuestions(polls), quizzes);
  const afterQuizUp = swapLandingPlaylistItems(merged, 2, -1);
  const persisted = applyPersistedOrder(afterQuizUp, polls, quizzes);
  const refreshed = mergeLandingPlaylist(
    orderedLandingQuestions(persisted.polls),
    persisted.quizzes,
  );
  const rows = numberedRows(refreshed);
  assert.deepEqual(
    rows.map((row) => `${row.position}:${row.kind}:${row.id}`),
    ["1:poll:p1", "2:quiz:z1", "3:poll:p2", "4:poll:p3", "5:poll:p4"],
  );
  assertContinuous(rows);
});

test("exécuté — après glisser-déposer, numéros recalés", () => {
  const merged = mergeLandingPlaylist(orderedLandingQuestions(polls), quizzes);
  const keys = landingPlaylistKeys(merged);
  const dragged = moveLandingPlaylistKeys(keys, 4, 0);
  const valid = validateLandingPlaylistPermutation(keys, keys, dragged);
  assert.equal(valid.ok, true);
  const persisted = applyPersistedOrder(valid.items, polls, quizzes);
  const refreshed = mergeLandingPlaylist(
    orderedLandingQuestions(persisted.polls),
    persisted.quizzes,
  );
  const rows = numberedRows(refreshed);
  assert.deepEqual(
    rows.map((row) => `${row.position}:${row.kind}:${row.id}`),
    ["1:poll:p4", "2:poll:p1", "3:poll:p2", "4:quiz:z1", "5:poll:p3"],
  );
  assertContinuous(rows);
});

test("exécuté — après actualisation, l’ordre persisté conserve les numéros", () => {
  const merged = mergeLandingPlaylist(orderedLandingQuestions(polls), quizzes);
  const moved = swapLandingPlaylistItems(merged, 0, 1);
  const persisted = applyPersistedOrder(moved, polls, quizzes);
  const firstLoad = numberedRows(
    mergeLandingPlaylist(orderedLandingQuestions(persisted.polls), persisted.quizzes),
  );
  const secondLoad = numberedRows(
    mergeLandingPlaylist(orderedLandingQuestions(persisted.polls), persisted.quizzes),
  );
  assert.deepEqual(firstLoad, secondLoad);
  assertContinuous(firstLoad);
});

test("exécuté — filtres Tout, Questions et Quiz gardent la position générale", () => {
  const all = visibleGqItems({
    polls,
    quizzes,
    typeFilter: LANDING_QUESTION_FILTER_ALL,
  });
  const allPositions = landingPlaylistDisplayPositionMap(
    mergeLandingPlaylist(orderedLandingQuestions(polls), quizzes),
  );
  assert.deepEqual(
    all.map((row) => landingActivityDisplayPosition(allPositions, row.kind, row.id)),
    [1, 2, 3, 4, 5],
  );

  const questionsOnly = visibleGqItems({
    polls,
    quizzes,
    typeFilter: "SINGLE_CHOICE",
  });
  assert.deepEqual(
    questionsOnly.map((row) =>
      landingActivityDisplayPosition(allPositions, row.kind, row.id),
    ),
    [1, 2, 5],
  );

  const quizOnly = visibleGqItems({
    polls,
    quizzes,
    typeFilter: ADVANCED_QUIZ_TYPE,
  });
  assert.deepEqual(
    quizOnly.map((row) =>
      landingActivityDisplayPosition(allPositions, row.kind, row.id),
    ),
    [3],
  );

  const filteredMoves = landingQuestionReorderAvailability({
    locked: false,
    searchActive: false,
    filterActive: true,
    count: 5,
    busy: false,
  });
  assert.equal(filteredMoves.canMove, false);
  const allMoves = landingQuestionReorderAvailability({
    locked: false,
    searchActive: false,
    filterActive: false,
    count: 5,
    busy: false,
  });
  assert.equal(allMoves.canMove, true);
});

test("exécuté — événement sans Quiz avancé conserve la numérotation classique", () => {
  const ordered = orderedLandingQuestions(polls);
  assert.deepEqual(
    ordered.map((poll) => poll.landingPosition),
    [1, 2, 3, 4],
  );
  const merged = mergeLandingPlaylist(ordered, []);
  assert.deepEqual(
    numberedRows(merged).map((row) => row.position),
    [1, 2, 3, 4],
  );
});

test("source — fond violet des cartes quiz GQ, questions classiques inchangées", () => {
  const block = read("components/admin/AdvancedQuizBlock.jsx");
  const card = read("components/admin/SelfServiceQuizPlaylistCard.jsx");
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  const questionCardStart = workspace.indexOf("export function LandingQuestionCard");
  const questionCardEnd = workspace.indexOf("function LandingQuestionDragHandle");
  const questionCard = workspace.slice(questionCardStart, questionCardEnd);
  assert.match(block, /background: LANDING_ADMIN_PURPLE_SOFT/);
  assert.match(block, /borderColor: LANDING_ADMIN_PURPLE_BORDER/);
  assert.match(card, /LANDING_ADMIN_PURPLE_SOFT/);
  assert.match(card, /#f8fafc/);
  assert.equal(LANDING_ADMIN_PURPLE_SOFT, "#f3e8ff");
  assert.equal(LANDING_ADMIN_PURPLE_BORDER, "#ddd6fe");
  assert.match(block, /reorderHandle/);
  assert.match(block, /landing-advanced-quiz-move-up/);
  assert.match(block, /landing-advanced-quiz-move-down/);
  const questionCardStyle = questionCard.slice(
    questionCard.indexOf("style={{"),
    questionCard.indexOf("landing-question-card-head"),
  );
  assert.match(questionCardStyle, /\.\.\.landingAdminCardStyle/);
  assert.match(questionCardStyle, /padding: "0.9rem 1rem"/);
  assert.doesNotMatch(questionCardStyle, /LANDING_ADMIN_PURPLE_SOFT/);
});

test("source — persistance mixte inchangée, commandes et filtres branchés", () => {
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  assert.match(workspace, /questions-playlist\/reorder/);
  assert.match(workspace, /\/polls\/reorder/);
  assert.match(workspace, /persistMixedOrder/);
  assert.match(workspace, /landingActivityDisplayPosition/);
  assert.match(workspace, /landingPlaylistDisplayPositionMap/);
  assert.match(workspace, /canMove=\{!eventLocked && !viewFiltered\}/);
  assert.match(workspace, /movePlaylistItem\(playlist, index, -1\)/);
  assert.match(workspace, /value=\{ADVANCED_QUIZ_TYPE\}/);
  assert.match(workspace, /Tous les types/);
  const css = read("components/admin/landing-questions.css");
  assert.match(css, /@media \(max-width: 720px\)/);
  assert.match(css, /\.landing-question-drag-handle \{\n    display: none;/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.C.3.1 harmonisation Gestion des questions");
