/**
 * V1I.C.4 — visibilité indépendante, catalogue, parcours et finitions UI.
 * node frontend/scripts/test-v1i-c4-quiz-finitions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  advancedQuizCatalogVisible,
  advancedQuizCatalogStatusLabel,
  advancedQuizVisibilityLabel,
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

test("exécuté — visibilité catalogue indépendante de l’ouverture", () => {
  assert.equal(
    advancedQuizCatalogVisible({ status: "RUNNING", selfServiceVisible: true, participationOpen: false }),
    true,
  );
  assert.equal(
    advancedQuizCatalogVisible({ status: "RUNNING", selfServiceVisible: false, participationOpen: true }),
    false,
  );
  assert.equal(advancedQuizCatalogVisible({ status: "READY", selfServiceVisible: true }), false);
  assert.equal(advancedQuizCatalogVisible({ status: "DRAFT" }), false);
  assert.equal(advancedQuizVisibilityLabel({ status: "RUNNING", selfServiceVisible: false }), "Masqué");
  assert.equal(advancedQuizVisibilityLabel({ status: "FINISHED", selfServiceVisible: true }), "Visible");
  assert.equal(
    advancedQuizCatalogStatusLabel({ catalogStatus: "CLOSED" }),
    "Participations terminées",
  );
  assert.equal(
    advancedQuizCatalogStatusLabel({ catalogStatus: "PAUSED" }),
    "Participations temporairement suspendues",
  );
  assert.equal(
    advancedQuizCatalogStatusLabel({ catalogStatus: "COMPLETED_BY_PARTICIPANT" }),
    "Quiz terminé",
  );
});

test("source — régie : case visibilité, compteur, fond violet conservé", () => {
  const regie = read("components/admin/SelfServiceRegieWorkspace.jsx");
  const card = read("components/admin/SelfServiceQuizPlaylistCard.jsx");
  assert.match(regie, /advancedQuizCatalogVisible/);
  assert.match(regie, /self-service\/visibility/);
  assert.match(regie, /self-service-quiz-visible-/);
  assert.match(regie, /LANDING_ADMIN_PURPLE_SOFT/);
  assert.match(regie, /advancedQuizRegieStatusLabel/);
  assert.match(regie, /#f8fafc/);
  assert.match(regie, /#dcfce7/);
  assert.match(regie, /#ede9fe/);
  assert.doesNotMatch(regie, /participationOpen\)\s*&&\s*Boolean\(quiz\?\.participationOpen\)/);
  assert.match(card, /advancedQuizVisibilityLabel/);
});

test("source — salle publique, intro, jeu, résultat, consultation", () => {
  const catalog = read("components/SelfServiceJoinCatalog.jsx");
  const play = read("components/AdvancedQuizParticipantPlay.jsx");
  const joinHub = read("components/JoinLiveHub.jsx");
  const catalogHelpers = read("lib/advancedQuiz.js");
  assert.match(catalog, /#f3e8ff/);
  assert.match(catalogHelpers, /Commencer le quiz/);
  assert.match(catalogHelpers, /Reprendre le quiz/);
  assert.match(catalogHelpers, /Consulter mon résultat/);
  assert.match(catalog, /advancedQuizCatalogCardPresentation/);
  assert.match(play, /Commencer le quiz/);
  assert.match(play, /Reprendre le quiz/);
  assert.match(play, /Consulter mon résultat/);
  assert.match(play, /Retour à l’événement/);
  assert.match(play, /consultResult/);
  assert.match(play, /\/attempts\/\$\{encodeURIComponent\(home\.lastAttemptId\)\}/);
  assert.match(play, /Tentative officielle/);
  assert.match(play, /Bonne/);
  assert.doesNotMatch(play, /classement|podium/i);
  assert.match(joinHub, /embedSelfServiceQuiz/);
  assert.match(joinHub, /progressionLigne && !embedSelfServiceQuiz/);
  assert.match(joinHub, /voterSessionId/);
  assert.match(joinHub, /join-mode-test-shell/);
});

test("source — consultation organisateur, textes, mobile, MODE TEST", () => {
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const css = read("components/admin/advanced-quiz-editor.css");
  const help = read("lib/advancedQuizHelp.js");
  const poll = read("components/PollExperience.jsx");
  assert.match(editor, /Consulter le quiz/);
  assert.match(editor, /Modifier le quiz/);
  assert.match(editor, /Questions/);
  assert.match(editor, /Configuration/);
  assert.match(editor, /Aperçu/);
  assert.doesNotMatch(editor, /lot suivant/);
  assert.doesNotMatch(editor, /lorsque le jeu est autorisé/);
  assert.match(editor, /Le classement n’est pas affiché aux participants/);
  assert.match(css, /flex-wrap: nowrap/);
  assert.match(help, /selfServiceVisibility/);
  assert.doesNotMatch(help, /futur lancement/);
  assert.match(poll, /poll-mode-test-shell/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.C.4 finitions Quiz avancé Libre-service");
