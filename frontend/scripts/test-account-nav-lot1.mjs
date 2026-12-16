/**
 * V1A Lot 1 / 1 bis — navigation espace personnel (libellés + icônes + e-mail).
 */
import assert from "node:assert/strict";
import {
  ACCOUNT_HEADER_MENU_ITEMS,
  ACCOUNT_NAV_ITEMS,
  ACCOUNT_PURCHASE_HREF,
  accountUserDisplayName,
  accountUserHasPersonName,
  accountUserInitials,
  isAccountNavActive,
} from "../lib/accountNav.js";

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

test("menu header : libellés exacts, données perso puis aide avant déconnexion", () => {
  const labels = ACCOUNT_HEADER_MENU_ITEMS.map((i) => i.label);
  assert.deepEqual(labels, [
    "Mon espace personnel",
    "Mes profils organisateurs",
    "Mes modèles",
    "Mes activations",
    "Achats et factures",
    "Connexion et sécurité",
    "Organisateurs suivis",
    "Mes données personnelles",
    "Aide et assistance",
  ]);
  const help = ACCOUNT_HEADER_MENU_ITEMS.find(
    (i) => i.label === "Aide et assistance",
  );
  assert.equal(help?.href, "/aide");
  assert.equal(help?.iconId, "help");
  const followingIdx = labels.indexOf("Organisateurs suivis");
  const dataIdx = labels.indexOf("Mes données personnelles");
  const helpIdx = labels.indexOf("Aide et assistance");
  assert.equal(dataIdx, followingIdx + 1);
  assert.equal(helpIdx, dataIdx + 1);
  assert.equal(ACCOUNT_PURCHASE_HREF, "/admin/account/activations");
  assert.ok(
    ACCOUNT_HEADER_MENU_ITEMS.every((i) => typeof i.iconId === "string" && i.iconId),
  );
});

test("nav sections opérationnelles + iconId + following + données + aide", () => {
  const ids = ACCOUNT_NAV_ITEMS.map((i) => i.id);
  assert.ok(ids.includes("following"));
  assert.ok(ids.includes("overview"));
  assert.ok(ids.includes("personal-data"));
  assert.ok(ids.includes("help"));
  assert.ok(!ids.includes("rgpd"));
  assert.ok(
    ACCOUNT_NAV_ITEMS.every((i) => typeof i.iconId === "string" && i.iconId),
  );
  const following = ACCOUNT_NAV_ITEMS.find((i) => i.id === "following");
  assert.equal(following?.href, "/admin/following");
  const personalData = ACCOUNT_NAV_ITEMS.find((i) => i.id === "personal-data");
  assert.equal(personalData?.href, "/admin/account/donnees");
  assert.equal(personalData?.label, "Mes données personnelles");
  const help = ACCOUNT_NAV_ITEMS.find((i) => i.id === "help");
  assert.equal(help?.href, "/aide");
  assert.equal(help?.label, "Aide et assistance");
  assert.ok(ids.indexOf("personal-data") < ids.indexOf("help"));
});

test("isAccountNavActive exact vs prefix + following", () => {
  assert.equal(
    isAccountNavActive("/admin/account", ACCOUNT_NAV_ITEMS[0]),
    true,
  );
  assert.equal(
    isAccountNavActive("/admin/account/info", ACCOUNT_NAV_ITEMS[0]),
    false,
  );
  assert.equal(
    isAccountNavActive("/admin/account/info", ACCOUNT_NAV_ITEMS[1]),
    true,
  );
  const following = ACCOUNT_NAV_ITEMS.find((i) => i.id === "following");
  assert.equal(isAccountNavActive("/admin/following", following), true);
  assert.equal(isAccountNavActive("/admin/account", following), false);
  const help = ACCOUNT_NAV_ITEMS.find((i) => i.id === "help");
  assert.equal(isAccountNavActive("/aide", help), true);
  assert.equal(isAccountNavActive("/aide/extra", help), false);
  assert.equal(isAccountNavActive("/admin/account", help), false);
});

test("initiales, nom d’affichage, hasPersonName (anti-doublon e-mail)", () => {
  assert.equal(
    accountUserInitials({ firstName: "Ada", lastName: "Lovelace" }),
    "AL",
  );
  assert.equal(accountUserInitials({ email: "remi@avote.app" }), "R");
  assert.equal(
    accountUserDisplayName({ firstName: "Ada", lastName: "Lovelace" }),
    "Ada Lovelace",
  );
  assert.equal(
    accountUserDisplayName({ email: "remi@avote.app" }),
    "remi@avote.app",
  );
  assert.equal(
    accountUserHasPersonName({ firstName: "Ada", lastName: "" }),
    true,
  );
  assert.equal(
    accountUserHasPersonName({ firstName: "", lastName: "Lovelace" }),
    true,
  );
  assert.equal(
    accountUserHasPersonName({ email: "remi@avote.app" }),
    false,
  );
});

if (failed) process.exit(1);
console.log("\nTous les tests account-nav Lot 1 OK");
