/**
 * REGIE.1 — consultation d’une question passée et actions sur le direct.
 * Exécution : node frontend/scripts/test-regie1-retour-questions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const page = readFileSync(join(root, "app/admin/event/[eventId]/page.jsx"), "utf8");
const server = readFileSync(join(root, "../backend/server.js"), "utf8");
const block = readFileSync(join(root, "components/admin/RegieQuestionActions.jsx"), "utf8");
const rules = readFileSync(join(root, "lib/regieQuestionActions.js"), "utf8");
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

test("consultation : bandeau et Retour au direct conservés, actions séparées", () => {
  assert.match(page, /Retour au direct/);
  assert.match(page, /\{questionActionsBlock\}/);
  assert.match(block, /data-testid="regie-question-actions"/);
  assert.match(block, /Actions sur le direct/);
  assert.match(block, /Reprojeter les résultats/);
  assert.match(block, /Rouvrir le vote/);
  assert.match(block, /Rejouer la question/);
  assert.match(rules, /if \(input\.inTestMode\)/);
  assert.match(block, /desktop && reproject && reopen\s*\?\s*"repeat\(2, minmax\(0, 1fr\)\)"/);
  assert.equal((block.match(/help=\{\{/g) || []).length, 3);
  assert.equal((block.match(/<ContextualHelp/g) || []).length, 2);
});

test("actions : reprojection, réouverture confirmée, rejeu TEST réutilisé", () => {
  assert.match(page, /\/reproject-results`/);
  assert.match(rules, /Rouvrir le vote de cette question \?/);
  assert.match(page, /getRegieReopenVoteConfirmMessage/);
  assert.match(page, /handleReplaySelectedTestPoll/);
  assert.match(rules, /voteOpen\s*\?\s*"Fermez d’abord le vote en cours\."/);
  assert.match(rules, /Concours déjà tiré/);
});

test("point de reprise : bouton dédié distinct du retour au direct, télécommande incluse", () => {
  assert.match(page, /Reprendre le direct — \{liveResumeLabel/);
  assert.match(page, /\/events\/\$\{eventId\}\/resume-live/);
  assert.match(page, /liveResumePoint !== undefined/);
  assert.match(page, /mode: "resume"/);
});

test("REGIE.1.1 : la reprise ne bloque pas le pilotage de la question remise à l’antenne", () => {
  assert.match(page, /const resumeIsNextAction =/);
  assert.match(page, /primaryLiveAction === "next"/);
  assert.doesNotMatch(page, /liveResumePoint && voteStateUi !== "open" \? \(\s*<button/);
  assert.match(page, /\{resumeIsNextAction \? \(/);
  assert.match(page, /data-testid="regie-resume-live-secondary"/);
  assert.match(page, /canSkip: false/);
  assert.match(page, /telecommandeNextAction\.mode === "resume"/);
  assert.match(page, /Prochaine action : Reprendre le direct/);
});

test("serveur : routes, gardes, effacement du point de reprise", () => {
  assert.match(server, /app\.post\("\/polls\/:pollId\/reproject-results"/);
  assert.match(server, /app\.post\("\/events\/:eventId\/resume-live"/);
  assert.match(server, /evaluateReopenVoteGate/);
  assert.match(server, /reprojectPast: true/);
  assert.match(server, /Reprise en cours : utilisez « Reprendre le direct »\./);
  assert.ok((server.match(/liveResumePoint: Prisma\.DbNull/g) || []).length >= 4);
  assert.match(server, /liveResumePointApiField\(event, event\.polls\)/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — REGIE.1 retour sur les questions précédentes");
