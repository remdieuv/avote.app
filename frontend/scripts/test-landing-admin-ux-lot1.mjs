/**
 * Lot 1 — Admin landing UX (/admin/events/[id]/landing).
 * Mis à jour pour la refonte shell (9 rubriques, plus d’iframe Landing permanente).
 * Exécution : node frontend/scripts/test-landing-admin-ux-lot1.mjs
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
const feedAdmin = readFileSync(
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

test("landing route réutilise EventCustomizationEditor mode=landing", () => {
  assert.match(landingEntry, /EventCustomizationEditor/);
  assert.match(landingEntry, /mode=["']landing["']/);
});

test("blocs orga redistribués (Publication, Présentation, Galerie, Journal)", () => {
  assert.match(page, /\{\/\* 1\. Publication \*\/\}/);
  assert.match(page, />\s*Publication\s*</);
  assert.match(page, />\s*Présentation\s*|Personnalisation/);
  assert.match(page, />\s*Galerie\s*</);
  assert.match(page, /LandingFeedAdminPanel|LandingJournalWorkspace/);
  assert.match(page, /LandingJournalWorkspace|panelMode="journal"/);
  assert.match(page, /Fil de l|panelMode="journal"|LandingJournalWorkspace/);
});

test("vocabulaire canonique Galerie + Journal/Moments", () => {
  assert.match(page, /Galerie/);
  assert.match(page, /LandingFeedAdminPanel|LandingJournalWorkspace|Fil de l|panelMode="journal"/);
  assert.doesNotMatch(page, /Galerie live/);
  assert.doesNotMatch(page, /Photos live publiées/);
});

test("Landing : plus d’iframe permanente ; Live conserve l’aperçu", () => {
  assert.match(page, /LandingAdminShell/);
  const shell = readFileSync(
    join(root, "components/admin/LandingAdminShell.jsx"),
    "utf8",
  );
  assert.match(shell, /landing-admin-view-public/);
  assert.match(shell, /EVENT_PAGE_VIEW_CTA/);
  // iframe encore présente pour le mode Live uniquement dans la branche live
  assert.match(page, /customization-preview-iframe/);
  assert.match(page, /isLivePage/);
});

test("onglets mobile Réglages / Aperçu réservés au Live", () => {
  assert.match(page, /live-admin-mobile-tabs/);
  assert.match(page, /data-mobile-panel=\{mobilePanel\}/);
  assert.match(page, /LiveAdminShell/);
});

test("distinction Enregistrer vs galeries immédiates", () => {
  assert.match(feedAdmin, /En ligne dès l’ajout/);
  assert.match(
    page,
    /Modifications non enregistrées — les publications immédiates|Publication \/ personnalisation non enregistrées/,
  );
  assert.match(
    page,
    /Toutes les modifications sont enregistrées|Publication & personnalisation à jour/,
  );
  assert.match(page, /LANDING_SHOWCASE_DEFAULT_MAX|galleryPhotoLimit/);
  assert.match(page, /LANDING_LIVE_PHOTOS_MAX/);
});

test("fil admin : photos via API existante + panel", () => {
  assert.match(page, /addLiveMomentPhotos/);
  assert.match(page, /removeLiveMomentPhoto/);
  assert.match(page, /landing\/photos/);
  assert.match(page, /prepareLandingPhotoForUpload/);
  assert.match(page, /LandingFeedAdminPanel/);
  assert.match(page, /closedLandingPolls/);
  assert.match(page, /onAddPhotos/);
  assert.match(page, /onRemovePhoto/);
});

test("bumpLandingPreview conservé (actions immédiates)", () => {
  assert.match(page, /previewNonce/);
  assert.match(page, /bumpLandingPreview/);
});

test("logo / couleur / chiffres clés gérés sur le mini-site", () => {
  assert.match(page, /Couleur principale/);
  assert.match(page, /Envoyer un logo/);
  assert.match(page, /miniSiteShowKeyStats|Afficher les chiffres clés/);
  assert.match(page, /Identité partagée/);
});

test("layout Live sticky/preview CSS conservé ; Landing a son shell", () => {
  assert.match(page, /@media \(min-width: 901px\)/);
  assert.match(page, /@media \(max-width: 900px\)/);
  assert.match(page, /customization-mobile-tabs/);
  assert.match(page, /customization-shell/);
  assert.match(page, /landing-admin-root|LandingAdminShell/);
  assert.match(page, /customization-preview-iframe/);
  assert.match(page, /Ouvrir la landing publiée|Ouvrir la page publiée|Ouvrir la salle publiée/);
});

test("message organisateur : hint upload direct ou galerie", () => {
  assert.match(
    page,
    /ajoutant une\s+photo directement|choisissant des photos déjà\s+présentes dans la galerie/,
  );
  assert.doesNotMatch(
    page,
    /Illustrations = photos de la galerie\s+événement \(pas de nouvel upload\)/,
  );
});

test("pas de modification surface publique dans ce fichier hub", () => {
  assert.doesNotMatch(page, /resolveEventLandingPhase/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 1 landing admin OK");
