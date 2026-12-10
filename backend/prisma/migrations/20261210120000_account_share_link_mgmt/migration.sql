-- Gestion des liens de consultation : métadonnées + jeton chiffré récupérable par l’orga.
ALTER TABLE "AccountReportShareToken" ADD COLUMN IF NOT EXISTS "tokenEnc" TEXT;
ALTER TABLE "AccountReportShareToken" ADD COLUMN IF NOT EXISTS "preset" TEXT;
ALTER TABLE "AccountReportShareToken" ADD COLUMN IF NOT EXISTS "eventId" TEXT;
