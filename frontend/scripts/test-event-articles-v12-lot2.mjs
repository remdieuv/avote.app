/**
 * V1.2 Lot 2 — affichage résultats articles + largeurs + pause articles.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARTICLE_RESULT_NODE,
  buildArticleResultViewModelFromPoll,
  collectArticleResultPollIds,
} from "../lib/articleEditor.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const bodyView = read("components/articles/ArticleBodyView.jsx");
const resultBlock = read("components/articles/ArticleResultBlock.jsx");
const newsDetail = read("components/minisite/MiniSiteNewsDetail.jsx");
const editor = read("components/articles/ArticleEditor.jsx");
const preview = read(
  "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
);
const pollExp = read("components/PollExperience.jsx");
const participation = read(
  "components/articles/ArticleParticipationContext.jsx",
);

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

test("ArticleResultBlock réutilise ResultBarsChart", () => {
  assert.match(resultBlock, /ResultBarsChart/);
  assert.match(resultBlock, /article-result-public-block/);
  assert.match(resultBlock, /Répondants/);
  assert.match(resultBlock, /Réponses/);
  assert.doesNotMatch(resultBlock, /require\(["']socket\.io|io\(/i);
  assert.doesNotMatch(resultBlock, /LeadCapture|leadEnabled/);
});

test("ArticleBodyView branche articleResults + preview poll", () => {
  assert.match(bodyView, /articleResults/);
  assert.match(bodyView, /buildArticleResultViewModelFromPoll/);
  assert.match(bodyView, /ArticleResultBlock/);
  assert.match(bodyView, /ARTICLE_RESULT_NODE/);
});

test("buildArticleResultViewModelFromPoll calcule %", () => {
  const vm = buildArticleResultViewModelFromPoll({
    id: "p1",
    type: "SINGLE_CHOICE",
    status: "CLOSED",
    question: "Q ?",
    votersCount: 10,
    options: [
      { id: "a", label: "Oui", votes: 7, order: 0 },
      { id: "b", label: "Non", votes: 3, order: 1 },
    ],
  });
  assert.ok(vm);
  assert.equal(vm.respondents, 10);
  assert.equal(vm.answers, 10);
  assert.equal(vm.options[0].percent, 70);
  assert.equal(vm.options[1].percent, 30);
  assert.equal(
    collectArticleResultPollIds({
      type: "doc",
      content: [{ type: ARTICLE_RESULT_NODE, attrs: { pollId: "p1" } }],
    })[0],
    "p1",
  );
});

test("public journal : articleResults, largeur pleine (pas 760)", () => {
  assert.match(newsDetail, /articleResults/);
  assert.match(newsDetail, /resultAccent/);
  assert.doesNotMatch(newsDetail, /maxWidth:\s*760/);
  // Correctif Lot 2 : article public = 100 % du conteneur mini-site (plus 1080).
  assert.match(newsDetail, /maxWidth:\s*"100%"/);
});

test("preview : éditeur 1080, page dédiée pleine largeur (Lot 3)", () => {
  assert.match(editor, /article-private-preview/);
  assert.match(
    editor.slice(editor.indexOf("function ArticlePreviewPanel")),
    /maxWidth:\s*1080/,
  );
  // Page aperçu dédiée : alignée article public (100 %), plus 1080.
  assert.match(preview, /maxWidth:\s*"100%"/);
  assert.doesNotMatch(
    preview.slice(preview.indexOf("<article")),
    /maxWidth:\s*720/,
  );
});

test("PollExperience : pause masquée si suppressResults (articles)", () => {
  assert.match(pollExp, /!suppressResults/);
  const idx = pollExp.indexOf("const consultationPausedSsEarly");
  assert.ok(idx > 0);
  const snippet = pollExp.slice(idx, idx + 280);
  assert.match(snippet, /!suppressResults/);
  assert.match(snippet, /selfServiceOpen/);
});

test("resync conserve articleResults", () => {
  assert.match(participation, /articleResults/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.2 Lot 2 articles frontend OK");
