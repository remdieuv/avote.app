/**
 * Lot 4.2 FE — qty Checkout + success dynamique.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CHECKOUT_QTY_MAX,
  CHECKOUT_QTY_MIN,
  clampCheckoutQuantity,
  formatEurosFromCents,
  totalAmountTtcCents,
} from "../lib/checkoutQuantity.js";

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

test("clamp + total montant", () => {
  assert.equal(clampCheckoutQuantity(1), 1);
  assert.equal(clampCheckoutQuantity(0), CHECKOUT_QTY_MIN);
  assert.equal(clampCheckoutQuantity(999), CHECKOUT_QTY_MAX);
  assert.equal(totalAmountTtcCents(499, 3), 1497);
  assert.equal(totalAmountTtcCents(949, 2), 1898);
  assert.equal(totalAmountTtcCents(7999, 2), 15998);
  assert.match(formatEurosFromCents(1497), /14[,.]97/);
  assert.match(formatEurosFromCents(1898), /18[,.]98/);
});

test("CheckoutEventButton qty + catalogue cents", () => {
  const btn = readFileSync(
    join(here, "../components/billing/CheckoutEventButton.jsx"),
    "utf8",
  );
  assert.match(btn, /unitAmountTtcCents/);
  assert.match(btn, /cgvAccepted: true/);
  assert.match(btn, /cgvVersion: CURRENT_CGV_VERSION/);
  assert.match(btn, /Quantité/);
  assert.match(btn, /status === 401/);
});

test("Pricing + compte passent unitAmountTtcCents", () => {
  const pricing = readFileSync(
    join(here, "../components/billing/PricingLaunchOffers.jsx"),
    "utf8",
  );
  const account = readFileSync(
    join(here, "../components/account/AccountActivationsPanel.jsx"),
    "utf8",
  );
  assert.match(pricing, /unitAmountTtcCents=\{meta\.amountTtcCents\}/);
  assert.match(account, /unitAmountTtcCents=\{meta\?\.amountTtcCents\}/);
});

test("Success : pack / qty / capacité / pas de crédit anticipé", () => {
  const success = readFileSync(join(here, "../app/success/page.js"), "utf8");
  assert.doesNotMatch(success, /1 activation a été ajoutée/);
  assert.match(success, /checkout-status/);
  assert.match(success, /Capacité \/ activation/);
  assert.match(success, /Confirmation du paiement en cours/);
  assert.match(success, /credited/);
  assert.match(success, /Suspense/);
});

test("Régie top-up non touchée (create-topup-session)", () => {
  const regie = readFileSync(
    join(here, "../app/admin/event/[eventId]/page.jsx"),
    "utf8",
  );
  assert.match(regie, /create-topup-session/);
  assert.match(regie, /startTopupCheckout/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests checkout-quantity-lot42 FE OK");
