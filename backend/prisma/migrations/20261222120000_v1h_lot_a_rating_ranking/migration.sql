-- V1H Lot A — colonnes additives et table de classement.
-- Aucune réécriture des votes ou questions existants.

ALTER TABLE "Poll" ADD COLUMN IF NOT EXISTS "ratingScale" TEXT;
ALTER TABLE "Poll" ADD COLUMN IF NOT EXISTS "ratingMinLabel" TEXT;
ALTER TABLE "Poll" ADD COLUMN IF NOT EXISTS "ratingMaxLabel" TEXT;
ALTER TABLE "Poll" ADD COLUMN IF NOT EXISTS "rankingShuffle" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "PollRanking" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,
    "voterSessionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PollRanking_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PollRanking_pollId_voterSessionId_optionId_key" ON "PollRanking"("pollId", "voterSessionId", "optionId");
CREATE UNIQUE INDEX IF NOT EXISTS "PollRanking_pollId_voterSessionId_position_key" ON "PollRanking"("pollId", "voterSessionId", "position");
CREATE INDEX IF NOT EXISTS "PollRanking_pollId_idx" ON "PollRanking"("pollId");
CREATE INDEX IF NOT EXISTS "PollRanking_optionId_idx" ON "PollRanking"("optionId");
CREATE INDEX IF NOT EXISTS "PollRanking_pollId_voterSessionId_idx" ON "PollRanking"("pollId", "voterSessionId");

ALTER TABLE "PollRanking" DROP CONSTRAINT IF EXISTS "PollRanking_pollId_fkey";
ALTER TABLE "PollRanking" ADD CONSTRAINT "PollRanking_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "Poll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PollRanking" DROP CONSTRAINT IF EXISTS "PollRanking_optionId_fkey";
ALTER TABLE "PollRanking" ADD CONSTRAINT "PollRanking_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "PollOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
