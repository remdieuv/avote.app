/**
 * V1J.A — configuration organisateur du module Concours.
 * node frontend/scripts/test-v1j-a-contest-config.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONTEST_MODULE_TYPE,
  contestConfigPayload,
  contestMatchesSearch,
  emptyContestDraft,
  summarizeContestPrizes,
  contestMinScoreChoices,
  emptyQuestionDraft,
  nextPrizeAttributionOrder,
} from "../lib/contestModule.js";
import { CONTEST_HELP } from "../lib/contestHelp.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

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

test("exécuté — totaux de lots incomplets puis complets", () => {
  const incomplete = summarizeContestPrizes([
    { quantity: 2, valueEuros: "10" },
    { quantity: 1, valueEuros: "" },
  ]);
  assert.equal(incomplete.prizeCount, 3);
  assert.equal(incomplete.totalValueComplete, false);
  const complete = summarizeContestPrizes([
    { quantity: 2, valueEuros: "10" },
    { quantity: 1, valueEuros: "5,5" },
  ]);
  assert.equal(complete.totalValueComplete, true);
  assert.equal(complete.totalValueEuros, 25.5);
});

test("exécuté — payload de configuration et recherche", () => {
  const draft = emptyContestDraft();
  draft.title = "Tombola";
  draft.questionMode = "NONE";
  draft.selectionMode = "RANKING";
  const payload = contestConfigPayload(draft);
  assert.equal(payload.selectionMode, "FULL_DRAW");
  assert.equal(payload.retentionDays, 90);
  assert.equal(contestMatchesSearch({ title: "Tombola été" }, "été"), true);
  assert.equal(CONTEST_MODULE_TYPE, "CONTEST_MODULE");
});

test("exécuté — aides contestuelles du lot seulement", () => {
  assert.ok(CONTEST_HELP.rulesGenerated.includes("juridiquement certifié"));
  assert.ok(CONTEST_HELP.retention.includes("90 jours"));
  assert.ok(CONTEST_HELP.marketingConsent.includes("décoché"));
});

test("exécuté — seuil, ordre des lots et question sans bonne réponse présélectionnée", () => {
  const choices = contestMinScoreChoices([{ points: 1 }, { points: 1 }]);
  assert.equal(choices.length, 2);
  assert.match(choices[0].label, /1 bonne réponse sur 2/);
  assert.match(choices[1].label, /2 bonnes réponses sur 2/);
  assert.equal(nextPrizeAttributionOrder([{ attributionOrder: 1 }, { attributionOrder: 3 }]), 4);
  assert.equal(emptyQuestionDraft().options.every((option) => option.isCorrect === false), true);
});

test("source — éditeur, GQ, formulaire existant, concours historiques", () => {
  const editor = read("components/admin/ContestEditor.jsx");
  const questionEditor = read("components/admin/ContestQuestionEditor.jsx");
  const form = read("components/admin/FormBuilderPanel.jsx");
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  const page = read("app/admin/events/[eventId]/customization/page.jsx");
  assert.match(editor, /FormBuilderPanel/);
  assert.match(editor, /ContextualHelp/);
  assert.match(editor, /contest-preview/);
  assert.match(editor, /CONTEST_RULES_DISCLAIMER/);
  assert.match(editor, /Valeur unitaire/);
  assert.match(editor, /Générer le règlement/);
  assert.match(editor, /Enregistrer le brouillon/);
  assert.match(editor, /contest-readiness/);
  assert.match(editor, /WITH_QUESTIONS/);
  assert.match(questionEditor, /QuestionOptionsBulkDialog/);
  assert.match(questionEditor, /Supprimer la proposition/);
  assert.match(form, /helpText/);
  assert.match(workspace, /Créer un concours/);
  assert.match(workspace, /CONTEST_ENTRY/);
  assert.match(workspace, /ContestEditor/);
  assert.match(page, /landingContests/);
  assert.doesNotMatch(editor, /max-width:\s*1440/);
  assert.doesNotMatch(workspace, /CONTEST_MODULE_ENABLED/);
  assert.doesNotMatch(editor, /Aperçu synchronisé à droite/);
});

if (failed) {
  console.error(`${failed} échec(s)`);
  process.exit(1);
}
console.log("ok — V1J.A configuration Concours");
