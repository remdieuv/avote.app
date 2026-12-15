/**
 * Lot 4.2 bis — validation Price Stripe avant Checkout + fallback env.
 * Exécution : node backend/scripts/test-checkout-stripe-price-lot42bis.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  CheckoutPriceError,
  normalizePriceId,
  compactCheckoutMetadata,
  assertPriceUsableForPaymentCheckout,
  resolveUsableCheckoutPriceId,
  stripeErrorPayload,
} = require("../lib/stripeCheckoutPrice.js");
const { StripeModeError } = require("../lib/stripeModeGuard.js");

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

await test("normalize + compact metadata", () => {
  assert.equal(normalizePriceId("  price_abc  "), "price_abc");
  assert.deepEqual(
    compactCheckoutMetadata({
      a: "1",
      b: "",
      c: null,
      d: "  x  ",
    }),
    { a: "1", d: "x" },
  );
});

await test("assertPriceUsableForPaymentCheckout refuse live / recurring / inactive", () => {
  assert.throws(
    () =>
      assertPriceUsableForPaymentCheckout({
        object: "price",
        livemode: true,
        active: true,
        type: "one_time",
      }),
    (e) => e instanceof StripeModeError && e.code === "STRIPE_LIVEMODE_FORBIDDEN",
  );
  assert.throws(
    () =>
      assertPriceUsableForPaymentCheckout({
        object: "price",
        livemode: false,
        active: false,
        type: "one_time",
      }),
    (e) => e instanceof CheckoutPriceError && e.code === "STRIPE_PRICE_INACTIVE",
  );
  assert.throws(
    () =>
      assertPriceUsableForPaymentCheckout({
        object: "price",
        livemode: false,
        active: true,
        type: "recurring",
      }),
    (e) => e instanceof CheckoutPriceError && e.code === "STRIPE_PRICE_RECURRING",
  );
  assertPriceUsableForPaymentCheckout({
    object: "price",
    livemode: false,
    active: true,
    type: "one_time",
  });
});

await test("resolveUsableCheckoutPriceId : catalogue OK", async () => {
  const stripe = {
    prices: {
      retrieve: async (id) => ({
        object: "price",
        id,
        livemode: false,
        active: true,
        type: "one_time",
      }),
    },
  };
  const got = await resolveUsableCheckoutPriceId(stripe, {
    pack: 50,
    catalogPriceId: "price_catalog_ok",
  });
  assert.equal(got.priceId, "price_catalog_ok");
  assert.equal(got.source, "catalog");
});

await test("resolveUsableCheckoutPriceId : fallback env si catalogue resource_missing", async () => {
  const prev = process.env.STRIPE_PRICE_PACK_50;
  process.env.STRIPE_PRICE_PACK_50 = "price_env_ok";
  try {
    const stripe = {
      prices: {
        retrieve: async (id) => {
          if (id === "price_bad_catalog") {
            const err = new Error("No such price");
            err.code = "resource_missing";
            err.statusCode = 404;
            throw err;
          }
          return {
            object: "price",
            id,
            livemode: false,
            active: true,
            type: "one_time",
          };
        },
      },
    };
    const got = await resolveUsableCheckoutPriceId(stripe, {
      pack: 50,
      catalogPriceId: "price_bad_catalog",
    });
    assert.equal(got.priceId, "price_env_ok");
    assert.equal(got.source, "env_fallback");
  } finally {
    if (prev == null) delete process.env.STRIPE_PRICE_PACK_50;
    else process.env.STRIPE_PRICE_PACK_50 = prev;
  }
});

await test("resolveUsableCheckoutPriceId : refuse livemode sans fallback silencieux", async () => {
  const prev = process.env.STRIPE_PRICE_PACK_50;
  process.env.STRIPE_PRICE_PACK_50 = "price_env_ok";
  try {
    const stripe = {
      prices: {
        retrieve: async () => ({
          object: "price",
          livemode: true,
          active: true,
          type: "one_time",
        }),
      },
    };
    await assert.rejects(
      () =>
        resolveUsableCheckoutPriceId(stripe, {
          pack: 50,
          catalogPriceId: "price_live",
        }),
      (e) => e instanceof StripeModeError && e.code === "STRIPE_LIVEMODE_FORBIDDEN",
    );
  } finally {
    if (prev == null) delete process.env.STRIPE_PRICE_PACK_50;
    else process.env.STRIPE_PRICE_PACK_50 = prev;
  }
});

await test("stripeErrorPayload ne fuit pas de secret", () => {
  const payload = stripeErrorPayload({
    type: "invalid_request_error",
    code: "resource_missing",
    param: "line_items[0][price]",
    statusCode: 400,
    message: "No such price: price_xxx",
  });
  assert.equal(payload.error, "STRIPE_CHECKOUT_FAILED");
  assert.equal(payload.stripeCode, "resource_missing");
  assert.equal(payload.status, 400);
  assert.doesNotMatch(JSON.stringify(payload), /sk_test_|sk_live_|whsec_/);
});

await test("server.js branche resolveUsableCheckoutPriceId (activation + topup)", () => {
  const src = readFileSync(join(here, "../server.js"), "utf8");
  assert.match(src, /resolveUsableCheckoutPriceId/);
  assert.match(src, /CheckoutPriceError/);
  assert.match(src, /compactCheckoutMetadata/);
  assert.match(src, /logStripeCheckoutError/);
  // qty multi conservée
  assert.match(src, /line_items: \[\{ price: priceId, quantity \}\]/);
  // top-up reste qty 1
  assert.match(src, /line_items: \[\{ price: priceId, quantity: 1 \}\]/);
});

await test("CheckoutEventButton messages AUTH / PRICE", () => {
  const btn = readFileSync(
    join(here, "../../frontend/components/billing/CheckoutEventButton.jsx"),
    "utf8",
  );
  assert.match(btn, /AUTH_REQUIRED/);
  assert.match(btn, /Connectez-vous pour finaliser/);
  assert.match(btn, /STRIPE_PRICE_MISSING/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests checkout-stripe-price-lot42bis OK");
