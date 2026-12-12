/**
 * Lot 4 — onglet Galerie frontend + aperçu Accueil.
 * Exécution : node frontend/scripts/test-mini-site-lot4-gallery.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  resolveVisibleMiniSiteTabs,
  miniSiteTabHref,
  MINI_SITE_AVAILABLE_OPTIONAL_TAB_IDS,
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

const galleryPage = read("app/e/[slug]/galerie/page.jsx");
const homePage = read("app/e/[slug]/EventLandingPageClient.jsx");
const gallery = read("components/minisite/MiniSiteGallery.jsx");
const admin = read("app/admin/events/[eventId]/customization/page.jsx");
const shell = read("components/minisite/MiniSiteShell.jsx");

test("nav : Galerie après Journal si enabled", () => {
  assert.ok(MINI_SITE_AVAILABLE_OPTIONAL_TAB_IDS.includes("galerie"));
  assert.deepEqual(
    resolveVisibleMiniSiteTabs([
      { id: "accueil", enabled: true },
      { id: "participer", enabled: true },
      { id: "resultats", enabled: true },
      { id: "journal", enabled: true },
      { id: "galerie", enabled: true },
      { id: "a-propos", enabled: false },
    ]).map((t) => t.id),
    ["accueil", "participer", "resultats", "journal", "galerie"],
  );
  assert.equal(miniSiteTabHref("abc", "/galerie"), "/e/abc/galerie");
});

test("route /galerie + shell", () => {
  assert.match(galleryPage, /MiniSiteGallery/);
  assert.match(galleryPage, /activeTab=["']galerie["']/);
  assert.match(galleryPage, /miniSiteTabGallery|galerie|galleryEnabled/);
  assert.match(shell, /resolveVisibleMiniSiteTabs/);
});

test("Accueil : aperçu Galerie si activé, pas de doublon showcase", () => {
  assert.match(homePage, /MiniSiteGalleryPreview/);
  assert.match(homePage, /galleryTabOn/);
  assert.match(homePage, /galleryPreview/);
  assert.match(homePage, /const showcasePhotosList = \[\]/);
  assert.match(gallery, /Voir la galerie/);
});

test("Galerie : grille, lazy, lightbox, vide discret, pas albums/likes", () => {
  assert.match(gallery, /landing\/gallery/);
  assert.match(gallery, /loading=["']lazy["']/);
  assert.match(gallery, /LandingPhotoLightbox/);
  assert.match(gallery, /Aucune photo pour le moment/);
  assert.doesNotMatch(gallery, /\balbum\b|commentaire|like|participant/i);
});

test("admin : toggle Galerie + compteur / limite", () => {
  const galleryAdmin = read("components/admin/LandingGalleryAdminPanel.jsx");
  assert.match(admin, /miniSiteTabGallery/);
  assert.match(admin, /Afficher l’onglet Galerie/);
  assert.match(admin, /galleryPhotoLimit/);
  assert.match(admin, /LANDING_SHOWCASE_DEFAULT_MAX/);
  assert.match(admin, /LandingGalleryAdminPanel/);
  assert.match(galleryAdmin, /photos\.length.*photoLimit|photoLimit/);
  assert.match(galleryAdmin, /\{\s*photos\.length\s*\}\s*\/\s*\{\s*photoLimit\s*\}/);
});

test("Lot 5 À propos aussi disponible dans la nav", () => {
  assert.ok(MINI_SITE_AVAILABLE_OPTIONAL_TAB_IDS.includes("a-propos"));
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 4 Galerie (frontend) OK");
