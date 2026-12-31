-- JUR.5 — masquage admin des photos d’événement, sans suppression.
ALTER TABLE "EventLandingPhoto" ADD COLUMN IF NOT EXISTS "hidden" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "EventLandingPhoto_eventId_hidden_createdAt_idx"
  ON "EventLandingPhoto"("eventId", "hidden", "createdAt");
