/**
 * GQ.2.3 — cohérence graphique et fonctionnelle de l’éditeur commun.
 *
 * Distingue :
 * - tests exécutés : messages, libellés, comptage, limites, remap quiz / déclencheur ;
 * - vérifications source : éditeur commun, trois contextes, protections, CSS du bouton.
 *
 * Exécution : node frontend/scripts/test-gq23-question-editor.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prepareQuestionOptions } from "../lib/questionEditor.js";
import {
  analyzeBulkOptionImport,
  applyBulkOptionImport,
  bulkAddButtonLabel,
  canAddIndividualOption,
  getOptionSlotUsage,
  remainingBulkOptionSlots,
  remainingOptionSlots,
} from "../lib/questionOptionList.js";
import { getRegiePollEditGuardState } from "../lib/regiePollEditGuards.js";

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

test("exécuté — zone vide : aucun avertissement de ligne vide", () => {
  for (const text of ["", "   ", "\n\n", "  \n  \n"]) {
    const analysis = analyzeBulkOptionImport({
      text,
      options: ["", ""],
      maxOptions: 32,
    });
    assert.equal(analysis.canApply, false);
    assert.equal(analysis.validCount, 0);
    assert.equal(
      analysis.messages.some((m) => /ligne[s]? vide/.test(m)),
      false,
      `message inattendu pour ${JSON.stringify(text)}`,
    );
  }
});

test("exécuté — contenu saisi : messages de lignes vides et doublons conservés", () => {
  const analysis = analyzeBulkOptionImport({
    text: "  Alpha  \n\nBeta\nAlpha\n",
    options: ["Alpha", ""],
    maxOptions: 32,
  });
  assert.deepEqual(analysis.toAdd, ["Beta"]);
  assert.equal(analysis.emptyIgnored, 2);
  assert.ok(analysis.messages.some((m) => /lignes vides ignorées/.test(m)));
  assert.ok(analysis.messages.some((m) => /doublons ignorés/.test(m)));
});

test("exécuté — libellé du bouton pour 0, 1 et plusieurs réponses valides", () => {
  assert.equal(bulkAddButtonLabel(0), "Ajouter les réponses");
  assert.equal(bulkAddButtonLabel(1), "Ajouter la réponse");
  assert.equal(bulkAddButtonLabel(4), "Ajouter les 4 réponses");
  const empty = analyzeBulkOptionImport({
    text: "",
    options: ["A", "B"],
    maxOptions: 32,
  });
  assert.equal(empty.canApply, false);
  assert.equal(bulkAddButtonLabel(empty.validCount), "Ajouter les réponses");
  const one = analyzeBulkOptionImport({
    text: "Gamma",
    options: ["A", "B"],
    maxOptions: 32,
  });
  assert.equal(one.canApply, true);
  assert.equal(one.validCount, 1);
  assert.equal(bulkAddButtonLabel(one.validCount), "Ajouter la réponse");
  const many = analyzeBulkOptionImport({
    text: "C\nD\nE",
    options: ["A", "B"],
    maxOptions: 32,
  });
  assert.equal(many.validCount, 3);
  assert.equal(bulkAddButtonLabel(many.validCount), "Ajouter les 3 réponses");
});

test("exécuté — bouton désactivé si capacité dépassée ou aucune réponse valide", () => {
  const overflow = analyzeBulkOptionImport({
    text: "X\nY\nZ",
    options: Array.from({ length: 30 }, (_, i) => `R${i + 1}`),
    maxOptions: 32,
  });
  assert.equal(overflow.overflow, true);
  assert.equal(overflow.canApply, false);
  assert.equal(overflow.validCount, 3);
  const none = analyzeBulkOptionImport({
    text: "A\nA",
    options: ["A", "B"],
    maxOptions: 32,
  });
  assert.equal(none.validCount, 0);
  assert.equal(none.canApply, false);
});

test("exécuté — comptage commun entre ajout individuel et ajout en masse", () => {
  const draft = ["Paris", "", "Lyon", "  "];
  const slots = getOptionSlotUsage(draft, 32);
  assert.equal(slots.filled, 2);
  assert.equal(slots.empty, 2);
  assert.equal(slots.remaining, 30);
  assert.equal(remainingOptionSlots(draft, 32), 30);
  assert.equal(remainingBulkOptionSlots(draft, 32), 30);
  const bulk = analyzeBulkOptionImport({
    text: "Nantes",
    options: draft,
    maxOptions: 32,
  });
  assert.equal(bulk.filled, slots.filled);
  assert.equal(bulk.remaining, slots.remaining);
  assert.equal(canAddIndividualOption(draft, 32), true);
});

test("exécuté — un champ vide déjà présent peut être renseigné sans nouveau champ", () => {
  const almostFull = [
    ...Array.from({ length: 30 }, (_, i) => `R${i + 1}`),
    "",
    "",
  ];
  const slots = getOptionSlotUsage(almostFull, 32);
  assert.equal(slots.filled, 30);
  assert.equal(slots.empty, 2);
  assert.equal(slots.remaining, 2);
  assert.equal(canAddIndividualOption(almostFull, 32), false);
  assert.equal(remainingBulkOptionSlots(almostFull, 32), 2);
});

test("exécuté — accumulation illimitée de champs vides refusée", () => {
  const start = ["", ""];
  assert.equal(canAddIndividualOption(start, 32), true);
  const manyEmpty = Array.from({ length: 32 }, () => "");
  const slots = getOptionSlotUsage(manyEmpty, 32);
  assert.equal(slots.filled, 0);
  assert.equal(slots.remaining, 32);
  assert.equal(slots.empty, 32);
  assert.equal(canAddIndividualOption(manyEmpty, 32), false);
});

test("exécuté — limites 32 et historique conservées, sans troncature", () => {
  const full = Array.from({ length: 32 }, (_, i) => `R${i + 1}`);
  assert.equal(getOptionSlotUsage(full, 32).remaining, 0);
  assert.equal(canAddIndividualOption(full, 32), false);
  const refused = applyBulkOptionImport({
    options: full.slice(0, 30),
    text: "X\nY\nZ",
    maxOptions: 32,
  });
  assert.equal(refused.ok, false);
  assert.equal(refused.options.length, 30);
  const historical = Array.from({ length: 34 }, (_, i) => `H${i + 1}`);
  assert.equal(getOptionSlotUsage(historical, 34).remaining, 0);
  assert.equal(canAddIndividualOption(historical, 34), false);
  const histBulk = applyBulkOptionImport({
    options: historical,
    text: "Encore",
    maxOptions: 34,
  });
  assert.equal(histBulk.ok, false);
  assert.deepEqual(histBulk.options, historical);
});

test("exécuté — ajout en masse conserve quiz et déclencheur après compactage des vides", () => {
  const applied = applyBulkOptionImport({
    options: ["Oui", "", "Non"],
    quizCorrectOrder: 2,
    leadTriggerOrder: 2,
    text: "Peut-être",
    maxOptions: 32,
  });
  assert.equal(applied.ok, true);
  assert.deepEqual(applied.options, ["Oui", "Non", "Peut-être"]);
  assert.equal(applied.quizCorrectOrder, 1);
  assert.equal(applied.leadTriggerOrder, 1);
  const quiz = prepareQuestionOptions({
    type: "QUIZ",
    options: applied.options,
    quizCorrectOrder: applied.quizCorrectOrder,
  });
  const lead = prepareQuestionOptions({
    type: "LEAD",
    options: applied.options,
    leadTriggerOrder: applied.leadTriggerOrder,
  });
  assert.equal(quiz.ok, true);
  assert.equal(quiz.labels[quiz.quizCorrectOrder], "Non");
  assert.equal(lead.ok, true);
  assert.equal(lead.labels[lead.leadTriggerOrder], "Non");
});

test("exécuté — protections métier inchangées", () => {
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
});

test("source — éditeur commun, bouton et trois contextes", () => {
  const options = read("components/question-editor/QuestionOptionsEditor.jsx");
  const bulk = read("components/question-editor/QuestionOptionsBulkDialog.jsx");
  const fields = read("components/question-editor/QuestionEditorFields.jsx");
  const create = read("app/admin/page.js");
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const edit = read("components/question-editor/RegieEditQuestionModal.jsx");
  const css = read("components/question-editor/question-editor.css");
  assert.match(options, /getOptionSlotUsage/);
  assert.match(options, /canAddIndividualOption/);
  assert.match(options, /Ajouter une réponse/);
  assert.match(options, /Ajouter en masse/);
  assert.match(bulk, /bulkAddButtonLabel\(analysis\.validCount\)/);
  assert.match(bulk, /disabled=\{disabled \|\| !analysis\.canApply\}/);
  assert.match(fields, /QuestionOptionsEditor/);
  assert.match(fields, /onOptionBindingsChange/);
  assert.match(create, /QuestionEditorFields/);
  assert.match(create, /onOptionBindingsChange/);
  assert.match(add, /QuestionEditorFields/);
  assert.match(add, /onOptionBindingsChange/);
  assert.match(edit, /QuestionEditorFields/);
  assert.match(edit, /onOptionBindingsChange/);
  assert.match(edit, /historicalOptionCount/);
  assert.match(css, /\.qe-btn-primary:disabled/);
  assert.match(css, /background:\s*#e2e8f0/);
});

test("source — protections, aperçu et fermeture conservés", () => {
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
  assert.match(bulk, /Escape/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — GQ.2.3 cohérence de l’éditeur commun");
