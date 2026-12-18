-- V1B Lot 1 — préférence de navigation Participant / Organisateur.
-- Additive et compatible : comptes existants → ORGANIZER (défaut colonne).
-- Les nouveaux comptes reçoivent PARTICIPANT à l’inscription (application).

DO $$ BEGIN
  CREATE TYPE "PreferredSpace" AS ENUM ('PARTICIPANT', 'ORGANIZER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "preferredSpace" "PreferredSpace" NOT NULL DEFAULT 'ORGANIZER';
