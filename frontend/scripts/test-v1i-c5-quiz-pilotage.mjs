/**
 * V1I.C.5 — pilotage régie, détection automatique, participant, absence de commandes GQ.
 * node frontend/scripts/test-v1i-c5-quiz-pilotage.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  advancedQuizAttemptsLabel,
  advancedQuizCatalogStatusLabel,
  advancedQuizIsReady,
  advancedQuizParticipantClosedMessage,
  advancedQuizSelfServiceActions,
  advancedQuizStatusLabel,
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

test("exécuté — détection prêt / incomplet et messages participant", () => {
  assert.equal(advancedQuizIsReady({ status: "DRAFT", ready: false }), false);
  assert.equal(advancedQuizIsReady({ status: "DRAFT", ready: true }), true);
  assert.equal(advancedQuizIsReady({ status: "READY" }), true);
  assert.equal(advancedQuizStatusLabel({ status: "DRAFT", ready: true }), "Prêt");
  assert.equal(advancedQuizStatusLabel({ status: "DRAFT", ready: false }), "Brouillon");
  assert.equal(
    advancedQuizCatalogStatusLabel({ catalogStatus: "PAUSED" }),
    "Les participations sont temporairement suspendues.",
  );
  assert.equal(
    advancedQuizParticipantClosedMessage({ catalogStatus: "FINISHED" }),
    "Les participations à ce quiz sont terminées.",
  );
  assert.equal(
    advancedQuizAttemptsLabel({ attemptsMax: 1, attemptsUsed: 0 }),
    "Une tentative autorisée par participant.",
  );
});

test("exécuté — commandes régie selon l’état", () => {
  assert.equal(advancedQuizSelfServiceActions({ status: "DRAFT", ready: false }).canComplete, true);
  assert.equal(advancedQuizSelfServiceActions({ status: "DRAFT", ready: true }).canOpen, true);
  assert.equal(
    advancedQuizSelfServiceActions({ status: "RUNNING", participationOpen: true }).canPause,
    true,
  );
  assert.equal(
    advancedQuizSelfServiceActions({
      status: "RUNNING",
      participationOpen: false,
      participationClosedAt: "2026-12-25T10:00:00.000Z",
    }).canResume,
    true,
  );
  assert.equal(advancedQuizSelfServiceActions({ status: "FINISHED" }).canConsult, true);
});

test("source — éditeur sans pilotage, régie avec commandes, participant expliqué", () => {
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const regie = read("components/admin/SelfServiceRegieWorkspace.jsx");
  const playlist = read("components/admin/SelfServiceQuizPlaylistCard.jsx");
  const catalog = read("components/SelfServiceJoinCatalog.jsx");
  const play = read("components/AdvancedQuizParticipantPlay.jsx");
  const help = read("lib/advancedQuizHelp.js");
  assert.match(editor, /Questions/);
  assert.match(editor, /Configuration/);
  assert.match(editor, /Aperçu/);
  assert.match(editor, /Modifier le quiz/);
  assert.match(editor, /Consulter le quiz/);
  assert.doesNotMatch(editor, /Marquer prêt/);
  assert.doesNotMatch(editor, /Revenir en brouillon/);
  assert.doesNotMatch(editor, /Ouvrir les participations/);
  assert.doesNotMatch(editor, /Fermer les participations/);
  assert.doesNotMatch(editor, /Arrêt anticipé/);
  assert.doesNotMatch(editor, /advanced-quiz-ss-counts/);
  assert.match(regie, /Compléter le quiz/);
  assert.match(regie, /Ouvrir les participations/);
  assert.match(regie, /Mettre en pause/);
  assert.match(regie, /Reprendre les participations/);
  assert.match(regie, /Terminer le quiz/);
  assert.match(regie, /window.confirm/);
  assert.match(regie, /LANDING_ADMIN_PURPLE_SOFT/);
  assert.match(regie, /#f8fafc/);
  assert.match(playlist, /#f8fafc/);
  assert.match(catalog, /advancedQuizParticipantClosedMessage/);
  assert.match(catalog, /self-service-quiz-closed-/);
  assert.match(catalog, /Les participations à ce quiz sont terminées/);
  assert.match(play, /Tentatives autorisées par participant/);
  assert.match(play, /advanced-quiz-closed-message/);
  assert.match(help, /selfServicePause/);
  assert.match(help, /selfServiceFinish/);
  assert.match(help, /tentatives autorisées par participant/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.C.5 pilotage Quiz avancé Libre-service");
