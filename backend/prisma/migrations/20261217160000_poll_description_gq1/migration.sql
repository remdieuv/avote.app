-- GQ.1 — description facultative des questions (Poll.description).
-- Additive / rétrocompatible : nullable, aucun backfill, aucune suppression.

ALTER TABLE "Poll"
ADD COLUMN IF NOT EXISTS "description" TEXT;
