/**
 * GQ.3.2.2.1 — stabilité de saisie des réponses.
 *
 * Distingue :
 * - tests exécutés : identité locale des lignes indépendante du contenu ;
 * - vérifications source : la fenêtre ne reprend pas le focus à chaque rendu.
 *
 * Un test d’identifiants ne valide pas à lui seul le focus réel.
 * Aucun environnement DOM n’est utilisé ici.
 *
 * Exécution : node frontend/scripts/test-gq3221-option-focus.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { retainOptionRowKeys } from "../lib/questionOptionList.js";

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

test("exécuté — l’identité d’une ligne reste stable quand son contenu change", () => {
  let seq = 0;
  const createKey = () => {
    seq += 1;
    return `row-${seq}`;
  };
  const initial = retainOptionRowKeys([], 3, createKey);
  assert.deepEqual(initial, ["row-1", "row-2", "row-3"]);
  const afterTyping = retainOptionRowKeys(initial, 3, createKey);
  assert.equal(afterTyping, initial);
  assert.deepEqual(afterTyping, ["row-1", "row-2", "row-3"]);
  const afterAccent = retainOptionRowKeys(afterTyping, 3, createKey);
  assert.equal(afterAccent[2], "row-3");
  assert.equal(seq, 3);
});

test("exécuté — l’ajout d’une ligne crée un identifiant nouveau et conserve les autres", () => {
  let seq = 3;
  const keys = retainOptionRowKeys(["row-1", "row-2", "row-3"], 4, () => {
    seq += 1;
    return `row-${seq}`;
  });
  assert.deepEqual(keys, ["row-1", "row-2", "row-3", "row-4"]);
});

test("source — les clés de ligne ne dépendent pas du texte saisi", () => {
  const options = read("components/question-editor/QuestionOptionsEditor.jsx");
  assert.match(options, /retainOptionRowKeys/);
  assert.match(options, /key=\{rowKey\}/);
  assert.doesNotMatch(options, /key=\{value\}/);
  assert.doesNotMatch(options, /key=\{`\$\{value\}/);
  assert.match(options, /onChange=\{\(e\) => updateRow\(index, e\.target\.value\)\}/);
});

test("source — la fenêtre ne replace pas le focus à chaque changement de onClose", () => {
  const dialog = read("components/question-editor/QuestionEditorDialog.jsx");
  assert.match(dialog, /onCloseRef\.current = onClose/);
  assert.match(dialog, /busyRef\.current = busy/);
  assert.match(dialog, /onCloseRef\.current\(\)/);
  assert.match(dialog, /\}, \[open\]\);/);
  assert.doesNotMatch(dialog, /\}, \[open, busy, onClose\]\);/);
  assert.match(dialog, /event\.key === "Escape"/);
  assert.match(dialog, /question-options-bulk/);
});

test("source — les quatre contextes continuent d’utiliser l’éditeur commun", () => {
  const create = read("app/admin/page.js");
  const add = read("components/AjouterQuestionLiveModal.jsx");
  const edit = read("components/question-editor/RegieEditQuestionModal.jsx");
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  assert.doesNotMatch(create, /QuestionEditorFields/);
  assert.match(add, /QuestionEditorDialog/);
  assert.match(edit, /QuestionEditorDialog/);
  assert.match(workspace, /RegieEditQuestionModal/);
  assert.match(workspace, /AjouterQuestionLiveModal/);
  assert.match(edit, /QuestionEditorFields/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests GQ.3.2.2.1 OK");
