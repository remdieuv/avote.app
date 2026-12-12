/**
 * Lot 3 — Articles diffusion publique (Journal + détail + Accueil).
 * Exécution : node frontend/scripts/test-event-articles-lot3.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

const journal = read("components/minisite/MiniSiteJournal.jsx");
const detail = read("components/minisite/MiniSiteNewsDetail.jsx");
const detailPage = read("app/e/[slug]/journal/[messageId]/page.jsx");
const home = read("app/e/[slug]/EventLandingPageClient.jsx");
const editor = read("components/articles/ArticleEditor.jsx");
const panel = read("components/articles/ArticlesAdminPanel.jsx");
const bodyView = read("components/articles/ArticleBodyView.jsx");

test("Journal : carte article + libellé + Lire/Partager", () => {
  assert.match(journal, /type === \"article\"/);
  assert.match(journal, /Article/);
  assert.match(journal, /Lire l’article|Lire l'article/);
  assert.match(journal, /MiniSiteShare/);
  assert.match(journal, /journal-article-card/);
  assert.doesNotMatch(journal, /bodyDoc/);
});

test("Accueil : réutilise MiniSiteJournalPreview (pas de section Articles)", () => {
  assert.match(home, /MiniSiteJournalPreview/);
  assert.match(home, /journalPreview/);
  assert.doesNotMatch(home, /ArticlesAdminPanel|section Articles/);
});

test("Détail : ArticleBodyView + largeur lecture + retour Journal", () => {
  assert.match(detail, /ArticleBodyView/);
  // Largeur = conteneur mini-site (plus de plafond 1080 imbriqué).
  assert.match(detail, /maxWidth:\s*"100%"/);
  assert.doesNotMatch(detail, /maxWidth:\s*1080/);
  assert.match(detail, /Retour au journal/);
  assert.match(detail, /journal-article-detail/);
  assert.match(bodyView, /ArticleBodyView/);
  assert.doesNotMatch(bodyView, /dangerouslySetInnerHTML/);
});

test("Métadonnées : OG article + canonical + noindex fallback", () => {
  assert.match(detailPage, /kind === \"article\"/);
  assert.match(detailPage, /alternates:\s*\{\s*canonical/);
  assert.match(detailPage, /openGraph/);
  assert.match(detailPage, /robots:\s*\{\s*index:\s*false/);
  assert.match(detailPage, /INVITE_REQUIRED|Événement privé/);
});

test("Admin : messages temporaires Lot 3 retirés", () => {
  assert.doesNotMatch(editor, /prochainement/);
  assert.doesNotMatch(panel, /prochainement/);
  assert.match(editor, /onglet Journal est activé/);
  assert.match(panel, /onglet[\s\n]+Journal est activé/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 3 articles frontend OK");
