/**
 * Lot 4 — finitions V1 articles (dirty TipTap, largeur détail, SEO événement).
 * Exécution : node frontend/scripts/test-event-articles-lot4.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  articleEditorIsDirty,
  canonicalizeTipTapDocForCompare,
} from "../lib/articleEditor.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

const tiptap = read("components/articles/ArticleTiptapEditor.jsx");
const detail = read("components/minisite/MiniSiteNewsDetail.jsx");
const metaPage = read("app/e/[slug]/journal/[messageId]/page.jsx");
const journal = read("components/minisite/MiniSiteJournal.jsx");

test("canonicalize : attrs Link TipTap (rel/target) n’entraînent pas dirty", () => {
  const baseline = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Hello",
            marks: [{ type: "link", attrs: { href: "https://avote.app/" } }],
          },
        ],
      },
    ],
  };
  const fromEditor = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Hello",
            marks: [
              {
                type: "link",
                attrs: {
                  href: "https://avote.app/",
                  target: "_blank",
                  rel: "noopener noreferrer",
                  class: null,
                },
              },
            ],
          },
        ],
      },
    ],
  };
  assert.deepEqual(
    canonicalizeTipTapDocForCompare(baseline),
    canonicalizeTipTapDocForCompare(fromEditor),
  );
  assert.equal(
    articleEditorIsDirty(
      { title: "T", dek: "", bodyDoc: fromEditor, coverUrl: null },
      { title: "T", dek: "", bodyDoc: baseline, coverUrl: null },
    ),
    false,
  );
});

test("dirty : vraie édition texte / titre détectée", () => {
  const a = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "A" }],
      },
    ],
  };
  const b = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "B" }],
      },
    ],
  };
  assert.equal(
    articleEditorIsDirty(
      { title: "T", dek: "", bodyDoc: b, coverUrl: null },
      { title: "T", dek: "", bodyDoc: a, coverUrl: null },
    ),
    true,
  );
  assert.equal(
    articleEditorIsDirty(
      { title: "Autre", dek: "", bodyDoc: a, coverUrl: null },
      { title: "T", dek: "", bodyDoc: a, coverUrl: null },
    ),
    true,
  );
});

test("TipTap : suppress updates pendant setContent sync", () => {
  assert.match(tiptap, /suppressUpdatesRef/);
  assert.match(tiptap, /canonicalizeTipTapDocForCompare/);
  assert.match(tiptap, /setContent\(value,\s*false\)/);
});

test("détail article : largeur pleine, Journal cards inchangées", () => {
  assert.match(detail, /journal-article-detail/);
  assert.match(detail, /maxWidth:\s*"100%"/);
  assert.doesNotMatch(detail, /maxWidth:\s*1080/);
  assert.doesNotMatch(journal, /maxWidth:\s*1080/);
  assert.match(journal, /journal-article-card/);
});

test("SEO métadonnées : indexable suit seo événement", () => {
  assert.match(metaPage, /seo\?\.indexable === true/);
  assert.match(metaPage, /robots/);
  assert.match(metaPage, /alternates:\s*\{\s*canonical/);
  assert.match(metaPage, /https\?:\\\\\/\\\\\/|https\?:\\\/\\\//);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 4 articles frontend OK");
