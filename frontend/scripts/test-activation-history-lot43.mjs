/**
 * Lot 4.3 FE — stock / historique / achats enrichis.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

test("AccountActivationsPanel : 3 sections + filtres + pagination", () => {
  const src = readFileSync(
    join(here, "../components/account/AccountActivationsPanel.jsx"),
    "utf8",
  );
  assert.match(src, /Mon stock/);
  assert.match(src, /Acheter des activations/);
  assert.match(src, /Historique des activations/);
  assert.match(src, /activation-stock/);
  assert.match(src, /activation-history/);
  assert.match(src, /HISTORY_KINDS|purchase.*grant.*consume.*topup/s);
  assert.match(src, /Précédent/);
  assert.match(src, /Suivant/);
  assert.match(src, /CheckoutEventButton/);
  assert.match(src, /unitAmountTtcCents=\{meta\?\.amountTtcCents\}/);
  assert.match(src, /Hors stock|n'alimente pas le stock|n&apos;alimente pas le stock/);
});

test("AccountPurchasesPanel : type / pack / qty / montant / statut / événement", () => {
  const src = readFileSync(
    join(here, "../components/account/AccountPurchasesPanel.jsx"),
    "utf8",
  );
  assert.match(src, /purchaseTypeLabel/);
  assert.match(src, /packSize|capacity|participants/);
  assert.match(src, /quantity/);
  assert.match(src, /eventTitle/);
  assert.match(src, /status/);
  assert.match(src, /amount/);
  assert.doesNotMatch(src, /Math\.max\(1,\s*Number\(p\.credits/);
});

test("Non-régression : pack checkout + copy activations", () => {
  const src = readFileSync(
    join(here, "../components/account/AccountActivationsPanel.jsx"),
    "utf8",
  );
  assert.match(src, /pack=\{size\}/);
  assert.match(src, /getAccountActivationExplain/);
  assert.match(src, /ACCOUNT_ACTIVATIONS_INTRO/);
  assert.ok(
    !src.includes('"Aucune activation disponible"') &&
      !src.includes(">Aucune activation disponible<"),
  );
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests activation-history-lot43 FE OK");
