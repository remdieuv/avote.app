/**
 * Lot 1 — Refonte admin mini-site (shell + 9 rubriques + ?section=).
 * Exécution : node frontend/scripts/test-landing-admin-shell-lot1.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const page = readFileSync(
  join(root, "app/admin/events/[eventId]/customization/page.jsx"),
  "utf8",
);
const landingEntry = readFileSync(
  join(root, "app/admin/events/[eventId]/landing/page.jsx"),
  "utf8",
);
const shell = readFileSync(
  join(root, "components/admin/LandingAdminShell.jsx"),
  "utf8",
);
const sectionsLib = readFileSync(
  join(root, "lib/landingAdminSections.js"),
  "utf8",
);
const feedAdmin = readFileSync(
  join(root, "components/event/LandingFeedAdminPanel.jsx"),
  "utf8",
);
const editor = readFileSync(
  join(root, "components/articles/ArticleEditor.jsx"),
  "utf8",
);
const preview = readFileSync(
  join(
    root,
    "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
  ),
  "utf8",
);
const publicHome = readFileSync(join(root, "app/e/[slug]/EventLandingPageClient.jsx"), "utf8");
const regie = readFileSync(
  join(root, "app/admin/event/[eventId]/page.jsx"),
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

const SECTION_IDS = [
  "general",
  "accueil",
  "participer",
  "resultats",
  "journal",
  "galerie",
  "a-propos",
  "confidentialite",
  "partage",
];

test("route landing conserve EventCustomizationEditor + Suspense", () => {
  assert.match(landingEntry, /EventCustomizationEditor/);
  assert.match(landingEntry, /mode=["']landing["']/);
  assert.match(landingEntry, /Suspense/);
});

test("9 rubriques déclarées dans lib + shell", () => {
  for (const id of SECTION_IDS) {
    assert.match(sectionsLib, new RegExp(`id:\\s*["']${id}["']`));
  }
  assert.match(shell, /LANDING_ADMIN_SECTIONS/);
  assert.match(shell, /landing-admin-sidebar/);
  assert.match(shell, /landing-admin-mobile-nav/);
  assert.match(shell, /landing-admin-view-public/);
  assert.match(shell, /EVENT_PAGE_VIEW_CTA/);
});

test("navigation interne ?section= + état parent unique", () => {
  assert.match(page, /useSearchParams/);
  assert.match(page, /params\.set\(\s*["']section["']/);
  assert.match(page, /setLandingSection/);
  assert.match(page, /landingSection === "general"/);
  assert.match(page, /landingSection === "journal"/);
  assert.match(page, /LandingAdminShell/);
  // dirty / baseline / PATCH inchangés
  assert.match(page, /const dirty = useMemo/);
  assert.match(page, /setBaseline\(/);
  assert.match(page, /\/events\/\$\{eventId\}\/customization/);
  assert.match(page, /method:\s*["']PATCH["']/);
  assert.match(page, /Enregistrer la page/);
});

test("aperçu iframe Landing permanent supprimé (Live conservé)", () => {
  assert.match(page, /LandingAdminShell/);
  assert.match(page, /LiveAdminShell/);
  assert.match(page, /customization-preview-iframe/);
  // bascule mobile Réglages/Aperçu uniquement Live
  assert.match(page, /live-admin-mobile-tabs/);
  assert.doesNotMatch(
    page,
    /data-mobile-panel=\{mobilePanel\}[\s\S]*isLandingPage \? \(/,
  );
});

test("compat #articles → journal + retours éditeur", () => {
  assert.match(page, /normalizeLandingAdminHash/);
  assert.match(page, /#articles|#actualites|#moments/);
  assert.match(page, /section["'],\s*["']journal["']/);
  assert.match(editor, /landing\?section=journal#articles/);
  assert.match(preview, /landing\?section=journal#articles/);
});

test("redistribution fonctionnelle clé", () => {
  assert.match(page, /Identité partagée/);
  assert.match(page, /partagés avec la/);
  assert.match(page, /landing-admin-participer/);
  assert.match(page, /EventInvitesPanel/);
  assert.match(page, /LandingJournalWorkspace|panelMode="journal"/);
  assert.match(page, /panelMode="results"/);
  assert.match(page, /landingKeepMessagesAfter/);
  assert.match(page, /landingKeepResultsAfter/);
  assert.match(page, /landingKeepPhotosAfter/);
  assert.match(feedAdmin, /panelMode/);
  assert.match(feedAdmin, /showJournalBlocks/);
  assert.match(feedAdmin, /showResultsBlock/);
});

test("EditorModeSwitch conservé", () => {
  assert.match(page, /EditorModeSwitch/);
  assert.match(page, /current="landing"/);
  assert.match(page, /current="live"/);
  assert.match(page, /landing-admin-regie-link|Régie/);
});

test("pas de régression surfaces publiques / régie (ce lot)", () => {
  assert.match(publicHome, /MiniSiteHome|MiniSiteShell/);
  assert.doesNotMatch(page, /resolveEventLandingPhase/);
  // régie non modifiée par ce lot (fichier toujours présent avec lien landing)
  assert.match(regie, /\/landing/);
});

test("responsive shell : sidebar desktop / select mobile", () => {
  assert.match(shell, /@media \(max-width: 900px\)/);
  assert.match(shell, /landing-admin-sidebar/);
  assert.match(shell, /display:\s*none/);
  assert.match(shell, /landing-admin-mobile-nav/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 1 shell admin mini-site OK");
