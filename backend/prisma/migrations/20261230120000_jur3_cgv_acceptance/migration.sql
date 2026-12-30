-- JUR.3 — acceptation versionnée des CGV avant paiement.
-- Migration additive : nouvelles tables uniquement.
-- Aucune suppression ni réécriture des paiements, activations ou comptes existants.
-- Aucune acceptation rétroactive n’est insérée pour les commandes déjà passées.

CREATE TABLE IF NOT EXISTS "CgvDocumentVersion" (
  "version" TEXT NOT NULL,
  "publishedAt" TIMESTAMP(3) NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CgvDocumentVersion_pkey" PRIMARY KEY ("version")
);

CREATE TABLE IF NOT EXISTS "CgvAcceptance" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "checkoutKind" TEXT NOT NULL,
  "packSize" INTEGER,
  "quantity" INTEGER,
  "eventId" TEXT,
  "stripeSessionId" TEXT,
  "paymentId" TEXT,
  CONSTRAINT "CgvAcceptance_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CgvAcceptance_stripeSessionId_key"
  ON "CgvAcceptance"("stripeSessionId");

CREATE INDEX IF NOT EXISTS "CgvAcceptance_userId_acceptedAt_idx"
  ON "CgvAcceptance"("userId", "acceptedAt");

CREATE INDEX IF NOT EXISTS "CgvAcceptance_version_idx"
  ON "CgvAcceptance"("version");

CREATE INDEX IF NOT EXISTS "CgvAcceptance_paymentId_idx"
  ON "CgvAcceptance"("paymentId");

DO $$ BEGIN
  ALTER TABLE "CgvAcceptance"
    ADD CONSTRAINT "CgvAcceptance_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CgvAcceptance"
    ADD CONSTRAINT "CgvAcceptance_version_fkey"
    FOREIGN KEY ("version") REFERENCES "CgvDocumentVersion"("version") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CgvAcceptance"
    ADD CONSTRAINT "CgvAcceptance_paymentId_fkey"
    FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
