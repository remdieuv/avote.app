/**
 * Hero landing HOME.5 — copy + branchement page d’accueil.
 * Exécution : node frontend/scripts/test-landing-hero.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  HERO_CTA_CREATE,
  HERO_CTA_DISCOVER,
  HERO_EYEBROW,
  HERO_FEATURE_CATEGORIES,
  HERO_REASSURANCE,
  HERO_SIGNATURE,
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

test("Titre Hero HOME.5", () => {
  assert.equal(HERO_TITLE, "Chaque voix compte.");
  assert.equal(HERO_TITLE_LINE_1, "Chaque voix compte.");
  assert.equal(HERO_SIGNATURE, "Participez. Organisez. Rassemblez.");
  assert.equal(HERO_TITLE_LINE_2, HERO_SIGNATURE);
  assert.match(HERO_EYEBROW, /événements participatifs/i);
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

test("Texte support Hero HOME.5", () => {
  assert.equal(
    HERO_SUPPORT_TEXT,
    "Votes, sondages, quiz, concours et consultations : découvrez une nouvelle façon de vivre vos événements, en direct ou à votre rythme.",
  );
  assert.equal(
    HERO_REASSURANCE,
    "Sans application à télécharger. Accessible depuis votre navigateur.",
  );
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

test("page.js branche le Hero HOME.7", () => {
  const page = read("app/page.js");
  const landing = read("components/home/HomeLanding.jsx");
  assert.match(page, /HomeLanding/);
  assert.match(landing, /from ["']@\/lib\/landingHero["']/);
  assert.match(landing, /HERO_TITLE/);
  assert.match(landing, /HERO_SIGNATURE/);
  assert.match(landing, /HERO_SUPPORT_TEXT/);
  assert.match(landing, /CreateEventCta/);
  assert.match(landing, /href="\/discover"/);
  assert.match(
    read("components/home/HomeHeroVisual.jsx"),
    /HOME_HERO_PANORAMA_SRC/,
  );
  assert.match(read("components/home/HomeHeroVisual.jsx"), /HOME_HERO_PHOTO_SRC/);
  assert.match(read("lib/homePageContent.js"), /ma-ville-de-demain-demo/);
  assert.doesNotMatch(landing, /Faites participer votre audience en direct/);
  assert.doesNotMatch(page, /hero-feature-strip/);
});

test("CTAs Hero : découvrir en primaire, créer en secondaire", () => {
  const landing = read("components/home/HomeLanding.jsx");
  const heroSlice = landing.slice(
    landing.indexOf('id="hero"'),
    landing.indexOf("<HomeMiniDiscover"),
  );
  assert.equal(HERO_CTA_DISCOVER, "Découvrir les événements");
  assert.equal(HERO_CTA_CREATE, "Créer un événement");
  assert.match(heroSlice, /HERO_CTA_DISCOVER/);
  assert.match(heroSlice, /HERO_CTA_CREATE/);
  const discoverIdx = heroSlice.indexOf("HERO_CTA_DISCOVER");
  const createIdx = heroSlice.indexOf("HERO_CTA_CREATE");
  assert.ok(discoverIdx >= 0 && createIdx >= 0 && discoverIdx < createIdx);
  assert.match(heroSlice.slice(0, discoverIdx + 40), /hero-cta-primary/);
  assert.match(heroSlice.slice(discoverIdx, createIdx + 80), /hero-cta-secondary/);
  assert.doesNotMatch(heroSlice, /pricing|stripe|abonnement/i);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll landing hero tests passed");
