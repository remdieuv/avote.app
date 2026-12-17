-- EE.5 — Administration AVOTE, modération globale et RGPD.
-- Additive uniquement ; aucune suppression / UPDATE métier destructif.
-- Aucune activation des échanges ; aucune purge automatique.

CREATE TYPE "EventExchangesAdminRestrictionScope" AS ENUM ('GENERAL', 'JOURNAL', 'ALL');
CREATE TYPE "IllicitContentReportStatus" AS ENUM ('RECEIVED', 'UNDER_REVIEW', 'DECIDED', 'CLOSED');
CREATE TYPE "ModerationDecisionAuthority" AS ENUM ('ORGANIZER', 'PLATFORM');
CREATE TYPE "ModerationAppealStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'UPHELD', 'OVERTURNED', 'CLOSED');

ALTER TABLE "Event"
ADD COLUMN IF NOT EXISTS "exchangesAdminRestrictedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "exchangesAdminRestrictionScope" "EventExchangesAdminRestrictionScope",
ADD COLUMN IF NOT EXISTS "exchangesAdminRestrictionReason" TEXT,
ADD COLUMN IF NOT EXISTS "exchangesAdminRestrictedByUserId" TEXT,
ADD COLUMN IF NOT EXISTS "exchangesAdminRestrictionLiftedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Event_exchangesAdminRestrictedAt_idx" ON "Event"("exchangesAdminRestrictedAt");

DO $$ BEGIN
  ALTER TABLE "Event"
    ADD CONSTRAINT "Event_exchangesAdminRestrictedByUserId_fkey"
    FOREIGN KEY ("exchangesAdminRestrictedByUserId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "EventIllicitContentReport" (
  "id" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "commentId" TEXT,
  "eventId" TEXT,
  "contentContext" TEXT,
  "contentLocator" TEXT,
  "explanation" TEXT NOT NULL,
  "additionalInfo" TEXT,
  "contactEmail" TEXT,
  "contactName" TEXT,
  "declareGoodFaith" BOOLEAN NOT NULL DEFAULT false,
  "status" "IllicitContentReportStatus" NOT NULL DEFAULT 'RECEIVED',
  "decisionNotes" TEXT,
  "decidedAt" TIMESTAMP(3),
  "decidedByUserId" TEXT,
  "closedAt" TIMESTAMP(3),
  "submitterIpHash" TEXT,
  "submitterUserAgent" VARCHAR(512),
  "submitFingerprint" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EventIllicitContentReport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "EventIllicitContentReport_reference_key" ON "EventIllicitContentReport"("reference");
CREATE INDEX IF NOT EXISTS "EventIllicitContentReport_status_createdAt_idx" ON "EventIllicitContentReport"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "EventIllicitContentReport_commentId_createdAt_idx" ON "EventIllicitContentReport"("commentId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventIllicitContentReport_eventId_createdAt_idx" ON "EventIllicitContentReport"("eventId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventIllicitContentReport_submitFingerprint_createdAt_idx" ON "EventIllicitContentReport"("submitFingerprint", "createdAt");
CREATE INDEX IF NOT EXISTS "EventIllicitContentReport_contactEmail_createdAt_idx" ON "EventIllicitContentReport"("contactEmail", "createdAt");

DO $$ BEGIN
  ALTER TABLE "EventIllicitContentReport"
    ADD CONSTRAINT "EventIllicitContentReport_commentId_fkey"
    FOREIGN KEY ("commentId") REFERENCES "EventComment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "EventIllicitContentReport"
    ADD CONSTRAINT "EventIllicitContentReport_eventId_fkey"
    FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "EventIllicitContentReport"
    ADD CONSTRAINT "EventIllicitContentReport_decidedByUserId_fkey"
    FOREIGN KEY ("decidedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ModerationDecision" (
  "id" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "authority" "ModerationDecisionAuthority" NOT NULL,
  "actorUserId" TEXT,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "eventId" TEXT,
  "commentId" TEXT,
  "subjectUserId" TEXT,
  "illicitReportId" TEXT,
  "nature" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "foundationNote" TEXT,
  "scope" TEXT,
  "durationNote" TEXT,
  "contestationNote" TEXT,
  "meta" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ModerationDecision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ModerationDecision_reference_key" ON "ModerationDecision"("reference");
CREATE INDEX IF NOT EXISTS "ModerationDecision_targetType_targetId_createdAt_idx" ON "ModerationDecision"("targetType", "targetId", "createdAt");
CREATE INDEX IF NOT EXISTS "ModerationDecision_subjectUserId_createdAt_idx" ON "ModerationDecision"("subjectUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "ModerationDecision_eventId_createdAt_idx" ON "ModerationDecision"("eventId", "createdAt");
CREATE INDEX IF NOT EXISTS "ModerationDecision_authority_createdAt_idx" ON "ModerationDecision"("authority", "createdAt");
CREATE INDEX IF NOT EXISTS "ModerationDecision_illicitReportId_idx" ON "ModerationDecision"("illicitReportId");

DO $$ BEGIN
  ALTER TABLE "ModerationDecision"
    ADD CONSTRAINT "ModerationDecision_actorUserId_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ModerationDecision"
    ADD CONSTRAINT "ModerationDecision_eventId_fkey"
    FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ModerationDecision"
    ADD CONSTRAINT "ModerationDecision_commentId_fkey"
    FOREIGN KEY ("commentId") REFERENCES "EventComment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ModerationDecision"
    ADD CONSTRAINT "ModerationDecision_subjectUserId_fkey"
    FOREIGN KEY ("subjectUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ModerationDecision"
    ADD CONSTRAINT "ModerationDecision_illicitReportId_fkey"
    FOREIGN KEY ("illicitReportId") REFERENCES "EventIllicitContentReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ModerationAppeal" (
  "id" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "decisionId" TEXT NOT NULL,
  "appellantUserId" TEXT NOT NULL,
  "motive" TEXT NOT NULL,
  "status" "ModerationAppealStatus" NOT NULL DEFAULT 'OPEN',
  "finalDecisionNote" TEXT,
  "reviewedByUserId" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ModerationAppeal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ModerationAppeal_reference_key" ON "ModerationAppeal"("reference");
CREATE INDEX IF NOT EXISTS "ModerationAppeal_status_createdAt_idx" ON "ModerationAppeal"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "ModerationAppeal_appellantUserId_createdAt_idx" ON "ModerationAppeal"("appellantUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "ModerationAppeal_decisionId_createdAt_idx" ON "ModerationAppeal"("decisionId", "createdAt");

DO $$ BEGIN
  ALTER TABLE "ModerationAppeal"
    ADD CONSTRAINT "ModerationAppeal_decisionId_fkey"
    FOREIGN KEY ("decisionId") REFERENCES "ModerationDecision"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ModerationAppeal"
    ADD CONSTRAINT "ModerationAppeal_appellantUserId_fkey"
    FOREIGN KEY ("appellantUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ModerationAppeal"
    ADD CONSTRAINT "ModerationAppeal_reviewedByUserId_fkey"
    FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ModerationCommunicationLog" (
  "id" TEXT NOT NULL,
  "decisionId" TEXT,
  "illicitReportId" TEXT,
  "appealId" TEXT,
  "channel" TEXT NOT NULL DEFAULT 'EMAIL',
  "templateKey" TEXT NOT NULL,
  "recipientUserId" TEXT,
  "recipientHint" TEXT,
  "status" TEXT NOT NULL,
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ModerationCommunicationLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ModerationCommunicationLog_decisionId_createdAt_idx" ON "ModerationCommunicationLog"("decisionId", "createdAt");
CREATE INDEX IF NOT EXISTS "ModerationCommunicationLog_illicitReportId_createdAt_idx" ON "ModerationCommunicationLog"("illicitReportId", "createdAt");
CREATE INDEX IF NOT EXISTS "ModerationCommunicationLog_appealId_createdAt_idx" ON "ModerationCommunicationLog"("appealId", "createdAt");
CREATE INDEX IF NOT EXISTS "ModerationCommunicationLog_status_createdAt_idx" ON "ModerationCommunicationLog"("status", "createdAt");

DO $$ BEGIN
  ALTER TABLE "ModerationCommunicationLog"
    ADD CONSTRAINT "ModerationCommunicationLog_decisionId_fkey"
    FOREIGN KEY ("decisionId") REFERENCES "ModerationDecision"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ModerationCommunicationLog"
    ADD CONSTRAINT "ModerationCommunicationLog_illicitReportId_fkey"
    FOREIGN KEY ("illicitReportId") REFERENCES "EventIllicitContentReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ModerationCommunicationLog"
    ADD CONSTRAINT "ModerationCommunicationLog_appealId_fkey"
    FOREIGN KEY ("appealId") REFERENCES "ModerationAppeal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ModerationCommunicationLog"
    ADD CONSTRAINT "ModerationCommunicationLog_recipientUserId_fkey"
    FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
