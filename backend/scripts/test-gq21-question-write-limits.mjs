/**
 * GQ.2.1 — limites d’écriture backend, sans troncature.
 * Tests exécutés sur les helpers purs + vérifications source.
 *
 * Exécution : node backend/scripts/test-gq21-question-write-limits.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  validateQuestionTextLength,
  validateOptionCount,
  validateContestPrizeInput,
  remapOrderIgnoringEmptyRows,
} = require("../lib/questionWriteLimits.js");
const { validatePollOptionLabels } = require("../lib/pollPatchGuards.js");

const here = dirname(fileURLToPath(import.meta.url));
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");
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

test("exécuté — texte, options, lot", () => {
  assert.equal(validateQuestionTextLength("").ok, false);
  assert.equal(validateQuestionTextLength("Q".repeat(2001)).ok, false);
  assert.equal(validateQuestionTextLength("Question ?").ok, true);
  assert.equal(validateOptionCount(Array.from({ length: 33 }, (_, i) => `R${i}`)).ok, false);
  assert.equal(validateOptionCount(["A", "B"]).ok, true);
  assert.equal(validateOptionCount(Array.from({ length: 34 }, (_, i) => `R${i}`), { maxOptions: 34 }).ok, true);
  assert.equal(validateContestPrizeInput("", { required: true }).ok, false);
  assert.equal(validateContestPrizeInput("x".repeat(241), { required: true }).ok, false);
  assert.equal(validateContestPrizeInput("un vélo", { required: true }).value, "un vélo");
  assert.equal(validatePollOptionLabels(Array.from({ length: 34 }, (_, i) => `R${i}`), { maxOptions: 34 }).ok, true);
  const remapped = remapOrderIgnoringEmptyRows(["Alpha", "  ", "Gamma"], 2);
  assert.equal(remapped.ok, true);
  assert.deepEqual(remapped.labels, ["Alpha", "Gamma"]);
  assert.equal(remapped.order, 1);
  assert.equal(remapOrderIgnoringEmptyRows(["Alpha", "", "Gamma"], 1).ok, false);
});

test("source — création, ajout live et PATCH utilisent les limites sans slice du lot", () => {
  assert.match(serverSrc, /validateQuestionTextLength/);
  assert.match(serverSrc, /validateOptionCount/);
  assert.match(serverSrc, /validateContestPrizeInput/);
  assert.match(serverSrc, /leadTriggerOptionId/);
  assert.doesNotMatch(serverSrc, /function normalizeContestPrize[\s\S]{0,180}slice\(0, 240\)/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — GQ.2.1 limites d’écriture");
