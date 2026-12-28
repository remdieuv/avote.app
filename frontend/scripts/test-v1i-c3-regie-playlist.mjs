/**
 * V1I.C.3 — ordre unique questions + Quiz avancés en régie Libre-service.
 * node frontend/scripts/test-v1i-c3-regie-playlist.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  advancedQuizSelfServiceActions,
  eventHasRunningAdvancedQuiz,
  landingPlaylistKeys,
  mergeLandingPlaylist,
  moveLandingPlaylistKeys,
  playlistItemsFromKeys,
  swapLandingPlaylistItems,
  validateLandingPlaylistPermutation,
} from "../lib/advancedQuiz.js";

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

test("exécuté — fusion et déplacement question / quiz", () => {
  const polls = [
    { id: "p1", order: 0, question: "Q1" },
    { id: "p2", order: 2, question: "Q2" },
  ];
  const quizzes = [{ id: "z1", playlistOrder: 1, title: "Quiz", questions: [{ id: "m1" }] }];
  const merged = mergeLandingPlaylist(polls, quizzes);
  assert.deepEqual(
    merged.map((row) => `${row.kind}:${row.id}`),
    ["poll:p1", "quiz:z1", "poll:p2"],
  );
  const afterPoll = swapLandingPlaylistItems(merged, 2, -1);
  assert.deepEqual(
    afterPoll.map((row) => `${row.kind}:${row.id}`),
    ["poll:p1", "poll:p2", "quiz:z1"],
  );
  const afterQuiz = swapLandingPlaylistItems(merged, 1, -1);
  assert.deepEqual(
    afterQuiz.map((row) => `${row.kind}:${row.id}`),
    ["quiz:z1", "poll:p1", "poll:p2"],
  );
  assert.equal(
    merged.some((row) => row.id === "m1"),
    false,
  );
});

test("exécuté — glisser-déposer mixte conserve un quiz comme bloc", () => {
  const polls = [
    { id: "p1", order: 0, question: "Q1" },
    { id: "p2", order: 2, question: "Q2" },
  ];
  const quizzes = [
    { id: "z1", playlistOrder: 1, title: "Quiz", questions: [{ id: "m1" }] },
  ];
  const merged = mergeLandingPlaylist(polls, quizzes);
  const keys = landingPlaylistKeys(merged);
  assert.deepEqual(keys, ["poll:p1", "quiz:z1", "poll:p2"]);
  const dragged = moveLandingPlaylistKeys(keys, 2, 1);
  const valid = validateLandingPlaylistPermutation(keys, keys, dragged);
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.items, [
    { kind: "poll", id: "p1" },
    { kind: "poll", id: "p2" },
    { kind: "quiz", id: "z1" },
  ]);
  assert.equal(
    playlistItemsFromKeys(dragged).some((item) => item.id === "m1"),
    false,
  );
});

test("exécuté — catalogue public conserve l’ordre après filtre", () => {
  const polls = [
    { id: "p1", order: 0, label: "Visible" },
    { id: "p3", order: 3, label: "Encore visible" },
  ];
  const quizzes = [
    { id: "z1", playlistOrder: 1, title: "Ouvert" },
    { id: "z2", playlistOrder: 4, title: "Terminé" },
  ];
  const merged = mergeLandingPlaylist(polls, quizzes);
  assert.deepEqual(
    merged.map((row) => row.id),
    ["p1", "z1", "p3", "z2"],
  );
});

test("exécuté — commandes quiz selon l’état, sans réouverture définitive", () => {
  const draft = advancedQuizSelfServiceActions({ status: "DRAFT" });
  assert.equal(draft.canComplete, true);
  assert.equal(draft.canOpen, false);
  const ready = advancedQuizSelfServiceActions({ status: "READY", ready: true });
  assert.equal(ready.canOpen, true);
  assert.equal(ready.canPause, false);
  const open = advancedQuizSelfServiceActions({
    status: "RUNNING",
    participationOpen: true,
  });
  assert.equal(open.canPause, true);
  assert.equal(open.canFinish, true);
  const paused = advancedQuizSelfServiceActions({
    status: "RUNNING",
    participationOpen: false,
    participationClosedAt: "2026-12-24T10:00:00.000Z",
  });
  assert.equal(paused.canResume, true);
  assert.equal(paused.canFinish, true);
  const closed = advancedQuizSelfServiceActions({
    status: "RUNNING",
    participationOpen: false,
    participationClosedAt: "2026-12-24T10:00:00.000Z",
    finalizeDeadlineAt: "2026-12-24T10:15:00.000Z",
  });
  assert.equal(closed.canResume, false);
  const finished = advancedQuizSelfServiceActions({ status: "FINISHED" });
  assert.equal(finished.canConsult, true);
  assert.equal(finished.canFinish, false);
  assert.equal(eventHasRunningAdvancedQuiz([{ status: "READY" }]), false);
  assert.equal(eventHasRunningAdvancedQuiz([{ status: "RUNNING" }]), true);
});

test("source — régie SS : ordre unique, aperçu déplacé à droite, pas de bloc séparé", () => {
  const regie = read("components/admin/SelfServiceRegieWorkspace.jsx");
  const page = read("app/admin/event/[eventId]/page.jsx");
  const catalog = read("components/SelfServiceJoinCatalog.jsx");
  const joinHub = read("components/JoinLiveHub.jsx");
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  const gestionIdx = regie.indexOf("Gestion de la consultation");
  const activitiesIdx = regie.indexOf("Activités proposées au public");
  const previewIdx = regie.indexOf("Aperçu de la salle publique");
  const previewComponentIdx = regie.indexOf("export function SelfServiceRoomPreview");
  assert.ok(gestionIdx >= 0 && activitiesIdx > gestionIdx);
  assert.ok(previewComponentIdx > activitiesIdx && previewIdx > previewComponentIdx);
  assert.match(page, /<SelfServiceRoomPreview/);
  assert.match(regie, /mergeLandingPlaylist/);
  assert.match(regie, /self-service-quiz-card-/);
  assert.match(regie, /Quiz avancé/);
  assert.match(regie, /Compléter le quiz/);
  assert.match(regie, /Ouvrir les participations/);
  assert.match(regie, /Mettre en pause/);
  assert.match(regie, /Reprendre les participations/);
  assert.match(regie, /Terminer le quiz/);
  assert.match(regie, /Ouverture programmée/);
  assert.match(regie, /\/self-service\/open/);
  assert.match(regie, /\/self-service\/pause/);
  assert.match(regie, /\/self-service\/finish/);
  assert.doesNotMatch(regie, /Questions proposées au public/);
  assert.doesNotMatch(regie, /aria-label="Quiz avancés"/);
  assert.doesNotMatch(regie, /Le Live animé reste fermé/);
  assert.doesNotMatch(regie, /classement|podium/i);
  assert.doesNotMatch(regie, /quiz\.questions\.map/);
  assert.match(page, /File des activités/);
  assert.match(page, /questions-playlist\/reorder/);
  assert.match(page, /SelfServiceQuizPlaylistCard/);
  assert.match(page, /mergeLandingPlaylist/);
  assert.match(page, /playlistVariant=\{isSelfServiceRegie \? "self_service" : "live"\}/);
  assert.match(catalog, /mergeLandingPlaylist/);
  assert.match(catalog, /self-service-mixed-catalog/);
  assert.match(joinHub, /playlistOrder/);
  assert.match(workspace, /movePlaylistItem\(playlist, index, -1\)/);
  assert.match(workspace, /persistMixedOrder/);
  assert.match(workspace, /moveLandingPlaylistKeys/);
  assert.match(workspace, /questions-playlist\/reorder/);
  assert.match(workspace, /\/polls\/reorder/);
});

test("source — Live inchangé pour le pilotage, questions internes absentes", () => {
  const page = read("app/admin/event/[eventId]/page.jsx");
  const liveBlockStart = page.indexOf('data-testid="regie-live-only"');
  assert.ok(liveBlockStart > 0);
  const liveBlock = page.slice(liveBlockStart, liveBlockStart + 4000);
  assert.doesNotMatch(liveBlock, /SelfServiceQuizPlaylistCard/);
  const play = readFileSync(join(root, "../backend/lib/advancedQuizPlay.js"), "utf8");
  assert.match(play, /playlistOrder: Number.isFinite/);
  const left = read("components/admin/SelfServiceQuizPlaylistCard.jsx");
  assert.doesNotMatch(left, /questions\.map/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.C.3 ordre unique régie Libre-service");
