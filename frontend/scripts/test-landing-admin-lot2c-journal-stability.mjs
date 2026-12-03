/**
 * Lot 2c — Stabilité compteurs + scroll Journal.
 * Exécution : node frontend/scripts/test-landing-admin-lot2c-journal-stability.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const journal = readFileSync(
  join(root, "components/admin/LandingJournalWorkspace.jsx"),
  "utf8",
);
const feed = readFileSync(
  join(root, "components/event/LandingFeedAdminPanel.jsx"),
  "utf8",
);
const articles = readFileSync(
  join(root, "components/articles/ArticlesAdminPanel.jsx"),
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

test("compteur Actualités : pas d’émission avant chargement fiable", () => {
  assert.match(feed, /messagesReady/);
  assert.match(feed, /if\s*\(\s*!messagesReady\s*\)\s*return/);
  assert.match(feed, /setMessagesReady\(true\)/);
  assert.match(feed, /onNewsCount\?\.\(messages\.length\)/);
});

test("panneaux Journal montés en permanence (pas de remount d’onglet)", () => {
  assert.match(journal, /landing-journal-panel-articles/);
  assert.match(journal, /landing-journal-panel-feed/);
  assert.match(journal, /hidden=\{tab !== ["']articles["']\}/);
  assert.match(journal, /hidden=\{tab === ["']articles["']\}/);
  // Plus de bascule conditionnelle exclusive qui démonte le feed.
  assert.doesNotMatch(
    journal,
    /tab === ["']articles["']\s*\?\s*\(\s*<ArticlesAdminPanel/,
  );
});

test("pas de scrollIntoView parasite dans le Journal éditorial", () => {
  assert.match(articles, /enableHashScroll/);
  assert.match(journal, /enableHashScroll=\{false\}/);
  assert.match(articles, /if\s*\(\s*!enableHashScroll\s*\)\s*return/);
  assert.match(
    articles,
    /id=\{enableHashScroll \? ["']articles["'] : ["']journal-articles-list["']\}/,
  );
});

test("navigation URL / hash des onglets conservée", () => {
  assert.match(journal, /parseLandingJournalTab/);
  assert.match(journal, /history\.replaceState/);
  assert.match(journal, /url\.hash = id/);
  assert.match(journal, /LANDING_JOURNAL_TABS/);
});

test("compteurs Lot 2b toujours chargés à l’ouverture", () => {
  assert.match(journal, /Promise\.all/);
  assert.match(journal, /landing\/messages/);
  assert.match(journal, /c\.value == null \? ["']—["']/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2c stabilité Journal OK");
