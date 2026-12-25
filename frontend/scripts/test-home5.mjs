/**
 * HOME.8 — intégration ciblée sur la page d’accueil de production.
 * Exécution : node frontend/scripts/test-home5.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import {
  HOME_FINAL_CTA_LABEL,
  HOME_FINAL_CTA_TITLE,
  HOME_MINISITE_DEMO_PATH,
  HOME_MINISITE_IMAGE_SRC,
  HOME_MINISITE_MOMENTS,
  HOME_MINISITE_SPACES,
  HOME_USE_CASES,
} from "../lib/homePageContent.js";
import {
  isDiscoverDemoEvent,
  selectHomeMiniDiscoverEvents,
} from "../lib/homePublicEvents.js";
import {
  HERO_TITLE_LINE_1,
  HERO_TITLE_LINE_2,
} from "../lib/landingHero.js";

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

test("hero et sections de production conservés", () => {
  const page = read("app/page.js");
  assert.match(page, /id="hero"/);
  assert.match(page, /HeroMockup/);
  assert.match(page, /home-hero-premium\.webp|HERO_ILLUSTRATION_SRC/);
  assert.match(page, /hero-feature-strip/);
  assert.match(page, /HERO_TITLE_LINE_1/);
  assert.match(page, /HERO_TITLE_LINE_2/);
  assert.match(page, /Créer un événement gratuit/);
  assert.match(page, /Tester en live/);
  assert.match(page, /Vos résultats parlent en temps réel/);
  assert.match(page, /De la question au résultat, en quelques secondes/);
  assert.match(page, /Deux façons de faire participer votre public\./);
  assert.doesNotMatch(page, /<h2 className="live-title">Pensé pour le live<\/h2>/);
  assert.match(page, /HomeParticipantExperiences/);
  assert.match(read("components/home/HomeParticipantExperiences.jsx"), /Ce que vivent vos participants/);
  assert.equal(HERO_TITLE_LINE_1, "Faites participer votre public.");
  assert.equal(HERO_TITLE_LINE_2, "Faites vivre votre événement.");
  assert.doesNotMatch(page, /landing-hero-photo/);
  assert.doesNotMatch(page, /home-hero-panoramique/);
  assert.doesNotMatch(page, /Chaque voix compte/);
  assert.doesNotMatch(page, /HomeLanding/);
});

test("quatre blocs HOME.7 intégrés, anciens cas d’usage retirés", () => {
  const page = read("app/page.js");
  assert.match(page, /HomeMiniDiscover/);
  assert.match(page, /fetchHomeDiscoverHub/);
  assert.match(read("components/home/HomeMiniDiscover.jsx"), /À vous de participer !/);
  assert.match(page, /HOME_MINISITE_SPACES/);
  assert.match(page, /HOME_MINISITE_MOMENTS/);
  assert.match(page, /HOME_MINISITE_IMAGE_SRC/);
  assert.match(page, /ordinateur, vote sur smartphone et résultats en direct sur tablette/);
  assert.match(page, /Des grands événements aux petits moments de la vie/);
  assert.match(page, /HOME_USE_CASES/);
  assert.match(page, /HOME_FINAL_CTA_TITLE/);
  assert.match(page, /HOME_FINAL_CTA_LABEL/);
  assert.equal(
    HOME_FINAL_CTA_TITLE,
    "Et si votre prochain événement devenait participatif ?",
  );
  assert.equal(
    HOME_FINAL_CTA_LABEL,
    "Créer mon premier événement gratuitement",
  );
  assert.doesNotMatch(page, /Utilisé partout où votre audience compte/);
  assert.doesNotMatch(page, /Où Avote crée de l’impact/);
  assert.doesNotMatch(page, /Focus conversion/);
  assert.doesNotMatch(page, /Prêt à animer votre prochain live/);
});

test("mini-site : sept rubriques, moments HOME.7, illustration originale", () => {
  assert.deepEqual(
    HOME_MINISITE_SPACES.map((s) => s.title),
    [
      "Accueil",
      "Participer",
      "Résultats",
      "Journal",
      "Échanges",
      "Galerie",
      "À propos",
    ],
  );
  assert.deepEqual(
    HOME_MINISITE_MOMENTS.map((s) => s.title),
    ["Avant", "Pendant", "Après"],
  );
  assert.equal(HOME_MINISITE_IMAGE_SRC, "/marketing/minisite-avote.webp");
  assert.equal(HOME_MINISITE_DEMO_PATH, "/e/ma-ville-de-demain-demo");
  assert.ok(
    existsSync(join(root, "public/marketing/minisite-avote.webp")),
    "illustration mini-site manquante",
  );
});

test("huit photographies de cas d’usage", () => {
  assert.deepEqual(
    HOME_USE_CASES.map((u) => u.title),
    [
      "Fêtes et événements privés",
      "Événementiel et festivals",
      "Entreprises",
      "Collectivités",
      "Éducation et formation",
      "Associations",
      "Sport et loisirs",
      "Créateurs de contenu",
    ],
  );
  for (const item of HOME_USE_CASES) {
    assert.match(item.imageSrc, /^\/marketing\/.+\.webp$/);
    assert.ok(
      existsSync(join(root, "public", item.imageSrc.replace(/^\//, ""))),
      `${item.imageSrc} doit exister dans public/`,
    );
  }
  const page = read("app/page.js");
  assert.match(page, /usecases-photo-grid/);
  assert.match(page, /loading="lazy"/);
});

test("mini-Discover : live d’abord, 3 cartes max, démos identifiées", () => {
  const selected = selectHomeMiniDiscoverEvents({
    liveNow: [
      { id: "live-1", discoverCategory: "live", title: "Live réel" },
      { id: "live-2", discoverCategory: "live", title: "Live 2" },
    ],
    events: [
      { id: "live-1", discoverCategory: "live", title: "Doublon" },
      { id: "up-1", discoverCategory: "upcoming", title: "À venir" },
      { id: "fin-1", discoverCategory: "finished", title: "Terminé" },
      { id: "odd", discoverCategory: "draft", title: "Brouillon" },
    ],
  });
  assert.deepEqual(
    selected.map((e) => e.id),
    ["live-1", "live-2", "up-1"],
  );
  assert.equal(
    isDiscoverDemoEvent({ slug: "ma-ville-de-demain-demo", title: "Ma ville" }),
    true,
  );
  assert.equal(
    isDiscoverDemoEvent({ slug: "concert-lyon", title: "Concert" }),
    false,
  );
  const eventsUi = read("components/home/HomeMiniDiscover.jsx");
  const helper = read("lib/homePublicEvents.js");
  assert.match(helper, /fetchDiscoverHubForSeo/);
  assert.match(eventsUi, /DiscoverEventCard/);
  assert.match(eventsUi, /HOME_DISCOVER_EMPTY/);
  assert.match(eventsUi, /HOME_DISCOVER_EMPTY_FILTERED/);
  assert.match(eventsUi, /href="\/discover"/);
  assert.match(eventsUi, /Voir tous les événements/);
  assert.match(eventsUi, /DISCOVER_CATEGORY_TABS/);
  assert.match(eventsUi, /placeholder="Ville"/);
  assert.doesNotMatch(eventsUi, /Voir plus/);
  assert.match(eventsUi, /Événement de démonstration/);
});

test("nav et footer de production conservés", () => {
  const page = read("app/page.js");
  assert.match(page, /LandingHeader/);
  assert.match(page, /PublicSiteFooter/);
  assert.doesNotMatch(page, /homeFeaturesNav/);
  assert.doesNotMatch(page, /facebook|instagram|twitter\.com|linkedin|tiktok/i);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll HOME.8 tests passed");
