/**
 * Lot 4 — Galerie mini-site (réutilise Showcase, limite 10, grandfathering).
 * Exécution : node backend/scripts/test-mini-site-lot4-gallery.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  DEFAULT_GALLERY_PHOTO_LIMIT,
  resolveGalleryPhotoLimit,
  buildMinisiteGallery,
} = require("../lib/miniSiteGallery.js");
const { miniSiteApiFields, MINI_SITE_AVAILABLE_OPTIONAL_FLAGS } = require(
  "../lib/miniSite.js",
);

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");
const migration = readFileSync(
  join(root, "prisma/migrations/20261130120000_minisite_lot4_gallery/migration.sql"),
  "utf8",
);
const server = readFileSync(join(root, "server.js"), "utf8");
const galleryLib = readFileSync(join(root, "lib/miniSiteGallery.js"), "utf8");
const protectedMedia = readFileSync(join(root, "lib/protectedMedia.js"), "utf8");

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
function test(name, fn) {
  return Promise.resolve()
    .then(() => fn())
    .then(() => {
      console.log(`ok — ${name}`);
    })
    .catch((e) => {
      failed += 1;
      console.error(`FAIL — ${name}`);
      console.error(e);
    });
}

await test("schéma + migration additive galleryPhotoLimit", () => {
  assert.match(schema, /galleryPhotoLimit\s+Int\s+@default\(10\)/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS "galleryPhotoLimit"/);
  assert.match(migration, /DEFAULT 10/);
  assert.doesNotMatch(migration, /DROP |DELETE FROM/i);
});

await test("onglet Galerie disponible après Journal ; À propos non", () => {
  assert.equal(DEFAULT_GALLERY_PHOTO_LIMIT, 10);
  assert.equal(MINI_SITE_AVAILABLE_OPTIONAL_FLAGS.has("miniSiteTabGallery"), true);
  assert.equal(MINI_SITE_AVAILABLE_OPTIONAL_FLAGS.has("miniSiteTabAbout"), false);
  const pub = miniSiteApiFields(
    {
      miniSiteTabResults: true,
      miniSiteTabJournal: true,
      miniSiteTabGallery: true,
      miniSiteTabAbout: true,
      galleryPhotoLimit: 10,
    },
    { allowOptionalTabs: false },
  );
  assert.deepEqual(
    pub.tabs.map((t) => t.id),
    ["accueil", "participer", "resultats", "journal", "galerie"],
  );
  assert.equal(pub.galleryPhotoLimit, 10);
  assert.equal(pub.miniSiteTabGallery, true);
});

await test("resolveGalleryPhotoLimit : défaut, custom, plafond", () => {
  assert.equal(resolveGalleryPhotoLimit(null), 10);
  assert.equal(resolveGalleryPhotoLimit({}), 10);
  assert.equal(resolveGalleryPhotoLimit({ galleryPhotoLimit: 25 }), 25);
  assert.equal(resolveGalleryPhotoLimit({ galleryPhotoLimit: 999 }), 500);
  assert.equal(resolveGalleryPhotoLimit({ galleryPhotoLimit: 0 }), 10);
});

await test("buildMinisiteGallery : photos + compteur + preview + grandfathering", async () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({
    id: `p${i + 1}`,
    url: `https://res.cloudinary.com/demo/image/upload/v1/p${i + 1}.jpg`,
    cloudinaryPublicId: `p${i + 1}`,
    caption: i === 0 ? "  Une légende  " : null,
    createdAt: new Date(`2026-01-${String(i + 1).padStart(2, "0")}T10:00:00Z`),
  }));
  const db = {
    eventLandingShowcasePhoto: {
      findMany: async () => rows,
      count: async () => rows.length,
    },
  };
  const full = await buildMinisiteGallery(
    db,
    { id: "ev1", galleryPhotoLimit: 10 },
    {
      slug: "fete",
      resolveMediaUrl: (u, _pid, opts) =>
        opts?.width ? `${u}?w=${opts.width}` : u,
    },
  );
  assert.equal(full.enabled, true);
  assert.equal(full.slug, "fete");
  assert.equal(full.limit, 10);
  assert.equal(full.used, 12);
  assert.equal(full.remaining, 0);
  assert.equal(full.grandfatheredOverLimit, true);
  assert.equal(full.photos.length, 12);
  assert.equal(full.photos[0].caption, "Une légende");
  assert.match(full.photos[0].thumbUrl, /\?w=640/);

  const preview = await buildMinisiteGallery(
    db,
    { id: "ev1", galleryPhotoLimit: 10 },
    { slug: "fete", limitPreview: 3, resolveMediaUrl: (u) => u },
  );
  assert.equal(preview.photos.length, 3);
  assert.equal(preview.totalCount, 12);
});

await test("server : route gallery + gate + FOR UPDATE limite", () => {
  assert.match(server, /\/events\/slug\/:slug\/landing\/gallery/);
  assert.match(server, /MINISITE_GALLERY_DISABLED/);
  assert.match(server, /resolveMinisiteGalleryAccess/);
  assert.match(server, /buildMinisiteGallery/);
  assert.match(server, /GALLERY_LIMIT/);
  assert.match(server, /galleryPreview/);
  assert.match(server, /FOR UPDATE/);
  assert.match(server, /galleryPhotoLimit/);
  assert.match(galleryLib, /showInGallery:\s*true/);
  assert.match(protectedMedia, /opts\.width|injectCloudinaryLimitTransform/);
});

await test("pas de 3e stockage / pas Stripe / pas Lot 5", () => {
  assert.doesNotMatch(galleryLib, /EventLandingGallery|stripe|Stripe|pack payant/i);
  assert.doesNotMatch(server, /miniSiteTabAbout\s*=\s*true/);
  assert.equal(
    MINI_SITE_AVAILABLE_OPTIONAL_FLAGS.has("miniSiteTabAbout"),
    false,
  );
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 4 Galerie (backend) OK");
