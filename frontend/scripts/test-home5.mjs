/**
 * HOME.5 / HOME.7 — structure d’accueil, mini-Discover, visuels, nav.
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
  HOME_HOW_STEPS,
  HOME_JOIN_DEMO_PATH,
  HOME_MINISITE_DEMO_PATH,
  HOME_MINISITE_IMAGE_SRC,
  HOME_MINISITE_SPACES,
  HOME_USE_CASES,
} from "../lib/homePageContent.js";
import {
  HOME_HERO_PANORAMA_SRC,
  HOME_HERO_PHOTO_SRC,
} from "../lib/homeHeroPhoto.js";
import {
  isDiscoverDemoEvent,
  selectHomeMiniDiscoverEvents,
} from "../lib/homePublicEvents.js";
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

test("structure finale des sections HOME.7", () => {
  const landing = read("components/home/HomeLanding.jsx");
  for (const id of [
    'id="hero"',
    'id="comment-ca-marche"',
    'id="mini-sites"',
    'id="fonctionnalites"',
    'id="cas-d-usage"',
    'id="live"',
  ]) {
    assert.match(landing, new RegExp(id));
  }
  assert.match(read("components/home/HomeMiniDiscover.jsx"), /id="evenements"/);
  assert.match(landing, /Chaque voix compte|HERO_TITLE/);
  assert.match(landing, /Vos résultats parlent en temps réel/);
  assert.match(landing, /De la question au résultat, en quelques secondes/);
  assert.match(landing, /Votre événement mérite son propre mini-site/);
  assert.match(landing, /Deux façons de faire participer votre public/);
  assert.match(landing, /Ce que vivent vos participants/);
  assert.match(landing, /Des grands événements aux petits moments de la vie/);
  assert.equal(
    HOME_FINAL_CTA_TITLE,
    "Et si votre prochain événement devenait participatif ?",
  );
  assert.equal(
    HOME_FINAL_CTA_LABEL,
    "Créer mon premier événement gratuitement",
  );
  assert.match(landing, /HOME_FINAL_CTA_TITLE/);
  assert.match(landing, /HOME_FINAL_CTA_LABEL/);
});

test("comment ça marche production, mini-site avec Échanges, huit cas d’usage", () => {
  assert.deepEqual(
    HOME_HOW_STEPS.map((s) => s.title),
    [
      "Créez votre événement",
      "Partagez le QR code",
      "Les participants votent",
      "Affichez les résultats",
    ],
  );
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
});

test("visuels : panoramique, 4:3, illustration mini-site, huit photos", () => {
  const expected = [
    HOME_HERO_PANORAMA_SRC,
    HOME_HERO_PHOTO_SRC,
    HOME_MINISITE_IMAGE_SRC,
    ...HOME_USE_CASES.map((item) => item.imageSrc),
  ];
  assert.equal(HOME_HERO_PANORAMA_SRC, "/marketing/home-hero-panoramique.webp");
  assert.equal(HOME_MINISITE_IMAGE_SRC, "/marketing/minisite-avote.webp");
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
  assert.match(hero, /HOME_HERO_PANORAMA_SRC/);
  assert.match(hero, /HOME_HERO_PHOTO_SRC/);
  assert.match(hero, /preload/);
  assert.match(landing, /HOME_MINISITE_IMAGE_SRC/);
  assert.match(landing, /ordinateur, vote sur smartphone et résultats en direct sur tablette/);
  assert.doesNotMatch(landing, /HOME\.6/);
  assert.match(landing, /loading="lazy"/);
  const css = read("app/home-page.css");
  assert.match(css, /landing-hero-photo-shade/);
  assert.match(css, /repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /usecases-wrap/);
  assert.match(css, /how-premium-wrap/);
  assert.match(css, /event-page-wrap/);
  assert.match(css, /live-premium-wrap/);
});

test("démos conservées et pas de faux réseaux sociaux", () => {
  assert.equal(HOME_MINISITE_DEMO_PATH, "/e/ma-ville-de-demain-demo");
  assert.equal(HOME_JOIN_DEMO_PATH, "/join/demo");
  const landing = read("components/home/HomeLanding.jsx");
  const footer = read("components/landing/PublicSiteFooter.jsx");
  assert.doesNotMatch(landing, /facebook|instagram|twitter\.com|linkedin|tiktok/i);
  assert.doesNotMatch(footer, /facebook|instagram|linkedin|tiktok/i);
  assert.match(read("app/page.js"), /PublicSiteFooter/);
  assert.match(landing, /HOME_MINISITE_DEMO_PATH/);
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
});

test("accueil dynamique via Discover, état vide, CTA annuaire", () => {
  const page = read("app/page.js");
  const eventsUi = read("components/home/HomeMiniDiscover.jsx");
  const helper = read("lib/homePublicEvents.js");
  assert.match(page, /fetchHomeDiscoverHub/);
  assert.match(helper, /fetchDiscoverHubForSeo/);
  assert.match(eventsUi, /DiscoverEventCard/);
  assert.match(eventsUi, /HOME_DISCOVER_EMPTY/);
  assert.match(eventsUi, /HOME_DISCOVER_EMPTY_FILTERED/);
  assert.match(eventsUi, /href="\/discover"/);
  assert.match(eventsUi, /Voir tous les événements/);
  assert.match(eventsUi, /DISCOVER_CATEGORY_TABS/);
  assert.match(eventsUi, /Filtrer par ville|placeholder="Ville"/);
  assert.doesNotMatch(eventsUi, /Voir plus/);
  assert.doesNotMatch(page, /Grand vote des régions/);
  assert.doesNotMatch(eventsUi, /\b\d+\s+participants\b/);
  assert.match(eventsUi, /Événement de démonstration/);
});

test("sections redondantes et ancien hero mockup absents", () => {
  const page = read("app/page.js");
  const landing = read("components/home/HomeLanding.jsx");
  const blob = `${page}\n${landing}`;
  assert.doesNotMatch(blob, /Pensé pour le live/);
  assert.doesNotMatch(blob, /Focus conversion/);
  assert.doesNotMatch(blob, /Prêt à animer votre prochain live/);
  assert.doesNotMatch(blob, /Où Avote crée de l’impact/);
  assert.doesNotMatch(blob, /HeroMockup/);
  assert.doesNotMatch(blob, /Une plateforme, de multiples possibilités/);
  assert.match(blob, /Vos résultats parlent en temps réel/);
  assert.match(blob, /Ce que vivent vos participants/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll HOME.5/HOME.7 tests passed");
