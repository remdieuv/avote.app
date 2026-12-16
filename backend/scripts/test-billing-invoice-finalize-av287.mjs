/**
 * AV-287 — finalisation facturation Stripe (PDF Amount due, FR, mémo/footer, admin fiscal).
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  INVOICE_MEMO,
  INVOICE_FOOTER_CONTACT,
  INVOICE_FOOTER_TEST,
  STRIPE_PDF_AMOUNT_DUE_NOTE,
  buildInvoiceFooter,
  resolvePreferredLocales,
  resolveCheckoutLocale,
  checkoutInvoiceOptions,
} = require("../lib/stripeCustomer.js");
const { assessSellerFiscalReadiness } = require("../lib/billingProfile.js");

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

test("Mémo + footer facture (contact + MODE TEST)", () => {
  assert.match(INVOICE_MEMO, /Merci de votre confiance/);
  assert.match(INVOICE_MEMO, /AVOTE/);
  assert.match(INVOICE_FOOTER_CONTACT, /contact@avote\.app/);
  assert.match(INVOICE_FOOTER_CONTACT, /www\.avote\.app/);
  assert.match(INVOICE_FOOTER_TEST, /MODE TEST/);
  const footer = buildInvoiceFooter();
  assert.match(footer, /contact@avote\.app/);
  assert.match(footer, /MODE TEST/);
});

test("Locales FR pour clients français", () => {
  assert.deepEqual(resolvePreferredLocales("FR"), ["fr"]);
  assert.deepEqual(resolvePreferredLocales(null), ["fr"]);
  assert.equal(resolveCheckoutLocale("FR"), "fr");
  assert.equal(resolveCheckoutLocale(""), "fr");
  assert.equal(resolveCheckoutLocale("US"), "auto");
});

test("checkoutInvoiceOptions : mémo + footer + locale", () => {
  const opts = checkoutInvoiceOptions({
    customerId: "cus_x",
    locale: "fr",
  });
  assert.equal(opts.locale, "fr");
  assert.equal(opts.invoice_creation.invoice_data.description, INVOICE_MEMO);
  assert.match(opts.invoice_creation.invoice_data.footer, /contact@avote\.app/);
  assert.match(opts.invoice_creation.invoice_data.footer, /MODE TEST/);
});

test("Note PDF Amount due documentée (comportement natif)", () => {
  assert.match(STRIPE_PDF_AMOUNT_DUE_NOTE, /Amount due|montant dû/i);
  assert.match(STRIPE_PDF_AMOUNT_DUE_NOTE, /ne se met pas à jour|hébergée|reçu/i);
});

test("Fiscal readiness : placements admin, pas d’invention TVA", () => {
  const status = assessSellerFiscalReadiness();
  assert.ok(Array.isArray(status.placements));
  assert.ok(status.placements.some((p) => p.key === "BILLING_SELLER_NAME"));
  assert.ok(status.placements.some((p) => p.key === "STRIPE_TAX"));
  assert.ok(
    status.notes.some((n) => /ne pas activer Stripe Tax|aucun taux de TVA/i.test(n)),
  );
  assert.ok(
    status.notes.some((n) => /admin interne|ne jamais exposer/i.test(n)),
  );
});

test("Migration hostedInvoiceUrl additive", () => {
  const sql = readFileSync(
    join(
      here,
      "../prisma/migrations/20261216100000_payment_hosted_invoice_url/migration.sql",
    ),
    "utf8",
  );
  assert.match(sql, /hostedInvoiceUrl/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS/);
  assert.doesNotMatch(sql, /DROP|DELETE FROM/i);
});

test("server.js : admin fiscal + hosted + mémo + pas fiscal client", () => {
  const src = readFileSync(join(here, "../server.js"), "utf8");
  assert.match(src, /INVOICE_MEMO/);
  assert.match(src, /preferred_locales|checkoutLocale/);
  assert.match(src, /hostedInvoiceUrl/);
  assert.match(src, /doc === "hosted"|doc=hosted/);
  assert.match(src, /STRIPE_PDF_AMOUNT_DUE_NOTE/);
  // fiscal-status réservé admin
  assert.match(
    src,
    /\/billing\/fiscal-status[\s\S]{0,120}requireAdmin/,
  );
  // profile GET ne renvoie plus fiscal
  const profileGet = src.slice(
    src.indexOf('app.get("/billing/profile"'),
    src.indexOf('app.put("/billing/profile"'),
  );
  assert.doesNotMatch(profileGet, /assessSellerFiscalReadiness/);
  assert.doesNotMatch(profileGet, /fiscal:/);
});

test("FE : pas de BILLING_SELLER_* client + preuve de paiement", () => {
  const panel = readFileSync(
    join(here, "../../frontend/components/account/AccountPurchasesPanel.jsx"),
    "utf8",
  );
  assert.doesNotMatch(panel, /BILLING_SELLER_/);
  assert.match(panel, /Preuve de paiement/);
  assert.match(panel, /montant dû après/);
  assert.match(panel, /doc.*hosted|openInvoiceDoc\(p\.id, "hosted"\)/);
  assert.match(panel, /Retrouvez l'historique de vos achats et paiements/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests billing-invoice-finalize-av287 OK");
