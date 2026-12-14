-- V1A Lot 1 — champs personnels User (nullable, rétrocompatibles).
-- Additive : aucune suppression / UPDATE de lignes métier.
-- IF NOT EXISTS : no-op sûr si les colonnes existent déjà.

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "firstName" TEXT;

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "lastName" TEXT;

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "photoUrl" TEXT;

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "phone" TEXT;

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "countryCode" TEXT;

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "lastLoginAt" TIMESTAMP(3);
