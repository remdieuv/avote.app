-- Lot 3 admin mini-site : ordre persistant des photos Galerie.
ALTER TABLE "EventLandingShowcasePhoto" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "EventLandingShowcasePhoto_eventId_sortOrder_idx"
  ON "EventLandingShowcasePhoto"("eventId", "sortOrder");

-- Initialise l’ordre existant (galerie + message-only) par createdAt croissant.
WITH ordered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY "eventId"
      ORDER BY "createdAt" ASC, id ASC
    ) - 1 AS rn
  FROM "EventLandingShowcasePhoto"
)
UPDATE "EventLandingShowcasePhoto" AS p
SET "sortOrder" = ordered.rn
FROM ordered
WHERE p.id = ordered.id;
