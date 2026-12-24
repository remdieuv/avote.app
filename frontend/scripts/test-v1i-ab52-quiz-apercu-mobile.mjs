/**
 * V1I.A+B.5.2 — positionnement de l’aperçu mobile de l’éditeur Quiz avancé.
 *
 * Distingue :
 * - tests exécutés : aucun (styles et structure) ;
 * - vérifications source : aperçu après les champs, flux mobile,
 *   aperçu repliable fermé par défaut, bureau inchangé, playEnabled.
 *
 * Exécution : node frontend/scripts/test-v1i-ab52-quiz-apercu-mobile.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

test("source — aperçu repliable, fermé par défaut, après les champs", () => {
  const fields = read("components/question-editor/QuestionEditorFields.jsx");
  const preview = read("components/question-editor/QuestionParticipantPreview.jsx");
  const member = read("components/admin/AdvancedQuizMemberQuestionModal.jsx");
  const mainIdx = fields.indexOf('className="qe-editor-main"');
  const desktopIdx = fields.indexOf('className="qe-preview-desktop"');
  const mobileIdx = fields.indexOf('className="qe-preview-mobile"');
  assert.ok(mainIdx > 0);
  assert.ok(desktopIdx > mainIdx);
  assert.ok(mobileIdx > desktopIdx);
  assert.match(fields, /quizExtra=\{quizExtra\}/);
  assert.match(member, /previewCollapsible/);
  assert.match(member, /Aperçu organisateur — avec correction/);
  assert.match(preview, /<details className="qe-preview qe-preview-fold"/);
  assert.doesNotMatch(preview, /<details[^>]*\sopen[\s>]/);
});

test("source — mobile : aperçu dans le flux, éditeur à hauteur automatique", () => {
  const aqCss = read("components/admin/advanced-quiz-editor.css");
  const qeCss = read("components/question-editor/question-editor.css");
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  assert.match(
    editor,
    /import "\.\/advanced-quiz-editor\.css";\s*import "@\/components\/question-editor\/question-editor\.css";/,
  );
  assert.match(qeCss, /\.qe-dialog \.qe-editor\s*\{[^}]*height:\s*100%/);
  assert.match(qeCss, /\.qe-dialog \.qe-editor-split\s*\{[^}]*min-height:\s*0/);
  assert.match(
    aqCss,
    /@media \(max-width: 899px\)[\s\S]*\.aq-editor-dialog\.qe-dialog \.aq-member-editor \.qe-editor\s*\{[^}]*height:\s*auto/,
  );
  assert.match(
    aqCss,
    /@media \(max-width: 899px\)[\s\S]*\.aq-editor-dialog\.qe-dialog \.aq-member-editor \.qe-editor-split\s*\{[^}]*display:\s*flex/,
  );
  assert.match(
    aqCss,
    /@media \(max-width: 899px\)[\s\S]*\.aq-editor-dialog\.qe-dialog \.aq-member-editor \.qe-editor-split\s*\{[^}]*flex-direction:\s*column/,
  );
  assert.match(
    aqCss,
    /@media \(max-width: 899px\)[\s\S]*\.aq-editor-dialog\.qe-dialog \.aq-member-editor \.qe-preview-mobile[\s\S]*position:\s*static/,
  );
  assert.match(
    aqCss,
    /@media \(max-width: 899px\)[\s\S]*\.aq-member-editor\s*\{[^}]*overflow-y:\s*auto/,
  );
  assert.match(aqCss, /\.aq-editor-dialog \.qe-actions\s*\{[^}]*flex-direction:\s*row/);
  assert.doesNotMatch(
    aqCss,
    /@media \(max-width: 899px\)[\s\S]*\.aq-member-editor \.qe-preview-mobile\s*\{[^}]*position:\s*(sticky|fixed|absolute)/,
  );
});

test("source — bureau : deux colonnes et aperçu latéral conservés", () => {
  const qeCss = read("components/question-editor/question-editor.css");
  const aqCss = read("components/admin/advanced-quiz-editor.css");
  assert.match(
    qeCss,
    /@media \(min-width: 900px\)[\s\S]*\.qe-editor-split\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.15fr\)\s*minmax\(280px,\s*0\.85fr\)/,
  );
  assert.match(qeCss, /@media \(min-width: 900px\)[\s\S]*\.qe-dialog \.qe-preview-desktop\s*\{[^}]*display:\s*flex/);
  assert.match(qeCss, /@media \(max-width: 899px\)[\s\S]*\.qe-preview-desktop\s*\{[^}]*display:\s*none/);
  assert.match(qeCss, /@media \(max-width: 899px\)[\s\S]*\.qe-preview-mobile\s*\{[^}]*display:\s*block/);
  assert.doesNotMatch(aqCss, /@media \(min-width: 900px\)/);
});

test("source — isolation, playEnabled false, pas de Lancer", () => {
  const routes = readFileSync(join(root, "../backend/lib/advancedQuizRoutes.js"), "utf8");
  const server = readFileSync(join(root, "../backend/server.js"), "utf8");
  const editor = read("components/admin/AdvancedQuizEditor.jsx");
  const help = read("components/help/ContextualHelp.jsx");
  assert.match(routes, /playEnabled: false/);
  assert.match(routes, /action === "LAUNCH"/);
  assert.match(server, /advancedQuizPlayEnabled: false/);
  assert.match(editor, /advanced-quiz-launch-disabled/);
  assert.match(editor, /Le lancement n’est pas encore disponible/);
  assert.match(help, /placeContextualHelp/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.A+B.5.2 aperçu mobile Quiz avancé");
