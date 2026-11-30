/**
 * Lot 5 finition — présentation À propos.
 * Exécution : node frontend/scripts/test-mini-site-lot5-about-finition.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const about = readFileSync(
  join(root, "components/minisite/MiniSiteAbout.jsx"),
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

test("trois sections distinctes, sans section vide", () => {
  assert.match(about, /Présentation/);
  assert.match(about, /Contacter l’organisateur|Contacter l'organisateur/);
  assert.match(about, /Partenaires/);
  assert.match(about, /hasPresentation/);
  assert.match(about, /hasContact/);
  assert.match(about, /partners\.length > 0/);
});

test("identité mobile : logo + nom sur une ligne, bio pleine largeur", () => {
  assert.match(about, /ms-about-identity/);
  assert.match(about, /align-items:\s*center/);
  assert.match(about, /ms-about-bio/);
  assert.match(about, /width:\s*100%/);
});

test("boutons contact + icônes réseaux, liens préservés", () => {
  assert.match(about, /ms-about-btn/);
  assert.match(about, /IconGlobe|IconMail|IconPhone/);
  assert.match(about, /mailto:/);
  assert.match(about, /tel:/);
  assert.match(about, /IconSocial/);
  assert.match(about, /target="_blank"/);
});

test("partenaires : contain, 2 colonnes mobile, grille auto desktop", () => {
  assert.match(about, /object-fit:\s*contain/);
  assert.match(about, /--ms-about-partner-cols:\s*2/);
  assert.match(about, /partnerCols/);
  assert.match(about, /ms-about-partner-fallback/);
  assert.doesNotMatch(about, /object-fit:\s*cover/);
});

test("pas de logique métier / migration / régie", () => {
  assert.doesNotMatch(about, /prisma|migrate|stripe|régie|submitVote/i);
  assert.doesNotMatch(about, /OrganizerProfile|user\.email/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 5 finition À propos OK");
