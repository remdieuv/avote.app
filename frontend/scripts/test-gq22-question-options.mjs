/**
 * GQ.2.2 — ajout en masse et réorganisation des réponses.
 *
 * Distingue :
 * - tests exécutés : parsing, capacité, doublons, déplacement, remap quiz / déclencheur ;
 * - vérifications source : éditeur commun, trois contextes, protections, fermeture.
 *
 * Exécution : node frontend/scripts/test-gq22-question-options.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createBlankQuestion } from "../lib/createEventForm.js";
import {
  isQuestionEditorDraftDirty,
  snapshotQuestionEditorDraft,
} from "../lib/questionEditorCloseGuard.js";
import { prepareQuestionOptions } from "../lib/questionEditor.js";
import {
  analyzeBulkOptionImport,
  applyBulkOptionImport,
  bulkAddButtonLabel,
  compactEmptyOptionRows,
  moveQuestionOption,
  remainingBulkOptionSlots,
  remapIndexAfterMove,
  remapIndexAfterRemove,
} from "../lib/questionOptionList.js";
import { getRegiePollEditGuardState } from "../lib/regiePollEditGuards.js";
import { getQuizCorrectAnswerEditStatus } from "../lib/regieQuizEdit.js";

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

test("exécuté — lignes vides, espaces et doublons ignorés, ordre conservé", () => {
  const analysis = analyzeBulkOptionImport({
    text: "  Alpha  \n\nBeta\nAlpha\n  Beta \nGamma\n",
    options: ["Alpha", ""],
    maxOptions: 32,
  });
  assert.deepEqual(analysis.toAdd, ["Beta", "Gamma"]);
  assert.equal(analysis.emptyIgnored, 2);
  assert.equal(analysis.duplicateInPaste, 2);
  assert.equal(analysis.duplicateExisting, 1);
  assert.equal(analysis.validCount, 2);
  assert.equal(analysis.canApply, true);
  assert.ok(analysis.messages.some((m) => /vides ignorées/.test(m)));
  assert.ok(analysis.messages.some((m) => /doublons ignorés/.test(m)));
});

test("exécuté — ajout en masse conserve les réponses existantes et leur ordre", () => {
  const applied = applyBulkOptionImport({
    options: ["Déjà là", "", "Suite"],
    quizCorrectOrder: 2,
    leadTriggerOrder: 2,
    text: "Nouvelle\nDéjà là",
    maxOptions: 32,
  });
  assert.equal(applied.ok, true);
  assert.deepEqual(applied.options, ["Déjà là", "Suite", "Nouvelle"]);
  assert.equal(applied.quizCorrectOrder, 1);
  assert.equal(applied.leadTriggerOrder, 1);
});

test("exécuté — les lignes vides du brouillon ne consomment pas la capacité", () => {
  const options = ["A", "", "B", ""];
  assert.equal(remainingBulkOptionSlots(options, 32), 30);
  const applied = applyBulkOptionImport({
    options,
    quizCorrectOrder: 0,
    leadTriggerOrder: 0,
    text: Array.from({ length: 30 }, (_, i) => `N${i + 1}`).join("\n"),
    maxOptions: 32,
  });
  assert.equal(applied.ok, true);
  assert.equal(applied.options.length, 32);
  assert.equal(applied.options[0], "A");
  assert.equal(applied.options[1], "B");
});

test("exécuté — dépassement de 32 refusé sans troncature", () => {
  const options = Array.from({ length: 30 }, (_, i) => `R${i + 1}`);
  const analysis = analyzeBulkOptionImport({
    text: "X\nY\nZ",
    options,
    maxOptions: 32,
  });
  assert.equal(analysis.overflow, true);
  assert.equal(analysis.canApply, false);
  assert.equal(analysis.validCount, 3);
  assert.equal(analysis.remaining, 2);
  assert.match(analysis.messages.join(" "), /Impossible d’ajouter 3 réponses/);
  const applied = applyBulkOptionImport({
    options,
    text: "X\nY\nZ",
    maxOptions: 32,
  });
  assert.equal(applied.ok, false);
  assert.deepEqual(applied.options, options);
});

test("exécuté — historique au-delà de 32 : aucun ajout, données conservées", () => {
  const options = Array.from({ length: 34 }, (_, i) => `H${i + 1}`);
  assert.equal(remainingBulkOptionSlots(options, 34), 0);
  const applied = applyBulkOptionImport({
    options,
    text: "Encore",
    maxOptions: 34,
  });
  assert.equal(applied.ok, false);
  assert.deepEqual(applied.options, options);
});

test("exécuté — ajout vide refusé", () => {
  const analysis = analyzeBulkOptionImport({
    text: "  \n\n",
    options: ["A", "B"],
    maxOptions: 32,
  });
  assert.equal(analysis.canApply, false);
  assert.equal(analysis.validCount, 0);
  assert.equal(bulkAddButtonLabel(0), "Ajouter les 0 réponses");
  assert.equal(bulkAddButtonLabel(3), "Ajouter les 3 réponses");
});

test("exécuté — réorganisation conserve le contenu et suit la bonne réponse", () => {
  const moved = moveQuestionOption(
    {
      options: ["Alpha", "Bravo", "Charlie"],
      quizCorrectOrder: 2,
      leadTriggerOrder: 0,
    },
    2,
    0,
  );
  assert.equal(moved.moved, true);
  assert.deepEqual(moved.options, ["Charlie", "Alpha", "Bravo"]);
  assert.equal(moved.quizCorrectOrder, 0);
  assert.equal(moved.leadTriggerOrder, 1);
  assert.equal(moved.options[moved.quizCorrectOrder], "Charlie");
  assert.equal(moved.options[moved.leadTriggerOrder], "Alpha");
});

test("exécuté — remap d’index après déplacement et suppression", () => {
  assert.equal(remapIndexAfterMove(1, 1, 3), 3);
  assert.equal(remapIndexAfterMove(2, 0, 2), 1);
  assert.equal(remapIndexAfterMove(0, 2, 0), 1);
  assert.equal(remapIndexAfterRemove(2, 0, 2), 1);
  assert.equal(remapIndexAfterRemove(1, 1, 2), 0);
  const compacted = compactEmptyOptionRows(["", "Oui", "Non"], 2, 1);
  assert.deepEqual(compacted.options, ["Oui", "Non"]);
  assert.equal(compacted.quizCorrectOrder, 1);
  assert.equal(compacted.leadTriggerOrder, 0);
});

test("exécuté — enregistrement après réorganisation garde quiz et déclencheur", () => {
  const moved = moveQuestionOption(
    {
      options: ["Oui", "Non", "Peut-être"],
      quizCorrectOrder: 1,
      leadTriggerOrder: 2,
    },
    1,
    0,
  );
  const quiz = prepareQuestionOptions({
    type: "QUIZ",
    options: moved.options,
    quizCorrectOrder: moved.quizCorrectOrder,
  });
  const lead = prepareQuestionOptions({
    type: "LEAD",
    options: moved.options,
    leadTriggerOrder: moved.leadTriggerOrder,
  });
  assert.equal(quiz.ok, true);
  assert.equal(quiz.labels[quiz.quizCorrectOrder], "Non");
  assert.equal(lead.ok, true);
  assert.equal(lead.labels[lead.leadTriggerOrder], "Peut-être");
});

test("exécuté — ajout en masse et réorganisation rendent le brouillon modifié", () => {
  const blank = createBlankQuestion("live-add");
  const baseline = snapshotQuestionEditorDraft(blank);
  const bulk = applyBulkOptionImport({
    ...blank,
    text: "Paris\nLyon",
    maxOptions: 32,
  });
  assert.equal(
    isQuestionEditorDraftDirty(baseline, { ...blank, options: bulk.options }),
    true,
  );
  const moved = moveQuestionOption(
    { options: ["A", "B", "C"], quizCorrectOrder: 0, leadTriggerOrder: 0 },
    0,
    2,
  );
  assert.equal(
    isQuestionEditorDraftDirty(
      snapshotQuestionEditorDraft({ options: ["A", "B", "C"] }),
      { options: moved.options },
    ),
    true,
  );
});

test("exécuté — protections métier : réponses verrouillées après votes", () => {
  const voted = getRegiePollEditGuardState({
    isLocked: false,
    voteCount: 2,
    allowsOptionEdit: true,
  });
  assert.equal(voted.canEditOptions, false);
  const locked = getRegiePollEditGuardState({
    isLocked: true,
    voteCount: 0,
    allowsOptionEdit: true,
  });
  assert.equal(locked.canEditOptions, false);
  const open = getRegiePollEditGuardState({
    isLocked: false,
    voteCount: 0,
    allowsOptionEdit: true,
  });
  assert.equal(open.canEditOptions, true);
});

test("exécuté — statut quiz suit le libellé après réorganisation du brouillon", () => {
  const poll = {
    options: [
      { label: "Alice", isCorrect: false },
      { label: "Bob", isCorrect: true },
    ],
  };
  const st = getQuizCorrectAnswerEditStatus({
    poll,
    draftOrder: 0,
    draftLabels: ["Bob", "Alice"],
  });
  assert.equal(st.savedLabel, "Bob");
  assert.equal(st.draftLabel, "Bob");
  assert.equal(st.draftPending, true);
});

test("source — ajout en masse et réorganisation dans l’éditeur commun", () => {
  const options = read("components/question-editor/QuestionOptionsEditor.jsx");
  const bulk = read("components/question-editor/QuestionOptionsBulkDialog.jsx");
  const fields = read("components/question-editor/QuestionEditorFields.jsx");
  const create = read("app/admin/page.js");
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const edit = read("components/question-editor/RegieEditQuestionModal.jsx");
  assert.match(options, /Ajouter en masse/);
  assert.match(options, /Monter la réponse/);
  assert.match(options, /Descendre la réponse/);
  assert.match(options, /qe-drag-handle/);
  assert.match(options, /moveQuestionOption/);
  assert.match(options, /applyBulkOptionImport/);
  assert.match(bulk, /Ajouter des réponses en masse/);
  assert.match(bulk, /Saisissez ou collez une réponse par ligne/);
  assert.match(bulk, /Places restantes/);
  assert.match(bulk, /bulkAddButtonLabel/);
  assert.match(fields, /QuestionOptionsEditor/);
  assert.match(fields, /onOptionBindingsChange/);
  assert.match(create, /QuestionEditorFields/);
  assert.match(create, /onOptionBindingsChange/);
  assert.doesNotMatch(create, /importerOptionsEnMasse|importMasseTexte/);
  assert.match(add, /QuestionEditorFields/);
  assert.match(add, /onOptionBindingsChange/);
  assert.match(edit, /QuestionEditorFields/);
  assert.match(edit, /onOptionBindingsChange/);
});

test("source — protections, aperçu et fermeture GQ.2.1.2 conservés", () => {
  const options = read("components/question-editor/QuestionOptionsEditor.jsx");
  const dialog = read("components/question-editor/QuestionEditorDialog.jsx");
  const bulk = read("components/question-editor/QuestionOptionsBulkDialog.jsx");
  const fields = read("components/question-editor/QuestionEditorFields.jsx");
  assert.match(options, /const blocked = disabled \|\| locked \|\| fixedContest/);
  assert.match(options, /const canBulk = !blocked && remainingBulk > 0/);
  assert.match(fields, /locked=\{!canEditOptions\}/);
  assert.match(fields, /QuestionParticipantPreview/);
  assert.match(dialog, /question-options-bulk/);
  assert.match(dialog, /event\.key === "Escape"/);
  assert.doesNotMatch(dialog, /e\.target === e\.currentTarget/);
  assert.match(bulk, /Escape/);
  assert.match(bulk, /onCancel/);
  const css = read("components/question-editor/question-editor.css");
  assert.match(css, /\.qe-dialog\s*\{[^}]*height:\s*min\(900px,\s*calc\(100dvh - 1\.5rem\)\)/);
  assert.match(css, /scrollbar-gutter:\s*stable/);
  assert.match(css, /\.qe-drag-handle\s*\{[^}]*display:\s*none/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — GQ.2.2 ajout en masse et réorganisation");
