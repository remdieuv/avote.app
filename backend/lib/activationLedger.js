/**
 * Lot 4.3 — helpers cohérence stock activations + historique.
 * Dual stock : User.eventCredits (compteur) + EventActivation (unités typées).
 */

const LEDGER_KINDS = Object.freeze({
  PURCHASE: "purchase",
  GRANT: "grant",
  CONSUME: "consume",
  TOPUP: "topup",
});

const ACTIVATION_SOURCES = Object.freeze({
  PURCHASE: "purchase",
  ADMIN: "admin",
  LEGACY: "legacy",
});

/** Capacités pack supportées (catalogue P50–P1000). */
const TYPED_CAPACITIES = Object.freeze([50, 100, 200, 500, 1000]);

const PLAN_BY_CAPACITY = Object.freeze({
  50: "P50",
  100: "P100",
  200: "P200",
  500: "P500",
  1000: "P1000",
});

/**
 * @param {number} capacity
 * @returns {"P50"|"P100"|"P200"|"P500"|"P1000"|null}
 */
function planTypeFromCapacity(capacity) {
  const n = Number(capacity);
  return PLAN_BY_CAPACITY[n] || null;
}

/**
 * @param {number|string|null|undefined} value
 * @returns {number|null}
 */
function parseTypedCapacity(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || !TYPED_CAPACITIES.includes(n)) return null;
  return n;
}

/**
 * Agrège le stock typé + legacy (crédits orphelins du compteur).
 * @param {{ eventCredits?: number|null, activations?: Array<{ participantsLimit: number, consumedAt: Date|string|null }> }} input
 */
function summarizeActivationStock(input = {}) {
  const credits = Math.max(0, Number(input.eventCredits) || 0);
  const activations = Array.isArray(input.activations) ? input.activations : [];

  /** @type {Record<number, { available: number, consumed: number }>} */
  const byCapacity = {};
  for (const cap of TYPED_CAPACITIES) {
    byCapacity[cap] = { available: 0, consumed: 0 };
  }

  let typedAvailable = 0;
  let typedConsumed = 0;

  for (const row of activations) {
    const cap = Number(row.participantsLimit);
    if (!TYPED_CAPACITIES.includes(cap)) continue;
    if (row.consumedAt) {
      byCapacity[cap].consumed += 1;
      typedConsumed += 1;
    } else {
      byCapacity[cap].available += 1;
      typedAvailable += 1;
    }
  }

  const typedTotal = typedAvailable + typedConsumed;
  const legacyAvailable = Math.max(0, credits - typedAvailable);
  const availableTotal = credits;
  const consumedTotal = typedConsumed;

  return {
    availableTotal,
    consumedTotal,
    typedAvailable,
    typedConsumed,
    typedTotal,
    legacyAvailable,
    byCapacity,
  };
}

/**
 * Crée N activations typées + incrémente eventCredits (transaction Prisma).
 * @param {import("@prisma/client").Prisma.TransactionClient | import("@prisma/client").PrismaClient} db
 * @param {{ userId: string, capacity: number, quantity: number, source?: string, paymentId?: string|null, note?: string|null }} opts
 */
async function grantTypedActivations(db, opts) {
  const userId = String(opts.userId || "");
  const capacity = parseTypedCapacity(opts.capacity);
  const quantity = Math.floor(Number(opts.quantity) || 0);
  const source = String(opts.source || ACTIVATION_SOURCES.ADMIN);
  const paymentId = opts.paymentId || null;
  const note = opts.note ? String(opts.note).slice(0, 500) : null;

  if (!userId) throw new Error("grantTypedActivations: userId requis");
  if (!capacity) throw new Error("grantTypedActivations: capacité invalide");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    throw new Error("grantTypedActivations: quantité invalide");
  }

  const planType = planTypeFromCapacity(capacity);
  const rows = Array.from({ length: quantity }, () => ({
    userId,
    paymentId,
    planType,
    participantsLimit: capacity,
    source,
  }));

  await db.eventActivation.createMany({ data: rows });
  await db.user.update({
    where: { id: userId },
    data: { eventCredits: { increment: quantity } },
  });

  await db.activationLedger.create({
    data: {
      userId,
      kind: LEDGER_KINDS.GRANT,
      packSize: capacity,
      capacity,
      quantity,
      paymentId,
      note,
    },
  });

  return { capacity, quantity, planType, source };
}

/**
 * Révocation bornée : ne descend jamais le compteur sous le stock typé disponible.
 * Ne détruit pas les EventActivation existantes.
 * @param {import("@prisma/client").Prisma.TransactionClient | import("@prisma/client").PrismaClient} db
 * @param {{ userId: string, delta: number, note?: string|null }} opts
 * @returns {Promise<{ previous: number, next: number, typedAvailable: number, applied: number }>}
 */
async function revokeCreditsSafely(db, opts) {
  const userId = String(opts.userId || "");
  const delta = Math.floor(Number(opts.delta) || 0);
  const note = opts.note ? String(opts.note).slice(0, 500) : null;

  if (!userId) throw new Error("revokeCreditsSafely: userId requis");
  if (!Number.isInteger(delta) || delta >= 0) {
    throw new Error("revokeCreditsSafely: delta négatif requis");
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { eventCredits: true },
  });
  if (!user) throw new Error("revokeCreditsSafely: utilisateur introuvable");

  const typedAvailable = await db.eventActivation.count({
    where: { userId, consumedAt: null },
  });

  const previous = Math.max(0, Number(user.eventCredits) || 0);
  const requestedNext = Math.max(0, previous + delta);
  const next = Math.max(typedAvailable, requestedNext);
  const applied = next - previous;

  if (applied !== 0) {
    await db.user.update({
      where: { id: userId },
      data: { eventCredits: next },
    });
  }

  if (applied < 0 || note) {
    await db.activationLedger.create({
      data: {
        userId,
        kind: LEDGER_KINDS.GRANT,
        packSize: null,
        capacity: null,
        quantity: applied,
        note:
          note ||
          (applied === 0
            ? `Révocation bornée (plancher typé=${typedAvailable})`
            : `Révocation crédits (${applied}) — plancher typé=${typedAvailable}`),
      },
    });
  }

  return { previous, next, typedAvailable, applied };
}

/**
 * Normalise un mouvement d’historique pour l’API.
 * @param {object} row
 */
function normalizeHistoryMovement(row) {
  return {
    id: String(row.id),
    date: row.date instanceof Date ? row.date.toISOString() : String(row.date),
    kind: String(row.kind),
    capacity: row.capacity == null ? null : Number(row.capacity),
    packSize: row.packSize == null ? null : Number(row.packSize),
    quantity: Number(row.quantity) || 0,
    eventId: row.eventId ? String(row.eventId) : null,
    eventTitle: row.eventTitle ? String(row.eventTitle) : null,
    paymentId: row.paymentId ? String(row.paymentId) : null,
    paymentRef: row.paymentRef ? String(row.paymentRef) : null,
    note: row.note ? String(row.note) : null,
    isEventTopup: Boolean(row.isEventTopup),
  };
}

module.exports = {
  LEDGER_KINDS,
  ACTIVATION_SOURCES,
  TYPED_CAPACITIES,
  planTypeFromCapacity,
  parseTypedCapacity,
  summarizeActivationStock,
  grantTypedActivations,
  revokeCreditsSafely,
  normalizeHistoryMovement,
};
