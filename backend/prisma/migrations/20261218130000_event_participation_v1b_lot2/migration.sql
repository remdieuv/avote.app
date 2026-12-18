-- V1B Lot 2 — historique de participation compte (sans votes individuels).
-- Additive : aucune modification de Vote / voterSessionId.

CREATE TABLE IF NOT EXISTS "EventParticipation" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "participatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EventParticipation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "EventParticipation_userId_eventId_key"
  ON "EventParticipation"("userId", "eventId");

CREATE INDEX IF NOT EXISTS "EventParticipation_userId_participatedAt_idx"
  ON "EventParticipation"("userId", "participatedAt");

CREATE INDEX IF NOT EXISTS "EventParticipation_eventId_idx"
  ON "EventParticipation"("eventId");

DO $$ BEGIN
  ALTER TABLE "EventParticipation"
    ADD CONSTRAINT "EventParticipation_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EventParticipation"
    ADD CONSTRAINT "EventParticipation_eventId_fkey"
    FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
