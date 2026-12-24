/**
 * HOME.5 — structure d’accueil, données publiques, nav, absence d’invention.
 * Exécution : node frontend/scripts/test-home5.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import {
  HOME_FEATURES,
  HOME_HOW_STEPS,
  HOME_JOIN_DEMO_PATH,
  HOME_MINISITE_DEMO_PATH,
  HOME_MINISITE_IMAGE_SRC,
  HOME_REASSURANCE,
  HOME_USE_CASES,
} from "../lib/homePageContent.js";
import { HOME_HERO_PHOTO_SRC } from "../lib/homeHeroPhoto.js";
import { selectHomePublicEvents } from "../lib/homePublicEvents.js";
import {
  HOME_FEATURES_NAV_ITEM,
  insertHomeFeaturesNav,
  siteNavItems,
} from "../lib/siteNav.js";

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

test("structure finale des sections", () => {
  const landing = read("components/home/HomeLanding.jsx");
  for (const id of [
    'id="hero"',
    'id="fonctionnalites"',
    'id="comment-ca-marche"',
    'id="mini-sites"',
    'id="cas-d-usage"',
  ]) {
    assert.match(landing, new RegExp(id));
  }
  assert.match(read("components/home/HomePublicEvents.jsx"), /id="evenements"/);
  assert.match(landing, /Chaque voix compte|HERO_TITLE/);
  assert.match(landing, /Une plateforme, de multiples possibilités/);
  assert.match(landing, /Créez des événements qui font participer/);
  assert.match(landing, /Votre événement mérite son propre univers/);
  assert.match(landing, /Des grands événements aux petits moments de la vie/);
  assert.match(landing, /Et si votre prochain événement devenait participatif/);
  assert.match(landing, /Créer mon premier événement gratuitement/);
});

test("six fonctionnalités réelles, huit cas d’usage dans l’ordre", () => {
  assert.deepEqual(
    HOME_FEATURES.map((f) => f.title),
    ["Votes", "Sondages", "Quiz", "Concours", "Échanges", "Collecte de contacts"],
  );
  assert.deepEqual(
    HOME_HOW_STEPS.map((s) => s.title),
    ["Créez", "Partagez", "Interagissez", "Analysez"],
  );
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
  assert.equal(HOME_USE_CASES[0].featured, true);
  assert.equal(HOME_USE_CASES[0].title, "Fêtes et événements privés");
  assert.equal(HOME_REASSURANCE.length, 6);
});

test("HOME.6 : dix visuels marketing référencés et présents", () => {
  const expected = [
    HOME_HERO_PHOTO_SRC,
    HOME_MINISITE_IMAGE_SRC,
    ...HOME_USE_CASES.map((item) => item.imageSrc),
  ];
  assert.equal(expected.length, 10);
  assert.deepEqual(
    HOME_USE_CASES.map((item) => item.imageSrc),
    [
      "/marketing/home-fetes-privees.webp",
      "/marketing/home-evenementiel-festivals.webp",
      "/marketing/home-entreprises.webp",
      "/marketing/home-collectivites.webp",
      "/marketing/home-education-formation.webp",
      "/marketing/home-associations.webp",
      "/marketing/home-sport-loisirs.webp",
      "/marketing/home-createurs-contenu.webp",
    ],
  );
  for (const src of expected) {
    assert.match(src, /^\/marketing\/.+\.webp$/);
    assert.ok(
      existsSync(join(root, "public", src.replace(/^\//, ""))),
      `${src} doit exister dans public/`,
    );
  }
  const landing = read("components/home/HomeLanding.jsx");
  const hero = read("components/home/HomeHeroVisual.jsx");
  assert.match(hero, /HOME_HERO_PHOTO_SRC/);
  assert.match(hero, /preload/);
  assert.doesNotMatch(hero, /home-hero-photo-fallback/);
  assert.match(landing, /HOME_MINISITE_IMAGE_SRC/);
  assert.match(landing, /item\.imageSrc/);
  assert.match(landing, /loading="lazy"/);
  assert.match(read("app/home-page.css"), /repeat\(4, minmax\(0, 1fr\)\)/);
});

test("démos conservées et pas de faux réseaux sociaux", () => {
  assert.equal(HOME_MINISITE_DEMO_PATH, "/e/ma-ville-de-demain-demo");
  assert.equal(HOME_JOIN_DEMO_PATH, "/join/demo");
  const landing = read("components/home/HomeLanding.jsx");
  const footer = read("components/landing/PublicSiteFooter.jsx");
  assert.doesNotMatch(landing, /facebook|instagram|twitter\.com|linkedin|tiktok/i);
  assert.doesNotMatch(footer, /facebook|instagram|linkedin|tiktok/i);
  assert.match(read("app/page.js"), /PublicSiteFooter/);
});

test("nav homepage : Fonctionnalités sans changer la nav globale", () => {
  const guest = siteNavItems(false);
  assert.deepEqual(
    guest.map((i) => i.label),
    ["Les événements", "Tarifs"],
  );
  const homeGuest = insertHomeFeaturesNav(guest);
  assert.deepEqual(
    homeGuest.map((i) => i.label),
    ["Les événements", "Fonctionnalités", "Tarifs"],
  );
  assert.equal(homeGuest[1].href, HOME_FEATURES_NAV_ITEM.href);
  const page = read("app/page.js");
  assert.match(page, /homeFeaturesNav/);
  assert.match(read("components/landing/LandingHeader.jsx"), /homeFeaturesNav/);
});

test("sélection publique : live puis à venir, jamais terminé ni doublon", () => {
  const selected = selectHomePublicEvents({
    liveNow: [
      { id: "live-1", discoverCategory: "live", title: "Live réel" },
      { id: "priv", discoverCategory: "live", title: "Déjà vu" },
    ],
    events: [
      { id: "priv", discoverCategory: "upcoming", title: "Doublon" },
      { id: "up-1", discoverCategory: "upcoming", title: "À venir" },
      { id: "fin-1", discoverCategory: "finished", title: "Terminé" },
      { id: "odd", discoverCategory: "draft", title: "Brouillon" },
    ],
  });
  assert.deepEqual(
    selected.map((e) => e.id),
    ["live-1", "priv", "up-1"],
  );
});

test("accueil dynamique via Discover, état vide, CTA annuaire", () => {
  const page = read("app/page.js");
  const eventsUi = read("components/home/HomePublicEvents.jsx");
  const helper = read("lib/homePublicEvents.js");
  assert.match(page, /fetchHomePublicEvents/);
  assert.match(helper, /fetchDiscoverHubForSeo/);
  assert.match(eventsUi, /DiscoverEventCard/);
  assert.match(eventsUi, /HOME_EVENTS_EMPTY/);
  assert.match(eventsUi, /href="\/discover"/);
  assert.match(eventsUi, /Tous les événements/);
  assert.doesNotMatch(page, /Grand vote des régions/);
  assert.doesNotMatch(eventsUi, /\b\d+\s+participants\b/);
});

test("anciennes sections redondantes absentes", () => {
  const page = read("app/page.js");
  const landing = read("components/home/HomeLanding.jsx");
  const blob = `${page}\n${landing}`;
  assert.doesNotMatch(blob, /Pensé pour le live/);
  assert.doesNotMatch(blob, /Ce que vivent vos participants/);
  assert.doesNotMatch(blob, /Focus conversion/);
  assert.doesNotMatch(blob, /Prêt à animer votre prochain live/);
  assert.doesNotMatch(blob, /Vos résultats parlent en temps réel/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll HOME.5 tests passed");
