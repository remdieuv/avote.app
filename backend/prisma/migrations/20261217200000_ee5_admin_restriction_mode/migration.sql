-- EE.5 complément — mode de restriction admin CLOSED | OFF.
-- Additive ; défaut CLOSED pour restrictions déjà actives (comportement antérieur).
-- Aucune activation des échanges ; aucune purge.

CREATE TYPE "EventExchangesAdminRestrictionMode" AS ENUM ('CLOSED', 'OFF');

ALTER TABLE "Event"
ADD COLUMN IF NOT EXISTS "exchangesAdminRestrictionMode" "EventExchangesAdminRestrictionMode";

-- Restrictions déjà actives (non levées) : conserver l’effet CLOSED historique.
UPDATE "Event"
SET "exchangesAdminRestrictionMode" = 'CLOSED'
WHERE "exchangesAdminRestrictedAt" IS NOT NULL
  AND "exchangesAdminRestrictionLiftedAt" IS NULL
  AND "exchangesAdminRestrictionMode" IS NULL;
