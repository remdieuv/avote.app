-- EE.0.5 — identité publique participant (pseudo).
-- Additive : aucune suppression / UPDATE de lignes métier.
-- IF NOT EXISTS : no-op sûr si les colonnes existent déjà.
-- Comptes existants restent NULL jusqu’à choix explicite (pas de backfill).

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "publicDisplayName" TEXT;

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "publicDisplayNameUpdatedAt" TIMESTAMP(3);
