/**
 * Hero landing — copy + catégories = features réellement créables.
 * Exécution : node frontend/scripts/test-landing-hero.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEMO_LIVE_HREF,
  DEMO_MINISITE_HREF,
  DEMO_SECTION_ID,
  DEMO_SELF_SERVICE_HREF,
} from "../lib/landingDemos.js";
import {
  HERO_EYEBROW,
  HERO_FEATURE_CATEGORIES,
  HERO_SUPPORT_TEXT,
  HERO_TITLE,
  HERO_TITLE_LINE_1,
  HERO_TITLE_LINE_2,
  buildHeroSupportText,
} from "../lib/landingHero.js";
import { QUESTION_TYPE_META } from "../lib/createEventForm.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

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

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

const CREATE_TYPES = new Set(QUESTION_TYPE_META.map((m) => m.type));

test("Titre Hero validé (plateforme événementielle)", () => {
  assert.equal(
    HERO_TITLE,
    "Faites participer votre public. Faites vivre votre événement.",
  );
  assert.equal(HERO_TITLE_LINE_1, "Faites participer votre public.");
  assert.equal(HERO_TITLE_LINE_2, "Faites vivre votre événement.");
  assert.match(HERO_EYEBROW, /plateforme événementielle interactive/i);
});

test("Quatre catégories opérationnelles uniquement", () => {
  assert.equal(HERO_FEATURE_CATEGORIES.length, 4);
  const ids = HERO_FEATURE_CATEGORIES.map((c) => c.id);
  assert.deepEqual(ids, ["poll", "quiz", "contest", "lead"]);
  assert.ok(CREATE_TYPES.has("SINGLE_CHOICE") || CREATE_TYPES.has("MULTIPLE_CHOICE"));
  assert.ok(CREATE_TYPES.has("QUIZ"));
  assert.ok(CREATE_TYPES.has("CONTEST_ENTRY"));
  assert.ok(CREATE_TYPES.has("LEAD"));
});

test("Sous-titre Hero validé", () => {
  assert.equal(
    HERO_SUPPORT_TEXT,
    "Animez vos événements en direct, lancez vos consultations et créez votre mini-site interactif personnalisé.",
  );
  assert.match(HERO_SUPPORT_TEXT, /mini-site/i);
  assert.match(HERO_SUPPORT_TEXT, /consultations/i);
});

test("buildHeroSupportText (fallback catégories + QR) reste disponible", () => {
  const text = buildHeroSupportText();
  assert.match(text, /Sondages/i);
  assert.match(text, /QR code/i);
  const three = HERO_FEATURE_CATEGORIES.filter((c) => c.id !== "quiz");
  const adapted = buildHeroSupportText(three);
  assert.doesNotMatch(adapted, /quiz/i);
});

test("Démos publiques stables (pas d’URL inventée)", () => {
  assert.equal(DEMO_LIVE_HREF, "/join/demo");
  assert.equal(DEMO_MINISITE_HREF, "/e/ma-ville-de-demain-demo");
  assert.equal(
    DEMO_SELF_SERVICE_HREF,
    "/e/ma-ville-de-demain-demo/participer",
  );
  assert.equal(DEMO_SECTION_ID, "modes");
});

test("page.js : structure commerciale 8 sections + CTAs", () => {
  const src = read("app/page.js");
  assert.match(src, /from ["']@\/lib\/landingHero["']/);
  assert.match(src, /from ["']@\/lib\/landingDemos["']/);
  assert.match(src, /HERO_TITLE_LINE_1/);
  assert.match(src, /HERO_SUPPORT_TEXT/);
  assert.match(src, /id="hero"/);
  assert.match(src, /id=\{DEMO_SECTION_ID\}|id="modes"/);
  assert.match(src, /id="minisite"/);
  assert.match(src, /id="cycle"/);
  assert.match(src, /id="interactions"/);
  assert.match(src, /id="how"/);
  assert.match(src, /id="usecases"/);
  assert.match(src, /id="cta"/);
  assert.match(src, /Créer mon événement gratuitement/);
  assert.match(src, /Voir les démonstrations/);
  assert.match(src, /Tester le Live animé/);
  assert.match(src, /Découvrir le Libre-service/);
  assert.match(src, /Explorer un véritable mini-site événementiel/);
  assert.match(src, /Découvrir nos tarifs/);
  assert.match(src, /href="\/admin"/);
  assert.match(src, /href="\/pricing"/);
  assert.match(src, /DEMO_LIVE_HREF|\/join\/demo/);
  assert.match(src, /ma-ville-de-demain-demo/);
  assert.doesNotMatch(src, /Faites participer votre audience en direct/);
  assert.doesNotMatch(src, /hero-feature-strip/);
});

test("CTAs Hero : créer en primaire, démos en secondaire", () => {
  const src = read("app/page.js");
  const heroSlice = src.slice(
    src.indexOf('id="hero"'),
    src.indexOf('id={DEMO_SECTION_ID}') > 0
      ? src.indexOf('id={DEMO_SECTION_ID}')
      : src.indexOf('id="modes"'),
  );
  const createIdx = heroSlice.indexOf("Créer mon événement gratuitement");
  const demoIdx = heroSlice.indexOf("Voir les démonstrations");
  assert.ok(createIdx >= 0 && demoIdx >= 0 && createIdx < demoIdx);
  assert.match(heroSlice, /home-btn-primary/);
  assert.match(heroSlice, /home-btn-secondary/);
});

test("SEO metadata homepage", () => {
  const src = read("app/page.js");
  assert.match(src, /export const metadata/);
  assert.match(src, /Plateforme événementielle interactive/i);
  assert.match(src, /mini-site événementiel/i);
  assert.match(src, /vote en direct/i);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll landing hero tests passed");
