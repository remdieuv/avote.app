-- JUR.2 — acceptation versionnée des CGU.
-- Migration additive : nouvelles tables uniquement.
-- Aucune suppression ni réécriture des comptes, événements ou votes existants.
-- Aucune acceptation rétroactive n’est insérée pour les comptes déjà créés.

CREATE TABLE IF NOT EXISTS "CguDocumentVersion" (
  "version" TEXT NOT NULL,
  "publishedAt" TIMESTAMP(3) NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CguDocumentVersion_pkey" PRIMARY KEY ("version")
);

CREATE TABLE IF NOT EXISTS "CguAcceptance" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CguAcceptance_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CguAcceptance_userId_acceptedAt_idx"
  ON "CguAcceptance"("userId", "acceptedAt");

CREATE INDEX IF NOT EXISTS "CguAcceptance_version_idx"
  ON "CguAcceptance"("version");

DO $$ BEGIN
  ALTER TABLE "CguAcceptance"
    ADD CONSTRAINT "CguAcceptance_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CguAcceptance"
    ADD CONSTRAINT "CguAcceptance_version_fkey"
    FOREIGN KEY ("version") REFERENCES "CguDocumentVersion"("version") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
