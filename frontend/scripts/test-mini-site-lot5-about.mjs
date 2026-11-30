/**
 * Lot 5 — À propos (nav + page + admin).
 * Exécution : node frontend/scripts/test-mini-site-lot5-about.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MINI_SITE_AVAILABLE_OPTIONAL_TAB_IDS,
  resolveVisibleMiniSiteTabs,
} from "../lib/miniSiteUi.js";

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

const aboutPage = read("app/e/[slug]/a-propos/page.jsx");
const aboutComp = read("components/minisite/MiniSiteAbout.jsx");
const shell = read("components/minisite/MiniSiteShell.jsx");
const admin = read("app/admin/events/[eventId]/customization/page.jsx");
const ui = read("lib/miniSiteUi.js");

test("nav : À propos après Galerie dans l’ordre disponible", () => {
  assert.deepEqual([...MINI_SITE_AVAILABLE_OPTIONAL_TAB_IDS], [
    "resultats",
    "journal",
    "galerie",
    "a-propos",
  ]);
  const tabs = resolveVisibleMiniSiteTabs([
    { id: "accueil", enabled: true, required: true },
    { id: "participer", enabled: true, required: true },
    { id: "resultats", enabled: true },
    { id: "journal", enabled: true },
    { id: "galerie", enabled: true },
    { id: "a-propos", enabled: true },
  ]);
  assert.deepEqual(
    tabs.map((t) => t.id),
    ["accueil", "participer", "resultats", "journal", "galerie", "a-propos"],
  );
});

test("route /a-propos + shell + redirect si off", () => {
  assert.match(aboutPage, /activeTab=["']a-propos["']/);
  assert.match(aboutPage, /MiniSiteAbout/);
  assert.match(aboutPage, /router\.replace/);
  assert.match(aboutPage, /MINISITE_ABOUT_DISABLED|aboutEnabled|miniSiteTabAbout/);
  assert.match(shell, /À propos|a-propos/);
});

test("page publique : orga + partenaires sans cases vides", () => {
  assert.match(aboutComp, /ms-about-partners/);
  assert.match(aboutComp, /partners\.map/);
  assert.match(aboutComp, /logoUrl/);
  assert.match(aboutComp, /socialLinks/);
  assert.match(aboutComp, /Contacter l’organisateur|Contacter l'organisateur/);
  assert.doesNotMatch(aboutComp, /OrganizerProfile|user\.email/);
});

test("admin : toggle + éditeur + limite 5 partenaires", () => {
  assert.match(admin, /Afficher l’onglet À propos/);
  assert.match(admin, /miniSiteTabAbout/);
  assert.match(admin, /aboutOrganizerName/);
  assert.match(admin, /ABOUT_PARTNER_MAX\s*=\s*5/);
  assert.match(admin, /landing\/about\/partners/);
  assert.match(admin, /jamais\s+préremplie|Saisie explicite/);
  assert.match(ui, /"a-propos":\s*"a-propos"/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 5 À propos (frontend) OK");
