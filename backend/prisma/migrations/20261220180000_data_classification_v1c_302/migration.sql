-- V1C.3.02 — classification administrative des utilisateurs et des événements.
-- Migration additive : aucune donnée existante n’est supprimée ni transformée.
-- Les lignes déjà présentes deviennent UNCLASSIFIED.
-- Le défaut de colonne passe ensuite à REAL pour les nouvelles créations,
-- y compris celles faites par un backend encore en cours de déploiement.

DO $$ BEGIN
  CREATE TYPE "DataClassification" AS ENUM ('REAL', 'INTERNAL_TEST', 'DEMO', 'UNCLASSIFIED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "dataClassification" "DataClassification" NOT NULL DEFAULT 'UNCLASSIFIED';
ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "dataClassification" "DataClassification" NOT NULL DEFAULT 'UNCLASSIFIED';

ALTER TABLE "User" ALTER COLUMN "dataClassification" SET DEFAULT 'REAL';
ALTER TABLE "Event" ALTER COLUMN "dataClassification" SET DEFAULT 'REAL';

CREATE INDEX IF NOT EXISTS "User_dataClassification_idx" ON "User"("dataClassification");
CREATE INDEX IF NOT EXISTS "Event_dataClassification_idx" ON "Event"("dataClassification");
