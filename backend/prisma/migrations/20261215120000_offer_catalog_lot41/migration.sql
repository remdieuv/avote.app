-- Lot 4.1 — Catalogue tarifaire centralisé (additif, sans toucher historique).

CREATE TYPE "OfferKind" AS ENUM ('FREE', 'ACTIVATION', 'TOPUP');

CREATE TABLE "OfferCatalog" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "OfferKind" NOT NULL,
    "capacity" INTEGER NOT NULL,
    "planType" "ActivationPlanType",
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfferCatalog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfferPrice" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "amountTtcCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "stripePriceId" TEXT,
    "publishedAt" TIMESTAMP(3),
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validTo" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfferPrice_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OfferCatalog_code_key" ON "OfferCatalog"("code");
CREATE INDEX "OfferCatalog_kind_active_sortOrder_idx" ON "OfferCatalog"("kind", "active", "sortOrder");
CREATE INDEX "OfferCatalog_capacity_kind_idx" ON "OfferCatalog"("capacity", "kind");
CREATE INDEX "OfferPrice_offerId_publishedAt_idx" ON "OfferPrice"("offerId", "publishedAt");
CREATE INDEX "OfferPrice_offerId_validTo_idx" ON "OfferPrice"("offerId", "validTo");

ALTER TABLE "OfferPrice"
ADD CONSTRAINT "OfferPrice_offerId_fkey"
FOREIGN KEY ("offerId") REFERENCES "OfferCatalog"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
