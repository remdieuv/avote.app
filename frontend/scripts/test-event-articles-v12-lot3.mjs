/**
 * V1.2 Lot 3 — finalisation : aperçu dédié pleine largeur + hint clôture.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  REGIE_FINISH_ARTICLES_HINT,
  withFinishArticlesHint,
} from "../lib/regieFinishConfirm.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const preview = read(
  "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
);
const editor = read("components/articles/ArticleEditor.jsx");
const page = read("app/admin/event/[eventId]/page.jsx");
const tele = read("lib/regieTelecommande.js");
const skip = read("lib/regieSkipQuestion.js");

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

test("page Aperçu dédiée : pleine largeur (pas 1080)", () => {
  assert.match(preview, /article-dedicated-preview/);
  const art = preview.slice(
    preview.indexOf("article-dedicated-preview"),
    preview.indexOf("article-dedicated-preview") + 280,
  );
  assert.match(art, /maxWidth:\s*"100%"/);
  assert.doesNotMatch(art, /maxWidth:\s*1080/);
});

test("éditeur Prévisualiser reste à 1080", () => {
  assert.match(
    editor.slice(editor.indexOf("function ArticlePreviewPanel")),
    /maxWidth:\s*1080/,
  );
});

test("hint articles dans confirms de clôture", () => {
  assert.match(
    REGIE_FINISH_ARTICLES_HINT,
    /graphiques de résultats directement dans vos articles/,
  );
  const msg = withFinishArticlesHint("Terminer l’événement maintenant ?");
  assert.match(msg, /Terminer l’événement/);
  assert.match(msg, /graphiques de résultats/);
  assert.match(page, /withFinishArticlesHint/);
  assert.match(tele, /withFinishArticlesHint/);
  assert.match(skip, /withFinishArticlesHint/);
});

test("aucune migration / seed dans le Lot 3", () => {
  assert.doesNotMatch(preview, /prisma|seed-demo/i);
  assert.doesNotMatch(page, /seed-demo/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.2 Lot 3 articles frontend OK");
