-- V1C.3.03 — suspension de compte et restriction de visibilité organisateur.
-- Migration additive. Aucun compte ni profil historique n’est suspendu ou restreint.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "accountSuspendedAt" TIMESTAMP(3);
ALTER TABLE "OrganizerProfile" ADD COLUMN IF NOT EXISTS "publicVisibilityRestrictedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "User_accountSuspendedAt_idx" ON "User"("accountSuspendedAt");
CREATE INDEX IF NOT EXISTS "OrganizerProfile_publicVisibilityRestrictedAt_idx" ON "OrganizerProfile"("publicVisibilityRestrictedAt");
