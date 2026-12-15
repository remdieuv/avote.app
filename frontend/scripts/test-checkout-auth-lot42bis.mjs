/**
 * Lot 4.2 bis — auth Checkout (login + conservation pack/qty).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCheckoutLoginHref,
  sanitizeCheckoutReturnPath,
  resolveCheckoutResumeForPack,
  CHECKOUT_AUTH_INTENT_KEY,
} from "../lib/checkoutAuthIntent.js";

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0;

/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

test("sanitizeCheckoutReturnPath", () => {
  assert.equal(sanitizeCheckoutReturnPath("/pricing"), "/pricing");
  assert.equal(
    sanitizeCheckoutReturnPath("/admin/account/activations"),
    "/admin/account/activations",
  );
  assert.equal(sanitizeCheckoutReturnPath("//evil"), "/pricing");
  assert.equal(sanitizeCheckoutReturnPath("/login?x=1"), "/pricing");
  assert.equal(sanitizeCheckoutReturnPath("https://x"), "/pricing");
});

test("buildCheckoutLoginHref conserve pack+qty + buy", () => {
  const href = buildCheckoutLoginHref({
    pack: 50,
    quantity: 3,
    returnPath: "/pricing",
  });
  assert.match(href, /^\/login\?next=/);
  const next = decodeURIComponent(href.split("next=")[1]);
  assert.equal(next, "/pricing?pack=50&qty=3&buy=1");
});

test("resolveCheckoutResumeForPack depuis query", () => {
  const sp = new URLSearchParams("pack=50&qty=3&buy=1");
  const hit = resolveCheckoutResumeForPack({
    pack: 50,
    searchParams: sp,
    consumeStorage: false,
  });
  assert.deepEqual(hit, { quantity: 3, autoBuy: true });
  const miss = resolveCheckoutResumeForPack({
    pack: 100,
    searchParams: sp,
    consumeStorage: false,
  });
  assert.equal(miss, null);
});

test("CheckoutEventButton : 401 → login, pas de fallback Stripe Price", () => {
  const btn = readFileSync(
    join(here, "../components/billing/CheckoutEventButton.jsx"),
    "utf8",
  );
  assert.match(btn, /res\.status === 401/);
  assert.match(btn, /buildCheckoutLoginHref/);
  assert.match(btn, /saveCheckoutAuthIntent/);
  assert.match(btn, /redirectToLogin/);
  assert.doesNotMatch(btn, /resolveUsableCheckoutPriceId|STRIPE_PRICE_INACTIVE/);
  assert.match(btn, /create-checkout-session/);
});

test("Backend : requireAuth conservé, pas de stripeCheckoutPrice", () => {
  const server = readFileSync(
    join(here, "../../backend/server.js"),
    "utf8",
  );
  assert.match(
    server,
    /app\.post\("\/billing\/create-checkout-session", requireAuth/,
  );
  assert.doesNotMatch(server, /resolveUsableCheckoutPriceId|stripeCheckoutPrice/);
  assert.equal(
    readFileSync(
      join(here, "../../backend/package.json"),
      "utf8",
    ).includes("test-checkout-stripe-price-lot42bis"),
    false,
  );
});

test("Login page accepte next (connexion + création compte)", () => {
  const login = readFileSync(join(here, "../app/login/page.jsx"), "utf8");
  assert.match(login, /searchParams\.get\("next"\)/);
  assert.match(login, /Créer un compte|S’inscrire|register/);
  assert.match(login, /setMode\("register"\)/);
  assert.equal(typeof CHECKOUT_AUTH_INTENT_KEY, "string");
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests checkout-auth-lot42bis FE OK");
