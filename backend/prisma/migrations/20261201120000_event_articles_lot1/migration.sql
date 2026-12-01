-- Lot 1 Articles : EventArticle + quota articleLimit (défaut 10).
-- Expand-only ; aucune donnée existante altérée.

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "EventArticleStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'HIDDEN');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable Event
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "articleLimit" INTEGER NOT NULL DEFAULT 10;

-- CreateTable
CREATE TABLE IF NOT EXISTS "EventArticle" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dek" TEXT,
    "bodyDoc" JSONB NOT NULL,
    "bodyText" TEXT NOT NULL DEFAULT '',
    "status" "EventArticleStatus" NOT NULL DEFAULT 'DRAFT',
    "coverUrl" TEXT,
    "coverCloudinaryPublicId" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventArticle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EventArticle_eventId_createdAt_idx" ON "EventArticle"("eventId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EventArticle_eventId_status_publishedAt_idx" ON "EventArticle"("eventId", "status", "publishedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EventArticle_eventId_status_createdAt_idx" ON "EventArticle"("eventId", "status", "createdAt");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "EventArticle" ADD CONSTRAINT "EventArticle_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventArticle" ADD CONSTRAINT "EventArticle_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
