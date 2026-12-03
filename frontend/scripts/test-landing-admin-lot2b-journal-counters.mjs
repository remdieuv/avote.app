/**
 * Lot 2b — Régression compteurs Journal (Actualités / Articles / Moments).
 * Exécution : node frontend/scripts/test-landing-admin-lot2b-journal-counters.mjs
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

test("compteurs Actualités + Articles chargés dès l’ouverture (hors onglet)", () => {
  // Charge parallèle via API existantes, pas seulement via le panneau monté.
  assert.match(journal, /landing\/messages/);
  assert.match(journal, /\/articles/);
  assert.match(journal, /Promise\.all/);
  assert.match(journal, /setNewsCount\(rows\.length\)/);
  assert.match(journal, /articleUsed|setArticleStats/);
  // Ne dépend plus uniquement du montage de LandingFeedAdminPanel.
  assert.match(journal, /loadCounters|adminFetch/);
});

test("pas de zéro trompeur pendant le chargement", () => {
  assert.match(journal, /number\s*\|\s*null/);
  assert.match(journal, /c\.value == null \? ["']—["']/);
  assert.match(journal, /data-count-ready/);
  assert.match(journal, /newsCount,\s*setNewsCount\] = useState\(\s*\/\*\* @type \{number \| null\}/);
});

test("compteurs actualisés après actions éditoriales (callbacks)", () => {
  assert.match(journal, /onNewsCount=\{handleNewsCount\}/);
  assert.match(journal, /onStats=\{handleArticleStats\}/);
  assert.match(journal, /handleNewsCount/);
  assert.match(journal, /handleArticleStats/);
  assert.match(feed, /onNewsCount\?\.\(messages\.length\)/);
});

test("Moments reste basé sur les photos parent (données existantes)", () => {
  assert.match(journal, /momentsCount = photos\.length/);
  assert.match(journal, /id:\s*["']moments["']/);
});

test("sous-onglets exclusifs conservés (pas de régression Lot 2)", () => {
  assert.match(journal, /tab === ["']articles["']/);
  assert.match(journal, /journalTab=\{tab === ["']moments["'] \? ["']moments["'] : ["']actualites["']\}/);
  assert.match(journal, /LANDING_JOURNAL_DEFAULT_TAB/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2b compteurs Journal OK");
