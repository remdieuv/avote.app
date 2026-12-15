/**
 * Lot 4.3 — historique activations + cohérence stock.
 * Exécution : node backend/scripts/test-activation-history-lot43.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  LEDGER_KINDS,
  ACTIVATION_SOURCES,
  TYPED_CAPACITIES,
  parseTypedCapacity,
  planTypeFromCapacity,
  summarizeActivationStock,
  normalizeHistoryMovement,
} = require("../lib/activationLedger.js");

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

test("capacités typées + planType", () => {
  assert.deepEqual([...TYPED_CAPACITIES], [50, 100, 200, 500, 1000]);
  assert.equal(parseTypedCapacity(100), 100);
  assert.equal(parseTypedCapacity("50"), 50);
  assert.equal(parseTypedCapacity(75), null);
  assert.equal(parseTypedCapacity(1.5), null);
  assert.equal(planTypeFromCapacity(200), "P200");
  assert.equal(planTypeFromCapacity(999), null);
});

test("summarizeActivationStock : disponibles / consommées / legacy", () => {
  const stock = summarizeActivationStock({
    eventCredits: 5,
    activations: [
      { participantsLimit: 50, consumedAt: null },
      { participantsLimit: 50, consumedAt: new Date() },
      { participantsLimit: 100, consumedAt: null },
      { participantsLimit: 100, consumedAt: null },
    ],
  });
  assert.equal(stock.typedAvailable, 3);
  assert.equal(stock.typedConsumed, 1);
  assert.equal(stock.availableTotal, 5);
  assert.equal(stock.consumedTotal, 1);
  assert.equal(stock.legacyAvailable, 2); // 5 credits − 3 typed available
  assert.equal(stock.byCapacity[50].available, 1);
  assert.equal(stock.byCapacity[50].consumed, 1);
  assert.equal(stock.byCapacity[100].available, 2);
  assert.equal(stock.byCapacity[100].consumed, 0);
});

test("summarizeActivationStock : pas d’invention si activations vides", () => {
  const stock = summarizeActivationStock({ eventCredits: 3, activations: [] });
  assert.equal(stock.typedAvailable, 0);
  assert.equal(stock.typedConsumed, 0);
  assert.equal(stock.legacyAvailable, 3);
  assert.equal(stock.availableTotal, 3);
  assert.equal(stock.consumedTotal, 0);
});

test("normalizeHistoryMovement + kinds", () => {
  assert.equal(LEDGER_KINDS.PURCHASE, "purchase");
  assert.equal(LEDGER_KINDS.GRANT, "grant");
  assert.equal(LEDGER_KINDS.CONSUME, "consume");
  assert.equal(LEDGER_KINDS.TOPUP, "topup");
  assert.equal(ACTIVATION_SOURCES.ADMIN, "admin");
  const row = normalizeHistoryMovement({
    id: "x",
    date: new Date("2026-01-02T12:00:00.000Z"),
    kind: "purchase",
    capacity: 100,
    packSize: 100,
    quantity: 2,
    eventId: null,
    eventTitle: null,
    paymentId: "pay1",
    paymentRef: "cs_test_abc",
    note: null,
    isEventTopup: false,
  });
  assert.equal(row.kind, "purchase");
  assert.equal(row.quantity, 2);
  assert.equal(row.paymentRef, "cs_test_abc");
  assert.match(row.date, /2026-01-02/);
});

test("Migration Lot 4.3 additive (pas de DROP)", () => {
  const sql = readFileSync(
    join(
      here,
      "../prisma/migrations/20261215170000_activation_history_lot43/migration.sql",
    ),
    "utf8",
  );
  assert.match(sql, /Payment.*eventId|ADD COLUMN IF NOT EXISTS "eventId"/s);
  assert.match(sql, /EventActivation/);
  assert.match(sql, /ActivationLedger/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS/);
  assert.doesNotMatch(sql, /DROP TABLE/i);
  assert.doesNotMatch(sql, /DELETE FROM/i);
  assert.doesNotMatch(sql, /TRUNCATE/i);
});

test("schema Prisma : Payment.eventId + EventActivation + ActivationLedger", () => {
  const schema = readFileSync(
    join(here, "../prisma/schema.prisma"),
    "utf8",
  );
  assert.match(schema, /model ActivationLedger/);
  assert.match(schema, /model EventActivation[\s\S]*eventId\s+String\?/);
  assert.match(schema, /model Payment[\s\S]*eventId\s+String\?/);
  assert.match(schema, /activationLedgers ActivationLedger\[\]/);
});

test("server.js : endpoints + admin typé + consume eventId", () => {
  const src = readFileSync(join(here, "../server.js"), "utf8");
  assert.match(src, /\/billing\/activation-stock/);
  assert.match(src, /\/billing\/activation-history/);
  assert.match(src, /grantTypedActivations/);
  assert.match(src, /revokeCreditsSafely/);
  assert.match(src, /CAPACITY_REQUIRED/);
  assert.match(src, /source: ACTIVATION_SOURCES\.PURCHASE/);
  assert.match(src, /LEDGER_KINDS\.TOPUP/);
  assert.match(src, /eventId,/); // Payment topup + activation consume
  // payments expose snapshots (pas seulement id/amount/credits)
  assert.match(src, /unitAmountTtcCents: true/);
  assert.match(src, /packSize: true/);
  assert.match(src, /purchaseType/);
  // FREE inchangé
  assert.match(src, /wantsFreeStartReal/);
  assert.match(src, /Offre FREE : aucun débit/);
});

test("FE activations : 3 sections + historique", () => {
  const panel = readFileSync(
    join(here, "../../frontend/components/account/AccountActivationsPanel.jsx"),
    "utf8",
  );
  assert.match(panel, /Mon stock d&apos;activations|Mon stock d'activations/);
  assert.match(panel, /Acheter des activations/);
  assert.match(panel, /Historique des activations/);
  assert.match(panel, /activation-stock/);
  assert.match(panel, /activation-history/);
  assert.match(panel, /CheckoutEventButton/);
  assert.match(panel, /fetchBillingOffers/);
  assert.match(panel, /isEventTopup|Recharge/);
});

test("FE purchases : snapshots enrichis (pas PDF)", () => {
  const panel = readFileSync(
    join(here, "../../frontend/components/account/AccountPurchasesPanel.jsx"),
    "utf8",
  );
  assert.match(panel, /\/billing\/payments/);
  assert.match(panel, /purchaseTypeLabel|kind/);
  assert.match(panel, /packSize|capacity/);
  assert.match(panel, /eventTitle/);
  assert.match(panel, /Retrouvez l'historique de vos achats et paiements\./);
  assert.doesNotMatch(panel, /jspdf|pdfmake|facture PDF/i);
  assert.doesNotMatch(panel, /credits:\s*Math\.max\(1/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests activation-history-lot43 OK");
