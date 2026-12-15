-- Lot 4.4 — profil facturation, Stripe Customer, refs facture. Additif, sans wipe.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "stripeCustomerId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_stripeCustomerId_key"
  ON "User"("stripeCustomerId");

CREATE TABLE IF NOT EXISTS "BillingProfile" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "clientType" TEXT NOT NULL DEFAULT 'individual',
  "legalName" TEXT,
  "firstName" TEXT,
  "lastName" TEXT,
  "companyName" TEXT,
  "siret" TEXT,
  "vatNumber" TEXT,
  "addressLine1" TEXT,
  "addressLine2" TEXT,
  "postalCode" TEXT,
  "city" TEXT,
  "countryCode" TEXT,
  "billingEmail" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BillingProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "BillingProfile_userId_key"
  ON "BillingProfile"("userId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'BillingProfile_userId_fkey'
  ) THEN
    ALTER TABLE "BillingProfile"
      ADD CONSTRAINT "BillingProfile_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "stripeInvoiceId" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "invoiceNumber" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "invoicePdfUrl" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "stripeCustomerId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Payment_stripeInvoiceId_key"
  ON "Payment"("stripeInvoiceId");
CREATE INDEX IF NOT EXISTS "Payment_userId_stripeInvoiceId_idx"
  ON "Payment"("userId", "stripeInvoiceId");
