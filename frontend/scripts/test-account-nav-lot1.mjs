/**
 * V1A Lot 1 — navigation espace personnel (libellés + aide absente).
 */
import assert from "node:assert/strict";
import {
  ACCOUNT_HEADER_MENU_ITEMS,
  ACCOUNT_NAV_ITEMS,
  ACCOUNT_PURCHASE_HREF,
  accountUserDisplayName,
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

test("menu header : libellés exacts, pas d’aide", () => {
  const labels = ACCOUNT_HEADER_MENU_ITEMS.map((i) => i.label);
  assert.deepEqual(labels, [
    "Mon espace personnel",
    "Mes profils organisateurs",
    "Mes activations",
    "Achats et factures",
    "Connexion et sécurité",
  ]);
  assert.ok(!labels.some((l) => /aide/i.test(l)));
  assert.equal(ACCOUNT_PURCHASE_HREF, "/admin/account/activations");
});

test("nav sections opérationnelles inclut following", () => {
  const ids = ACCOUNT_NAV_ITEMS.map((i) => i.id);
  assert.ok(ids.includes("following"));
  assert.ok(ids.includes("overview"));
  assert.ok(!ids.includes("help"));
  assert.ok(!ids.includes("rgpd"));
});

test("isAccountNavActive exact vs prefix", () => {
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
});

test("initiales et nom d’affichage", () => {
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
});

if (failed) process.exit(1);
console.log("\nTous les tests account-nav Lot 1 OK");
