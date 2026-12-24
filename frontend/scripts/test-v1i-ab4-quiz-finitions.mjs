/**
 * V1I.A+B.4 — finitions ergonomiques et fonctionnelles du Quiz avancé.
 *
 * Distingue :
 * - tests exécutés : valeurs par défaut, chronomètre personnalisé, payload ;
 * - vérifications source : cartes GQ, modale, enregistrement, aperçu, lancement.
 *
 * Exécution : node frontend/scripts/test-v1i-ab4-quiz-finitions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ADVANCED_QUIZ_TIMER_PRESETS,
  advancedQuizConfigPayload,
  advancedQuizTimerSelectValue,
  emptyAdvancedQuizDraft,
  isAdvancedQuizCustomTimer,
  snapshotAdvancedQuizConfig,
} from "../lib/advancedQuiz.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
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

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("exécuté — valeurs par défaut des nouveaux quiz", () => {
  const draft = emptyAdvancedQuizDraft();
  assert.equal(draft.playMode, "KNOWLEDGE");
  assert.equal(draft.defaultPoints, 100);
  assert.equal(draft.defaultTimerSec, null);
  assert.equal(draft.shuffleAnswers, false);
  assert.equal(draft.shuffleQuestions, false);
  assert.equal(draft.correctionPolicy, "AFTER_EACH_QUESTION");
  assert.equal(draft.maxAttempts, 1);
  assert.equal(draft.allowTrainingAttempts, false);
  assert.equal(draft.rankingVisibility, "PARTICIPANTS");
  assert.equal(draft.rankingPublishMode, "AUTO");
  const payload = advancedQuizConfigPayload(draft);
  assert.equal(payload.playMode, "KNOWLEDGE");
  assert.equal(payload.defaultTimerSec, null);
  assert.equal(payload.rankingVisibility, "PARTICIPANTS");
  assert.equal(payload.rankingPublishMode, "AUTO");
});

test("exécuté — une config déjà enregistrée n’est pas réécrite par les défauts", () => {
  const saved = {
    ...emptyAdvancedQuizDraft(),
    rankingVisibility: "PRIVATE",
    rankingPublishMode: "MANUAL",
    correctionPolicy: "AFTER_QUIZ",
    playMode: "TIMED",
    defaultTimerSec: 30,
  };
  const snap = snapshotAdvancedQuizConfig(saved);
  assert.equal(snap.rankingVisibility, "PRIVATE");
  assert.equal(snap.rankingPublishMode, "MANUAL");
  assert.equal(snap.correctionPolicy, "AFTER_QUIZ");
  assert.equal(snap.defaultTimerSec, 30);
});

test("exécuté — durée personnalisée distincte des préréglages", () => {
  assert.deepEqual([...ADVANCED_QUIZ_TIMER_PRESETS], [10, 15, 20, 30, 45, 60, 90, 120]);
  assert.equal(advancedQuizTimerSelectValue(30), "30");
  assert.equal(advancedQuizTimerSelectValue(25), "custom");
  assert.equal(advancedQuizTimerSelectValue(null, true), "custom");
  assert.equal(isAdvancedQuizCustomTimer(25), true);
  assert.equal(isAdvancedQuizCustomTimer(30), false);
  assert.equal(advancedQuizTimerSelectValue(30, false), "30");
});

test("source — cartes Quiz avancé alignées sur GQ, libellés visibles", () => {
  const block = read("components/admin/AdvancedQuizBlock.jsx");
  const css = read("components/admin/landing-questions.css");
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  assert.match(block, /landing-question-action/);
  assert.match(block, /landing-question-delete/);
  assert.match(block, /landing-question-card-moves/);
  assert.match(block, /PencilIcon/);
  assert.match(block, /DuplicateIcon/);
  assert.match(block, /TrashIcon/);
  assert.match(block, /Quiz avancé/);
  assert.match(block, /<span>\{locked \? "Consulter" : "Modifier"\}<\/span>/);
  assert.doesNotMatch(block, /landing-questions-add/);
  assert.doesNotMatch(block, /Voir les questions/);
  assert.doesNotMatch(block, />Monter</);
  assert.doesNotMatch(css, /\.landing-quiz-card button/);
  assert.match(workspace, /mergeLandingPlaylist/);
  assert.match(workspace, /canMoveUp=/);
  assert.match(workspace, /landingActivityDisplayPosition/);
  assert.match(workspace, /position=\{quizPosition\}/);
});

test("source — parcours modal unique, pied cohérent, enregistrement config", () => {
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const member = read("components/admin/AdvancedQuizMemberQuestionModal.jsx");
  assert.match(editor, /QuestionEditorDialog/);
  assert.match(editor, /Retour aux questions/);
  assert.doesNotMatch(member, />Annuler</);
  assert.doesNotMatch(member, /Retour aux questions/);
  assert.match(editor, /advanced-quiz-member-save/);
  assert.match(editor, /tab === "config"/);
  assert.match(editor, /Enregistrer la configuration/);
  assert.match(editor, /Configuration enregistrée/);
  assert.match(editor, /notifySuccess: true/);
  assert.match(editor, /saveLockRef/);
  assert.match(editor, /Enregistrement…/);
  assert.match(editor, /QuestionEditorCloseConfirm/);
  assert.match(editor, /Aucun quiz n’est créé à/);
});

test("source — chronomètre personnalisé, aperçu organisateur, lancement masqué", () => {
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const preview = read("components/question-editor/QuestionParticipantPreview.jsx");
  const fields = read("components/question-editor/QuestionEditorFields.jsx");
  assert.match(editor, /Durée personnalisée/);
  assert.match(editor, /showCustomTimer/);
  assert.match(editor, /Aperçu organisateur — avec correction/);
  assert.doesNotMatch(editor, /Aperçu participant/);
  assert.match(preview, /label = "Aperçu participant"/);
  assert.match(fields, /previewLabel/);
  assert.match(editor, /playEnabled \?/);
  assert.match(editor, /advanced-quiz-launch-disabled/);
  assert.doesNotMatch(editor, /simulateur/i);
});

test("source — isolation, playEnabled false, pas de migration Prisma", () => {
  const routes = readFileSync(join(root, "../backend/lib/advancedQuizRoutes.js"), "utf8");
  const service = readFileSync(join(root, "../backend/lib/advancedQuizService.js"), "utf8");
  const server = readFileSync(join(root, "../backend/server.js"), "utf8");
  const schema = readFileSync(join(root, "../backend/prisma/schema.prisma"), "utf8");
  const add = read("components/AjouterQuestionLiveModal.jsx");
  assert.match(routes, /playEnabled: false/);
  assert.match(routes, /ADVANCED_QUIZ_PLAY_DISABLED/);
  assert.match(routes, /action === "LAUNCH"/);
  assert.match(server, /advancedQuizPlayEnabled: false/);
  assert.match(service, /rankingVisibility: "PARTICIPANTS"/);
  assert.match(service, /rankingPublishMode: "AUTO"/);
  assert.match(service, /correctionPolicy: "AFTER_EACH_QUESTION"/);
  assert.match(service, /ADVANCED_QUIZ_PLAY_DISABLED/);
  assert.match(schema, /rankingVisibility String\s+@default\("PRIVATE"\)/);
  assert.doesNotMatch(add, /quizMultiCorrect/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.A+B.4 finitions Quiz avancé");
