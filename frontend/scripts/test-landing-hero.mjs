/**
 * Hero landing — copy, pastilles HOME.11.2 et illustration définitive.
 * Exécution : node frontend/scripts/test-landing-hero.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  HERO_EYEBROW,
  HERO_FEATURE_CATEGORIES,
  HERO_ILLUSTRATION_HEIGHT,
  HERO_ILLUSTRATION_SRC,
  HERO_ILLUSTRATION_WIDTH,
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

test("Pastilles définitives HOME.11.2", () => {
  assert.deepEqual(
    HERO_FEATURE_CATEGORIES.map((c) => c.label),
    [
      "Votes & sondages",
      "Quiz & challenges",
      "Nuages de mots",
      "Concours",
      "Consultations",
      "Collecte de contacts",
    ],
  );
  assert.deepEqual(
    HERO_FEATURE_CATEGORIES.map((c) => c.icon),
    ["poll", "quiz", "wordcloud", "contest", "consult", "lead"],
  );
  assert.ok(CREATE_TYPES.has("SINGLE_CHOICE") || CREATE_TYPES.has("MULTIPLE_CHOICE"));
  assert.ok(CREATE_TYPES.has("QUIZ"));
  assert.ok(CREATE_TYPES.has("WORD_CLOUD"));
  assert.ok(CREATE_TYPES.has("CONTEST_ENTRY"));
  assert.ok(CREATE_TYPES.has("LEAD"));
});

test("Texte descriptif définitif du Hero", () => {
  assert.equal(
    HERO_SUPPORT_TEXT,
    "Créez des événements interactifs, en direct ou à votre rythme, pour toutes vos occasions : professionnelles, associatives ou privées.",
  );
});

test("Illustration Hero fournie, sans reconstruction HTML", () => {
  assert.equal(HERO_ILLUSTRATION_SRC, "/marketing/home-hero-premium.webp");
  assert.equal(HERO_ILLUSTRATION_WIDTH, 1448);
  assert.equal(HERO_ILLUSTRATION_HEIGHT, 1086);
  const file = join(root, "public/marketing/home-hero-premium.webp");
  assert.equal(existsSync(file), true);
  const bytes = readFileSync(file);
  assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP");
  const src = read("app/page.js");
  assert.match(src, /HERO_ILLUSTRATION_SRC/);
  assert.match(src, /hero-illustration-img/);
  assert.match(src, /hero-illustration-glow/);
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /object-fit:\s*contain/);
  assert.doesNotMatch(src, /hero-phone|hero-mockup-wrap|hero-qr-card|hero-live-card/);
});

test("buildHeroSupportText (fallback catégories + QR) reste disponible", () => {
  const text = buildHeroSupportText();
  assert.match(text, /Sondages/i);
  assert.match(text, /QR code/i);
  const three = HERO_FEATURE_CATEGORIES.filter((c) => c.id !== "quiz");
  const adapted = buildHeroSupportText(three);
  assert.doesNotMatch(adapted, /quiz & challenges/i);
  assert.match(adapted, /Votes & sondages/i);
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
