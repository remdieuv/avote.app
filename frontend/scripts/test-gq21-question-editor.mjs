/**
 * GQ.2.1 — éditeur commun, validations, aperçu local.
 *
 * Distingue :
 * - tests exécutés : helpers questionEditor, payload création / ajout / modification ;
 * - vérifications source : composants partagés, absence d’effet de participation dans l’aperçu.
 *
 * Exécution : node frontend/scripts/test-gq21-question-editor.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  QUESTION_TYPE_META,
  createBlankQuestion,
  validateCreateEventForm,
} from "../lib/createEventForm.js";
import { defaultFormStateForPollKind } from "../lib/forms/formBuilder.js";
import { buildRegiePollEditPayload } from "../lib/regiePollEditPayload.js";
import {
  buildQuestionWritePayload,
  prepareQuestionOptions,
  validateQuestionDraft,
} from "../lib/questionEditor.js";
import { mapQuestionForLivePreview } from "../lib/eventLivePreview.js";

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

test("libellés visibles harmonisés, sans identifiants techniques", () => {
  assert.deepEqual(
    QUESTION_TYPE_META.map((m) => m.label),
    [
      "Choix unique",
      "Choix multiple",
      "Classement par préférence",
      "Échelle de notation",
      "Quiz",
      "Formulaire de contact",
      "Concours",
    ],
  );
  const selector = read("components/question-editor/QuestionTypeSelector.jsx");
  assert.match(selector, /QUESTION_TYPE_META/);
  assert.doesNotMatch(selector, />SINGLE_CHOICE</);
  assert.doesNotMatch(selector, />CONTEST_ENTRY</);
});

test("exécuté — lignes vides ignorées et bonne réponse quiz recalculée", () => {
  const prepared = prepareQuestionOptions({
    type: "QUIZ",
    options: ["Alpha", "  ", "Gamma"],
    quizCorrectOrder: 2,
  });
  assert.equal(prepared.ok, true);
  assert.deepEqual(prepared.labels, ["Alpha", "Gamma"]);
  assert.equal(prepared.quizCorrectOrder, 1);
});

test("exécuté — déclencheur recalculé après ligne vide", () => {
  const prepared = prepareQuestionOptions({
    type: "LEAD",
    options: ["", "Oui", "Non"],
    leadTriggerOrder: 2,
  });
  assert.equal(prepared.ok, true);
  assert.deepEqual(prepared.labels, ["Oui", "Non"]);
  assert.equal(prepared.leadTriggerOrder, 1);
});

test("exécuté — texte > 2000, description > 1000, plus de 32 réponses refusés", () => {
  const long = "Q".repeat(2001);
  assert.equal(validateQuestionDraft({
    question: long,
    type: "SINGLE_CHOICE",
    options: ["A", "B"],
  }).ok, false);
  assert.equal(validateQuestionDraft({
    question: "Question ?",
    description: "D".repeat(1001),
    type: "SINGLE_CHOICE",
    options: ["A", "B"],
  }).ok, false);
  assert.equal(validateQuestionDraft({
    question: "Question ?",
    type: "SINGLE_CHOICE",
    options: Array.from({ length: 33 }, (_, i) => `R${i}`),
  }).ok, false);
});

test("exécuté — texte de démonstration refusé, lot concours obligatoire", () => {
  assert.equal(validateQuestionDraft({
    question: "placeholder",
    type: "SINGLE_CHOICE",
    options: ["A", "B"],
  }).ok, false);
  assert.equal(validateQuestionDraft({
    question: "Participer ?",
    type: "CONTEST_ENTRY",
    options: ["Oui", "Non"],
    contestPrize: "",
    leadTriggerOrder: 0,
    formDefinition: { templateKey: "contest", fields: [] },
  }).ok, false);
});

test("exécuté — payload création / ajout pour les cinq types", () => {
  const base = {
    question: "Quelle est votre préférence ?",
    description: "Précision\nsur deux lignes",
    options: ["A", "", "B"],
    quizCorrectOrder: 2,
    leadTriggerOrder: 2,
    contestPrize: "un vélo",
    contestWinnerCount: 2,
  };
  for (const type of ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "QUIZ"]) {
    const built = buildQuestionWritePayload({ ...base, type });
    assert.equal(built.ok, true, type);
    assert.deepEqual(built.payload.options, ["A", "B"]);
    if (type === "QUIZ") assert.equal(built.payload.quizCorrectOrder, 1);
  }
  for (const type of ["LEAD", "CONTEST_ENTRY"]) {
    const formState = defaultFormStateForPollKind(type);
    const built = buildQuestionWritePayload({
      ...base,
      type,
      options: type === "CONTEST_ENTRY" ? ["Oui", "Non"] : ["Oui", "", "Non"],
      leadTriggerOrder: type === "CONTEST_ENTRY" ? 0 : 2,
      formDefinition: formState.formDefinition,
      formTemplateKey: formState.formTemplateKey,
    });
    assert.equal(built.ok, true, built.error || type);
    assert.equal(built.payload.type, type);
    assert.equal(built.payload.leadTriggerOrder, type === "LEAD" ? 1 : 0);
    assert.ok(built.payload.formDefinition);
    if (type === "CONTEST_ENTRY") {
      assert.equal(built.payload.contestPrize, "un vélo");
    }
  }
});

test("exécuté — modification : description seule n’envoie ni options ni formulaire", () => {
  const formState = defaultFormStateForPollKind("LEAD");
  const formDefinition = formState.formDefinition;
  const built = buildRegiePollEditPayload({
    poll: {
      id: "p1",
      type: "SINGLE_CHOICE",
      leadEnabled: true,
      question: "Rester en contact ?",
      description: "Ancienne",
      voteCount: 0,
      leadsCount: 0,
      formDefinition,
      formTemplateKey: formState.formTemplateKey,
      leadTriggerOptionId: "o1",
      options: [
        { id: "o1", label: "Oui", order: 0 },
        { id: "o2", label: "Non", order: 1 },
      ],
    },
    isLocked: false,
    isLiveConsumed: false,
    question: "Rester en contact ?",
    description: "Nouvelle description",
    draftType: "LEAD",
    optionLabels: ["Oui", "Non"],
    leadTriggerOrder: 0,
    formDefinition,
    formTemplateKey: "contact",
  });
  assert.equal(built.ok, true, built.error);
  assert.equal(built.payload.description, "Nouvelle description");
  assert.equal(built.payload.options, undefined);
  assert.equal(built.payload.formDefinition, undefined);
});

test("exécuté — historique > 32 réponses : description autorisée, ajout refusé", () => {
  const options = Array.from({ length: 34 }, (_, i) => ({
    id: `o${i}`,
    label: `R${i}`,
    order: i,
  }));
  const poll = {
    id: "hist",
    type: "SINGLE_CHOICE",
    question: "Question historique",
    description: "",
    voteCount: 0,
    options,
  };
  const descOnly = buildRegiePollEditPayload({
    poll,
    isLocked: false,
    isLiveConsumed: true,
    question: "Question historique",
    description: "Précision",
    optionLabels: options.map((o) => o.label),
  });
  assert.equal(descOnly.ok, true, descOnly.error);
  assert.equal(descOnly.payload.options, undefined);

  const tooMany = buildRegiePollEditPayload({
    poll,
    isLocked: false,
    isLiveConsumed: true,
    question: "Question historique",
    optionLabels: [...options.map((o) => o.label), "Extra"],
  });
  assert.equal(tooMany.ok, false);
});

test("exécuté — protections votes, contacts, événement verrouillé", () => {
  const voted = buildRegiePollEditPayload({
    poll: {
      id: "p",
      type: "SINGLE_CHOICE",
      voteCount: 2,
      options: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
      ],
    },
    isLocked: false,
    isLiveConsumed: true,
    question: "Nouveau texte",
    draftType: "QUIZ",
    optionLabels: ["A", "B"],
  });
  assert.equal(voted.ok, false);

  const contacts = buildRegiePollEditPayload({
    poll: {
      id: "p",
      type: "SINGLE_CHOICE",
      leadEnabled: true,
      voteCount: 0,
      leadsCount: 1,
      options: [
        { id: "a", label: "Oui" },
        { id: "b", label: "Non" },
      ],
    },
    isLocked: false,
    isLiveConsumed: true,
    question: "Contact ?",
    draftType: "SINGLE_CHOICE",
    optionLabels: ["Oui", "Non"],
  });
  assert.equal(contacts.ok, false);
  assert.match(String(contacts.error), /contacts ou inscriptions/i);

  const locked = buildRegiePollEditPayload({
    poll: { id: "p", type: "SINGLE_CHOICE", voteCount: 0, options: [] },
    isLocked: true,
    question: "Texte",
    optionLabels: ["A", "B"],
  });
  assert.equal(locked.ok, false);
});

test("exécuté — création refuse plus de 32 réponses et conserve la validation existante", () => {
  const q = createBlankQuestion("q1");
  q.question = "Choix ?";
  q.options = Array.from({ length: 33 }, (_, i) => `R${i + 1}`);
  const res = validateCreateEventForm({ eventTitle: "Soirée", questions: [q] });
  assert.equal(res.ok, false);
});

test("exécuté — aperçu reprend texte, description, type et réponses", () => {
  const mapped = mapQuestionForLivePreview({
    question: "  Titre  ",
    description: "Ligne 1\nLigne 2",
    type: "QUIZ",
    options: ["A", "B"],
    quizCorrectOrder: 1,
  }, 0);
  assert.equal(mapped.question, "Titre");
  assert.equal(mapped.description, "Ligne 1\nLigne 2");
  assert.equal(mapped.type, "QUIZ");
  assert.equal(mapped.quizCorrectOrder, 1);
});

test("source — trois éditeurs utilisent les composants communs", () => {
  const create = read("app/admin/page.js");
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const edit = read("components/question-editor/RegieEditQuestionModal.jsx");
  const regie = read("app/admin/event/[eventId]/page.jsx");
  assert.equal(create.includes("QuestionEditorFields"), false);
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  assert.ok(workspace.includes("AjouterQuestionLiveModal"));
  assert.ok(add.includes("QuestionEditorFields"));
  assert.ok(add.includes("QuestionEditorDialog"));
  assert.ok(edit.includes("QuestionEditorFields"));
  assert.ok(regie.includes("RegieEditQuestionModal"));
  assert.ok(regie.includes("AjouterQuestionLiveModal"));
  const options = read("components/question-editor/QuestionOptionsEditor.jsx");
  assert.match(options, /Ajouter en masse/);
});

test("source — aperçu local sans participation réelle", () => {
  const preview = read("components/question-editor/QuestionParticipantPreview.jsx");
  const live = read("components/admin/EventLivePreview.jsx");
  assert.doesNotMatch(preview, /fetch\(|adminFetch|socket\.io|\/polls\/.*vote/i);
  assert.match(live, /preview/);
  assert.match(live, /disabled/);
  assert.doesNotMatch(live, /adminFetch|socket\.io|\/vote/);
});

test("source — éditeur commun : suppression et bonne réponse toujours présentes", () => {
  const options = read("components/question-editor/QuestionOptionsEditor.jsx");
  assert.match(options, /Supprimer la réponse/);
  assert.match(options, /Bonne réponse/);
  const fields = read("components/question-editor/QuestionEditorFields.jsx");
  assert.match(fields, /QuestionTypeSelector/);
  assert.match(fields, /qe-editor-split/);
});

test("source — fenêtre régie à hauteur stable et colonnes à défilement réservé", () => {
  const css = read("components/question-editor/question-editor.css");
  const help = read("lib/questionEditor.js");
  assert.match(css, /\.qe-dialog\s*\{[^}]*height:\s*min\(900px,\s*calc\(100dvh - 1\.5rem\)\)/);
  assert.match(css, /scrollbar-gutter:\s*stable/);
  assert.match(css, /\.qe-dialog-body\s*\{[^}]*overflow:\s*hidden/);
  assert.match(css, /@media \(max-width: 899px\)[\s\S]*\.qe-dialog\s*\{[^}]*height:\s*auto/);
  assert.match(help, /Formulez une question claire pour vos participants\./);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — GQ.2.1 question editor");
