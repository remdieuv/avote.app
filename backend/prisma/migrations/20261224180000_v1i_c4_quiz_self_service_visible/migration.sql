-- V1I.C.4 — visibilité catalogue Libre-service du Quiz avancé.
-- Migration additive uniquement : colonne booléenne avec défaut sûr.
-- Les quiz existants restent visibles, comme avant ce lot.
-- Aucune réécriture des tentatives, scores ou réponses.

ALTER TABLE "AdvancedQuiz" ADD COLUMN "selfServiceVisible" BOOLEAN NOT NULL DEFAULT true;
