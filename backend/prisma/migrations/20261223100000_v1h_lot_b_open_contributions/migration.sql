-- V1H Lot B — texte libre et nuage de mots.
-- Migration additive : aucune réécriture des questions, votes ou classements existants.
-- OPEN_TEXT et WORD_CLOUD existent déjà dans l’enum PollType.

DO $$ BEGIN
  CREATE TYPE "ContributionModerationStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Poll" ADD COLUMN IF NOT EXISTS "openTextPublic" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "PollContribution" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "voterSessionId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "normalizedTerm" TEXT,
    "status" "ContributionModerationStatus" NOT NULL DEFAULT 'PENDING',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PollContribution_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PollContribution_pollId_voterSessionId_key" ON "PollContribution"("pollId", "voterSessionId");
CREATE INDEX IF NOT EXISTS "PollContribution_pollId_status_idx" ON "PollContribution"("pollId", "status");
CREATE INDEX IF NOT EXISTS "PollContribution_pollId_normalizedTerm_idx" ON "PollContribution"("pollId", "normalizedTerm");
CREATE INDEX IF NOT EXISTS "PollContribution_pollId_createdAt_idx" ON "PollContribution"("pollId", "createdAt");

ALTER TABLE "PollContribution" DROP CONSTRAINT IF EXISTS "PollContribution_pollId_fkey";
ALTER TABLE "PollContribution" ADD CONSTRAINT "PollContribution_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "Poll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "PollWordTerm" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "normalizedTerm" TEXT NOT NULL,
    "displayText" TEXT NOT NULL,
    "status" "ContributionModerationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PollWordTerm_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PollWordTerm_pollId_normalizedTerm_key" ON "PollWordTerm"("pollId", "normalizedTerm");
CREATE INDEX IF NOT EXISTS "PollWordTerm_pollId_status_idx" ON "PollWordTerm"("pollId", "status");

ALTER TABLE "PollWordTerm" DROP CONSTRAINT IF EXISTS "PollWordTerm_pollId_fkey";
ALTER TABLE "PollWordTerm" ADD CONSTRAINT "PollWordTerm_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "Poll"("id") ON DELETE CASCADE ON UPDATE CASCADE;
