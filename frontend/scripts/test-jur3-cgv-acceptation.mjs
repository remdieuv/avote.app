/**
 * JUR.3 — CGV, acceptation avant paiement, e-mails, information précontractuelle.
 * node frontend/scripts/test-jur3-cgv-acceptation.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CGV_ACCEPTANCE_LABEL,
  CURRENT_CGV_VERSION as FE_VERSION,
} from "../lib/cgvAcceptance.js";
import {
  CURRENT_CGU_VERSION,
  CURRENT_CGV_VERSION,
  LEGAL_OPERATOR,
} from "../lib/legalSite.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const repo = join(root, "..");

let failed = 0;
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
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("libellé exact, version stable, e-mails", () => {
  assert.equal(
    CGV_ACCEPTANCE_LABEL,
    "J'ai lu et j'accepte les Conditions générales de vente d'AVOTE.",
  );
  assert.equal(CURRENT_CGV_VERSION, "cgv-2026-12-30");
  assert.equal(FE_VERSION, CURRENT_CGV_VERSION);
  assert.equal(CURRENT_CGU_VERSION, "cgu-2026-12-29");
  assert.equal(LEGAL_OPERATOR.email, "contact@avote.app");
  assert.equal(LEGAL_OPERATOR.communicationEmail, "communication@avote.app");
});

test("checkout activations : case non précochée, CGV nouvel onglet", () => {
  const btn = read("components/billing/CheckoutEventButton.jsx");
  const fields = read("components/legal/CgvAcceptanceFields.jsx");
  assert.match(btn, /useState\(false\)/);
  assert.match(btn, /CgvAcceptanceFields/);
  assert.match(btn, /cgvAccepted: true/);
  assert.match(btn, /!cgvAccepted/);
  assert.doesNotMatch(btn, /void startCheckout\(resume\.quantity\)/);
  assert.match(fields, /CGV_ACCEPTANCE_LABEL/);
  assert.match(fields, /checked=\{checked\}/);
  assert.doesNotMatch(fields, /defaultChecked/);
  assert.match(fields, /href="\/cgv"/);
  assert.match(fields, /target="_blank"/);
});

test("recharge : acceptation CGV avant create-topup-session", () => {
  const regie = read("app/admin/event/[eventId]/page.jsx");
  assert.match(regie, /CgvAcceptanceFields/);
  assert.match(regie, /topupCgvAccepted/);
  assert.match(regie, /cgvAccepted: true/);
  assert.match(regie, /create-topup-session/);
  assert.match(regie, /!topupCgvAccepted/);
});

test("information précontractuelle Tarifs et compte", () => {
  const notice = read("components/billing/CheckoutPrecontractualNotice.jsx");
  const pricing = read("components/billing/PricingLaunchOffers.jsx");
  const account = read("components/account/AccountActivationsPanel.jsx");
  assert.match(pricing, /CheckoutPrecontractualNotice/);
  assert.match(account, /CheckoutPrecontractualNotice/);
  assert.match(notice, /293/);
  assert.match(notice, /MODE TEST/);
  assert.match(notice, /obligation de paiement/);
  assert.match(notice, /rétractation/);
  assert.match(notice, /href="\/cgv"/);
  assert.match(notice, /L221-28/);
  assert.doesNotMatch(notice, /4,99|9,99|19,99|34,99|59,99/);
});

test("consommation des crédits : pas d’acceptation CGV supplémentaire", () => {
  const server = readFileSync(join(repo, "backend/server.js"), "utf8");
  const start = server.slice(
    server.indexOf('app.post("/events/:eventId/start-real"'),
    server.indexOf('app.post("/events/:eventId/start-real"') + 2500,
  );
  assert.doesNotMatch(start, /parseCgvAcceptanceInput|cgvAccepted/);
});

test("backend : Checkout exige l’acceptation CGV", () => {
  const server = readFileSync(join(repo, "backend/server.js"), "utf8");
  const checkout = server.slice(
    server.indexOf('app.post("/billing/create-checkout-session"'),
    server.indexOf('app.get("/billing/checkout-status"'),
  );
  const topup = server.slice(
    server.indexOf('"/events/:eventId/billing/create-topup-session"'),
    server.indexOf("function mapPaymentRow"),
  );
  assert.match(checkout, /parseCgvAcceptanceInput/);
  assert.match(checkout, /recordCgvAcceptance/);
  assert.match(topup, /parseCgvAcceptanceInput/);
  assert.match(topup, /recordCgvAcceptance/);
  assert.match(server, /attachCgvAcceptanceToPayment/);
  assert.match(server, /\/billing\/cgv\/versions\/:version/);
});

test("documents juridiques : communication@, pas press@ ni hello@", () => {
  const pages = [
    "app/mentions-legales/page.jsx",
    "app/politique-de-confidentialite/page.jsx",
    "app/cgu/page.jsx",
    "app/cgv/page.jsx",
    "lib/legalSite.js",
  ];
  for (const p of pages) {
    const src = read(p);
    assert.doesNotMatch(src, /press@avote\.app|hello@avote\.app/);
  }
  const cgu = read("app/cgu/page.jsx");
  assert.match(cgu, /communicationEmail/);
  const archive = readFileSync(
    join(repo, "backend/lib/cguAcceptance.js"),
    "utf8",
  );
  assert.match(archive, /cgu-2026-12-29/);
  assert.match(archive, /press@avote\.app/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll JUR.3 CGV checks passed");
