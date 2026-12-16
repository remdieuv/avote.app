/**
 * Lot 4.4 — profil facturation, Stripe Customer, factures natives.
 * Exécution : node backend/scripts/test-billing-invoices-lot44.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  CLIENT_TYPES,
  parseBillingProfileInput,
  serializeBillingProfile,
  assessSellerFiscalReadiness,
  resolveCustomerDisplayName,
} = require("../lib/billingProfile.js");
const {
  checkoutInvoiceOptions,
  buildStripeCustomerFields,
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

test("parseBillingProfileInput : particulier / pro", () => {
  const ind = parseBillingProfileInput({
    clientType: "individual",
    firstName: "Rémi",
    lastName: "Duval",
    billingEmail: "remi@example.com",
    countryCode: "fr",
  });
  assert.equal(ind.ok, true);
  assert.equal(ind.data.clientType, CLIENT_TYPES.INDIVIDUAL);
  assert.equal(ind.data.countryCode, "FR");
  assert.equal(ind.data.billingEmail, "remi@example.com");
  assert.equal(ind.data.legalName, "Rémi Duval");

  const biz = parseBillingProfileInput({
    clientType: "business",
    companyName: "AVOTE SAS",
    siret: "12345678900012",
    vatNumber: "FR123",
    addressLine1: "1 rue Test",
  });
  assert.equal(biz.ok, true);
  assert.equal(biz.data.clientType, CLIENT_TYPES.BUSINESS);
  assert.equal(biz.data.companyName, "AVOTE SAS");
  assert.equal(biz.data.legalName, "AVOTE SAS");
});

test("parseBillingProfileInput : e-mail / pays invalides", () => {
  const badEmail = parseBillingProfileInput({ billingEmail: "pas-un-email" });
  assert.equal(badEmail.ok, false);
  assert.equal(badEmail.code, "INVALID_BILLING_EMAIL");
  const badCountry = parseBillingProfileInput({ countryCode: "FRA" });
  assert.equal(badCountry.ok, false);
  assert.equal(badCountry.code, "INVALID_COUNTRY");
});

test("serialize + display name", () => {
  const empty = serializeBillingProfile(null, { email: "a@b.c" });
  assert.equal(empty.billingEmail, "a@b.c");
  assert.equal(empty.clientType, "individual");
  const name = resolveCustomerDisplayName(
    { clientType: "business", companyName: "Acme", legalName: null },
    { email: "x@y.z" },
  );
  assert.equal(name, "Acme");
});

test("assessSellerFiscalReadiness : n’invente pas de TVA", () => {
  const prev = { ...process.env };
  delete process.env.BILLING_SELLER_NAME;
  delete process.env.BILLING_SELLER_ADDRESS;
  delete process.env.BILLING_SELLER_VAT;
  const status = assessSellerFiscalReadiness();
  assert.equal(status.ready, false);
  assert.ok(status.missing.includes("BILLING_SELLER_NAME"));
  assert.ok(
    status.notes.some((n) => /aucun taux de TVA/i.test(n) || /TVA/i.test(n)),
  );
  assert.equal(status.seller.vatNumber, null);
  Object.assign(process.env, prev);
});

test("checkoutInvoiceOptions : customer + invoice_creation", () => {
  const opts = checkoutInvoiceOptions({
    customerId: "cus_test_123",
    description: "AVOTE — test",
    metadata: { kind: "activation" },
  });
  assert.equal(opts.customer, "cus_test_123");
  assert.equal(opts.invoice_creation.enabled, true);
  assert.ok(opts.customer_update);
  const fields = buildStripeCustomerFields(
    {
      clientType: "individual",
      firstName: "A",
      lastName: "B",
      billingEmail: "a@b.c",
      addressLine1: "1 rue",
      city: "Paris",
      postalCode: "75001",
      countryCode: "FR",
      siret: null,
      vatNumber: null,
      companyName: null,
      legalName: "A B",
      addressLine2: null,
      updatedAt: null,
    },
    { id: "u1", email: "a@b.c" },
  );
  assert.equal(fields.email, "a@b.c");
  assert.equal(fields.metadata.avoteUserId, "u1");
  assert.equal(fields.address.country, "FR");
});

test("Migration Lot 4.4 additive", () => {
  const sql = readFileSync(
    join(
      here,
      "../prisma/migrations/20261215180000_billing_profile_invoices_lot44/migration.sql",
    ),
    "utf8",
  );
  assert.match(sql, /BillingProfile/);
  assert.match(sql, /stripeCustomerId/);
  assert.match(sql, /stripeInvoiceId/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS/);
  assert.doesNotMatch(sql, /DROP TABLE/i);
  assert.doesNotMatch(sql, /DELETE FROM/i);
});

test("schema Prisma Lot 4.4", () => {
  const schema = readFileSync(join(here, "../prisma/schema.prisma"), "utf8");
  assert.match(schema, /model BillingProfile/);
  assert.match(schema, /stripeCustomerId String\?\s+@unique/);
  assert.match(schema, /stripeInvoiceId\s+String\?\s+@unique/);
  assert.match(schema, /invoiceNumber/);
  assert.match(schema, /invoicePdfUrl/);
});

test("server.js : Customer + invoice + routes profil/PDF", () => {
  const src = readFileSync(join(here, "../server.js"), "utf8");
  assert.match(src, /ensureStripeCustomer/);
  assert.match(src, /checkoutInvoiceOptions/);
  assert.match(src, /\/billing\/profile/);
  assert.match(src, /\/billing\/fiscal-status/);
  assert.match(src, /\/billing\/payments\/:paymentId\/invoice/);
  assert.match(src, /invoice\.paid|invoice\.finalized/);
  assert.match(src, /Facture indisponible|INVOICE_UNAVAILABLE/);
  // Pas de facture pour grants admin
  assert.match(src, /grantTypedActivations/);
  // TEST only
  assert.match(src, /assertFinancialStripeReady/);
  assert.match(src, /assertStripeObjectIsTestMode/);
  const customerLib = readFileSync(
    join(here, "../lib/stripeCustomer.js"),
    "utf8",
  );
  assert.match(customerLib, /invoice_creation/);
  assert.match(customerLib, /customers\.create/);
});

test("FE purchases : tableau + profil + PDF", () => {
  const panel = readFileSync(
    join(here, "../../frontend/components/account/AccountPurchasesPanel.jsx"),
    "utf8",
  );
  assert.match(panel, /Informations de facturation/);
  assert.match(panel, /Historique des paiements/);
  assert.match(panel, /account-billing-table/);
  assert.match(panel, /Facture indisponible/);
  assert.match(panel, /MODE TEST/);
  assert.match(panel, /\/billing\/profile/);
  assert.match(panel, /\/invoice\?/);
  assert.match(panel, /Retrouvez l'historique de vos achats et paiements/);
  assert.doesNotMatch(panel, /jspdf|pdfmake/i);
  assert.doesNotMatch(panel, /BILLING_SELLER_/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests billing-invoices-lot44 OK");
