/**
 * Lot 4.4 — Stripe Customer TEST : création idempotente + sync profil facturation.
 * Ne loggue jamais de secrets. Refuse tout objet livemode.
 */

const {
  assertStripeObjectIsTestMode,
} = require("./stripeModeGuard");
const {
  serializeBillingProfile,
  resolveCustomerDisplayName,
} = require("./billingProfile");

/**
 * @param {import("stripe").Stripe.Customer | import("stripe").Stripe.DeletedCustomer | null | undefined} customer
 * @returns {customer is import("stripe").Stripe.Customer}
 */
function isActiveCustomer(customer) {
  return Boolean(customer && typeof customer === "object" && !("deleted" in customer && customer.deleted));
}

/**
 * Construit address + tax_id payload depuis le profil.
 * @param {ReturnType<typeof serializeBillingProfile>} profile
 */
function buildStripeCustomerFields(profile, user) {
  const email =
    profile.billingEmail ||
    (user?.email ? String(user.email) : null) ||
    undefined;
  const name = resolveCustomerDisplayName(profile, user);
  /** @type {import("stripe").Stripe.AddressParam | undefined} */
  let address;
  if (profile.addressLine1 || profile.city || profile.postalCode || profile.countryCode) {
    address = {
      line1: profile.addressLine1 || undefined,
      line2: profile.addressLine2 || undefined,
      postal_code: profile.postalCode || undefined,
      city: profile.city || undefined,
      country: profile.countryCode || undefined,
    };
  }
  /** @type {Record<string, string>} */
  const metadata = {
    avoteUserId: String(user?.id || ""),
  };
  if (profile.clientType) metadata.clientType = profile.clientType;
  if (profile.siret) metadata.siret = profile.siret;
  if (profile.vatNumber) metadata.vatNumber = profile.vatNumber;
  if (profile.companyName) metadata.companyName = profile.companyName;

  return { email, name, address, metadata };
}

/**
 * Assure un Customer Stripe unique pour l’utilisateur (TEST).
 * @param {{
 *   stripe: import("stripe").Stripe,
 *   prisma: import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient,
 *   userId: string,
 * }} opts
 * @returns {Promise<{ customerId: string, created: boolean }>}
 */
async function ensureStripeCustomer(opts) {
  const { stripe, prisma, userId } = opts;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      stripeCustomerId: true,
      billingProfile: true,
    },
  });
  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }

  const profile = serializeBillingProfile(user.billingProfile, user);
  const fields = buildStripeCustomerFields(profile, user);

  if (user.stripeCustomerId) {
    try {
      const existing = await stripe.customers.retrieve(user.stripeCustomerId);
      assertStripeObjectIsTestMode(existing, "customer");
      if (isActiveCustomer(existing)) {
        await stripe.customers.update(user.stripeCustomerId, {
          email: fields.email,
          name: fields.name,
          address: fields.address,
          metadata: fields.metadata,
        });
        return { customerId: user.stripeCustomerId, created: false };
      }
    } catch (err) {
      // Customer absent / invalide → recréation ci-dessous
      console.warn(
        "stripeCustomer: retrieve/update échoué, recréation",
        userId,
        err?.code || err?.message || "error",
      );
    }
  }

  // Recherche par metadata pour éviter les doublons si stripeCustomerId manquant.
  try {
    const search = await stripe.customers.search({
      query: `metadata['avoteUserId']:'${String(userId).replace(/'/g, "")}'`,
      limit: 1,
    });
    const found = search?.data?.[0];
    if (found?.id) {
      assertStripeObjectIsTestMode(found, "customer");
      await stripe.customers.update(found.id, {
        email: fields.email,
        name: fields.name,
        address: fields.address,
        metadata: fields.metadata,
      });
      await prisma.user.update({
        where: { id: userId },
        data: { stripeCustomerId: found.id },
      });
      return { customerId: found.id, created: false };
    }
  } catch (err) {
    // Search peut être indisponible sur certains comptes — fallback create.
    console.warn(
      "stripeCustomer: search indisponible",
      err?.code || err?.message || "error",
    );
  }

  const created = await stripe.customers.create({
    email: fields.email,
    name: fields.name,
    address: fields.address,
    metadata: fields.metadata,
  });
  assertStripeObjectIsTestMode(created, "customer");
  await prisma.user.update({
    where: { id: userId },
    data: { stripeCustomerId: created.id },
  });
  return { customerId: created.id, created: true };
}

/**
 * Extrait les refs facture depuis une Checkout Session (si invoice_creation).
 * @param {import("stripe").Stripe} stripe
 * @param {import("stripe").Stripe.Checkout.Session} session
 */
async function resolveInvoiceFromCheckoutSession(stripe, session) {
  const invoiceRef = session?.invoice;
  const invoiceId =
    typeof invoiceRef === "string"
      ? invoiceRef
      : invoiceRef && typeof invoiceRef === "object" && invoiceRef.id
        ? String(invoiceRef.id)
        : null;
  if (!invoiceId) {
    return {
      stripeInvoiceId: null,
      invoiceNumber: null,
      invoicePdfUrl: null,
    };
  }
  try {
    const invoice =
      typeof invoiceRef === "object" && invoiceRef?.number != null
        ? invoiceRef
        : await stripe.invoices.retrieve(invoiceId);
    assertStripeObjectIsTestMode(invoice, "invoice");
    return {
      stripeInvoiceId: String(invoice.id),
      invoiceNumber: invoice.number ? String(invoice.number) : null,
      invoicePdfUrl: invoice.invoice_pdf ? String(invoice.invoice_pdf) : null,
    };
  } catch (err) {
    console.warn(
      "stripeCustomer: retrieve invoice",
      invoiceId,
      err?.message || "error",
    );
    return {
      stripeInvoiceId: invoiceId,
      invoiceNumber: null,
      invoicePdfUrl: null,
    };
  }
}

/**
 * Attache les refs facture à un Payment (idempotent).
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {{ stripeSessionId?: string, paymentId?: string, stripeInvoiceId: string|null, invoiceNumber: string|null, invoicePdfUrl: string|null, stripeCustomerId?: string|null }} data
 */
async function attachInvoiceToPayment(prisma, data) {
  if (!data.stripeInvoiceId && !data.invoiceNumber && !data.invoicePdfUrl) {
    return null;
  }
  const where = data.paymentId
    ? { id: data.paymentId }
    : data.stripeSessionId
      ? { stripeSessionId: data.stripeSessionId }
      : null;
  if (!where) return null;

  try {
    return await prisma.payment.update({
      where,
      data: {
        ...(data.stripeInvoiceId
          ? { stripeInvoiceId: data.stripeInvoiceId }
          : {}),
        ...(data.invoiceNumber ? { invoiceNumber: data.invoiceNumber } : {}),
        ...(data.invoicePdfUrl ? { invoicePdfUrl: data.invoicePdfUrl } : {}),
        ...(data.stripeCustomerId
          ? { stripeCustomerId: data.stripeCustomerId }
          : {}),
      },
      select: {
        id: true,
        stripeInvoiceId: true,
        invoiceNumber: true,
        invoicePdfUrl: true,
      },
    });
  } catch (err) {
    // Conflit unique invoice déjà liée ailleurs — ne pas écraser.
    console.warn(
      "attachInvoiceToPayment",
      err?.code || err?.message || "error",
    );
    return null;
  }
}

/**
 * Options Checkout communes Lot 4.4 (Customer + facture native).
 * @param {{ customerId: string, description?: string, metadata?: Record<string,string> }} opts
 */
function checkoutInvoiceOptions(opts) {
  return {
    customer: opts.customerId,
    customer_update: {
      address: "auto",
      name: "auto",
    },
    invoice_creation: {
      enabled: true,
      invoice_data: {
        description: opts.description || "AVOTE — achat",
        metadata: opts.metadata || {},
        footer:
          "Facture générée via Stripe (MODE TEST). Document à usage de test.",
      },
    },
  };
}

module.exports = {
  ensureStripeCustomer,
  resolveInvoiceFromCheckoutSession,
  attachInvoiceToPayment,
  checkoutInvoiceOptions,
  buildStripeCustomerFields,
  isActiveCustomer,
};
