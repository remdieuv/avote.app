/**
 * V1G.5 — parcours organisateur.
 * node scripts/test-v1g5-parcours-organisateur.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let failed = 0;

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

test("login : logo centré et mot de passe masqué avec icône", () => {
  const src = readFileSync(join(root, "app/login/page.jsx"), "utf8");
  assert.match(src, /justifyContent: "center"/);
  assert.match(src, /width=\{168\}/);
  assert.match(src, /useState\(false\)/);
  assert.match(src, /EyeIcon/);
  assert.match(src, /EyeOffIcon/);
  assert.match(src, /Afficher le mot de passe/);
  assert.match(src, /Masquer le mot de passe/);
  assert.doesNotMatch(src, />Afficher</);
});

test("création : bascule vers l’espace organisateur", () => {
  const src = readFileSync(join(root, "app/admin/page.js"), "utf8");
  assert.match(src, /\/me\/preferred-space/);
  assert.match(src, /preferredSpace: "ORGANIZER"/);
  assert.match(src, /PARTICIPANT/);
});

test("création : ordre des sections et colonne persistante", () => {
  const src = readFileSync(join(root, "app/admin/page.js"), "utf8");
  const info = src.indexOf('data-testid="create-event-info"');
  const vis = src.indexOf('data-testid="create-event-visibility"');
  const organizer = src.indexOf("create-event-organizer-template");
  assert.ok(info > 0 && vis > info && organizer > vis);
  assert.equal(src.indexOf('data-testid="create-event-questions"'), -1);
  assert.match(src, /Date, lieu et thèmes/);
  assert.match(src, /position: sticky/);
  assert.match(src, /Live animé/);
  assert.match(src, /Libre-service/);
  assert.match(src, /MODE TEST/);
  assert.match(src, /MODE RÉEL/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll V1G.5 tests passed.");
