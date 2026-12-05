/**
 * Lot 3 — Finitions admin mini-site (Participer, Résultats, Journal, Galerie,
 * À propos, Confidentialité, Partage).
 * Exécution : node frontend/scripts/test-landing-admin-lot3-finitions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const repo = join(root, "..");

const page = readFileSync(
  join(root, "app/admin/events/[eventId]/customization/page.jsx"),
  "utf8",
);
const participer = readFileSync(
  join(root, "components/admin/LandingParticiperPanel.jsx"),
  "utf8",
);
const share = readFileSync(
  join(root, "components/admin/LandingShareQrPanel.jsx"),
  "utf8",
);
const gallery = readFileSync(
  join(root, "components/admin/LandingGalleryAdminPanel.jsx"),
  "utf8",
);
const invites = readFileSync(
  join(root, "components/admin/EventInvitesPanel.jsx"),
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
const qrLib = readFileSync(join(root, "lib/qrDownload.js"), "utf8");
const schema = readFileSync(join(repo, "backend/prisma/schema.prisma"), "utf8");
const migration = readFileSync(
  join(
    repo,
    "backend/prisma/migrations/20261205120000_showcase_photo_sort_order/migration.sql",
  ),
  "utf8",
);
const galleryLib = readFileSync(
  join(repo, "backend/lib/miniSiteGallery.js"),
  "utf8",
);
const server = readFileSync(join(repo, "backend/server.js"), "utf8");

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

test("Participer : synthèse dynamique + pas de barre d’enregistrement", () => {
  assert.match(page, /LandingParticiperPanel/);
  assert.match(participer, /landing-admin-participer-summary/);
  assert.match(participer, /consultationMode|Libre-service|Live \(régie\)/);
  assert.match(participer, /landing-admin-participer-regie/);
  assert.match(participer, /landing-admin-participer-partage/);
  assert.match(page, /landingSection === ["']participer["']/);
  assert.match(page, /landing-admin-save-bar/);
  // Barre masquée aussi sur Partage / Confidentialité public (Lot 3 bis).
  assert.match(page, /landingSection === ["']partage["']/);
});

test("Résultats : compteurs + bulk + distinction fil / onglet", () => {
  assert.match(feed, /landing-results-counters/);
  assert.match(feed, /landing-results-show-all/);
  assert.match(feed, /landing-results-hide-all/);
  assert.match(feed, /Tout afficher/);
  assert.match(feed, /Tout masquer/);
  assert.match(feed, /Visible \(fil \+ onglet Résultats\)/);
  assert.match(feed, /miniSiteTabResults/);
  assert.match(page, /miniSiteTabResults=\{Boolean\(miniSiteTabResults\)\}/);
  assert.match(page, /landingKeepResultsAfter/);
});

test("Journal : miniatures proportionnées (pas de panoramique actualités)", () => {
  assert.match(feed, /gridTemplateColumns: m\.imageUrl/);
  assert.match(feed, /width: 72,\s*height: 72/);
  assert.doesNotMatch(
    feed,
    /width:\s*["']100%["'],\s*maxHeight:\s*120/,
  );
  assert.match(articles, /width: editorial \? 72 : 64/);
  assert.match(articles, /height: editorial \? 72 : 64/);
});

test("Galerie : grille, lightbox, réordonnancement, migration sortOrder", () => {
  assert.match(page, /LandingGalleryAdminPanel/);
  assert.match(gallery, /landing-gallery-grid/);
  assert.match(gallery, /LandingPhotoLightbox/);
  assert.match(gallery, /Supprimer/);
  assert.match(gallery, /onReorder/);
  assert.match(page, /showcase-photos\/reorder/);
  assert.match(schema, /sortOrder\s+Int\s+@default\(0\)/);
  assert.match(migration, /sortOrder/);
  assert.match(galleryLib, /sortOrder:\s*"asc"/);
  assert.match(server, /landing\/showcase-photos\/reorder/);
});

test("À propos : blocs distincts + quota partenaires", () => {
  assert.match(page, /landing-about-presentation/);
  assert.match(page, /landing-about-contact/);
  assert.match(page, /landing-about-social/);
  assert.match(page, /landing-about-partners/);
  assert.match(page, /landing-about-partners-quota/);
  assert.match(page, /ABOUT_PARTNER_MAX/);
});

test("Confidentialité : UI public vs privé", () => {
  assert.match(invites, /landing-admin-confidentialite-public/);
  assert.match(invites, /landing-admin-confidentialite-private/);
  assert.match(invites, /protection du mini-site|vote restent ouverts/);
  assert.match(page, /visibility=\{eventRecord\.visibility\}/);
});

test("Partage / QR : deux blocs complets + exports", () => {
  assert.match(page, /LandingShareQrPanel/);
  assert.match(share, /landing-share-qr-join/);
  assert.match(share, /landing-share-qr-e/);
  assert.match(share, /Copier le lien/);
  assert.match(share, /Ouvrir le lien/);
  assert.match(share, /Télécharger PNG/);
  assert.match(share, /Télécharger SVG/);
  assert.match(share, /size=\{220\}/);
  assert.match(qrLib, /downloadQrPngFromElement/);
  assert.match(qrLib, /downloadQrSvgFromElement/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests landing-admin-lot3-finitions OK");
