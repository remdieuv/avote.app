/**
 * V1F.2 — identification visuelle des publications du Journal public.
 * Exécution : node frontend/scripts/test-mini-site-journal-publication-types.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  JOURNAL_PUBLICATION_TYPE_IDS,
  JOURNAL_PUBLICATION_TYPES,
  journalPublicationTypeMeta,
} from "../lib/miniSiteJournalPublicationTypes.js";
import { JOURNAL_CONTENT_FILTERS } from "../lib/miniSiteJournalFilters.js";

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
const badge = read("components/minisite/JournalPublicationTypeBadge.jsx");
const home = read("app/e/[slug]/EventLandingPageClient.jsx");

test("charte : cinq types, icônes, couleurs et libellés", () => {
  assert.deepEqual([...JOURNAL_PUBLICATION_TYPE_IDS].sort(), [
    "article",
    "auto_question",
    "auto_result",
    "news",
    "photo",
  ]);
  assert.equal(JOURNAL_PUBLICATION_TYPES.article.label, "Article");
  assert.equal(JOURNAL_PUBLICATION_TYPES.article.icon, "Newspaper");
  assert.equal(JOURNAL_PUBLICATION_TYPES.article.color, "#7C3AED");
  assert.equal(JOURNAL_PUBLICATION_TYPES.article.background, "#EDE9FE");
  assert.equal(JOURNAL_PUBLICATION_TYPES.news.label, "Actualité");
  assert.equal(JOURNAL_PUBLICATION_TYPES.news.icon, "Megaphone");
  assert.equal(JOURNAL_PUBLICATION_TYPES.news.color, "#2563EB");
  assert.equal(JOURNAL_PUBLICATION_TYPES.news.background, "#DBEAFE");
  assert.equal(JOURNAL_PUBLICATION_TYPES.photo.label, "Moment");
  assert.equal(JOURNAL_PUBLICATION_TYPES.photo.icon, "Camera");
  assert.equal(JOURNAL_PUBLICATION_TYPES.photo.color, "#EA580C");
  assert.equal(JOURNAL_PUBLICATION_TYPES.photo.background, "#FFEDD5");
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_result.label, "Résultat publié");
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_result.icon, "Chart");
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_result.color, "#059669");
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_result.background, "#D1FAE5");
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_question.label, "Nouvelle question");
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_question.icon, "CircleHelp");
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_question.color, "#0E7490");
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_question.background, "#CFFAFE");
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_question.labelColor, "#0E7490");
});

test("types inconnus : pas de métadonnée visuelle", () => {
  assert.equal(journalPublicationTypeMeta("unknown"), null);
  assert.equal(journalPublicationTypeMeta(""), null);
  assert.equal(journalPublicationTypeMeta("article")?.label, "Article");
  assert.equal(journalPublicationTypeMeta("auto_question")?.label, "Nouvelle question");
});

test("badge : icône + libellé, Camera réutilisée, pas uniquement la couleur", () => {
  assert.match(badge, /JournalPublicationTypeBadge/);
  assert.match(badge, /meta\.label/);
  assert.match(badge, /NewspaperIcon/);
  assert.match(badge, /MegaphoneIcon/);
  assert.match(badge, /ChartIcon/);
  assert.match(badge, /CircleHelpIcon/);
  assert.match(badge, /CameraIcon/);
  assert.match(badge, /from "@\/components\/event\/LandingHybridFeed"/);
  assert.match(badge, /journal-publication-type-\$\{meta\.id\}/);
  assert.match(badge, /aria-hidden="true"/);
});

test("cartes Journal : type en tête pour les cinq types", () => {
  assert.match(journal, /JournalCardTypeHeader type="news"/);
  assert.match(journal, /JournalCardTypeHeader type="article"/);
  assert.match(journal, /JournalCardTypeHeader type="photo"/);
  assert.match(journal, /JournalCardTypeHeader type="auto_result"/);
  assert.match(journal, /JournalCardTypeHeader type="auto_question"/);
  assert.match(journal, /from "@\/components\/minisite\/JournalPublicationTypeBadge"/);
});

test("auto_question : carte conservée, badge mutualisé", () => {
  assert.match(journal, /type === "auto_question"/);
  assert.match(journal, /JournalCardTypeHeader type="auto_question"/);
  assert.equal(JOURNAL_PUBLICATION_TYPES.auto_question.label, "Nouvelle question");
});

test("aperçu Accueil et filtres existants inchangés", () => {
  assert.match(journal, /export function MiniSiteJournalPreview/);
  assert.match(journal, /<JournalItemCard[\s\S]{0,160}compact/);
  assert.match(home, /MiniSiteJournalPreview/);
  assert.deepEqual(
    JOURNAL_CONTENT_FILTERS.map((f) => f.id),
    ["all", "article", "news", "photo", "auto_result"],
  );
});

test("dates restent affichées via l’en-tête de type", () => {
  assert.match(badge, /dateLabel/);
  assert.match(journal, /dateLabel=\{dateLabel\}/);
  assert.match(journal, /dateLabel=\{at\}/);
  assert.match(journal, /JournalCardTypeHeader type="auto_question" dateLabel=\{at\}/);
  assert.match(journal, /formatJournalDate/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests V1F.2 identification Journal OK");
