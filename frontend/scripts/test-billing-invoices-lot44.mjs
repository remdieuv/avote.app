/**
 * Lot 4.4 FE — Achats et factures (profil + tableau + PDF).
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

test("AccountPurchasesPanel : sections pro + filtres + pagination", () => {
  const src = readFileSync(
    join(here, "../components/account/AccountPurchasesPanel.jsx"),
    "utf8",
  );
  assert.match(src, /Montant total/);
  assert.match(src, /Activations achetées/);
  assert.match(src, /Informations de facturation/);
  assert.match(src, /Particulier/);
  assert.match(src, /Professionnel/);
  assert.match(src, /account-billing-table/);
  assert.match(src, /Facture indisponible/);
  assert.match(src, /PDF|Preuve de paiement|Télécharger/);
  assert.match(src, /Précédent/);
  assert.match(src, /Suivant/);
  assert.match(src, /MODE TEST/);
  assert.match(src, /paginated=1|paginated/);
});

test("Non-régression copy Lot 1 bis", () => {
  const src = readFileSync(
    join(here, "../components/account/AccountPurchasesPanel.jsx"),
    "utf8",
  );
  assert.match(
    src,
    /Retrouvez l'historique de vos achats et paiements/,
  );
  assert.doesNotMatch(src, /credits:\s*Math\.max\(1/);
  assert.doesNotMatch(src, /jspdf|pdfmake/i);
});

test("Pas d’anticipation Lot 4.5 / 4.6", () => {
  const src = readFileSync(
    join(here, "../components/account/AccountPurchasesPanel.jsx"),
    "utf8",
  );
  assert.doesNotMatch(src, /export comptable|remboursement|refund/i);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests billing-invoices-lot44 FE OK");
