-- V1H Lot B complément — signalements des contributions publiques.
-- Migration additive. Aucune contribution existante n’est modifiée.

CREATE TABLE IF NOT EXISTS "PollContributionReport" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "contributionId" TEXT,
    "wordTermId" TEXT,
    "targetKey" TEXT NOT NULL,
    "reporterUserId" TEXT,
    "reporterKey" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "EventCommentReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "PollContributionReport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PollContributionReport_pollId_targetKey_reporterKey_key"
  ON "PollContributionReport"("pollId", "targetKey", "reporterKey");
CREATE INDEX IF NOT EXISTS "PollContributionReport_pollId_status_createdAt_idx"
  ON "PollContributionReport"("pollId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "PollContributionReport_status_createdAt_idx"
  ON "PollContributionReport"("status", "createdAt");

ALTER TABLE "PollContributionReport" DROP CONSTRAINT IF EXISTS "PollContributionReport_pollId_fkey";
ALTER TABLE "PollContributionReport" ADD CONSTRAINT "PollContributionReport_pollId_fkey"
  FOREIGN KEY ("pollId") REFERENCES "Poll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PollContributionReport" DROP CONSTRAINT IF EXISTS "PollContributionReport_contributionId_fkey";
ALTER TABLE "PollContributionReport" ADD CONSTRAINT "PollContributionReport_contributionId_fkey"
  FOREIGN KEY ("contributionId") REFERENCES "PollContribution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PollContributionReport" DROP CONSTRAINT IF EXISTS "PollContributionReport_wordTermId_fkey";
ALTER TABLE "PollContributionReport" ADD CONSTRAINT "PollContributionReport_wordTermId_fkey"
  FOREIGN KEY ("wordTermId") REFERENCES "PollWordTerm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PollContributionReport" DROP CONSTRAINT IF EXISTS "PollContributionReport_reporterUserId_fkey";
ALTER TABLE "PollContributionReport" ADD CONSTRAINT "PollContributionReport_reporterUserId_fkey"
  FOREIGN KEY ("reporterUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
