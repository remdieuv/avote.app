-- EE.2 — flag Accueil « Derniers échanges » (défaut OFF).
-- Additive uniquement ; aucune suppression / UPDATE métier destructif.

ALTER TABLE "Event"
ADD COLUMN IF NOT EXISTS "miniSiteShowLatestExchanges" BOOLEAN NOT NULL DEFAULT false;
