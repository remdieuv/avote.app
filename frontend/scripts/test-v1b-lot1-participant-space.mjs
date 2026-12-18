/**
 * V1B Lot 1 — structure et navigation espace participant.
 * Exécution : node frontend/scripts/test-v1b-lot1-participant-space.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const {
  ACCOUNT_HEADER_MENU_ITEMS,
  ACCOUNT_NAV_ITEMS,
  PARTICIPANT_HEADER_MENU_ITEMS,
  PARTICIPANT_NAV_ITEMS,
  accountHeaderMenuItemsForSpace,
  accountNavItemsForSpace,
} = await import(pathToFileURL(join(root, "lib/accountNav.js")).href);
const { siteNavItems, PERSONAL_NAV_ITEMS } = await import(
  pathToFileURL(join(root, "lib/siteNav.js")).href
);
const {
  defaultHomeHrefForSpace,
  resolvePostAuthPath,
  spaceSwitchHref,
} = await import(pathToFileURL(join(root, "lib/accountSpace.js")).href);
const {
  filterParticipantFavorites,
  upcomingAccessibleFavorites,
} = await import(pathToFileURL(join(root, "lib/participantFavorites.js")).href);

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("nav organisateur inchangée", () => {
  assert.deepEqual(
    siteNavItems(true).map((i) => i.label),
    [
      "Les événements",
      "Tarifs",
      "Mes événements",
      "Mes contacts",
      "Tableau de bord",
      "Créer",
    ],
  );
  assert.equal(PERSONAL_NAV_ITEMS.length, 4);
  assert.equal(ACCOUNT_NAV_ITEMS[0].href, "/admin/account");
  assert.ok(ACCOUNT_HEADER_MENU_ITEMS.some((i) => i.label === "Mon espace personnel"));
});

test("nav participant Lot 1 sans liens Lots 2/3", () => {
  assert.deepEqual(
    siteNavItems(true, "PARTICIPANT").map((i) => i.label),
    ["Les événements", "Mes favoris"],
  );
  const labels = PARTICIPANT_NAV_ITEMS.map((i) => i.label);
  assert.deepEqual(labels, [
    "Vue d’ensemble",
    "Mes favoris",
    "Organisateurs suivis",
    "Mes informations",
    "Connexion et sécurité",
    "Mes données personnelles",
    "Aide et assistance",
  ]);
  assert.ok(!labels.includes("Mes participations"));
  assert.ok(!labels.includes("Mes invitations"));
  assert.ok(!labels.includes("Mes contributions"));
  assert.ok(!labels.includes("Mes résultats"));
  const menu = PARTICIPANT_HEADER_MENU_ITEMS.map((i) => i.label);
  assert.ok(menu.includes("Mon espace participant"));
  assert.ok(!menu.includes("Mes activations"));
  assert.equal(accountNavItemsForSpace("PARTICIPANT"), PARTICIPANT_NAV_ITEMS);
  assert.equal(accountHeaderMenuItemsForSpace("ORGANIZER"), ACCOUNT_HEADER_MENU_ITEMS);
});

test("auth : next prioritaire, sinon espace", () => {
  assert.equal(resolvePostAuthPath("/join/demo", "PARTICIPANT"), "/join/demo");
  assert.equal(resolvePostAuthPath("/e/abc", "ORGANIZER"), "/e/abc");
  assert.equal(resolvePostAuthPath(null, "PARTICIPANT"), "/participant");
  assert.equal(resolvePostAuthPath(null, "ORGANIZER"), "/admin/events");
  assert.equal(defaultHomeHrefForSpace("PARTICIPANT"), "/participant");
  assert.equal(spaceSwitchHref("ORGANIZER"), "/admin/account");
  assert.equal(spaceSwitchHref("PARTICIPANT"), "/participant");
});

test("filtres favoris Discover", () => {
  const events = [
    { id: "1", discoverCategory: "upcoming" },
    { id: "2", discoverCategory: "live" },
    { id: "3", discoverCategory: "finished" },
  ];
  assert.equal(filterParticipantFavorites(events, "all").length, 3);
  assert.deepEqual(
    filterParticipantFavorites(events, "live").map((e) => e.id),
    ["2"],
  );
  assert.deepEqual(
    upcomingAccessibleFavorites(events).map((e) => e.id),
    ["1"],
  );
});

test("pages et shell réutilisent les composants existants", () => {
  const overview = read("app/participant/page.jsx");
  const fav = read("app/participant/favorites/page.jsx");
  const following = read("app/admin/following/page.jsx");
  const header = read("components/navigation/HeaderAuthCta.jsx");
  const shell = read("components/account/AccountShell.jsx");
  assert.match(overview, /Découvrir les événements/);
  assert.match(overview, /\/me\/favorites/);
  assert.match(overview, /\/me\/following/);
  assert.match(overview, /DiscoverEventCard/);
  assert.match(overview, /Créer un événement/);
  assert.doesNotMatch(overview, /Mes participations|Mes invitations|Mes contributions/);
  assert.match(fav, /DiscoverEventCard/);
  assert.match(fav, /\/me\/favorites/);
  assert.match(fav, /method: "DELETE"/);
  const favLib = read("lib/participantFavorites.js");
  assert.match(fav, /PARTICIPANT_FAVORITE_FILTERS/);
  assert.match(favLib, /Tous/);
  assert.match(favLib, /À venir/);
  assert.match(favLib, /En direct/);
  assert.match(favLib, /Terminés/);
  assert.match(following, /\/me\/following/);
  assert.match(following, /Ne plus suivre/);
  assert.match(header, /Participant/);
  assert.match(header, /Organisateur/);
  assert.match(header, /\/me\/preferred-space/);
  assert.match(shell, /accountNavItemsForSpace/);
  assert.match(read("app/participant/layout.js"), /AdminAuthShell/);
  assert.match(read("app/login/page.jsx"), /resolvePostAuthPath/);
  assert.doesNotMatch(read("app/login/page.jsx"), /Participant ou organisateur/);
});

if (failed) process.exit(1);
console.log("\nTous les tests V1B Lot 1 participant-space OK");
