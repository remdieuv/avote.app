/**
 * Lot 4.1 FE — catalogue + nav Mes modèles + purge tarifs legacy.
 * Exécution : node frontend/scripts/test-offer-catalog-lot41.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ACCOUNT_HEADER_MENU_ITEMS,
  ACCOUNT_NAV_ITEMS,
} from "../lib/accountNav.js";
import {
  bootstrapBillingOffers,
  offerMetaForPack,
} from "../lib/billingOffers.js";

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

test("bootstrap grille lancement", () => {
  const all = bootstrapBillingOffers(["FREE", "ACTIVATION"]);
  assert.equal(all[0].kind, "FREE");
  assert.equal(all[0].capacity, 10);
  const packs = bootstrapBillingOffers("ACTIVATION");
  assert.equal(packs.length, 5);
  assert.equal(packs[0].amountTtcCents, 499);
  assert.equal(packs[1].amountTtcCents, 949);
  assert.equal(packs[2].amountTtcCents, 2299);
  assert.equal(packs[3].amountTtcCents, 4499);
  assert.equal(packs[4].amountTtcCents, 7999);
  const top = bootstrapBillingOffers("TOPUP");
  assert.equal(top.length, 5);
  assert.match(top[0].label, /Recharge/);
});

test("offerMetaForPack fallback", () => {
  const meta = offerMetaForPack([], 100);
  assert.equal(meta?.eurosTtc, 9.49);
  assert.match(meta?.priceLabel || "", /9[,.]49/);
});

test("nav Mes modèles ; titre page inchangé", () => {
  const nav = ACCOUNT_NAV_ITEMS.find((i) => i.id === "templates");
  assert.equal(nav?.label, "Mes modèles");
  const header = ACCOUNT_HEADER_MENU_ITEMS.find((i) =>
    /modèles/i.test(i.label),
  );
  assert.equal(header?.label, "Mes modèles");
  const panel = readFileSync(
    join(here, "../components/account/EventTemplatesPanel.jsx"),
    "utf8",
  );
  assert.match(panel, /Mes modèles d['’]événements/);
});

test("pricing sans 19/49/99 ni PRICING_MODE full", () => {
  const pricing = readFileSync(join(here, "../app/pricing/page.js"), "utf8");
  assert.doesNotMatch(pricing, /["']19€["']/);
  assert.doesNotMatch(pricing, /["']49€["']/);
  assert.doesNotMatch(pricing, /["']99€["']/);
  assert.doesNotMatch(pricing, /PRICING_MODE/);
  assert.doesNotMatch(pricing, /Starter/);
  assert.doesNotMatch(pricing, /Premium/);
  assert.match(pricing, /PricingLaunchOffers/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests offer-catalog-lot41 FE OK");
