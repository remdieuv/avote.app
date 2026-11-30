/**
 * Lot 4 finition — grille, légendes, aperçu Accueil, compteur, nav mobile, redirect.
 * Exécution : node frontend/scripts/test-mini-site-lot4-galerie-finition.mjs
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

const gallery = read("components/minisite/MiniSiteGallery.jsx");
const galleryPage = read("app/e/[slug]/galerie/page.jsx");
const shell = read("components/minisite/MiniSiteShell.jsx");
const admin = read("app/admin/events/[eventId]/customization/page.jsx");

test("grille : 2 mobile / 3 tablette / 4 desktop, pleine largeur", () => {
  assert.match(gallery, /ms-gallery-grid/);
  assert.match(gallery, /repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(gallery, /repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(gallery, /repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(gallery, /width:\s*["']100%["']/);
  assert.doesNotMatch(gallery, /auto-fill,\s*minmax\(9\.5rem/);
});

test("légendes sous miniatures Galerie, absentes de l’aperçu Accueil", () => {
  assert.match(gallery, /ms-gallery-caption/);
  assert.match(gallery, /ph\.caption\s*\?\s*\(/);
  const previewStart = gallery.indexOf("export function MiniSiteGalleryPreview");
  assert.ok(previewStart > 0);
  const preview = gallery.slice(previewStart);
  assert.doesNotMatch(preview, /ms-gallery-caption|ph\.caption/);
  assert.match(preview, /aspect-ratio:\s*16\s*\/\s*9|aspectRatio:\s*["']16\s*\/\s*9["']/);
  assert.match(preview, /Voir la galerie \(\{total\}\)/);
});

test("admin : compteur N/limite + barre + message limite", () => {
  assert.match(
    admin,
    /\{\s*showcasePhotos\.length\s*\}\s*\/\s*\{\s*galleryPhotoLimit\s*\}\s*photos/,
  );
  assert.match(admin, /role=["']progressbar["']/);
  assert.match(admin, /Limite de photos atteinte/);
  assert.match(admin, /Supprimez une photo pour libérer un emplacement/);
  assert.doesNotMatch(admin, /pack payant|Stripe|tarif/i);
});

test("nav mobile : scrollIntoView onglet actif + track scrollable", () => {
  assert.match(shell, /scrollIntoView/);
  assert.match(shell, /inline:\s*["']center["']/);
  assert.match(shell, /ms-tabs-track/);
  assert.match(shell, /width:\s*max-content/);
  assert.match(shell, /min-width:\s*900px/);
  assert.match(shell, /ms-tabs-arrow/);
});

test("accès Galerie désactivée → redirect Accueil", () => {
  assert.match(galleryPage, /router\.replace/);
  assert.match(galleryPage, /\/e\/\$\{encodeURIComponent\(slug\)\}/);
  assert.match(galleryPage, /galleryEnabled/);
  assert.match(galleryPage, /Redirection/);
  assert.match(gallery, /MINISITE_GALLERY_DISABLED/);
  assert.match(gallery, /window\.location\.replace\(`\/e\//);
});

test("pas de régie / vote dans Galerie", () => {
  assert.match(galleryPage, /activeTab=["']galerie["']/);
  assert.doesNotMatch(galleryPage, /submitVote|régie/i);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 4 finition Galerie OK");
