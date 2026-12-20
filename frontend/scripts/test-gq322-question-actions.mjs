/**
 * GQ.3.2.2 — actions de gestion des questions.
 *
 * Distingue :
 * - tests exécutés : brouillon, duplication, recherche, gardes réutilisées ;
 * - vérifications source : page, éditeur commun, absence de lancement.
 *
 * Exécution : node frontend/scripts/test-gq322-question-actions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDuplicateQuestionDraft,
  buildDuplicateQuestionText,
  isQuestionHiddenBySearch,
  pollToQuestionEditorDraft,
} from "../lib/landingQuestionDraft.js";
import { filterLandingQuestions } from "../lib/landingQuestions.js";
import { buildQuestionWritePayload } from "../lib/questionEditor.js";
import { buildRegiePollEditPayload } from "../lib/regiePollEditPayload.js";
import { getRegiePlaylistActionState } from "../lib/regiePlaylistGuards.js";
import { QUESTION_TEXT_MAX_LENGTH } from "../lib/questionEditor.js";
import { defaultFormStateForPollKind } from "../lib/forms/formBuilder.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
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

const quizPoll = {
  id: "poll-quiz",
  type: "QUIZ",
  question: "Capitale ?",
  description: "Une seule réponse",
  voteCount: 4,
  quizRevealed: true,
  options: [
    { id: "opt-b", label: "Lyon", order: 1, isCorrect: false },
    { id: "opt-a", label: "Paris", order: 0, isCorrect: true },
  ],
};

const leadForm = defaultFormStateForPollKind("LEAD");
const contestForm = defaultFormStateForPollKind("CONTEST_ENTRY");
leadForm.formDefinition.fields[0].id = "field-email";
contestForm.formDefinition.fields[0].id = "field-phone";

const leadPoll = {
  id: "poll-lead",
  type: "SINGLE_CHOICE",
  leadEnabled: true,
  question: "Vous venez ?",
  leadTriggerOptionId: "lead-yes",
  formTemplateKey: leadForm.formTemplateKey,
  formDefinition: leadForm.formDefinition,
  options: [
    { id: "lead-no", label: "Non", order: 1 },
    { id: "lead-yes", label: "Oui", order: 0 },
  ],
  leadsCount: 2,
};

const contestPoll = {
  id: "poll-contest",
  type: "CONTEST_ENTRY",
  question: "Gagnez un lot",
  contestPrize: "Un lot",
  contestWinnerCount: 3,
  contestDrawsCount: 1,
  formTemplateKey: contestForm.formTemplateKey,
  formDefinition: contestForm.formDefinition,
  leadTriggerOptionId: "contest-yes",
  options: [
    { id: "contest-yes", label: "Je participe", order: 0 },
    { id: "contest-no", label: "Non", order: 1 },
  ],
};

await test("exécuté — duplication quiz conserve la bonne réponse sans identifiants", () => {
  const draft = buildDuplicateQuestionDraft(quizPoll);
  assert.equal(draft.question, "Copie de Capitale ?");
  assert.equal(draft.type, "QUIZ");
  assert.equal(draft.description, "Une seule réponse");
  assert.deepEqual(draft.options, ["Paris", "Lyon"]);
  assert.equal(draft.quizCorrectOrder, 0);
  assert.equal(draft.id, undefined);
  assert.equal(JSON.stringify(draft).includes("opt-a"), false);
  assert.equal(JSON.stringify(draft).includes("poll-quiz"), false);
  const payload = buildQuestionWritePayload(draft);
  assert.equal(payload.ok, true);
  assert.equal(payload.payload.quizCorrectOrder, 0);
  assert.deepEqual(payload.payload.options, ["Paris", "Lyon"]);
  assert.equal(payload.payload.launchNow, undefined);
});

await test("exécuté — duplication Lead conserve le déclencheur et le formulaire", () => {
  const draft = buildDuplicateQuestionDraft(leadPoll);
  assert.equal(draft.type, "LEAD");
  assert.deepEqual(draft.options, ["Oui", "Non"]);
  assert.equal(draft.leadTriggerOrder, 0);
  assert.equal(draft.formTemplateKey, leadForm.formTemplateKey);
  assert.equal(draft.formDefinition.fields[0].id, "field-email");
  assert.notEqual(draft.formDefinition, leadPoll.formDefinition);
  const payload = buildQuestionWritePayload(draft);
  assert.equal(payload.ok, true, payload.error);
  assert.equal(payload.payload.type, "LEAD");
  assert.equal(payload.payload.leadTriggerOrder, 0);
  assert.equal(payload.payload.formDefinition.fields[0].id, "field-email");
  assert.equal(JSON.stringify(payload.payload).includes("lead-yes"), false);
});

await test("exécuté — duplication concours conserve lot, gagnants et formulaire", () => {
  const draft = buildDuplicateQuestionDraft(contestPoll);
  assert.equal(draft.type, "CONTEST_ENTRY");
  assert.equal(draft.contestPrize, "Un lot");
  assert.equal(draft.contestWinnerCount, 3);
  assert.equal(draft.leadTriggerOrder, 0);
  assert.equal(draft.formDefinition.templateKey, contestForm.formTemplateKey);
  const payload = buildQuestionWritePayload(draft);
  assert.equal(payload.ok, true, payload.error);
  assert.equal(payload.payload.contestPrize, "Un lot");
  assert.equal(payload.payload.contestWinnerCount, 3);
});

await test("exécuté — les cinq types se convertissent sans données de participation", () => {
  for (const type of [
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "QUIZ",
    "LEAD",
    "CONTEST_ENTRY",
  ]) {
    const poll =
      type === "LEAD"
        ? leadPoll
        : type === "CONTEST_ENTRY"
          ? contestPoll
          : {
              id: `poll-${type}`,
              type,
              question: `Question ${type}`,
              voteCount: 9,
              options: [
                { id: `${type}-1`, label: "A", order: 0, isCorrect: type === "QUIZ" },
                { id: `${type}-2`, label: "B", order: 1 },
              ],
            };
    const draft = pollToQuestionEditorDraft(poll);
    assert.equal(draft.type, type);
    assert.equal("voteCount" in draft, false);
    assert.equal("leadsCount" in draft, false);
    assert.equal("quizRevealed" in draft, false);
    const copy = buildDuplicateQuestionDraft(poll);
    assert.match(copy.question, /^Copie de /);
  }
});

await test("exécuté — préfixe trop long conserve le texte source", () => {
  const source = "Q".repeat(QUESTION_TEXT_MAX_LENGTH);
  assert.equal(buildDuplicateQuestionText(source), source);
  assert.equal(buildDuplicateQuestionText("Bonjour"), "Copie de Bonjour");
});

await test("exécuté — recherche active peut masquer la nouvelle question", () => {
  assert.equal(
    isQuestionHiddenBySearch(
      "introuvable",
      { question: "Copie de Capitale ?" },
      filterLandingQuestions,
    ),
    true,
  );
  assert.equal(
    isQuestionHiddenBySearch(
      "capitale",
      { question: "Copie de Capitale ?" },
      filterLandingQuestions,
    ),
    false,
  );
});

await test("exécuté — modification du texte n’envoie pas les réponses si inchangées", () => {
  const built = buildRegiePollEditPayload({
    poll: {
      id: "p1",
      type: "SINGLE_CHOICE",
      question: "Ancien",
      description: "Desc",
      voteCount: 0,
      options: [
        { id: "o1", label: "A", order: 0 },
        { id: "o2", label: "B", order: 1 },
      ],
    },
    isLocked: false,
    isLiveConsumed: false,
    question: "Nouveau",
    description: "Desc",
    draftType: "SINGLE_CHOICE",
    optionLabels: ["A", "B"],
    quizCorrectOrder: 0,
    leadTriggerOrder: 0,
  });
  assert.equal(built.ok, true);
  assert.equal(built.payload.question, "Nouveau");
  assert.equal(Object.prototype.hasOwnProperty.call(built.payload, "options"), false);
});

await test("exécuté — suppression TEST renforcée et refus antenne", () => {
  const antenna = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: false,
    isActivePoll: true,
    voteCount: 0,
    status: "DRAFT",
  });
  assert.equal(antenna.canDelete, false);
  assert.match(antenna.deleteBlockedReason, /antenne/i);

  const wipe = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: false,
    isActivePoll: false,
    voteCount: 2,
    status: "CLOSED",
  });
  assert.equal(wipe.canDelete, true);
  assert.equal(wipe.requiresWipeConfirm, true);
});

await test("source — page, éditeur commun, pas de lancement, compteurs, icônes", () => {
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  const page = read("app/admin/events/[eventId]/customization/page.jsx");
  const modal = read("components/AjouterQuestionLiveModal.jsx");
  const css = read("components/admin/landing-questions.css");
  const regie = read("app/admin/event/[eventId]/page.jsx");

  assert.match(page, /onRefresh=\{refreshLandingQuestions\}/);
  assert.match(workspace, /AjouterQuestionLiveModal/);
  assert.match(workspace, /RegieEditQuestionModal/);
  assert.match(workspace, /allowLaunchNow=\{false\}/);
  assert.match(workspace, /Ajouter la question/);
  assert.match(workspace, /Créer la copie/);
  assert.match(workspace, /buildRegiePollEditPayload/);
  assert.match(workspace, /Enregistrer les modifications/);
  assert.match(workspace, /saveLabel="Enregistrer les modifications"/);
  assert.match(workspace, /getRegiePlaylistActionState/);
  assert.match(workspace, /confirmWipeTestData/);
  assert.match(workspace, /QuestionTypeIcon/);
  assert.match(workspace, /landing-question-delete-reason/);
  assert.match(workspace, /busyRef/);
  assert.doesNotMatch(workspace, /launchNow:\s*true/);
  assert.doesNotMatch(workspace, /Ajouter et lancer/);
  assert.doesNotMatch(workspace, /\/open|show-results|display-question/);
  assert.match(modal, /allowLaunchNow = true/);
  assert.match(modal, /launchNow: allowLaunchNow \? Boolean\(launchNow\) : false/);
  assert.match(css, /repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(regie, /AjouterQuestionLiveModal/);
  assert.match(regie, /RegieEditQuestionModal/);
  assert.match(modal, /Ajouter et lancer/);
  const editModal = read("components/question-editor/RegieEditQuestionModal.jsx");
  assert.match(editModal, /saveLabel = "Enregistrer"/);
  assert.doesNotMatch(regie, /saveLabel=/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests GQ.3.2.2 OK");
