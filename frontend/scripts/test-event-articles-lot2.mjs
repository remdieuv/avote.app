/**
 * Lot 2 — Articles éditeur admin (structure UI, TipTap dynamique, pas d’expo publique).
 * Exécution : node frontend/scripts/test-event-articles-lot2.mjs
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const feed = readFileSync(
  join(root, "components/event/LandingFeedAdminPanel.jsx"),
  "utf8",
);
const editor = readFileSync(
  join(root, "components/articles/ArticleEditor.jsx"),
  "utf8",
);
const tiptap = readFileSync(
  join(root, "components/articles/ArticleTiptapEditor.jsx"),
  "utf8",
);
const bodyView = readFileSync(
  join(root, "components/articles/ArticleBodyView.jsx"),
  "utf8",
);
const panel = readFileSync(
  join(root, "components/articles/ArticlesAdminPanel.jsx"),
  "utf8",
);
const journal = readFileSync(
  join(root, "components/minisite/MiniSiteJournal.jsx"),
  "utf8",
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

test("dépendances TipTap open source présentes", () => {
  assert.ok(pkg.dependencies["@tiptap/react"]);
  assert.ok(pkg.dependencies["@tiptap/starter-kit"]);
  assert.ok(pkg.dependencies["@tiptap/extension-link"]);
  assert.ok(pkg.dependencies["@tiptap/pm"]);
});

test("pages admin rédaction / preview existent", () => {
  assert.equal(
    existsSync(join(root, "app/admin/events/[eventId]/articles/new/page.jsx")),
    true,
  );
  assert.equal(
    existsSync(
      join(root, "app/admin/events/[eventId]/articles/[articleId]/page.jsx"),
    ),
    true,
  );
  assert.equal(
    existsSync(
      join(
        root,
        "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
      ),
    ),
    true,
  );
});

test("LandingFeed : actualité vs article distincts", () => {
  assert.match(feed, /Publier l’actualité|Publier une actualité/);
  assert.match(feed, /ArticlesAdminPanel/);
  assert.match(feed, /journal-news-compose/);
  assert.match(feed, /En ligne dès l’ajout/);
  assert.match(feed, /Actualités/);
  assert.match(panel, /Rédiger un article/);
  assert.match(panel, /articles-quota/);
  // Ancre #articles (défaut) ; Journal éditorial utilise journal-articles-list (Lot 2c).
  assert.match(
    panel,
    /id=\{enableHashScroll \? ["']articles["'] : ["']journal-articles-list["']\}|id=["']articles["']/,
  );
  assert.match(panel, /onglet[\s\n]+Journal est activé/);
  assert.doesNotMatch(panel, /prochainement/);
  assert.doesNotMatch(panel, /Lot 3/);
  // Retour articles : ancrage instantané (pas de smooth)
  assert.match(panel, /behavior:\s*[\"']auto[\"']/);
  assert.doesNotMatch(panel, /behavior:\s*[\"']smooth[\"']/);
});

test("TipTap dynamique + schéma restreint", () => {
  assert.match(editor, /dynamic\(/);
  assert.match(editor, /ArticleTiptapEditor/);
  assert.match(tiptap, /levels: \[2, 3\]/);
  assert.match(tiptap, /code: false/);
  assert.match(tiptap, /codeBlock: false/);
  assert.match(tiptap, /https\?:/);
  assert.match(tiptap, /aria-label/);
  assert.match(tiptap, /position:\s*[\"']?sticky/);
  assert.doesNotMatch(tiptap, /Image|Table|Youtube|Video/);
});

test("éditeur : unsaved guard, couverture, preview, navigation articles", () => {
  assert.match(editor, /beforeunload/);
  assert.match(editor, /\/cover/);
  assert.match(editor, /Prévisualiser/);
  assert.match(editor, /article-private-preview|ArticlePreviewPanel/);
  assert.match(editor, /ARTICLE_TITLE_MAX|ARTICLE_DEK_MAX|ARTICLE_BODY_TEXT_MAX/);
  assert.match(editor, /Retour aux articles/);
  assert.match(editor, /landing\?section=journal#articles|landing#articles/);
  assert.match(editor, /Modifications non enregistrées/);
  assert.match(editor, /article-cover-zone/);
  assert.match(editor, /aspectRatio:\s*[\"']?16\s*\/\s*9/);
  assert.match(editor, /data-cover-state/);
  assert.match(editor, /scroll=\{false\}/);
  assert.match(editor, /height:\s*coverPreview\s*\?\s*undefined\s*:\s*136/);
  assert.match(editor, /onglet Journal est activé/);
  assert.doesNotMatch(editor, /prochainement/);
  assert.doesNotMatch(editor, /Lot 3/);
});


test("upload couverture : FormData utilise le File renvoyé (pas .file)", () => {
  // Régression : prepared.file.throw → « Upload couverture impossible. »
  assert.match(editor, /prepareLandingPhotoForUpload\(file\)/);
  assert.match(editor, /fd\.append\(\s*"file"\s*,\s*prepared\s*,/);
  assert.doesNotMatch(editor, /prepared\.file/);
  const compress = readFileSync(
    join(root, "lib/compressLandingPhoto.js"),
    "utf8",
  );
  assert.match(compress, /return new File\(/);
  assert.match(compress, /return file;/);
});

test("rendu corps sécurisé (pas HTML libre)", () => {
  assert.match(bodyView, /ArticleBodyView/);
  assert.doesNotMatch(bodyView, /dangerouslySetInnerHTML/);
  assert.match(bodyView, /https\?:/);
});

test("non-régression Journal : actualités conservées", () => {
  assert.match(journal, /type === \"news\"/);
  assert.match(journal, /Actualité/);
});

test("aperçu privé : retour articles + pas de Lot 3 technique", () => {
  const preview = readFileSync(
    join(
      root,
      "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
    ),
    "utf8",
  );
  assert.match(preview, /Retour aux articles/);
  assert.match(preview, /landing\?section=journal#articles|landing#articles/);
  assert.match(preview, /Aperçu privé/);
  assert.doesNotMatch(preview, /prochainement/);
  // Commentaire technique V1.2 Lot 3 toléré ; pas de copy produit « Lot 3 ».
  assert.doesNotMatch(preview, />[^<]*Lot 3/);
});

test("Journal public : cartes article + détail ArticleBodyView", () => {
  const journal = readFileSync(
    join(root, "components/minisite/MiniSiteJournal.jsx"),
    "utf8",
  );
  const detail = readFileSync(
    join(root, "components/minisite/MiniSiteNewsDetail.jsx"),
    "utf8",
  );
  assert.match(journal, /type === \"article\"/);
  assert.match(journal, /Lire l’article|Lire l'article/);
  assert.match(journal, /journal-article-card/);
  assert.match(detail, /ArticleBodyView/);
  assert.match(detail, /kind === \"article\"/);
  assert.match(detail, /journal-article-detail/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2 articles frontend OK");
