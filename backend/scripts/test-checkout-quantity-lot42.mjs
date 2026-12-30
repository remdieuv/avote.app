/**
 * Lot 4.2 — quantité Checkout + snapshot Payment + success.
 * Exécution : node backend/scripts/test-checkout-quantity-lot42.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  CHECKOUT_QTY_MIN,
  CHECKOUT_QTY_MAX,
  parseCheckoutQuantity,
  expectedAmountTtcCents,
  resolveActivationCreditsFromSession,
} = require("../lib/checkoutQuantity.js");

const here = dirname(fileURLToPath(import.meta.url));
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

test("parseCheckoutQuantity : défaut 1, bornes, refus", () => {
  assert.equal(parseCheckoutQuantity(undefined).quantity, 1);
  assert.equal(parseCheckoutQuantity(null).quantity, 1);
  assert.equal(parseCheckoutQuantity("").quantity, 1);
  assert.equal(parseCheckoutQuantity(3).quantity, 3);
  assert.equal(parseCheckoutQuantity("10").quantity, 10);
  assert.equal(parseCheckoutQuantity(CHECKOUT_QTY_MAX).quantity, CHECKOUT_QTY_MAX);
  assert.equal(parseCheckoutQuantity(0).ok, false);
  assert.equal(parseCheckoutQuantity(-1).ok, false);
  assert.equal(parseCheckoutQuantity(1.5).ok, false);
  assert.equal(parseCheckoutQuantity(CHECKOUT_QTY_MAX + 1).ok, false);
  assert.equal(parseCheckoutQuantity("abc").ok, false);
  assert.equal(CHECKOUT_QTY_MIN, 1);
});

test("expectedAmountTtcCents = unit × qty (jamais trust FE)", () => {
  assert.equal(expectedAmountTtcCents(499, 1), 499);
  assert.equal(expectedAmountTtcCents(499, 3), 1497);
  assert.equal(expectedAmountTtcCents(7999, 2), 15998);
  assert.equal(expectedAmountTtcCents(949, 3), 2847);
  assert.equal(expectedAmountTtcCents(999, 0), 0);
});

test("resolveActivationCreditsFromSession 1 et N", () => {
  assert.equal(resolveActivationCreditsFromSession({}), 1);
  assert.equal(
    resolveActivationCreditsFromSession({ credits: "1", quantity: "1" }),
    1,
  );
  assert.equal(
    resolveActivationCreditsFromSession({ credits: "5", quantity: "5" }),
    5,
  );
  assert.equal(
    resolveActivationCreditsFromSession({ credits: "3" }, { lineQuantity: 3 }),
    3,
  );
});

test("Migration Payment snapshot additive", () => {
  const sql = readFileSync(
    join(
      here,
      "../prisma/migrations/20261215140000_payment_snapshot_lot42/migration.sql",
    ),
    "utf8",
  );
  assert.match(sql, /unitAmountTtcCents/);
  assert.match(sql, /quantity/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS/);
  assert.doesNotMatch(sql, /DROP TABLE "Payment"/i);
  assert.doesNotMatch(sql, /DROP TABLE "EventActivation"/i);
});

test("server.js : qty Checkout + status + webhook snapshot", () => {
  const src = readFileSync(join(here, "../server.js"), "utf8");
  assert.match(src, /parseCheckoutQuantity/);
  assert.match(src, /line_items: \[\{ price: priceId, quantity \}\]/);
  assert.match(src, /quantity: String\(quantity\)/);
  assert.match(src, /unitAmountTtcCents/);
  assert.match(src, /billing\/checkout-status/);
  assert.match(src, /kind: "activation"/);
  assert.match(src, /resolveActivationCreditsFromSession/);
  // Top-up reste qty 1
  assert.match(src, /line_items: \[\{ price: priceId, quantity: 1 \}\]/);
  assert.match(src, /if \(existing\) return/);
});

test("Success FE ne fige plus « 1 activation »", () => {
  const success = readFileSync(
    join(here, "../../frontend/app/success/page.js"),
    "utf8",
  );
  assert.doesNotMatch(success, /1 activation a été ajoutée/);
  assert.match(success, /checkout-status/);
  assert.match(success, /credited/);
  assert.match(success, /quantity/);
});

test("CheckoutEventButton envoie quantity", () => {
  const btn = readFileSync(
    join(here, "../../frontend/components/billing/CheckoutEventButton.jsx"),
    "utf8",
  );
  assert.match(btn, /quantity: qty/);
  assert.match(btn, /Total/);
  assert.match(btn, /CHECKOUT_QTY_MAX/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests checkout-quantity-lot42 OK");
