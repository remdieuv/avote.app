/**
 * V1I.A+B.2 — mutualisation GQ et éditeur Quiz avancé.
 *
 * Distingue :
 * - tests exécutés : payload membre, remap multi-réponses, aperçu multi ;
 * - vérifications source : création sans prompt, éditeur dédié, GQ réutilisé,
 *   Quiz indépendant inchangé, isolation et playEnabled.
 *
 * Exécution : node frontend/scripts/test-v1i-ab2-quiz-editor.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prepareAdvancedQuizMemberPayload } from "../lib/advancedQuiz.js";
import { mapQuestionForLivePreview } from "../lib/eventLivePreview.js";
import {
  remapIndexListAfterCompact,
  remapIndexListAfterMove,
  remapIndexListAfterRemove,
} from "../lib/questionOptionList.js";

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

test("exécuté — payload membre ignore les lignes vides et recale plusieurs bonnes réponses", () => {
  const prepared = prepareAdvancedQuizMemberPayload({
    question: "  Pairs ?  ",
    description: "Choisir",
    explanation: "2 et 4",
    options: ["2", "  ", "3", "4"],
    correctOrders: [0, 3],
    points: "50",
    timerSec: "",
  });
  assert.equal(prepared.ok, true);
  assert.deepEqual(prepared.payload.options, ["2", "3", "4"]);
  assert.deepEqual(prepared.payload.correctOrders, [0, 2]);
  assert.equal(prepared.payload.question, "Pairs ?");
  assert.equal(prepared.payload.points, 50);
  assert.equal(prepared.payload.timerSec, null);
});

test("exécuté — payload membre refuse l’absence de bonne réponse", () => {
  const prepared = prepareAdvancedQuizMemberPayload({
    question: "Q",
    options: ["A", "B"],
    correctOrders: [],
  });
  assert.equal(prepared.ok, false);
  assert.match(String(prepared.error), /bonne réponse/);
});

test("exécuté — remap multi-réponses après déplacement, suppression et compactage", () => {
  assert.deepEqual(remapIndexListAfterMove([0, 2], 0, 2), [1, 2]);
  assert.deepEqual(remapIndexListAfterRemove([0, 2], 0), [1]);
  assert.deepEqual(remapIndexListAfterCompact(["A", "", "C"], [0, 2]), [0, 1]);
});

test("exécuté — aperçu indépendant inchangé, aperçu membre multi distinct", () => {
  const independent = mapQuestionForLivePreview(
    {
      question: "Quiz GQ",
      type: "QUIZ",
      options: ["A", "B"],
      quizCorrectOrder: 1,
    },
    0,
  );
  assert.equal(independent.quizCorrectOrder, 1);
  assert.equal(independent.quizCorrectOrders, undefined);
  assert.equal(independent.quizMultiCorrect, undefined);

  const member = mapQuestionForLivePreview(
    {
      question: "Quiz membre",
      type: "QUIZ",
      options: ["A", "B", "C"],
      quizCorrectOrder: 0,
      quizCorrectOrders: [0, 2],
    },
    0,
  );
  assert.deepEqual(member.quizCorrectOrders, [0, 2]);
  assert.equal(member.quizMultiCorrect, true);
});

test("source — création sans prompt, éditeur dédié, trois onglets", () => {
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const create = read("components/admin/AdvancedQuizCreateDialog.jsx");
  assert.doesNotMatch(workspace, /window\.prompt/);
  assert.match(workspace, /AdvancedQuizCreateDialog/);
  assert.match(workspace, /data-state="quiz-editor"/);
  assert.match(create, /Créer un quiz/);
  assert.match(create, /Annuler/);
  assert.match(create, /Le titre du quiz est obligatoire|advanced-quiz-create-title/);
  assert.doesNotMatch(editor, /position:\s*"fixed"/);
  assert.match(editor, /Retour à Gestion des questions/);
  assert.match(editor, /advanced-quiz-tab-\$\{id\}/);
  assert.match(editor, /\["questions", "Questions"\]/);
  assert.match(editor, /\["config", "Configuration"\]/);
  assert.match(editor, /\["preview", "Aperçu"\]/);
  assert.match(editor, /advanced-quiz-questions-empty/);
  assert.match(editor, /advanced-quiz-preview-empty/);
  assert.match(editor, /QuestionParticipantPreview/);
  assert.match(editor, /Informations générales/);
  assert.match(editor, /Règles de jeu/);
  assert.match(editor, /Progression et corrections/);
  assert.match(editor, /Participation et classement/);
  assert.match(editor, /pas encore/);
});

test("source — question membre via éditeur GQ, Quiz indépendant mono-réponse", () => {
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const member = read("components/admin/AdvancedQuizMemberQuestionModal.jsx");
  const fields = read("components/question-editor/QuestionEditorFields.jsx");
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const edit = read("components/question-editor/RegieEditQuestionModal.jsx");
  const options = read("components/question-editor/QuestionOptionsEditor.jsx");
  assert.match(editor, /AdvancedQuizMemberQuestionModal/);
  assert.match(member, /QuestionEditorDialog/);
  assert.match(member, /QuestionEditorFields/);
  assert.match(member, /hideTypeSelector/);
  assert.match(member, /quizMultiCorrect/);
  assert.match(fields, /hideTypeSelector/);
  assert.match(fields, /quizMultiCorrect/);
  assert.doesNotMatch(add, /quizMultiCorrect/);
  assert.doesNotMatch(edit, /quizMultiCorrect/);
  assert.doesNotMatch(add, /hideTypeSelector/);
  assert.match(options, /quizMultiCorrect \? "checkbox" : "radio"/);
  assert.match(options, /Ajouter en masse/);
});

test("source — isolation, playEnabled false, défaut correction nouveaux quiz", () => {
  const routes = readFileSync(
    join(root, "../backend/lib/advancedQuizRoutes.js"),
    "utf8",
  );
  const service = readFileSync(
    join(root, "../backend/lib/advancedQuizService.js"),
    "utf8",
  );
  const server = readFileSync(join(root, "../backend/server.js"), "utf8");
  const schema = readFileSync(join(root, "../backend/prisma/schema.prisma"), "utf8");
  assert.match(routes, /playEnabled: false/);
  assert.match(server, /advancedQuizPlayEnabled: false/);
  assert.match(service, /correctionPolicy: "AFTER_EACH_QUESTION"/);
  assert.match(schema, /correctionPolicy AdvancedQuizCorrectionPolicy @default\(AFTER_QUIZ\)/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.A+B.2 éditeur Quiz avancé");
