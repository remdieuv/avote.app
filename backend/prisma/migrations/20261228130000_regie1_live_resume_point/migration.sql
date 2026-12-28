-- REGIE.1 — point de reprise du direct après retour sur une question passée.
-- Migration additive uniquement : colonne JSON facultative, NULL par défaut.
-- Aucune réécriture des événements, questions ou votes existants.

ALTER TABLE "Event" ADD COLUMN "liveResumePoint" JSONB;
