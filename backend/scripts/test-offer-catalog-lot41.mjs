/**
 * Lot 4.1 — catalogue tarifaire + garde Stripe TEST.
 * Exécution : node backend/scripts/test-offer-catalog-lot41.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  OFFER_SEED_DEFS,
  formatEurosTtcLabel,
  bootstrapPublicOffers,
  seedOfferCatalog,
} = require("../lib/offerCatalog.js");
const {
  StripeModeError,
  classifyStripeSecretKey,
  assertStripeSecretIsTest,
  assertStripeObjectIsTestMode,
  getStripeModeStatus,
} = require("../lib/stripeModeGuard.js");

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0;

/** @param {string} name @param {() => void | Promise<void>} fn */
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

await test("Seed defs : FREE + 5 ACT + 5 TOPUP, grille lancement", () => {
  assert.equal(OFFER_SEED_DEFS.length, 11);
  const free = OFFER_SEED_DEFS.find((d) => d.code === "FREE");
  assert.equal(free?.capacity, 10);
  assert.equal(free?.amountTtcCents, 0);
  assert.equal(
    OFFER_SEED_DEFS.filter((d) => d.kind === "ACTIVATION").length,
    5,
  );
  assert.equal(OFFER_SEED_DEFS.filter((d) => d.kind === "TOPUP").length, 5);
  const act50 = OFFER_SEED_DEFS.find((d) => d.code === "ACT_50");
  assert.equal(act50?.amountTtcCents, 499);
  const act1000 = OFFER_SEED_DEFS.find((d) => d.code === "ACT_1000");
  assert.equal(act1000?.amountTtcCents, 7999);
  const act100 = OFFER_SEED_DEFS.find((d) => d.code === "ACT_100");
  assert.equal(act100?.amountTtcCents, 949);
  const top250 = OFFER_SEED_DEFS.find((d) => d.code === "TOPUP_250");
  assert.equal(top250?.amountTtcCents, 2299);
  const top500 = OFFER_SEED_DEFS.find((d) => d.code === "TOPUP_500");
  assert.equal(top500?.amountTtcCents, 4499);
  assert.match(top250?.label || "", /Recharge/);
});

await test("formatEurosTtcLabel FR", () => {
  assert.equal(formatEurosTtcLabel(0), "0 €");
  assert.match(formatEurosTtcLabel(499), /4[,.]99/);
  assert.match(formatEurosTtcLabel(7999), /79[,.]99/);
});

await test("bootstrapPublicOffers sépare kinds", () => {
  const act = bootstrapPublicOffers(["ACTIVATION"]);
  assert.equal(act.length, 5);
  assert.ok(act.every((o) => o.kind === "ACTIVATION"));
  const top = bootstrapPublicOffers(["TOPUP"]);
  assert.equal(top.length, 5);
  assert.ok(top.every((o) => o.kind === "TOPUP"));
  const free = bootstrapPublicOffers(["FREE"]);
  assert.equal(free.length, 1);
  assert.equal(free[0].capacity, 10);
});

await test("seedOfferCatalog idempotent (mock prisma)", async () => {
  /** @type {Map<string, any>} */
  const offers = new Map();
  /** @type {any[]} */
  const prices = [];
  let idSeq = 0;
  const prisma = {
    offerCatalog: {
      upsert: async ({ where, create, update }) => {
        const code = where.code;
        if (offers.has(code)) {
          const cur = offers.get(code);
          Object.assign(cur, update);
          return { id: cur.id, code: cur.code, kind: cur.kind, capacity: cur.capacity };
        }
        const id = `o${++idSeq}`;
        const row = { id, ...create };
        offers.set(code, row);
        return { id, code: row.code, kind: row.kind, capacity: row.capacity };
      },
    },
    offerPrice: {
      findFirst: async ({ where }) => {
        const matches = prices.filter(
          (p) =>
            p.offerId === where.offerId &&
            p.publishedAt != null &&
            (p.validTo == null || p.validTo > new Date()),
        );
        const hit = matches.length ? matches[matches.length - 1] : null;
        return hit
          ? {
              id: hit.id,
              stripePriceId: hit.stripePriceId,
              amountTtcCents: hit.amountTtcCents,
            }
          : null;
      },
      create: async ({ data }) => {
        const row = { id: `p${++idSeq}`, ...data };
        prices.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const hit = prices.find((p) => p.id === where.id);
        if (hit) Object.assign(hit, data);
        return hit;
      },
    },
  };
  const first = await seedOfferCatalog(prisma);
  assert.equal(first.offersUpserted, 11);
  assert.equal(first.pricesCreated, 11);
  assert.equal(offers.size, 11);
  assert.equal(prices.length, 11);
  const second = await seedOfferCatalog(prisma);
  assert.equal(second.offersUpserted, 11);
  assert.equal(second.pricesCreated, 0);
  assert.equal(prices.length, 11);
  // Immutabilité : montants inchangés
  const act50 = [...offers.values()].find((o) => o.code === "ACT_50");
  const price50 = prices.find((p) => p.offerId === act50.id);
  assert.equal(price50.amountTtcCents, 499);

  // Rotation : ancien montant publié clôturé, nouveau prix créé, historique conservé.
  const act100 = [...offers.values()].find((o) => o.code === "ACT_100");
  const old100 = prices.find((p) => p.offerId === act100.id && p.validTo == null);
  old100.amountTtcCents = 999;
  const rotated = await seedOfferCatalog(prisma);
  assert.equal(rotated.pricesCreated, 1);
  const closed = prices.find((p) => p.id === old100.id);
  assert.equal(closed.amountTtcCents, 999);
  assert.ok(closed.validTo);
  const current100 = prices.find(
    (p) => p.offerId === act100.id && p.validTo == null,
  );
  assert.equal(current100.amountTtcCents, 949);
});

await test("Stripe guard : test OK, live/unknown/missing refusés", () => {
  assert.equal(classifyStripeSecretKey("sk_test_abc"), "test");
  assert.equal(classifyStripeSecretKey("sk_live_abc"), "live");
  assert.equal(classifyStripeSecretKey(""), "missing");
  assert.equal(classifyStripeSecretKey("pk_test_x"), "unknown");
  assert.equal(assertStripeSecretIsTest("sk_test_abc"), "test");
  assert.throws(
    () => assertStripeSecretIsTest("sk_live_abc"),
    (e) => e instanceof StripeModeError && e.code === "STRIPE_LIVE_FORBIDDEN",
  );
  assert.throws(
    () => assertStripeSecretIsTest(""),
    (e) => e instanceof StripeModeError && e.code === "STRIPE_SECRET_MISSING",
  );
  assert.throws(
    () => assertStripeObjectIsTestMode({ livemode: true }, "session"),
    (e) => e instanceof StripeModeError && e.code === "STRIPE_LIVEMODE_FORBIDDEN",
  );
  assertStripeObjectIsTestMode({ livemode: false }, "session");
  assertStripeObjectIsTestMode({}, "session");
});

await test("getStripeModeStatus sans clé", () => {
  const prev = process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_SECRET_KEY;
  const st = getStripeModeStatus();
  assert.equal(st.mode, "missing");
  assert.equal(st.financialOpsAllowed, false);
  if (prev != null) process.env.STRIPE_SECRET_KEY = prev;
});

await test("Migration SQL additive OfferCatalog/OfferPrice", () => {
  const sql = readFileSync(
    join(
      here,
      "../prisma/migrations/20261215120000_offer_catalog_lot41/migration.sql",
    ),
    "utf8",
  );
  assert.match(sql, /OfferKind/);
  assert.match(sql, /OfferCatalog/);
  assert.match(sql, /OfferPrice/);
  assert.doesNotMatch(sql, /DROP TABLE "Payment"/i);
  assert.doesNotMatch(sql, /DROP TABLE "EventActivation"/i);
});

await test("server.js câble catalogue + garde Stripe", () => {
  const src = readFileSync(join(here, "../server.js"), "utf8");
  assert.match(src, /offerCatalog/);
  assert.match(src, /stripeModeGuard/);
  assert.match(src, /assertFinancialStripeReady/);
  assert.match(src, /assertStripeObjectIsTestMode/);
  assert.match(src, /listCatalogOffersPublic/);
  assert.match(src, /resolveStripePriceIdForOffer/);
  assert.match(src, /seedOfferCatalog/);
  assert.match(src, /kindRaw === "TOPUP"/);
  assert.match(src, /assertStripePriceMatchesCatalogAmount/);
  assert.match(src, /STRIPE_PRICE_AMOUNT_MISMATCH/);
});

await test("Aucun tarif legacy 19/49/99 € dans pricing FE", () => {
  const pricing = readFileSync(
    join(here, "../../frontend/app/pricing/page.js"),
    "utf8",
  );
  assert.doesNotMatch(pricing, /["']19€["']/);
  assert.doesNotMatch(pricing, /["']49€["']/);
  assert.doesNotMatch(pricing, /["']99€["']/);
  assert.doesNotMatch(pricing, /PRICING_MODE/);
  assert.match(pricing, /PricingLaunchOffers/);
});

await test("Nav : Mes modèles (titre page inchangé)", () => {
  const nav = readFileSync(
    join(here, "../../frontend/lib/accountNav.js"),
    "utf8",
  );
  assert.match(nav, /label: "Mes modèles"/);
  assert.doesNotMatch(
    nav,
    /label: "Mes modèles d['’]événements"/,
  );
  const panel = readFileSync(
    join(here, "../../frontend/components/account/EventTemplatesPanel.jsx"),
    "utf8",
  );
  assert.match(panel, /Mes modèles d['’]événements/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests offer-catalog-lot41 OK");
