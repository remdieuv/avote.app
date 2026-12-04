/**
 * Lot 2 — Refonte graphique admin mini-site + Journal éditorial.
 * Exécution : node frontend/scripts/test-landing-admin-lot2-ui.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const page = readFileSync(
  join(root, "app/admin/events/[eventId]/customization/page.jsx"),
  "utf8",
);
const shell = readFileSync(
  join(root, "components/admin/LandingAdminShell.jsx"),
  "utf8",
);
const journal = readFileSync(
  join(root, "components/admin/LandingJournalWorkspace.jsx"),
  "utf8",
);
const theme = readFileSync(join(root, "lib/landingAdminTheme.js"), "utf8");
const sectionsLib = readFileSync(
  join(root, "lib/landingAdminSections.js"),
  "utf8",
);
const feedAdmin = readFileSync(
  join(root, "components/event/LandingFeedAdminPanel.jsx"),
  "utf8",
);
const articles = readFileSync(
  join(root, "components/articles/ArticlesAdminPanel.jsx"),
  "utf8",
);
const adminLayout = readFileSync(join(root, "lib/adminLayout.js"), "utf8");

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

test("pleine largeur Landing : pas de plafond 1440 sur le shell mini-site", () => {
  assert.match(theme, /maxWidth:\s*["']none["']/);
  assert.match(page, /maxWidth:\s*["']none["']/);
  assert.match(page, /ne pas appliquer adminContentMaxWidth/);
  assert.match(page, /landingAdminShellInnerStyle|LANDING_ADMIN_PAGE_BG/);
  assert.match(adminLayout, /ADMIN_CONTENT_MAX_WORKSPACE|CLASSIC_CONTENT_MAX/);
});

test("shell maquette : sidebar, event card, statut, 9 rubriques", () => {
  assert.match(shell, /LANDING_ADMIN_SIDEBAR_WIDTH/);
  assert.match(shell, /landing-admin-event-card/);
  assert.match(shell, /Mini-site activé/);
  assert.match(shell, /landing-admin-nav-item--active/);
  assert.match(shell, /EditorModeSwitch|headerSwitch/);
  assert.match(page, /eventTitle=\{eventTitle\}/);
  assert.match(page, /miniSiteActive=\{Boolean\(landingEnabled\)\}/);
  assert.match(page, /hideSectionIntro=\{landingSection === "journal"\}/);
});

test("Configuration générale : bloc Informations avant Publication", () => {
  assert.match(page, /landing-general-event-info/);
  assert.match(page, /EventStructuredInfoPanel/);
  assert.match(page, /includeTitle/);
  assert.match(page, /includeVisibility/);
  const generalIdx = page.indexOf('landingSection === "general"');
  const infoIdx = page.indexOf("landing-general-event-info", generalIdx);
  const pubIdx = page.indexOf("Publication", infoIdx);
  assert.ok(infoIdx > generalIdx && pubIdx > infoIdx);
  assert.match(sectionsLib, /Informations de l’événement|Informations de l'événement/);
});

test("Journal éditorial : compteurs + onglets + formulaire actualité à la demande", () => {
  assert.match(journal, /landing-journal-workspace/);
  assert.match(journal, /landing-journal-counters/);
  assert.match(journal, /landing-journal-tab-\$\{t\.id\}/);
  assert.match(journal, /LANDING_JOURNAL_TABS/);
  assert.match(journal, /variant=["']editorial["']/);
  assert.match(journal, /composeDefaultCollapsed/);
  assert.match(journal, /journalTab=/);
  assert.match(journal, /keepPhotosAfter/);
  assert.match(page, /LandingJournalWorkspace/);
  assert.match(feedAdmin, /composeDefaultCollapsed/);
  assert.match(feedAdmin, /journal-news-compose-open/);
  assert.match(feedAdmin, /\+ Nouvelle actualité/);
});

test("Articles editorial : Aperçu / Modifier + menu contextuel", () => {
  assert.match(articles, /variant\s*===\s*["']editorial["']/);
  assert.match(articles, /hideChrome/);
  assert.match(articles, /createControl/);
  assert.match(articles, /onStats/);
  assert.match(articles, /data-article-menu|Aperçu/);
});

test("correction hash dupliqué #articles#articles", async () => {
  assert.match(sectionsLib, /normalizeLandingAdminHash/);
  assert.match(page, /normalizeLandingAdminHash/);
  const mod = await import(
    pathToFileURL(join(root, "lib/landingAdminSections.js")).href
  );
  assert.equal(mod.normalizeLandingAdminHash("#articles#articles"), "#articles");
  assert.equal(mod.normalizeLandingAdminHash("articles#articles"), "#articles");
  assert.equal(mod.normalizeLandingAdminHash("#moments"), "#moments");
  assert.equal(mod.parseLandingJournalTab("#articles#articles"), "articles");
  assert.equal(
    mod.landingAdminHref("evt1", "journal", "articles"),
    "/admin/events/evt1/landing?section=journal#articles",
  );
});

test("mécanisme d’enregistrement conservé", () => {
  assert.match(page, /const dirty = useMemo/);
  assert.match(page, /setBaseline\(/);
  assert.match(page, /method:\s*["']PATCH["']/);
  assert.match(page, /Enregistrer la page/);
  assert.match(page, /landing-admin-save-bar|customization-sticky-bar--landing/);
});

test("pas de nouvelle dépendance métier / API / preview permanent", () => {
  assert.doesNotMatch(page, /resolveEventLandingPhase/);
  assert.match(page, /LandingAdminShell/);
  assert.doesNotMatch(
    page,
    /isLandingPage[\s\S]{0,80}customization-preview-iframe/,
  );
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2 UI admin mini-site OK");
