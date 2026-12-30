-- JUR.4.2 — gestion des droits et suppressions.
-- Migration additive : nouvelles colonnes / table, FK assouplies pour conserver les factures.
-- Aucune suppression de données métier. Aucun DROP TABLE / DROP COLUMN.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "accountDeletedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "User_accountDeletedAt_idx" ON "User"("accountDeletedAt");

ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "requestKind" TEXT NOT NULL DEFAULT 'ACCOUNT_DELETION';
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "requesterEmail" TEXT;
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "requesterName" TEXT;
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "dueAt" TIMESTAMP(3);
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "extendedDueAt" TIMESTAMP(3);
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "extensionReason" TEXT;
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "internalNote" TEXT;
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "refusalReason" TEXT;
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "identityVerifiedAt" TIMESTAMP(3);
ALTER TABLE "AccountDeletionRequest" ADD COLUMN IF NOT EXISTS "actionLog" JSONB;

-- Anciens statuts PENDING → à traiter ; PROCESSED → traitée.
UPDATE "AccountDeletionRequest" SET "status" = 'TO_PROCESS' WHERE "status" = 'PENDING';
UPDATE "AccountDeletionRequest" SET "status" = 'COMPLETED' WHERE "status" = 'PROCESSED';
UPDATE "AccountDeletionRequest" SET "receivedAt" = "createdAt" WHERE "receivedAt" IS NULL;
UPDATE "AccountDeletionRequest"
  SET "dueAt" = ("receivedAt" + INTERVAL '1 month')
  WHERE "dueAt" IS NULL;

ALTER TABLE "AccountDeletionRequest" ALTER COLUMN "status" SET DEFAULT 'TO_PROCESS';

-- userId nullable pour demandes hors compte et détachement après suppression.
ALTER TABLE "AccountDeletionRequest" ALTER COLUMN "userId" DROP NOT NULL;

DO $$ BEGIN
  ALTER TABLE "AccountDeletionRequest" DROP CONSTRAINT IF EXISTS "AccountDeletionRequest_userId_fkey";
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AccountDeletionRequest"
    ADD CONSTRAINT "AccountDeletionRequest_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "AccountDeletionRequest_dueAt_idx" ON "AccountDeletionRequest"("dueAt");
CREATE INDEX IF NOT EXISTS "AccountDeletionRequest_requestKind_status_idx" ON "AccountDeletionRequest"("requestKind", "status");

-- Event.user : ne plus cascader la suppression du compte (dépublication + nettoyage applicatif).
DO $$ BEGIN
  ALTER TABLE "Event" DROP CONSTRAINT IF EXISTS "Event_userId_fkey";
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Event"
    ADD CONSTRAINT "Event_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Payment : conserver les factures si le compte est détaché.
ALTER TABLE "Payment" ALTER COLUMN "userId" DROP NOT NULL;

DO $$ BEGIN
  ALTER TABLE "Payment" DROP CONSTRAINT IF EXISTS "Payment_userId_fkey";
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Payment"
    ADD CONSTRAINT "Payment_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- BillingProfile : conservation 10 ans, lien compte détachable.
ALTER TABLE "BillingProfile" ALTER COLUMN "userId" DROP NOT NULL;

DO $$ BEGIN
  ALTER TABLE "BillingProfile" DROP CONSTRAINT IF EXISTS "BillingProfile_userId_fkey";
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "BillingProfile"
    ADD CONSTRAINT "BillingProfile_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "AnonymizedPollResult" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "pollId" TEXT NOT NULL,
  "pollType" TEXT NOT NULL,
  "optionId" TEXT,
  "voteCount" INTEGER NOT NULL DEFAULT 0,
  "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AnonymizedPollResult_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AnonymizedPollResult_eventId_idx" ON "AnonymizedPollResult"("eventId");
CREATE INDEX IF NOT EXISTS "AnonymizedPollResult_pollId_idx" ON "AnonymizedPollResult"("pollId");

DO $$ BEGIN
  ALTER TABLE "AnonymizedPollResult"
    ADD CONSTRAINT "AnonymizedPollResult_eventId_fkey"
    FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
