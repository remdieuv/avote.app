-- EE.1 — socle technique des commentaires (moteur unique EVENT|ARTICLE|PHOTO).
-- Additive : OFF par défaut ; aucune suppression / UPDATE métier destructif.
-- IF NOT EXISTS : no-op sûr si objets déjà présents.
-- Aucun lien Vote / LeadCapture / voterSessionId / Stripe / packs.

-- Enums
DO $$ BEGIN
  CREATE TYPE "EventExchangesMode" AS ENUM ('OFF', 'OPEN', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "EventCommentContext" AS ENUM ('EVENT', 'ARTICLE', 'PHOTO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "EventCommentStatus" AS ENUM ('PENDING', 'PUBLISHED', 'REJECTED', 'HIDDEN', 'DELETED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "EventCommentAuthorKind" AS ENUM ('PARTICIPANT', 'ORGANIZER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "EventCommentDeletedBy" AS ENUM ('AUTHOR', 'ORG', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "EventCommentReportStatus" AS ENUM ('OPEN', 'REVIEWED', 'DISMISSED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- User : acceptation règles + suspension contributions
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "contributionRulesAcceptedVersion" TEXT;

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "contributionRulesAcceptedAt" TIMESTAMP(3);

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "contributionsSuspendedAt" TIMESTAMP(3);

-- Event : flags échanges (défaut OFF)
ALTER TABLE "Event"
ADD COLUMN IF NOT EXISTS "exchangesGeneralMode" "EventExchangesMode" NOT NULL DEFAULT 'OFF';

ALTER TABLE "Event"
ADD COLUMN IF NOT EXISTS "exchangesJournalMode" "EventExchangesMode" NOT NULL DEFAULT 'OFF';

ALTER TABLE "Event"
ADD COLUMN IF NOT EXISTS "exchangesRequirePremoderation" BOOLEAN NOT NULL DEFAULT false;

-- Overrides individuels article / Moment
ALTER TABLE "EventArticle"
ADD COLUMN IF NOT EXISTS "commentsClosed" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "EventLandingPhoto"
ADD COLUMN IF NOT EXISTS "commentsClosed" BOOLEAN NOT NULL DEFAULT false;

-- EventComment
CREATE TABLE IF NOT EXISTS "EventComment" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "context" "EventCommentContext" NOT NULL,
    "articleId" TEXT,
    "photoId" TEXT,
    "authorUserId" TEXT NOT NULL,
    "authorKind" "EventCommentAuthorKind" NOT NULL DEFAULT 'PARTICIPANT',
    "organizerProfileId" TEXT,
    "parentId" TEXT,
    "body" TEXT NOT NULL DEFAULT '',
    "status" "EventCommentStatus" NOT NULL DEFAULT 'PUBLISHED',
    "pinnedAt" TIMESTAMP(3),
    "editedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "deletedBy" "EventCommentDeletedBy",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventComment_pkey" PRIMARY KEY ("id")
);

-- EventCommentReport
CREATE TABLE IF NOT EXISTS "EventCommentReport" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "reporterUserId" TEXT,
    "reason" TEXT NOT NULL,
    "status" "EventCommentReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "EventCommentReport_pkey" PRIMARY KEY ("id")
);

-- EventCommentBlock
CREATE TABLE IF NOT EXISTS "EventCommentBlock" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "liftedAt" TIMESTAMP(3),

    CONSTRAINT "EventCommentBlock_pkey" PRIMARY KEY ("id")
);

-- EventCommentModerationLog
CREATE TABLE IF NOT EXISTS "EventCommentModerationLog" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "commentId" TEXT,
    "actorUserId" TEXT,
    "action" TEXT NOT NULL,
    "fromStatus" "EventCommentStatus",
    "toStatus" "EventCommentStatus",
    "reason" TEXT,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventCommentModerationLog_pkey" PRIMARY KEY ("id")
);

-- FKs (idempotent via DO blocks)
DO $$ BEGIN
  ALTER TABLE "EventComment" ADD CONSTRAINT "EventComment_eventId_fkey"
    FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventComment" ADD CONSTRAINT "EventComment_articleId_fkey"
    FOREIGN KEY ("articleId") REFERENCES "EventArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventComment" ADD CONSTRAINT "EventComment_photoId_fkey"
    FOREIGN KEY ("photoId") REFERENCES "EventLandingPhoto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventComment" ADD CONSTRAINT "EventComment_authorUserId_fkey"
    FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventComment" ADD CONSTRAINT "EventComment_organizerProfileId_fkey"
    FOREIGN KEY ("organizerProfileId") REFERENCES "OrganizerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventComment" ADD CONSTRAINT "EventComment_parentId_fkey"
    FOREIGN KEY ("parentId") REFERENCES "EventComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventCommentReport" ADD CONSTRAINT "EventCommentReport_commentId_fkey"
    FOREIGN KEY ("commentId") REFERENCES "EventComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventCommentReport" ADD CONSTRAINT "EventCommentReport_reporterUserId_fkey"
    FOREIGN KEY ("reporterUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventCommentBlock" ADD CONSTRAINT "EventCommentBlock_eventId_fkey"
    FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventCommentBlock" ADD CONSTRAINT "EventCommentBlock_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventCommentBlock" ADD CONSTRAINT "EventCommentBlock_createdByUserId_fkey"
    FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventCommentModerationLog" ADD CONSTRAINT "EventCommentModerationLog_eventId_fkey"
    FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventCommentModerationLog" ADD CONSTRAINT "EventCommentModerationLog_commentId_fkey"
    FOREIGN KEY ("commentId") REFERENCES "EventComment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventCommentModerationLog" ADD CONSTRAINT "EventCommentModerationLog_actorUserId_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Unicité signalement auth + blocage événement
CREATE UNIQUE INDEX IF NOT EXISTS "EventCommentReport_commentId_reporterUserId_key"
  ON "EventCommentReport"("commentId", "reporterUserId");

CREATE UNIQUE INDEX IF NOT EXISTS "EventCommentBlock_eventId_userId_key"
  ON "EventCommentBlock"("eventId", "userId");

-- Unicité épinglage : un seul pin racine par discussion (event+context+cible)
CREATE UNIQUE INDEX IF NOT EXISTS "EventComment_pin_unique_per_thread"
  ON "EventComment" (
    "eventId",
    "context",
    (COALESCE("articleId", '')),
    (COALESCE("photoId", ''))
  )
  WHERE "pinnedAt" IS NOT NULL AND "parentId" IS NULL;

-- Index Event flags
CREATE INDEX IF NOT EXISTS "Event_exchangesGeneralMode_idx" ON "Event"("exchangesGeneralMode");
CREATE INDEX IF NOT EXISTS "Event_exchangesJournalMode_idx" ON "Event"("exchangesJournalMode");

-- Index EventComment
CREATE INDEX IF NOT EXISTS "EventComment_eventId_context_status_createdAt_idx"
  ON "EventComment"("eventId", "context", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "EventComment_eventId_context_articleId_status_createdAt_idx"
  ON "EventComment"("eventId", "context", "articleId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "EventComment_eventId_context_photoId_status_createdAt_idx"
  ON "EventComment"("eventId", "context", "photoId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "EventComment_eventId_parentId_createdAt_idx"
  ON "EventComment"("eventId", "parentId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventComment_parentId_createdAt_idx"
  ON "EventComment"("parentId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventComment_authorUserId_createdAt_idx"
  ON "EventComment"("authorUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventComment_eventId_pinnedAt_idx"
  ON "EventComment"("eventId", "pinnedAt");
CREATE INDEX IF NOT EXISTS "EventComment_organizerProfileId_idx"
  ON "EventComment"("organizerProfileId");
CREATE INDEX IF NOT EXISTS "EventComment_status_createdAt_idx"
  ON "EventComment"("status", "createdAt");

-- Index reports / blocks / logs
CREATE INDEX IF NOT EXISTS "EventCommentReport_commentId_createdAt_idx"
  ON "EventCommentReport"("commentId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventCommentReport_reporterUserId_createdAt_idx"
  ON "EventCommentReport"("reporterUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventCommentReport_status_createdAt_idx"
  ON "EventCommentReport"("status", "createdAt");

CREATE INDEX IF NOT EXISTS "EventCommentBlock_userId_createdAt_idx"
  ON "EventCommentBlock"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventCommentBlock_eventId_liftedAt_idx"
  ON "EventCommentBlock"("eventId", "liftedAt");

CREATE INDEX IF NOT EXISTS "EventCommentModerationLog_eventId_createdAt_idx"
  ON "EventCommentModerationLog"("eventId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventCommentModerationLog_commentId_createdAt_idx"
  ON "EventCommentModerationLog"("commentId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventCommentModerationLog_actorUserId_createdAt_idx"
  ON "EventCommentModerationLog"("actorUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "EventCommentModerationLog_action_createdAt_idx"
  ON "EventCommentModerationLog"("action", "createdAt");
