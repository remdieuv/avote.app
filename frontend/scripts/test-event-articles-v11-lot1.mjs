/**
 * V1.1 Lot 1 — éditeur articleQuestion (statique).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARTICLE_QUESTION_MAX,
  ARTICLE_QUESTION_NODE,
  articleEditorIsDirty,
  canonicalizeTipTapDocForCompare,
  collectArticleQuestionPollIds,
  isArticleQuestionCompatiblePoll,
} from "../lib/articleEditor.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const tiptap = read("components/articles/ArticleTiptapEditor.jsx");
const ext = read("components/articles/articleQuestionExtension.js");
const nodeView = read("components/articles/ArticleQuestionNodeView.jsx");
const bodyView = read("components/articles/ArticleBodyView.jsx");
const editor = read("components/articles/ArticleEditor.jsx");
const preview = read(
  "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
);
const lib = read("lib/articleEditor.js");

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

test("constante max 10 + node articleQuestion", () => {
  assert.equal(ARTICLE_QUESTION_MAX, 10);
  assert.equal(ARTICLE_QUESTION_NODE, "articleQuestion");
  assert.match(lib, /ARTICLE_QUESTION_MAX = 10/);
  assert.match(ext, /atom:\s*true/);
  assert.match(ext, /ReactNodeViewRenderer/);
  assert.match(ext, /pollId/);
});

test("éditeur : bouton, compteur, picker, extension", () => {
  assert.match(tiptap, /Insérer une question/);
  assert.match(tiptap, /article-question-counter/);
  assert.match(tiptap, /ArticleQuestionExtension/);
  assert.match(tiptap, /article-question-picker/);
  assert.match(tiptap, /ARTICLE_QUESTION_MAX/);
  assert.match(nodeView, /Question interactive/);
  assert.match(nodeView, /article-question-remove/);
  assert.match(nodeView, /Question introuvable/);
});

test("dirty-check canonique conserve pollId", () => {
  const a = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "x" }] },
      {
        type: ARTICLE_QUESTION_NODE,
        attrs: { pollId: "p1", extra: "ignored-by-editor-json" },
      },
    ],
  };
  const b = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "x" }] },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "p1" } },
    ],
  };
  assert.deepEqual(
    canonicalizeTipTapDocForCompare(a),
    canonicalizeTipTapDocForCompare(b),
  );
  assert.equal(
    articleEditorIsDirty(
      { title: "T", dek: "", bodyDoc: a, coverUrl: null },
      { title: "T", dek: "", bodyDoc: b, coverUrl: null },
    ),
    false,
  );
  const c = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "x" }] },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "p2" } },
    ],
  };
  assert.equal(
    articleEditorIsDirty(
      { title: "T", dek: "", bodyDoc: c, coverUrl: null },
      { title: "T", dek: "", bodyDoc: b, coverUrl: null },
    ),
    true,
  );
  assert.deepEqual(collectArticleQuestionPollIds(b), ["p1"]);
});

test("preview privée non votable ; pas de socket / submitVote", () => {
  assert.match(bodyView, /questionPreviewMode/);
  assert.match(bodyView, /Aperçu privé — participation désactivée/);
  assert.match(editor, /questionPreviewMode/);
  assert.match(preview, /questionPreviewMode/);
  assert.doesNotMatch(preview, /submitVote|socket\.io|io\(/);
  assert.doesNotMatch(bodyView, /submitVote|socket\.io/);
  assert.doesNotMatch(nodeView, /submitVote|socket\.io/);
});

test("types compatibles + Lead via leadEnabled", () => {
  assert.equal(
    isArticleQuestionCompatiblePoll({ type: "SINGLE_CHOICE", leadEnabled: true }),
    true,
  );
  assert.equal(
    isArticleQuestionCompatiblePoll({ type: "CONTEST_ENTRY" }),
    true,
  );
  assert.equal(
    isArticleQuestionCompatiblePoll({ type: "WORD_CLOUD" }),
    false,
  );
});

test("ArticleEditor charge le catalogue polls événement", () => {
  assert.match(editor, /scope=live/);
  assert.match(editor, /polls=\{eventPolls\}/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.1 Lot 1 articles frontend OK");
