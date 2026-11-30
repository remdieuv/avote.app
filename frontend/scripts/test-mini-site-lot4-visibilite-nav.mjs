/**
 * Lot 4 — visibilité Accueil + flèches nav mobile.
 * Exécution : node frontend/scripts/test-mini-site-lot4-visibilite-nav.mjs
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

const homePage = read("app/e/[slug]/page.jsx");
const shell = read("components/minisite/MiniSiteShell.jsx");
const galleryPage = read("app/e/[slug]/galerie/page.jsx");

test("Accueil : showcase historique toujours masqué ; aperçu seulement si onglet on", () => {
  assert.match(homePage, /const showcasePhotosList = \[\]/);
  assert.match(homePage, /galleryTabOn && galleryPreview/);
  assert.match(homePage, /MiniSiteGalleryPreview/);
  assert.doesNotMatch(
    homePage,
    /showcasePhotosList = galleryTabOn[\s\S]*payload\.showcasePhotos/,
  );
});

test("nav mobile : flèches gauche/droite + scroll + desktop inchangé", () => {
  assert.match(shell, /ms-tabs-arrow--left/);
  assert.match(shell, /ms-tabs-arrow--right/);
  assert.match(shell, /canScrollLeft/);
  assert.match(shell, /canScrollRight/);
  assert.match(shell, /scrollTabsBy/);
  assert.match(shell, /updateScrollHints/);
  assert.match(shell, /ResizeObserver|resize/);
  assert.match(shell, /scrollIntoView/);
  assert.match(shell, /min-width:\s*900px/);
  assert.match(shell, /display:\s*none\s*!important/);
});

test("nav mobile : flèches en colonnes dédiées, jamais en superposition", () => {
  assert.match(shell, /\.ms-tabs-wrap\s*\{[^}]*display:\s*flex/s);
  assert.match(shell, /flex:\s*0\s+0\s+2\.35rem/);
  assert.match(shell, /\.ms-tabs\s*\{[^}]*min-width:\s*0/s);
  assert.doesNotMatch(shell, /\.ms-tabs-arrow\s*\{[^}]*position:\s*absolute/s);
  assert.doesNotMatch(shell, /padding-inline:\s*2\.35rem/);
});

test("redirect Galerie off + pas Lot 5", () => {
  assert.match(galleryPage, /router\.replace/);
  assert.doesNotMatch(shell, /activeTab=["']a-propos["']/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 4 visibilité + nav OK");
