/**
 * GQ.3.3 — réorganisation et synchronisation de Gestion des questions.
 *
 * Distingue :
 * - tests exécutés : ordre, disponibilité, permutation, empreinte éditoriale,
 *   coalescence des actualisations, réponses obsolètes ;
 * - vérifications source : commandes, recherche, socket, brouillon, finitions.
 *
 * Aucun test navigateur ni synchronisation entre deux interfaces actives.
 *
 * Exécution : node frontend/scripts/test-gq33-reorder-sync.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LANDING_QUESTIONS_SEARCH_REORDER_HINT,
  landingQuestionDirectionState,
  landingQuestionOrderIds,
  landingQuestionReorderAvailability,
  moveLandingQuestionIds,
  validateLandingQuestionPermutation,
} from "../lib/landingQuestionReorder.js";
import {
  createLandingQuestionsDebounce,
  createLandingQuestionsRefreshController,
  landingQuestionEditorialChanged,
  landingQuestionEditorialFingerprint,
} from "../lib/landingQuestionsSync.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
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

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

const polls = [
  { id: "c", order: 2, question: "C", voteCount: 0 },
  { id: "a", order: 0, question: "A", voteCount: 1 },
  { id: "b", order: 1, question: "B", voteCount: 0 },
];

await test("exécuté — ordre, monter, descendre, première et dernière", () => {
  const ids = landingQuestionOrderIds(polls);
  assert.deepEqual(ids, ["a", "b", "c"]);
  assert.deepEqual(moveLandingQuestionIds(ids, 1, 0), ["b", "a", "c"]);
  assert.deepEqual(moveLandingQuestionIds(ids, 1, 2), ["a", "c", "b"]);
  assert.equal(landingQuestionDirectionState(ids, "a", "up").allowed, false);
  assert.equal(landingQuestionDirectionState(ids, "a", "down").allowed, true);
  assert.equal(landingQuestionDirectionState(ids, "c", "down").allowed, false);
  assert.equal(landingQuestionDirectionState(ids, "c", "up").allowed, true);
});

await test("exécuté — une seule question et recherche active", () => {
  const single = landingQuestionReorderAvailability({ count: 1 });
  assert.equal(single.enabled, false);
  assert.equal(single.canMove, false);
  const search = landingQuestionReorderAvailability({
    count: 3,
    searchActive: true,
  });
  assert.equal(search.canMove, false);
  assert.equal(search.reason, LANDING_QUESTIONS_SEARCH_REORDER_HINT);
  const locked = landingQuestionReorderAvailability({
    count: 3,
    locked: true,
  });
  assert.equal(locked.canMove, false);
  assert.match(locked.reason, /terminé/);
});

await test("exécuté — permutation complète et liste modifiée pendant le déplacement", () => {
  const ids = ["a", "b", "c"];
  const moved = moveLandingQuestionIds(ids, 0, 2);
  const ok = validateLandingQuestionPermutation(ids, ids, moved);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.pollIds, ["b", "c", "a"]);
  const changed = validateLandingQuestionPermutation(ids, ["a", "b", "c", "d"], moved);
  assert.equal(changed.ok, false);
  const incomplete = validateLandingQuestionPermutation(ids, ids, ["a", "b"]);
  assert.equal(incomplete.ok, false);
});

await test("exécuté — un compteur de votes n’est pas une modification éditoriale", () => {
  const before = {
    id: "a",
    question: "Capitale ?",
    description: "Quiz",
    type: "QUIZ",
    voteCount: 0,
    options: [
      { id: "o1", label: "Paris", order: 0, isCorrect: true },
      { id: "o2", label: "Lyon", order: 1, isCorrect: false },
    ],
  };
  const votesOnly = { ...before, voteCount: 4 };
  const edited = { ...before, question: "Capitale de la France ?" };
  assert.equal(landingQuestionEditorialChanged(before, votesOnly), false);
  assert.equal(landingQuestionEditorialChanged(before, edited), true);
  assert.equal(
    landingQuestionEditorialFingerprint(before),
    landingQuestionEditorialFingerprint(votesOnly),
  );
});

await test("exécuté — coalescence, requête unique et notification pendant l’actualisation", async () => {
  let calls = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const controller = createLandingQuestionsRefreshController(async () => {
    calls += 1;
    if (calls === 1) await gate;
    return [`call-${calls}`];
  });
  const first = controller.refresh();
  const second = controller.refresh();
  release();
  const [a, b] = await Promise.all([first, second]);
  assert.equal(calls, 2);
  assert.deepEqual(a, ["call-2"]);
  assert.deepEqual(b, ["call-2"]);
});

await test("exécuté — une réponse obsolète n’écrase pas l’état courant", async () => {
  const controller = createLandingQuestionsRefreshController(async (token) => {
    return { token, current: controller.isCurrent(token) };
  });
  const first = await controller.refresh();
  assert.equal(first.current, true);
  assert.equal(controller.isCurrent(first.token), true);
  const second = await controller.refresh();
  assert.equal(controller.isCurrent(first.token), false);
  assert.equal(second.current, true);
});

await test("exécuté — le debounce regroupe les notifications rapprochées", async () => {
  let fires = 0;
  const debounce = createLandingQuestionsDebounce(20, () => {
    fires += 1;
  });
  debounce.notify();
  debounce.notify();
  debounce.notify();
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(fires, 1);
  debounce.cancel();
});

await test("source — commandes, API existante, socket, brouillon, finitions", () => {
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  const css = read("components/admin/landing-questions.css");
  const page = read("app/admin/events/[eventId]/customization/page.jsx");
  const shell = read("components/admin/LandingAdminShell.jsx");
  const sections = read("lib/landingAdminSections.js");
  const sync = read("components/admin/LandingQuestionsSync.jsx");
  const dialog = read("components/question-editor/QuestionEditorDialog.jsx");
  const pkg = read("package.json");

  assert.match(workspace, /\/polls\/reorder/);
  assert.match(workspace, /pollId, direction/);
  assert.match(workspace, /pollIds: valid\.pollIds/);
  assert.match(workspace, /landing-question-drag-handle/);
  assert.match(workspace, /landing-question-move-up/);
  assert.match(workspace, /landing-question-move-down/);
  assert.match(workspace, /aria-label="Monter la question"/);
  assert.match(workspace, /title="Monter la question"/);
  assert.match(workspace, /aria-label="Descendre la question"/);
  assert.match(workspace, /title="Descendre la question"/);
  assert.match(workspace, /aria-label="Supprimer la question"/);
  assert.match(workspace, /title="Supprimer la question"/);
  assert.match(workspace, /landing-question-card-head/);
  assert.match(workspace, /landing-question-card-moves/);
  assert.match(workspace, /landing-question-delete-lock/);
  assert.match(workspace, /disabled=\{deleteUnavailable\}/);
  assert.match(workspace, /Supprimer cette question de la playlist/);
  assert.match(workspace, /LANDING_QUESTIONS_SEARCH_REORDER_HINT|reorder\.reason/);
  assert.match(workspace, /validateLandingQuestionPermutation/);
  assert.match(workspace, /editDraft/);
  assert.match(workspace, /landingQuestionEditorialChanged/);
  assert.match(workspace, /J’ai consulté la situation/);
  assert.match(workspace, /n’existe plus/);
  assert.match(workspace, /landing-question-delete--active/);
  assert.match(workspace, /syncActive/);
  assert.doesNotMatch(workspace, /setInterval/);
  assert.doesNotMatch(workspace, /launchNow:\s*true/);

  assert.match(css, /landing-question-delete--active/);
  assert.match(css, /#b91c1c/);
  assert.match(css, /grid-template-rows/);
  assert.match(css, /landing-question-drag-handle/);
  assert.match(css, /display: none/);
  assert.match(css, /landing-question-card-moves/);
  assert.match(css, /flex-wrap: nowrap/);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /@media \(max-width: 720px\)/);

  assert.match(page, /scope=live/);
  assert.match(page, /createLandingQuestionsRefreshController/);
  assert.match(page, /syncActive/);
  assert.doesNotMatch(page, /setLandingCoverUrl\(.*scope=live/);

  assert.match(sections, /icon: "≡"/);
  assert.doesNotMatch(sections, /❓/);
  assert.match(shell, /LandingQuestionsNavIcon/);
  assert.match(shell, /s\.id === "questions"/);

  assert.match(sync, /join_event/);
  assert.match(sync, /leave_event/);
  assert.match(sync, /event_live_updated/);
  assert.match(sync, /socket\.disconnect/);
  assert.doesNotMatch(sync, /poll_updated/);

  assert.match(dialog, /\}, \[open\]\);/);
  assert.doesNotMatch(pkg, /dnd-kit|react-beautiful-dnd|sortablejs/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests GQ.3.3 OK");
