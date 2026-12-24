/**
 * Hero landing — copy + catégories = features réellement créables.
 * Exécution : node frontend/scripts/test-landing-hero.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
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

test("Titre Hero lifting (plateforme événementielle)", () => {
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

test("Texte support Hero lifting", () => {
  assert.equal(
    HERO_SUPPORT_TEXT,
    "Sondages, quiz, consultations et mini-sites interactifs. Engagez votre public avant, pendant et après votre événement.",
  );
  assert.match(HERO_SUPPORT_TEXT, /mini-sites/i);
  assert.match(HERO_SUPPORT_TEXT, /consultations/i);
});

test("buildHeroSupportText (fallback catégories + QR) reste disponible", () => {
  const text = buildHeroSupportText();
  assert.match(text, /Sondages/i);
  assert.match(text, /QR code/i);
  const three = HERO_FEATURE_CATEGORIES.filter((c) => c.id !== "quiz");
  const adapted = buildHeroSupportText(three);
  assert.doesNotMatch(adapted, /quiz/i);
  assert.match(adapted, /Sondages/i);
});

test("page.js branche le Hero sur landingHero + bandeau", () => {
  const src = read("app/page.js");
  assert.match(src, /from ["']@\/lib\/landingHero["']/);
  assert.match(src, /HERO_TITLE_LINE_1/);
  assert.match(src, /HERO_TITLE_LINE_2/);
  assert.match(src, /HERO_SUPPORT_TEXT/);
  assert.match(src, /HERO_FEATURE_CATEGORIES/);
  assert.match(src, /hero-feature-strip/);
  assert.match(src, /HeroFeatureStrip/);
  assert.match(src, /href="\/join\/demo"/);
  assert.match(src, /CreateEventCta/);
  assert.match(src, /HOME_MINISITE_DEMO_PATH|ma-ville-de-demain-demo/);
  assert.match(read("lib/homePageContent.js"), /ma-ville-de-demain-demo/);
  assert.doesNotMatch(
    src,
    /Faites participer votre audience en direct/,
  );
});

test("CTAs Hero : créer gratuit en primaire, tester en secondaire", () => {
  const src = read("app/page.js");
  const heroSlice = src.slice(
    src.indexOf('id="hero"'),
    src.indexOf("landing-hero-visual"),
  );
  assert.match(heroSlice, /Tester en live/);
  assert.match(heroSlice, /Créer un événement gratuit/);
  const createIdx = heroSlice.indexOf("Créer un événement gratuit");
  const demoIdx = heroSlice.indexOf("Tester en live");
  assert.ok(createIdx >= 0 && demoIdx >= 0 && createIdx < demoIdx);
  assert.match(
    heroSlice.slice(0, createIdx),
    /hero-cta-primary/,
  );
  assert.match(
    heroSlice.slice(createIdx, demoIdx + 20),
    /hero-cta-secondary/,
  );
  assert.doesNotMatch(heroSlice, /pricing|stripe|abonnement/i);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll landing hero tests passed");
