/**
 * Lot 4.1 — Catalogue tarifaire centralisé (OfferCatalog + OfferPrice).
 * Constantes / env = bootstrap & transition uniquement.
 */

const {
  PARTICIPANT_PACK_SIZES,
  PARTICIPANT_PACKS,
  planTypeForPackSize,
  stripePriceIdForPack,
  listParticipantPacksPublic,
} = require("./participantPacks");
const {
  FREE_PARTICIPANTS_LIMIT,
  FREE_PLAN_TYPE,
} = require("./freeOffer");

/** @typedef {"FREE" | "ACTIVATION" | "TOPUP"} OfferKindName */

/**
 * Grille lancement (seed / bootstrap). Montants TTC centimes.
 * @type {readonly {
 *   code: string;
 *   kind: OfferKindName;
 *   capacity: number;
 *   planType: string | null;
 *   label: string;
 *   sortOrder: number;
 *   amountTtcCents: number;
 * }[]}
 */
const OFFER_SEED_DEFS = Object.freeze([
  {
    code: "FREE",
    kind: "FREE",
    capacity: FREE_PARTICIPANTS_LIMIT,
    planType: FREE_PLAN_TYPE,
    label: "Gratuit — 10 participants",
    sortOrder: 0,
    amountTtcCents: 0,
  },
  ...PARTICIPANT_PACK_SIZES.map((size, i) => ({
    code: `ACT_${size}`,
    kind: /** @type {OfferKindName} */ ("ACTIVATION"),
    capacity: size,
    planType: planTypeForPackSize(size),
    label: PARTICIPANT_PACKS[size].label,
    sortOrder: 10 + i,
    amountTtcCents: Math.round(PARTICIPANT_PACKS[size].eurosTtc * 100),
  })),
  ...PARTICIPANT_PACK_SIZES.map((size, i) => ({
    code: `TOPUP_${size}`,
    kind: /** @type {OfferKindName} */ ("TOPUP"),
    capacity: size,
    planType: planTypeForPackSize(size),
    label: `Recharge — ${PARTICIPANT_PACKS[size].label}`,
    sortOrder: 100 + i,
    amountTtcCents: Math.round(PARTICIPANT_PACKS[size].eurosTtc * 100),
  })),
]);

/**
 * @param {number} cents
 * @returns {string}
 */
function formatEurosTtcLabel(cents) {
  const n = Math.max(0, Math.trunc(Number(cents) || 0));
  if (n === 0) return "0 €";
  const euros = n / 100;
  return (
    new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "EUR",
    }).format(euros)
  );
}

/**
 * Seed idempotent : upsert offres ; crée un prix publié s’il n’en existe pas.
 * Si le montant catalogue change, clôture le prix publié (validTo) et publie
 * une nouvelle ligne. Ne mute jamais amountTtcCents d’un prix déjà publié.
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 */
async function seedOfferCatalog(prisma) {
  let offersUpserted = 0;
  let pricesCreated = 0;

  for (const def of OFFER_SEED_DEFS) {
    const offer = await prisma.offerCatalog.upsert({
      where: { code: def.code },
      create: {
        code: def.code,
        kind: /** @type {any} */ (def.kind),
        capacity: def.capacity,
        planType: def.planType ? /** @type {any} */ (def.planType) : null,
        label: def.label,
        sortOrder: def.sortOrder,
        active: true,
      },
      update: {
        kind: /** @type {any} */ (def.kind),
        capacity: def.capacity,
        planType: def.planType ? /** @type {any} */ (def.planType) : null,
        label: def.label,
        sortOrder: def.sortOrder,
        active: true,
      },
      select: { id: true, code: true, kind: true, capacity: true },
    });
    offersUpserted += 1;

    const existingPublished = await prisma.offerPrice.findFirst({
      where: {
        offerId: offer.id,
        publishedAt: { not: null },
        OR: [{ validTo: null }, { validTo: { gt: new Date() } }],
      },
      orderBy: { publishedAt: "desc" },
      select: { id: true, stripePriceId: true, amountTtcCents: true },
    });
    if (
      existingPublished &&
      existingPublished.amountTtcCents === def.amountTtcCents
    ) {
      continue;
    }

    const now = new Date();
    if (existingPublished) {
      // Nouvelle vente : clôturer le prix publié sans muter son montant.
      await prisma.offerPrice.update({
        where: { id: existingPublished.id },
        data: { validTo: now },
      });
    }

    let stripePriceId = null;
    if (def.kind === "ACTIVATION" || def.kind === "TOPUP") {
      const fromEnv = stripePriceIdForPack(
        /** @type {50|100|250|500|1000} */ (def.capacity),
      );
      stripePriceId = fromEnv || null;
    }

    await prisma.offerPrice.create({
      data: {
        offerId: offer.id,
        amountTtcCents: def.amountTtcCents,
        currency: "EUR",
        stripePriceId,
        publishedAt: now,
        validFrom: now,
        validTo: null,
      },
    });
    pricesCreated += 1;
  }

  return { offersUpserted, pricesCreated };
}

/**
 * Prix publié courant d’une offre.
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {string} offerId
 */
async function findCurrentPublishedPrice(prisma, offerId) {
  const now = new Date();
  return prisma.offerPrice.findFirst({
    where: {
      offerId,
      publishedAt: { not: null },
      validFrom: { lte: now },
      OR: [{ validTo: null }, { validTo: { gt: now } }],
    },
    orderBy: { publishedAt: "desc" },
  });
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {{ kinds?: OfferKindName[] }} [opts]
 */
async function listCatalogOffersPublic(prisma, opts = {}) {
  const kinds = Array.isArray(opts.kinds) && opts.kinds.length
    ? opts.kinds
    : /** @type {OfferKindName[]} */ (["FREE", "ACTIVATION"]);

  try {
    const rows = await prisma.offerCatalog.findMany({
      where: {
        active: true,
        kind: { in: /** @type {any[]} */ (kinds) },
      },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        code: true,
        kind: true,
        capacity: true,
        planType: true,
        label: true,
        sortOrder: true,
      },
    });

    if (!rows.length) {
      return bootstrapPublicOffers(kinds);
    }

    /** @type {any[]} */
    const out = [];
    for (const row of rows) {
      const price = await findCurrentPublishedPrice(prisma, row.id);
      const amountTtcCents =
        price?.amountTtcCents ??
        bootstrapAmountCents(row.kind, row.capacity);
      const eurosTtc = amountTtcCents / 100;
      const stripeFromDb = String(price?.stripePriceId || "").trim();
      const stripeFallback =
        row.kind === "FREE"
          ? ""
          : stripePriceIdForPack(
              /** @type {50|100|250|500|1000} */ (row.capacity),
            );
      const stripePriceConfigured = Boolean(stripeFromDb || stripeFallback);
      out.push({
        id: row.id,
        code: row.code,
        kind: row.kind,
        pack: row.kind === "FREE" ? null : row.capacity,
        capacity: row.capacity,
        planType: row.planType,
        label: row.label,
        sortOrder: row.sortOrder,
        amountTtcCents,
        eurosTtc,
        priceLabel: formatEurosTtcLabel(amountTtcCents),
        currency: price?.currency || "EUR",
        priceConfigured: row.kind === "FREE" ? true : stripePriceConfigured,
        offerPriceId: price?.id || null,
      });
    }
    return out;
  } catch (e) {
    // Tables absentes (pre-migrate) → bootstrap transition.
    console.warn("offerCatalog: fallback bootstrap", e?.code || e?.message || e);
    return bootstrapPublicOffers(kinds);
  }
}

/**
 * @param {OfferKindName[]} kinds
 */
function bootstrapPublicOffers(kinds) {
  /** @type {any[]} */
  const out = [];
  for (const def of OFFER_SEED_DEFS) {
    if (!kinds.includes(def.kind)) continue;
    const stripeFallback =
      def.kind === "FREE"
        ? ""
        : stripePriceIdForPack(
            /** @type {50|100|250|500|1000} */ (def.capacity),
          );
    out.push({
      id: null,
      code: def.code,
      kind: def.kind,
      pack: def.kind === "FREE" ? null : def.capacity,
      capacity: def.capacity,
      planType: def.planType,
      label: def.label,
      sortOrder: def.sortOrder,
      amountTtcCents: def.amountTtcCents,
      eurosTtc: def.amountTtcCents / 100,
      priceLabel: formatEurosTtcLabel(def.amountTtcCents),
      currency: "EUR",
      priceConfigured: def.kind === "FREE" ? true : Boolean(stripeFallback),
      offerPriceId: null,
      bootstrap: true,
    });
  }
  return out;
}

/**
 * @param {string} kind
 * @param {number} capacity
 */
function bootstrapAmountCents(kind, capacity) {
  if (kind === "FREE" || capacity === FREE_PARTICIPANTS_LIMIT) return 0;
  const pack = PARTICIPANT_PACKS[/** @type {50|100|250|500|1000} */ (capacity)];
  return pack ? Math.round(pack.eurosTtc * 100) : 0;
}

/**
 * Résout Price ID Stripe pour un pack + kind (DB puis env transition).
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {50|100|250|500|1000} pack
 * @param {"ACTIVATION" | "TOPUP"} kind
 */
async function resolveStripePriceIdForOffer(prisma, pack, kind) {
  try {
    const offer = await prisma.offerCatalog.findFirst({
      where: {
        active: true,
        kind: /** @type {any} */ (kind),
        capacity: pack,
      },
      select: { id: true, code: true },
    });
    if (offer) {
      const price = await findCurrentPublishedPrice(prisma, offer.id);
      const fromDb = String(price?.stripePriceId || "").trim();
      if (fromDb) {
        return {
          stripePriceId: fromDb,
          offerId: offer.id,
          offerCode: offer.code,
          offerPriceId: price?.id || null,
          amountTtcCents: price?.amountTtcCents ?? bootstrapAmountCents(kind, pack),
          source: "catalog",
        };
      }
      return {
        stripePriceId: stripePriceIdForPack(pack),
        offerId: offer.id,
        offerCode: offer.code,
        offerPriceId: price?.id || null,
        amountTtcCents: price?.amountTtcCents ?? bootstrapAmountCents(kind, pack),
        source: price ? "env_fallback" : "env_bootstrap",
      };
    }
  } catch (e) {
    console.warn(
      "offerCatalog: resolveStripePriceId fallback env",
      e?.code || e?.message || e,
    );
  }
  return {
    stripePriceId: stripePriceIdForPack(pack),
    offerId: null,
    offerCode: null,
    offerPriceId: null,
    amountTtcCents: bootstrapAmountCents(kind, pack),
    source: "env_only",
  };
}

/**
 * Compat : packs payants activation (forme historique /billing/packs).
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 */
async function listParticipantPacksFromCatalog(prisma) {
  const offers = await listCatalogOffersPublic(prisma, {
    kinds: ["ACTIVATION"],
  });
  return offers
    .filter((o) => o.pack != null)
    .map((o) => ({
      pack: o.pack,
      label: o.label,
      eurosTtc: o.eurosTtc,
      priceLabel: o.priceLabel,
      amountTtcCents: o.amountTtcCents,
      priceConfigured: o.priceConfigured,
      code: o.code,
      kind: o.kind,
      offerPriceId: o.offerPriceId,
    }));
}

/**
 * Vérifie que le Price Stripe facture exactement le montant catalogue (centimes).
 * @param {import("stripe").Stripe} stripe
 * @param {string} priceId
 * @param {number} expectedUnitCents
 */
async function assertStripePriceMatchesCatalogAmount(
  stripe,
  priceId,
  expectedUnitCents,
) {
  const expected = Math.max(0, Math.trunc(Number(expectedUnitCents) || 0));
  const price = await stripe.prices.retrieve(String(priceId || "").trim());
  const unit = Number.isFinite(Number(price?.unit_amount))
    ? Math.trunc(Number(price.unit_amount))
    : -1;
  const currency = String(price?.currency || "")
    .trim()
    .toLowerCase();
  if (unit !== expected || currency !== "eur") {
    const err = new Error(
      "Le tarif Stripe ne correspond pas au catalogue AVOTE.",
    );
    err.code = "STRIPE_PRICE_AMOUNT_MISMATCH";
    throw err;
  }
  return price;
}

module.exports = {
  OFFER_SEED_DEFS,
  formatEurosTtcLabel,
  seedOfferCatalog,
  findCurrentPublishedPrice,
  listCatalogOffersPublic,
  listParticipantPacksFromCatalog,
  resolveStripePriceIdForOffer,
  bootstrapPublicOffers,
  assertStripePriceMatchesCatalogAmount,
  // réexport transition
  listParticipantPacksPublic,
};
