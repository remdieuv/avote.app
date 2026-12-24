/**
 * V1I.A+B.5 — aide contextuelle et pédagogie du Quiz avancé.
 *
 * Distingue :
 * - tests exécutés : placement dans le viewport, catalogue des aides ;
 * - vérifications source : composant ⓘ, aides Quiz avancé uniquement,
 *   isolation, playEnabled, lancement masqué.
 *
 * Exécution : node frontend/scripts/test-v1i-ab5-quiz-aide.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { placeContextualHelp } from "../lib/contextualHelp.js";
import {
  ADVANCED_QUIZ_HELP,
  ADVANCED_QUIZ_PLAY_MODE_HELP,
} from "../lib/advancedQuizHelp.js";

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

test("exécuté — le panneau d’aide reste dans le viewport", () => {
  const below = placeContextualHelp({
    anchor: { top: 40, left: 20, right: 42, bottom: 62, width: 22, height: 22 },
    tip: { width: 220, height: 80 },
    viewport: { width: 390, height: 720 },
  });
  assert.equal(below.top >= 8, true);
  assert.equal(below.left >= 8, true);
  assert.equal(below.left + 220 <= 390 - 8, true);

  const flipped = placeContextualHelp({
    anchor: { top: 640, left: 300, right: 322, bottom: 662, width: 22, height: 22 },
    tip: { width: 240, height: 90 },
    viewport: { width: 360, height: 700 },
  });
  assert.equal(flipped.top + 90 <= 700 - 8, true);
  assert.equal(flipped.left + 240 <= 360 - 8, true);
  assert.equal(flipped.top < 640, true);
});

test("exécuté — catalogue des aides Quiz avancé", () => {
  const required = [
    "playModeKnowledge",
    "playModeTimed",
    "playModeCompetition",
    "defaultPoints",
    "timerDuration",
    "timerCustom",
    "shuffleAnswers",
    "shuffleQuestions",
    "correctionPolicy",
    "identityMode",
    "maxAttempts",
    "trainingAttempts",
    "rankingVisibility",
    "rankingPublish",
    "description",
    "correctAnswer",
    "bulkOptions",
    "explanation",
    "questionPoints",
    "questionTimer",
    "statusDraft",
    "statusReady",
    "markReady",
    "backToDraft",
  ];
  for (const key of required) {
    assert.equal(typeof ADVANCED_QUIZ_HELP[key], "string");
    assert.ok(ADVANCED_QUIZ_HELP[key].length > 12);
    assert.ok(ADVANCED_QUIZ_HELP[key].length < 220);
  }
  assert.match(ADVANCED_QUIZ_PLAY_MODE_HELP.COMPETITION, /50 %/);
  assert.match(ADVANCED_QUIZ_HELP.shuffleQuestions, /Live animé/);
  assert.match(ADVANCED_QUIZ_HELP.correctAnswer, /toutes les sélectionner/);
  assert.match(ADVANCED_QUIZ_HELP.statusReady, /futur lancement/);
  assert.doesNotMatch(ADVANCED_QUIZ_HELP.statusReady, /Lancer le quiz/);
});

test("source — composant d’aide générique, clavier, portail, sans dépendance externe", () => {
  const help = read("components/help/ContextualHelp.jsx");
  const css = read("components/help/contextual-help.css");
  const pkg = read("package.json");
  assert.doesNotMatch(help, /ⓘ/);
  assert.match(help, /viewBox="0 0 24 24"/);
  assert.match(help, /strokeWidth="1.75"/);
  assert.match(help, /<circle/);
  assert.match(help, /width="16"/);
  assert.match(help, /height="16"/);
  assert.match(help, /createPortal/);
  assert.match(help, /role="tooltip"/);
  assert.match(help, /aria-expanded/);
  assert.match(help, /onMouseEnter/);
  assert.match(help, /Escape/);
  assert.match(help, /pointerdown/);
  assert.match(help, /placeContextualHelp/);
  assert.match(css, /z-index:\s*10020/);
  assert.match(css, /#6d28d9/);
  assert.match(css, /background:\s*transparent/);
  assert.match(css, /border:\s*0/);
  assert.match(css, /width:\s*16px/);
  assert.match(css, /height:\s*16px/);
  assert.match(css, /gap:\s*6px/);
  assert.match(css, /max-width:\s*min\(300px/);
  assert.match(css, /font-size:\s*13px/);
  assert.match(css, /font-weight:\s*400/);
  assert.match(css, /line-height:\s*1\.5/);
  assert.match(css, /padding:\s*12px/);
  assert.match(css, /border-radius:\s*8px/);
  assert.match(css, /text-align:\s*left/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /pointer:\s*coarse/);
  assert.match(css, /width:\s*44px/);
  assert.doesNotMatch(css, /border-radius:\s*999px/);
  assert.doesNotMatch(pkg, /@floating-ui|tippy|react-tooltip|lucide/);
});

test("source — aides Configuration, statuts, questions membres", () => {
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const member = read("components/admin/AdvancedQuizMemberQuestionModal.jsx");
  assert.match(editor, /ContextualHelp/);
  assert.match(editor, /ADVANCED_QUIZ_HELP/);
  assert.match(editor, /playModeKnowledge|ADVANCED_QUIZ_PLAY_MODE_HELP/);
  assert.match(editor, /Points par bonne réponse/);
  assert.match(editor, /Durée du chronomètre/);
  assert.match(editor, /Durée personnalisée/);
  assert.match(editor, /Mélanger les réponses/);
  assert.match(editor, /Mélanger les questions en Libre-service/);
  assert.match(editor, /Politique de correction/);
  assert.match(editor, /Identification/);
  assert.match(editor, /Nombre de tentatives/);
  assert.match(editor, /Tentatives d’entraînement/);
  assert.match(editor, /Visibilité du classement/);
  assert.match(editor, /Publication du classement/);
  assert.match(editor, /statusDraft/);
  assert.match(editor, /statusReady/);
  assert.match(editor, /markReady/);
  assert.match(editor, /backToDraft/);
  assert.match(editor, /advanced-quiz-future-params/);
  assert.match(editor, /pas encore/);
  assert.match(editor, /advanced-quiz-launch-disabled/);
  assert.match(editor, /playEnabled \?/);
  assert.match(editor, /Le lancement n’est pas encore disponible/);
  assert.match(member, /descriptionHelp/);
  assert.match(member, /quizCorrectHelp/);
  assert.match(member, /bulkOptionsHelp/);
  assert.match(member, /Explication après correction/);
  assert.match(member, /Points de la question/);
  assert.match(member, /Chronomètre de la question/);
  assert.match(member, /Facultative\. Affichée selon la politique de correction/);
});

test("source — aides non généralisées au Quiz indépendant ni aux autres types", () => {
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const edit = read("components/question-editor/RegieEditQuestionModal.jsx");
  const create = read("app/admin/page.js");
  const fields = read("components/question-editor/QuestionEditorFields.jsx");
  const options = read("components/question-editor/QuestionOptionsEditor.jsx");
  const desc = read("components/admin/PollDescriptionField.jsx");
  assert.doesNotMatch(add, /ContextualHelp/);
  assert.doesNotMatch(edit, /ContextualHelp/);
  assert.doesNotMatch(create, /ContextualHelp/);
  assert.match(fields, /descriptionHelp = null/);
  assert.match(fields, /quizCorrectHelp = null/);
  assert.match(fields, /bulkOptionsHelp = null/);
  assert.match(options, /quizCorrectHelp = null/);
  assert.match(options, /bulkHelp = null/);
  assert.match(desc, /helpTip = null/);
  assert.match(options, /Bonne réponse/);
  assert.match(options, /Ajouter en masse/);
});

test("source — aide Réponses, proximité des cases, pied mobile Quiz avancé", () => {
  const options = read("components/question-editor/QuestionOptionsEditor.jsx");
  const css = read("components/help/contextual-help.css");
  const aqCss = read("components/admin/advanced-quiz-editor.css");
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const qeCss = read("components/question-editor/question-editor.css");
  assert.match(options, /qe-label-row/);
  assert.match(options, /Réponses/);
  assert.match(options, /\{quizCorrectHelp\}/);
  assert.doesNotMatch(options, /index === 0 \? quizCorrectHelp/);
  assert.match(options, /quizCorrectHelp \?/);
  assert.match(css, /\.aq-check-row \.aq-check\s*\{[^}]*flex:\s*0 1 auto/);
  assert.match(css, /\.aq-check-row\s*\{[^}]*gap:\s*6px/);
  assert.match(qeCss, /\.qe-option-row\.has-quiz\s*\{[^}]*align-items:\s*center/);
  assert.match(aqCss, /\.aq-editor-dialog \.qe-actions\s*\{[^}]*flex-direction:\s*row/);
  assert.match(aqCss, /\.aq-editor-dialog \.qe-btn\s*\{[^}]*min-height:\s*44px/);
  assert.match(aqCss, /@media \(max-width: 899px\)[\s\S]*\.aq-member-editor\s*\{[^}]*overflow-y:\s*auto/);
  assert.match(editor, /QuestionEditorCloseConfirm/);
  assert.match(editor, /is-member-editing/);
  assert.match(editor, /Mélanger les réponses/);
  assert.match(editor, /Mélanger les questions en Libre-service/);
});

test("source — isolation, playEnabled false, pas de migration, pas de Lancer", () => {
  const routes = readFileSync(join(root, "../backend/lib/advancedQuizRoutes.js"), "utf8");
  const server = readFileSync(join(root, "../backend/server.js"), "utf8");
  const schema = readFileSync(join(root, "../backend/prisma/schema.prisma"), "utf8");
  const scoring = readFileSync(join(root, "../backend/lib/advancedQuizScoring.js"), "utf8");
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  assert.match(routes, /playEnabled: false/);
  assert.match(routes, /ADVANCED_QUIZ_PLAY_DISABLED/);
  assert.match(routes, /action === "LAUNCH"/);
  assert.match(server, /advancedQuizPlayEnabled: false/);
  assert.doesNotMatch(schema, /migration V1I/);
  assert.match(scoring, /SPEED_BONUS_RATIO = 0\.5/);
  assert.match(editor, /Le lancement n’est pas encore disponible/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.A+B.5 aide Quiz avancé");
