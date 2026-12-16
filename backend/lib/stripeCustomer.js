/**
 * Lot 4.4 / AV-287 — Stripe Customer TEST + options facture Checkout.
 * Ne loggue jamais de secrets. Refuse tout objet livemode.
 */

const {
  assertStripeObjectIsTestMode,
} = require("./stripeModeGuard");
const {
  serializeBillingProfile,
  resolveCustomerDisplayName,
} = require("./billingProfile");

/** Mémo facture (invoice_data.description). */
const INVOICE_MEMO =
  "Merci de votre confiance et d'avoir choisi AVOTE.";

/** Bas de page contact. */
const INVOICE_FOOTER_CONTACT =
  "Pour toute question, contactez-nous à contact@avote.app — www.avote.app";

/** Mention MODE TEST (conserver sur factures TEST). */
const INVOICE_FOOTER_TEST =
  "Facture générée via Stripe (MODE TEST). Document à usage de test.";

/**
 * Cause documentée Stripe : le PDF facture conserve « Amount due » après paiement.
 * La preuve de règlement est le reçu / la page hébergée (hosted_invoice_url).
 * @see https://docs.stripe.com/invoicing/dashboard#invoice-receipts
 */
const STRIPE_PDF_AMOUNT_DUE_NOTE =
  "Le PDF Stripe affiche le montant dû au moment de l’émission et ne se met pas à jour après paiement. Le statut payé et le reste dû à 0 € sont visibles sur la page facture hébergée / le reçu.";

/**
 * @returns {string}
 */
function buildInvoiceFooter() {
  return `${INVOICE_FOOTER_CONTACT}\n${INVOICE_FOOTER_TEST}`;
}

/**
 * Locales Stripe pour clients FR (PDF / e-mails facture).
 * @param {string|null|undefined} countryCode
 * @returns {string[]}
 */
function resolvePreferredLocales(countryCode) {
  const cc = String(countryCode || "")
    .trim()
    .toUpperCase();
  // Clients français (et défaut AVOTE FR) → français France.
  if (!cc || cc === "FR") return ["fr"];
  if (cc === "BE" || cc === "CH" || cc === "LU" || cc === "CA") return ["fr", "en"];
  return ["en", "fr"];
}

/**
 * Locale Checkout (UI) pour clients français.
 * @param {string|null|undefined} countryCode
 * @returns {"fr"|"auto"}
 */
function resolveCheckoutLocale(countryCode) {
  const cc = String(countryCode || "")
    .trim()
    .toUpperCase();
  if (!cc || cc === "FR" || cc === "BE" || cc === "CH" || cc === "LU") {
    return "fr";
  }
  return "auto";
}

/**
 * @param {import("stripe").Stripe.Customer | import("stripe").Stripe.DeletedCustomer | null | undefined} customer
 * @returns {customer is import("stripe").Stripe.Customer}
 */
function isActiveCustomer(customer) {
  return Boolean(
    customer &&
      typeof customer === "object" &&
      !("deleted" in customer && customer.deleted),
  );
}

/**
 * @param {ReturnType<typeof serializeBillingProfile>} profile
 * @param {{ id?: string, email?: string|null, firstName?: string|null, lastName?: string|null }} user
 */
function buildStripeCustomerFields(profile, user) {
  const email =
    profile.billingEmail ||
    (user?.email ? String(user.email) : null) ||
    undefined;
  const name = resolveCustomerDisplayName(profile, user);
  /** @type {import("stripe").Stripe.AddressParam | undefined} */
  let address;
  if (
    profile.addressLine1 ||
    profile.city ||
    profile.postalCode ||
    profile.countryCode
  ) {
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

  const preferred_locales = resolvePreferredLocales(profile.countryCode);

  return { email, name, address, metadata, preferred_locales };
}

/**
 * @param {{
 *   stripe: import("stripe").Stripe,
 *   prisma: import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient,
 *   userId: string,
 * }} opts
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
  const customerPayload = {
    email: fields.email,
    name: fields.name,
    address: fields.address,
    metadata: fields.metadata,
    preferred_locales: fields.preferred_locales,
  };

  if (user.stripeCustomerId) {
    try {
      const existing = await stripe.customers.retrieve(user.stripeCustomerId);
      assertStripeObjectIsTestMode(existing, "customer");
      if (isActiveCustomer(existing)) {
        await stripe.customers.update(user.stripeCustomerId, customerPayload);
        return {
          customerId: user.stripeCustomerId,
          created: false,
          checkoutLocale: resolveCheckoutLocale(profile.countryCode),
        };
      }
    } catch (err) {
      console.warn(
        "stripeCustomer: retrieve/update échoué, recréation",
        userId,
        err?.code || err?.message || "error",
      );
    }
  }

  try {
    const search = await stripe.customers.search({
      query: `metadata['avoteUserId']:'${String(userId).replace(/'/g, "")}'`,
      limit: 1,
    });
    const found = search?.data?.[0];
    if (found?.id) {
      assertStripeObjectIsTestMode(found, "customer");
      await stripe.customers.update(found.id, customerPayload);
      await prisma.user.update({
        where: { id: userId },
        data: { stripeCustomerId: found.id },
      });
      return {
        customerId: found.id,
        created: false,
        checkoutLocale: resolveCheckoutLocale(profile.countryCode),
      };
    }
  } catch (err) {
    console.warn(
      "stripeCustomer: search indisponible",
      err?.code || err?.message || "error",
    );
  }

  const created = await stripe.customers.create(customerPayload);
  assertStripeObjectIsTestMode(created, "customer");
  await prisma.user.update({
    where: { id: userId },
    data: { stripeCustomerId: created.id },
  });
  return {
    customerId: created.id,
    created: true,
    checkoutLocale: resolveCheckoutLocale(profile.countryCode),
  };
}

/**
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
      hostedInvoiceUrl: null,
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
      hostedInvoiceUrl: invoice.hosted_invoice_url
        ? String(invoice.hosted_invoice_url)
        : null,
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
      hostedInvoiceUrl: null,
    };
  }
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {{
 *   stripeSessionId?: string,
 *   paymentId?: string,
 *   stripeInvoiceId: string|null,
 *   invoiceNumber: string|null,
 *   invoicePdfUrl: string|null,
 *   hostedInvoiceUrl?: string|null,
 *   stripeCustomerId?: string|null,
 * }} data
 */
async function attachInvoiceToPayment(prisma, data) {
  if (
    !data.stripeInvoiceId &&
    !data.invoiceNumber &&
    !data.invoicePdfUrl &&
    !data.hostedInvoiceUrl
  ) {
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
        ...(data.hostedInvoiceUrl
          ? { hostedInvoiceUrl: data.hostedInvoiceUrl }
          : {}),
        ...(data.stripeCustomerId
          ? { stripeCustomerId: data.stripeCustomerId }
          : {}),
      },
      select: {
        id: true,
        stripeInvoiceId: true,
        invoiceNumber: true,
        invoicePdfUrl: true,
        hostedInvoiceUrl: true,
      },
    });
  } catch (err) {
    console.warn(
      "attachInvoiceToPayment",
      err?.code || err?.message || "error",
    );
    return null;
  }
}

/**
 * Options Checkout : Customer + facture native (mémo / footer / locales via Customer).
 * @param {{
 *   customerId: string,
 *   description?: string,
 *   metadata?: Record<string,string>,
 *   locale?: string,
 * }} opts
 */
function checkoutInvoiceOptions(opts) {
  const locale = opts.locale || "fr";
  return {
    customer: opts.customerId,
    locale,
    customer_update: {
      address: "auto",
      name: "auto",
    },
    invoice_creation: {
      enabled: true,
      invoice_data: {
        // Mémo facture (Stripe : description)
        description: opts.description || INVOICE_MEMO,
        metadata: opts.metadata || {},
        footer: buildInvoiceFooter(),
      },
    },
  };
}

module.exports = {
  INVOICE_MEMO,
  INVOICE_FOOTER_CONTACT,
  INVOICE_FOOTER_TEST,
  STRIPE_PDF_AMOUNT_DUE_NOTE,
  buildInvoiceFooter,
  resolvePreferredLocales,
  resolveCheckoutLocale,
  ensureStripeCustomer,
  resolveInvoiceFromCheckoutSession,
  attachInvoiceToPayment,
  checkoutInvoiceOptions,
  buildStripeCustomerFields,
  isActiveCustomer,
};
