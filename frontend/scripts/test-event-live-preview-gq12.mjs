/**
 * GQ.1.2 — description dans l’aperçu en direct (/admin EventLivePreview).
 *
 * Distingue :
 * - tests exécutés (helpers mapQuestionsForLivePreview / previewDescriptionText,
 *   duplicateQuestion) ;
 * - vérifications source (câblage EventLivePreview.jsx + page.js).
 *
 * Exécution : node frontend/scripts/test-event-live-preview-gq12.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createBlankQuestion,
  duplicateQuestion,
  moveItem,
} from "../lib/createEventForm.js";
import {
  mapQuestionForLivePreview,
  mapQuestionsForLivePreview,
  previewDescriptionText,
} from "../lib/eventLivePreview.js";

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

const TYPES = [
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "QUIZ",
  "LEAD",
  "CONTEST_ENTRY",
];

test("exécuté — description renseignée → texte aperçu", () => {
  const mapped = mapQuestionForLivePreview(
    { question: "Q ?", description: "Contexte utile", type: "SINGLE_CHOICE" },
    0,
  );
  assert.equal(mapped.description, "Contexte utile");
  assert.equal(previewDescriptionText(mapped.description), "Contexte utile");
});

test("exécuté — description vide → aucun affichage", () => {
  assert.equal(previewDescriptionText(""), null);
  assert.equal(previewDescriptionText("   "), null);
  assert.equal(previewDescriptionText(null), null);
  assert.equal(
    previewDescriptionText(mapQuestionForLivePreview({ description: "" }, 0).description),
    null,
  );
});

test("exécuté — description multiligne conservée", () => {
  const raw = "Ligne 1\n\nLigne 3";
  const mapped = mapQuestionForLivePreview({ description: raw }, 0);
  assert.equal(mapped.description, raw);
  assert.equal(previewDescriptionText(mapped.description), raw);
});

test("exécuté — description longue (1000) sans troncature aperçu", () => {
  const long = "x".repeat(1000);
  const mapped = mapQuestionForLivePreview({ description: long }, 0);
  assert.equal(mapped.description.length, 1000);
  assert.equal(previewDescriptionText(mapped.description)?.length, 1000);
});

test("exécuté — modification puis effacement de la description", () => {
  let q = createBlankQuestion("q1");
  q.question = "Quelle région ?";
  q.description = "Avant";
  let mapped = mapQuestionForLivePreview(q, 0);
  assert.equal(previewDescriptionText(mapped.description), "Avant");

  q = { ...q, description: "Après saisie" };
  mapped = mapQuestionForLivePreview(q, 0);
  assert.equal(previewDescriptionText(mapped.description), "Après saisie");

  q = { ...q, description: "" };
  mapped = mapQuestionForLivePreview(q, 0);
  assert.equal(previewDescriptionText(mapped.description), null);
});

test("exécuté — navigation entre plusieurs questions (descriptions distinctes)", () => {
  const questions = [
    { id: "a", question: "Q1", description: "Desc A", type: "SINGLE_CHOICE", options: ["1", "2"] },
    { id: "b", question: "Q2", description: "", type: "QUIZ", options: ["Oui", "Non"] },
    { id: "c", question: "Q3", description: "Desc C\nmulti", type: "LEAD", options: ["Oui", "Non"] },
  ];
  const mapped = mapQuestionsForLivePreview(questions);
  assert.equal(previewDescriptionText(mapped[0].description), "Desc A");
  assert.equal(previewDescriptionText(mapped[1].description), null);
  assert.equal(previewDescriptionText(mapped[2].description), "Desc C\nmulti");
});

test("exécuté — duplication conserve la description dans l’aperçu", () => {
  const src = createBlankQuestion("q-src");
  src.question = "Origine";
  src.description = "À dupliquer\nOK";
  src.type = "MULTIPLE_CHOICE";
  const copy = duplicateQuestion(src, "q-copy");
  assert.equal(copy.description, "À dupliquer\nOK");
  const preview = mapQuestionForLivePreview(copy, 1);
  assert.equal(previewDescriptionText(preview.description), "À dupliquer\nOK");
});

test("exécuté — réordonnancement conserve les descriptions liées aux questions", () => {
  const list = [
    { id: "1", description: "Première" },
    { id: "2", description: "Deuxième" },
    { id: "3", description: "Troisième" },
  ];
  const moved = moveItem(list, 0, 2);
  const mapped = mapQuestionsForLivePreview(moved);
  assert.deepEqual(
    mapped.map((q) => previewDescriptionText(q.description)),
    ["Deuxième", "Troisième", "Première"],
  );
});

test("exécuté — compatibilité des cinq types de questions", () => {
  for (const type of TYPES) {
    const mapped = mapQuestionForLivePreview(
      {
        question: `Q ${type}`,
        description: `Desc ${type}`,
        type,
        options: ["A", "B"],
      },
      0,
    );
    assert.equal(mapped.type, type);
    assert.equal(previewDescriptionText(mapped.description), `Desc ${type}`);
  }
});

test("source — EventLivePreview branche description + PollQuestionDescription", () => {
  const src = readFileSync(
    join(root, "components/admin/EventLivePreview.jsx"),
    "utf8",
  );
  assert.match(src, /mapQuestionsForLivePreview/);
  assert.match(src, /from "@\/components\/PollQuestionDescription"/);
  assert.match(src, /event-preview-description/);
  // Ordre JSX : question → PollQuestionDescription → options (pas l’import).
  assert.match(
    src,
    /className="event-preview-question"[\s\S]*?<PollQuestionDescription[\s\S]*?event-preview-options/,
  );
});

test("source — page /admin ne porte plus l’aperçu questions (préparation après création)", () => {
  const src = readFileSync(join(root, "app/admin/page.js"), "utf8");
  assert.doesNotMatch(src, /<EventLivePreview/);
  const workspace = readFileSync(
    join(root, "components/admin/LandingQuestionsWorkspace.jsx"),
    "utf8",
  );
  assert.match(workspace, /QuestionEditorFields|AjouterQuestionLiveModal|RegieEditQuestionModal/);
});

test("source — PollQuestionDescription : vide → null, wrap long, pre-wrap", () => {
  const src = readFileSync(
    join(root, "components/PollQuestionDescription.jsx"),
    "utf8",
  );
  assert.match(src, /if\s*\(!text\)\s*return\s*null/);
  assert.match(src, /whiteSpace:\s*"pre-wrap"/);
  assert.match(src, /overflowWrap:\s*"anywhere"/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests GQ.1.2 event-live-preview OK");
