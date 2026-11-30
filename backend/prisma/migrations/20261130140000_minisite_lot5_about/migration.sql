-- Lot 5 : À propos (présentation organisateur + partenaires).
-- Expand-only ; aucune suppression de données.

ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "aboutOrganizerName" TEXT;
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "aboutBio" TEXT;
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "aboutWebsite" TEXT;
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "aboutEmail" TEXT;
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "aboutPhone" TEXT;
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "aboutSocialLinks" JSONB;

CREATE TABLE IF NOT EXISTS "EventAboutPartner" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "cloudinaryPublicId" TEXT,
    "linkUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventAboutPartner_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "EventAboutPartner_eventId_sortOrder_createdAt_idx"
  ON "EventAboutPartner"("eventId", "sortOrder", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'EventAboutPartner_eventId_fkey'
  ) THEN
    ALTER TABLE "EventAboutPartner"
      ADD CONSTRAINT "EventAboutPartner_eventId_fkey"
      FOREIGN KEY ("eventId") REFERENCES "Event"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
