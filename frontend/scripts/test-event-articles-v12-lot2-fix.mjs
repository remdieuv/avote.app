/**
 * V1.2 Lot 2 correctif — largeurs publiques, suppressResults fallback, preview agrégats.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const pollExp = read("components/PollExperience.jsx");
const newsDetail = read("components/minisite/MiniSiteNewsDetail.jsx");
const editor = read("components/articles/ArticleEditor.jsx");
const preview = read(
  "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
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

test("article public : plus de plafond 1080 imbriqué", () => {
  const detail = newsDetail.slice(
    newsDetail.indexOf("data-testid=\"journal-article-detail\""),
    newsDetail.indexOf("data-testid=\"journal-article-detail\"") + 350,
  );
  assert.doesNotMatch(detail, /maxWidth:\s*1080/);
  assert.match(detail, /maxWidth:\s*"100%"/);
  assert.doesNotMatch(newsDetail, /maxWidth:\s*760/);
});

test("PollExperience articles : pleine largeur si suppressResults", () => {
  assert.match(
    pollExp,
    /maxWidth:\s*suppressResults\s*\?\s*"100%"\s*:\s*"min\(36rem/,
  );
  assert.match(pollExp, /\.\.\.\(suppressResults\s*\?\s*\{\s*maxWidth:\s*"100%"/);
});

test("fallback liste textuelle FINISHED masqué si suppressResults", () => {
  const idx = pollExp.indexOf("Fallback liste textuelle FINISHED");
  assert.ok(idx > 0);
  const snippet = pollExp.slice(idx, idx + 420);
  assert.match(snippet, /!suppressResults/);
  assert.match(snippet, /toLowerCase\(\) === "finished"/);
});

test("éditeur conserve options/votes + fetch article-results", () => {
  assert.match(editor, /voteCount:\s*Number\(p\.voteCount\)/);
  assert.match(editor, /options:\s*Array\.isArray\(p\.options\)/);
  assert.match(editor, /\/article-results\?pollIds=/);
  assert.match(editor, /articleResults=\{articleResults\}/);
});

test("preview page charge /articles/:id/results", () => {
  assert.match(preview, /\/articles\/\$\{encodeURIComponent\(articleId\)\}\/results/);
  assert.match(preview, /articleResults=\{articleResults\}/);
});

test("éditeur Prévisualiser conserve 1080 (non régressée)", () => {
  assert.match(
    editor.slice(editor.indexOf("function ArticlePreviewPanel")),
    /maxWidth:\s*1080/,
  );
  // Page dédiée /preview : élargie au Lot 3 (pleine largeur shell).
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.2 Lot 2 correctif frontend OK");
