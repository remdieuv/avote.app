/**
 * AV-288 — pied de page facture = Dashboard Stripe (pas de surcharge API).
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  INVOICE_MEMO,
  STRIPE_PDF_AMOUNT_DUE_NOTE,
  checkoutInvoiceOptions,
} = require("../lib/stripeCustomer.js");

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

test("invoice_data sans footer (source = Dashboard)", () => {
  const opts = checkoutInvoiceOptions({ customerId: "cus_test", locale: "fr" });
  const data = opts.invoice_creation.invoice_data;
  assert.equal(data.description, INVOICE_MEMO);
  assert.equal("footer" in data, false);
});

test("lib stripeCustomer : plus de buildInvoiceFooter / FOOTER_*", () => {
  const src = readFileSync(join(here, "../lib/stripeCustomer.js"), "utf8");
  assert.doesNotMatch(src, /buildInvoiceFooter/);
  assert.doesNotMatch(src, /INVOICE_FOOTER_CONTACT/);
  assert.doesNotMatch(src, /INVOICE_FOOTER_TEST/);
  assert.doesNotMatch(src, /footer:\s/);
  assert.match(src, /Dashboard Stripe/);
});

test("PDF acquitté : limitation native documentée", () => {
  assert.match(STRIPE_PDF_AMOUNT_DUE_NOTE, /pas d’option native|pas d'option native/i);
  assert.match(STRIPE_PDF_AMOUNT_DUE_NOTE, /hébergée|reçu/i);
});

test("FE conserve preuve de paiement", () => {
  const panel = readFileSync(
    join(here, "../../frontend/components/account/AccountPurchasesPanel.jsx"),
    "utf8",
  );
  assert.match(panel, /Preuve de paiement/);
  assert.match(panel, /montant dû après/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests billing-footer-native-av288 OK");
