/**
 * V1I.A+B.3 — parcours unifié création / modification du Quiz avancé.
 *
 * Distingue :
 * - tests exécutés : onglet par défaut, brouillon vide, titre obligatoire,
 *   détection des modifications de configuration ;
 * - vérifications source : une seule modale, liste conservée, GQ réutilisé,
 *   pas de prompt, Quiz indépendant et playEnabled inchangés.
 *
 * Exécution : node frontend/scripts/test-v1i-ab3-quiz-modale.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ADVANCED_QUIZ_TITLE_REQUIRED,
  advancedQuizConfigPayload,
  advancedQuizDefaultTab,
  emptyAdvancedQuizDraft,
  isAdvancedQuizConfigDirty,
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

test("exécuté — création ouvre Configuration, modification ouvre Questions", () => {
  assert.equal(advancedQuizDefaultTab(true), "config");
  assert.equal(advancedQuizDefaultTab(false), "questions");
});

test("exécuté — brouillon local vide, titre obligatoire, config comparable", () => {
  const draft = emptyAdvancedQuizDraft();
  assert.equal(draft.title, "");
  assert.equal(draft.correctionPolicy, "AFTER_EACH_QUESTION");
  assert.equal(ADVANCED_QUIZ_TITLE_REQUIRED, "Le titre du quiz est obligatoire.");
  assert.equal(advancedQuizConfigPayload(draft).title, "");
  const baseline = snapshotAdvancedQuizConfig(draft);
  assert.equal(isAdvancedQuizConfigDirty(baseline, draft), false);
  assert.equal(
    isAdvancedQuizConfigDirty(baseline, { ...draft, title: "Culture générale" }),
    true,
  );
});

test("source — une seule modale, liste conservée, pas de fenêtre titre ni plein écran", () => {
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const block = read("components/admin/AdvancedQuizBlock.jsx");
  assert.equal(existsSync(join(root, "components/admin/AdvancedQuizCreateDialog.jsx")), false);
  assert.doesNotMatch(workspace, /window\.prompt/);
  assert.doesNotMatch(workspace, /AdvancedQuizCreateDialog/);
  assert.doesNotMatch(workspace, /data-state="quiz-editor"/);
  assert.match(workspace, /creating=\{quizEditor\?\.mode === "create"\}/);
  assert.match(workspace, /open=\{Boolean\(quizEditor\)\}/);
  assert.match(workspace, /landing-questions-list/);
  assert.match(block, /Modifier/);
  assert.match(editor, /QuestionEditorDialog/);
  assert.match(editor, /Créer un quiz/);
  assert.match(editor, /Modifier le quiz/);
  assert.match(editor, /advancedQuizDefaultTab/);
  assert.match(editor, /Aucun quiz n’est créé à/);
  assert.match(editor, /Enregistrer le brouillon/);
  assert.match(editor, /QuestionEditorCloseConfirm/);
  assert.match(editor, /qe-btn qe-btn-primary/);
  assert.doesNotMatch(editor, /Retour à Gestion des questions/);
  assert.doesNotMatch(editor, /window\.prompt/);
});

test("source — question membre dans le parcours du quiz, éditeur GQ réutilisé", () => {
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const member = read("components/admin/AdvancedQuizMemberQuestionModal.jsx");
  const fields = read("components/question-editor/QuestionEditorFields.jsx");
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const edit = read("components/question-editor/RegieEditQuestionModal.jsx");
  assert.match(editor, /AdvancedQuizMemberQuestionModal/);
  assert.match(editor, /Retour aux questions/);
  assert.match(member, /QuestionEditorFields/);
  assert.match(member, /hideTypeSelector/);
  assert.match(member, /quizMultiCorrect/);
  assert.doesNotMatch(member, /QuestionEditorDialog/);
  assert.match(fields, /hideTypeSelector/);
  assert.doesNotMatch(add, /quizMultiCorrect/);
  assert.doesNotMatch(edit, /quizMultiCorrect/);
});

test("source — isolation, playEnabled false, Quiz indépendant inchangé", () => {
  const routes = readFileSync(join(root, "../backend/lib/advancedQuizRoutes.js"), "utf8");
  const server = readFileSync(join(root, "../backend/server.js"), "utf8");
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const schema = readFileSync(join(root, "../backend/prisma/schema.prisma"), "utf8");
  assert.match(routes, /playEnabled: false/);
  assert.match(server, /advancedQuizPlayEnabled: false/);
  assert.doesNotMatch(add, /quizMultiCorrect/);
  assert.match(schema, /model AdvancedQuiz/);
  assert.doesNotMatch(schema, /migration V1I/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.A+B.3 parcours Quiz avancé");
