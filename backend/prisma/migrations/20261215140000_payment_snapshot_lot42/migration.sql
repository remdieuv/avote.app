-- Lot 4.2 — snapshot Payment (qty / prix unitaire / offre). Additif, sans wipe.

ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "kind" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "quantity" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "unitAmountTtcCents" INTEGER;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "currency" TEXT DEFAULT 'EUR';
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "packSize" INTEGER;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "capacity" INTEGER;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "offerCode" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "offerPriceId" TEXT;

CREATE INDEX IF NOT EXISTS "Payment_userId_kind_createdAt_idx"
ON "Payment"("userId", "kind", "createdAt");
