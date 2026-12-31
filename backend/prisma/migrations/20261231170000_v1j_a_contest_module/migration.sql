-- V1J.A — Module Concours. Migration additive.
-- Les concours historiques restent des Poll CONTEST_ENTRY. Aucune réécriture.
-- Aucun ALTER de Poll, ContestDraw, LeadCapture ni PollType.

CREATE TYPE "ContestStatus" AS ENUM ('DRAFT', 'READY');
CREATE TYPE "ContestQuestionMode" AS ENUM ('NONE', 'WITH_QUESTIONS');
CREATE TYPE "ContestSelectionMode" AS ENUM ('FULL_DRAW', 'MIN_SCORE', 'RANKING');
CREATE TYPE "ContestParticipationMode" AS ENUM ('SINGLE', 'MULTIPLE');
CREATE TYPE "ContestIdentityMode" AS ENUM ('ANONYMOUS', 'NOMINATIVE');
CREATE TYPE "ContestScheduleMode" AS ENUM ('MANUAL', 'SCHEDULED');
CREATE TYPE "ContestRulesSource" AS ENUM ('GENERATED', 'CUSTOM');

CREATE TABLE "Contest" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "ContestStatus" NOT NULL DEFAULT 'DRAFT',
    "questionMode" "ContestQuestionMode" NOT NULL DEFAULT 'NONE',
    "selectionMode" "ContestSelectionMode" NOT NULL DEFAULT 'FULL_DRAW',
    "minScore" INTEGER,
    "freeParticipation" BOOLEAN NOT NULL DEFAULT true,
    "accountRequired" BOOLEAN NOT NULL DEFAULT false,
    "participationMode" "ContestParticipationMode" NOT NULL DEFAULT 'SINGLE',
    "maxParticipations" INTEGER NOT NULL DEFAULT 1,
    "identityMode" "ContestIdentityMode" NOT NULL DEFAULT 'NOMINATIVE',
    "collectContacts" BOOLEAN NOT NULL DEFAULT true,
    "scheduleMode" "ContestScheduleMode" NOT NULL DEFAULT 'MANUAL',
    "scheduledOpenAt" TIMESTAMP(3),
    "scheduledCloseAt" TIMESTAMP(3),
    "eligibilityText" TEXT,
    "eligibilityMinAge" INTEGER,
    "onePrizePerWinner" BOOLEAN NOT NULL DEFAULT true,
    "formDefinition" JSONB,
    "formTemplateKey" TEXT,
    "formSchemaVersion" INTEGER NOT NULL DEFAULT 1,
    "rulesSource" "ContestRulesSource" NOT NULL DEFAULT 'GENERATED',
    "rulesText" TEXT,
    "rulesValidatedAt" TIMESTAMP(3),
    "rulesValidatedHash" TEXT,
    "retentionDays" INTEGER NOT NULL DEFAULT 90,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ContestPrize" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "description" TEXT,
    "imageUrl" TEXT,
    "valueCents" INTEGER,
    "attributionOrder" INTEGER NOT NULL DEFAULT 0,
    "substituteCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContestPrize_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ContestQuestion" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "description" TEXT,
    "options" JSONB NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContestQuestion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Contest_eventId_createdAt_idx" ON "Contest"("eventId", "createdAt");
CREATE INDEX "Contest_eventId_status_idx" ON "Contest"("eventId", "status");
CREATE INDEX "ContestPrize_contestId_attributionOrder_idx" ON "ContestPrize"("contestId", "attributionOrder");
CREATE UNIQUE INDEX "ContestQuestion_contestId_position_key" ON "ContestQuestion"("contestId", "position");
CREATE INDEX "ContestQuestion_contestId_idx" ON "ContestQuestion"("contestId");

ALTER TABLE "Contest" ADD CONSTRAINT "Contest_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContestPrize" ADD CONSTRAINT "ContestPrize_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContestQuestion" ADD CONSTRAINT "ContestQuestion_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
