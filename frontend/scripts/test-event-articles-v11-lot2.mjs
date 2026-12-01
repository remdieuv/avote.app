/**
 * V1.1 Lot 2 — participation publique (statique).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const pollExp = read("components/PollExperience.jsx");
const block = read("components/articles/ArticleQuestionBlock.jsx");
const provider = read("components/articles/ArticleParticipationContext.jsx");
const body = read("components/articles/ArticleBodyView.jsx");
const detail = read("components/minisite/MiniSiteNewsDetail.jsx");
const preview = read(
  "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
);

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

test("PollExperience : suppressResults coupe résultats / concours / quiz", () => {
  assert.match(pollExp, /suppressResults\s*=\s*false/);
  assert.match(pollExp, /showBlocResultatsEnDirect = suppressResults/);
  assert.match(pollExp, /archiveResultsStandalone = suppressResults/);
  assert.match(pollExp, /showQuizAnswerReveal = suppressResults/);
  assert.match(pollExp, /article-question-closed/);
  assert.match(pollExp, /Cette question est clôturée/);
});

test("ArticleQuestionBlock : embedded + pinnedPollId + submitVote existant", () => {
  assert.match(block, /PollExperience/);
  assert.match(block, /embedded/);
  assert.match(block, /suppressResults/);
  assert.match(block, /pinnedPollId/);
  assert.match(block, /\/p\/\$\{/);
  assert.match(block, /onUnavailable/);
  assert.doesNotMatch(block, /io\(|socket\.io-client/);
});

test("Provider mutualisé (Lot 2 socle ; Socket.IO Lot 3 sur même provider)", () => {
  assert.match(provider, /ArticleParticipationProvider/);
  assert.match(provider, /parentSocketOnline/);
  assert.match(provider, /parentLiveRevision/);
  // Un seul io() page — pas un socket par bloc (voir v11-lot3).
  assert.match(provider, /ArticleParticipationContext/);
});

test("Détail Journal : provider + interactiveQuestions", () => {
  assert.match(detail, /ArticleParticipationProvider/);
  assert.match(detail, /interactiveQuestions/);
  assert.match(detail, /participation/);
});

test("Preview privée : toujours non votable, pas de Socket", () => {
  assert.match(preview, /questionPreviewMode/);
  assert.doesNotMatch(preview, /interactiveQuestions|socket\.io|submitVote/);
  assert.match(body, /Aperçu privé — participation désactivée/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.1 Lot 2 articles frontend OK");
