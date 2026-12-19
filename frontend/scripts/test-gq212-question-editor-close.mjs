/**
 * GQ.2.1.2 — fermeture accidentelle de l’éditeur régie.
 *
 * Distingue :
 * - tests exécutés : détection des modifications par rapport à l’état initial ;
 * - vérifications source : absence de fermeture par l’arrière-plan, confirmation
 *   sur les deux fenêtres, fermeture directe seulement après succès.
 *
 * Exécution : node frontend/scripts/test-gq212-question-editor-close.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createBlankQuestion } from "../lib/createEventForm.js";
import {
  QUESTION_EDITOR_UNSAVED_MESSAGE,
  isQuestionEditorDraftDirty,
  snapshotQuestionEditorDraft,
} from "../lib/questionEditorCloseGuard.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
let failed = 0;

/** @param {string} name @param {() => void} fn */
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

test("exécuté — valeurs initiales par défaut non considérées comme modifications", () => {
  const blank = createBlankQuestion("live-add");
  const baseline = snapshotQuestionEditorDraft(blank);
  assert.equal(isQuestionEditorDraftDirty(baseline, blank), false);
  assert.equal(
    isQuestionEditorDraftDirty(baseline, {
      ...blank,
      formTemplateKey: null,
      formDefinition: null,
    }),
    false,
  );
});

test("exécuté — chaque donnée éditable rend le brouillon modifié", () => {
  const blank = createBlankQuestion("live-add");
  const baseline = snapshotQuestionEditorDraft(blank);
  const cases = [
    { ...blank, type: "QUIZ" },
    { ...blank, question: "Qui marque ?" },
    { ...blank, description: "Précision" },
    { ...blank, options: ["Oui", ""] },
    { ...blank, quizCorrectOrder: 1 },
    { ...blank, leadTriggerOrder: 1 },
    { ...blank, contestPrize: "Un lot" },
    { ...blank, contestWinnerCount: 2 },
    { ...blank, formTemplateKey: "contact" },
    { ...blank, formDefinition: { templateKey: "contact", fields: [] } },
  ];
  for (const draft of cases) {
    assert.equal(isQuestionEditorDraftDirty(baseline, draft), true);
  }
});

test("exécuté — retour à l’état initial annule la modification", () => {
  const initial = {
    type: "LEAD",
    question: "Contact ?",
    description: "",
    options: ["Oui", "Non"],
    quizCorrectOrder: 0,
    leadTriggerOrder: 0,
    contestPrize: "",
    contestWinnerCount: 1,
    formTemplateKey: "contact",
    formDefinition: { b: 2, a: 1 },
  };
  const baseline = snapshotQuestionEditorDraft(initial);
  assert.equal(
    isQuestionEditorDraftDirty(baseline, {
      ...initial,
      formDefinition: { a: 1, b: 2 },
    }),
    false,
  );
  assert.equal(
    isQuestionEditorDraftDirty(baseline, { ...initial, question: "Autre" }),
    true,
  );
});

test("source — clic extérieur, blur et mouseleave ne ferment pas la fenêtre", () => {
  const dialog = read("components/question-editor/QuestionEditorDialog.jsx");
  assert.doesNotMatch(dialog, /e\.target === e\.currentTarget/);
  assert.doesNotMatch(dialog, /onMouseLeave|onBlur|mouseleave/);
  assert.match(dialog, /event\.key === "Escape"/);
  assert.match(dialog, /question-options-bulk/);
  assert.match(dialog, /onClick=\{onClose\}/);
});

test("source — ajout et modification confirment seulement si le brouillon a changé", () => {
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const edit = read("components/question-editor/RegieEditQuestionModal.jsx");
  const confirm = read("components/question-editor/QuestionEditorCloseConfirm.jsx");
  for (const src of [add, edit]) {
    assert.match(src, /isQuestionEditorDraftDirty/);
    assert.match(src, /QuestionEditorCloseConfirm/);
    assert.match(src, /onClose=\{requestClose\}/);
    assert.match(src, /Continuer|requestClose/);
  }
  assert.match(add, /onClose\(\)/);
  assert.match(add, /setErreur/);
  assert.doesNotMatch(add, /requestClose\(\);\s*\} catch/);
  assert.match(confirm, /Continuer l'édition/);
  assert.match(confirm, /Quitter sans enregistrer/);
  assert.match(confirm, /QUESTION_EDITOR_UNSAVED_MESSAGE/);
  assert.equal(
    QUESTION_EDITOR_UNSAVED_MESSAGE,
    "Des modifications n'ont pas été enregistrées. Voulez-vous vraiment quitter cet éditeur ?",
  );
  const page = read("app/admin/event/[eventId]/page.jsx");
  assert.match(page, /setEditPollModalOpen\(false\)/);
  assert.match(page, /setEditModalError\(msg\)/);
});

test("source — mise en page GQ.2.1.1 inchangée", () => {
  const css = read("components/question-editor/question-editor.css");
  assert.match(css, /\.qe-dialog\s*\{[^}]*height:\s*min\(900px,\s*calc\(100dvh - 1\.5rem\)\)/);
  assert.match(css, /scrollbar-gutter:\s*stable/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — GQ.2.1.2 fermeture éditeur");
