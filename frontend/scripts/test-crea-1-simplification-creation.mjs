/**
 * CREA.1 — création d’événement séparée de la préparation des questions.
 * Exécution : node frontend/scripts/test-crea-1-simplification-creation.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCreateEventPrepChecklist,
  createBlankQuestion,
  listPreparedCreateQuestions,
  parseCreateEventDraft,
  validateCreateEventForm,
} from "../lib/createEventForm.js";
import { landingAdminHref } from "../lib/landingAdminSections.js";
import { CREATE_EVENT_AFTER_FOOTNOTE } from "../lib/testModeActivationCopy.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
let failed = 0;

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

test("création autorisée sans question", () => {
  const res = validateCreateEventForm({ eventTitle: "Assemblée", questions: [] });
  assert.equal(res.ok, true);
});

test("brouillon sans questions conservé, questions préparées listées", () => {
  const parsed = parseCreateEventDraft({
    eventTitle: "Brouillon",
    eventDescription: "Desc",
    questions: [],
  });
  assert.equal(parsed?.eventTitle, "Brouillon");
  assert.deepEqual(parsed?.questions, []);

  const rating = parseCreateEventDraft({
    eventTitle: "Notes",
    questions: [
      {
        id: "q-1",
        question: "Note ?",
        type: "RATING",
        options: ["1", "2", "3", "4", "5"],
        ratingScale: "1_5",
      },
    ],
  });
  assert.equal(rating?.questions[0].type, "RATING");

  const prepared = listPreparedCreateQuestions([
    createBlankQuestion("q-empty"),
    {
      ...createBlankQuestion("q-ok"),
      question: "Choix ?",
      options: ["Oui", "Non"],
    },
  ]);
  assert.equal(prepared.length, 1);
  assert.equal(prepared[0].question, "Choix ?");
});

test("checklist sans exigence de question à la création", () => {
  const items = buildCreateEventPrepChecklist({
    eventTitle: "Soirée",
    visibilityIntent: "private",
  });
  assert.equal(items.some((i) => i.id === "questions"), false);
  assert.match(String(items.find((i) => i.id === "after")?.label || ""), /questions/i);
});

test("page /admin : plus de section Questions, redirection Gestion des questions", () => {
  const page = read("app/admin/page.js");
  assert.doesNotMatch(page, /create-event-questions/);
  assert.doesNotMatch(page, /QuestionEditorFields/);
  assert.doesNotMatch(page, /EventLivePreview/);
  assert.doesNotMatch(page, /summarizeQuestionTypes/);
  assert.match(page, /Informations de l’événement|Informations de l'événement/);
  assert.match(page, /Date, lieu et thèmes/);
  assert.match(page, /create-event-visibility/);
  assert.match(page, /create-event-organizer-template/);
  assert.match(page, /EventOrganizerTemplateFields/);
  assert.match(page, /eventTemplateId:\s*createEventTemplateId/);
  assert.match(page, /polls: draftQuestionsReady \? preparedPayloads : \[\]/);
  assert.match(page, /listPreparedCreateQuestions/);
  assert.match(page, /incompleteDraftQuestions/);
  assert.match(page, /splitDraftQuestionsForCreate/);
  assert.doesNotMatch(page, /question \$\{i \+ 1\} du brouillon est incomplète/);
  assert.match(page, /landingAdminHref\(eventId, "questions"\)/);
  assert.doesNotMatch(page, /router\.replace\(`\/admin\/event\/\$\{eventId\}`\)/);
  assert.match(page, /admin-create-cta desktop/);
  assert.match(page, /position: sticky/);
  assert.match(page, /adminContentMaxWidth\("workspace"\)/);
  assert.match(page, /Prochaine étape/);
  assert.doesNotMatch(page, /Résumé des questions|totalQuestions/);
  assert.equal(
    landingAdminHref("evt-crea", "questions"),
    "/admin/events/evt-crea/landing?section=questions",
  );
  assert.match(CREATE_EVENT_AFTER_FOOTNOTE, /préparez les questions/);
});

test("éditeurs de questions existants inchangés hors création", () => {
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const edit = read("components/question-editor/RegieEditQuestionModal.jsx");
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  assert.match(add, /QuestionEditorFields/);
  assert.match(edit, /QuestionEditorFields/);
  assert.match(workspace, /AjouterQuestionLiveModal/);
  assert.match(workspace, /Aucune question pour cet événement/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll CREA.1 tests passed.");
