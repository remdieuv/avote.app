/**
 * Hotfix Galerie admin — URLs protégées résolues sur GET /events/:id.
 * Exécution : node backend/scripts/test-mini-site-lot4-galerie-admin-fix.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const server = readFileSync(join(root, "server.js"), "utf8");
const admin = readFileSync(
  join(root, "../frontend/app/admin/events/[eventId]/customization/page.jsx"),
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

test("GET /events/:id : mapShowcasePhotoJson avec mediaProtectionEnabled", () => {
  assert.match(
    server,
    /landingShowcasePhotos:\s*scopeLive[\s\S]*?mapShowcasePhotoJson\(\s*ph\s*,\s*\{\s*mediaProtectionEnabled:\s*isMediaProtectionEnabled\(event\)/,
  );
});

test("PATCH caption showcase : réponse avec résolution médias", () => {
  assert.match(
    server,
    /landing\/showcase-photos\/:photoId[\s\S]*?mapShowcasePhotoJson\(\s*row\s*,\s*\{\s*mediaProtectionEnabled:/,
  );
});

test("admin : ne filtre plus les photos sans URL (compteur réel)", () => {
  assert.match(admin, /\.filter\(\(p\) => p\.id\)/);
  assert.doesNotMatch(
    admin,
    /landingShowcasePhotos[\s\S]{0,450}\.filter\(\(p\) => p\.id && p\.url\)/,
  );
});

test("admin : compteur + barre + limite conservés", () => {
  assert.match(admin, /showcasePhotos\.length\} \/ \{galleryPhotoLimit\} photos/);
  assert.match(admin, /Limite de photos atteinte/);
  assert.match(admin, /role=["']progressbar["']/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests hotfix Galerie admin OK");
