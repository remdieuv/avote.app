-- Lot 4.3 — historique activations / cohérence stock. Additif, sans wipe.

-- Payment : événement associé (recharges).
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "eventId" TEXT;

CREATE INDEX IF NOT EXISTS "Payment_eventId_idx" ON "Payment"("eventId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Payment_eventId_fkey'
  ) THEN
    ALTER TABLE "Payment"
      ADD CONSTRAINT "Payment_eventId_fkey"
      FOREIGN KEY ("eventId") REFERENCES "Event"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- EventActivation : événement consommé + source d’attribution.
ALTER TABLE "EventActivation" ADD COLUMN IF NOT EXISTS "eventId" TEXT;
ALTER TABLE "EventActivation" ADD COLUMN IF NOT EXISTS "source" TEXT;

CREATE INDEX IF NOT EXISTS "EventActivation_eventId_idx"
  ON "EventActivation"("eventId");
CREATE INDEX IF NOT EXISTS "EventActivation_userId_createdAt_idx"
  ON "EventActivation"("userId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'EventActivation_eventId_fkey'
  ) THEN
    ALTER TABLE "EventActivation"
      ADD CONSTRAINT "EventActivation_eventId_fkey"
      FOREIGN KEY ("eventId") REFERENCES "Event"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Ledger append-only : attributions admin (et traçabilité future).
CREATE TABLE IF NOT EXISTS "ActivationLedger" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "packSize" INTEGER,
  "capacity" INTEGER,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "paymentId" TEXT,
  "eventActivationId" TEXT,
  "eventId" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ActivationLedger_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ActivationLedger_userId_createdAt_idx"
  ON "ActivationLedger"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "ActivationLedger_userId_kind_createdAt_idx"
  ON "ActivationLedger"("userId", "kind", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ActivationLedger_userId_fkey'
  ) THEN
    ALTER TABLE "ActivationLedger"
      ADD CONSTRAINT "ActivationLedger_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
