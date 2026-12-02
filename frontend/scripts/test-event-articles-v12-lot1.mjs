/**
 * V1.2 Lot 1 — éditeur articleResult (statique).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARTICLE_RESULT_MAX,
  ARTICLE_RESULT_NODE,
  articleEditorIsDirty,
  articleResultInsertLockMessage,
  canInsertArticleResults,
  canonicalizeTipTapDocForCompare,
  collectArticleResultPollIds,
  isArticleResultCompatiblePoll,
  isArticleResultSelectablePoll,
} from "../lib/articleEditor.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const tiptap = read("components/articles/ArticleTiptapEditor.jsx");
const ext = read("components/articles/articleResultExtension.js");
const nodeView = read("components/articles/ArticleResultNodeView.jsx");
const bodyView = read("components/articles/ArticleBodyView.jsx");
const editor = read("components/articles/ArticleEditor.jsx");
const preview = read(
  "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
);
const lib = read("lib/articleEditor.js");
const newsDetail = read("components/minisite/MiniSiteNewsDetail.jsx");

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

test("constante max 10 + node articleResult", () => {
  assert.equal(ARTICLE_RESULT_MAX, 10);
  assert.equal(ARTICLE_RESULT_NODE, "articleResult");
  assert.match(lib, /ARTICLE_RESULT_MAX = 10/);
  assert.match(ext, /atom:\s*true/);
  assert.match(ext, /ReactNodeViewRenderer/);
  assert.match(ext, /pollId/);
});

test("éditeur : bouton verrouillé, picker, extension", () => {
  assert.match(tiptap, /Insérer un résultat/);
  assert.match(tiptap, /article-insert-result/);
  assert.match(tiptap, /article-result-lock-hint/);
  assert.match(tiptap, /ArticleResultExtension/);
  assert.match(tiptap, /article-result-picker/);
  assert.match(tiptap, /canInsertArticleResults/);
  assert.match(nodeView, /Résultats/);
  assert.match(nodeView, /article-result-remove/);
  assert.match(nodeView, /non exposables/);
  assert.match(editor, /eventMeta/);
});

test("messages de verrouillage selon statut", () => {
  assert.equal(
    canInsertArticleResults({ liveState: "FINISHED", isLocked: true }),
    true,
  );
  assert.match(
    articleResultInsertLockMessage({
      liveState: "LIVE",
      isLocked: false,
      isLiveConsumed: true,
    }) || "",
    /Terminez votre événement/,
  );
  assert.match(
    articleResultInsertLockMessage({
      liveState: "FINISHED",
      isLocked: false,
      isLiveConsumed: false,
    }) || "",
    /événements réels/,
  );
});

test("dirty-check canonique conserve articleResult pollId", () => {
  const a = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "x" }] },
      {
        type: ARTICLE_RESULT_NODE,
        attrs: { pollId: "p1", extra: "ignored" },
      },
    ],
  };
  const b = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "x" }] },
      { type: ARTICLE_RESULT_NODE, attrs: { pollId: "p1" } },
    ],
  };
  assert.equal(
    JSON.stringify(canonicalizeTipTapDocForCompare(a)),
    JSON.stringify(canonicalizeTipTapDocForCompare(b)),
  );
  assert.equal(
    articleEditorIsDirty(
      { title: "t", dek: "", bodyDoc: a, coverUrl: null },
      { title: "t", dek: "", bodyDoc: b, coverUrl: null },
    ),
    false,
  );
  assert.deepEqual(collectArticleResultPollIds(a), ["p1"]);
});

test("sélecteur FE : types + visibilité", () => {
  assert.equal(isArticleResultCompatiblePoll({ type: "WORD_CLOUD" }), false);
  assert.equal(
    isArticleResultSelectablePoll({
      event: {
        liveState: "FINISHED",
        landingKeepResultsAfter: true,
        consultationMode: "live",
      },
      poll: {
        id: "p1",
        type: "YES_NO",
        status: "CLOSED",
        landingResultHidden: false,
      },
    }),
    true,
  );
  assert.equal(
    isArticleResultSelectablePoll({
      event: {
        liveState: "FINISHED",
        landingKeepResultsAfter: true,
        consultationMode: "live",
      },
      poll: {
        id: "p1",
        type: "YES_NO",
        status: "CLOSED",
        landingResultHidden: true,
      },
    }),
    false,
  );
});

test("preview privée affiche résultats ; public mini-site ne force pas showResultBlocks", () => {
  assert.match(bodyView, /ARTICLE_RESULT_NODE/);
  assert.match(bodyView, /showResultBlocks/);
  assert.match(bodyView, /article-result-preview-block/);
  assert.match(preview, /showResultBlocks/);
  assert.doesNotMatch(newsDetail, /showResultBlocks\s*=?\s*\{?\s*true/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.2 Lot 1 articles frontend OK");
