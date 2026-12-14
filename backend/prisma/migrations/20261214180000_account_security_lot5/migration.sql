-- V1A Lot 5 — sécurité compte (sessions, e-mail, journal, version JWT).
-- Additive : aucune suppression de colonnes / données métier.
-- IF NOT EXISTS : no-op sûr si déjà appliqué partiellement.

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3);

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "pendingEmail" TEXT;

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "authTokenVersion" INTEGER NOT NULL DEFAULT 0;

DO $$ BEGIN
  CREATE TYPE "EmailActionScope" AS ENUM ('VERIFY_EMAIL', 'CONFIRM_EMAIL_CHANGE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "AuthSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "authTokenVersion" INTEGER NOT NULL DEFAULT 0,
  "userAgent" TEXT,
  "browser" TEXT,
  "os" TEXT,
  "deviceLabel" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastActiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "EmailActionToken" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "scope" "EmailActionScope" NOT NULL,
  "targetEmail" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmailActionToken_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SecurityActivity" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "metaJson" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SecurityActivity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "EmailActionToken_tokenHash_key" ON "EmailActionToken"("tokenHash");

CREATE INDEX IF NOT EXISTS "AuthSession_userId_revokedAt_idx" ON "AuthSession"("userId", "revokedAt");
CREATE INDEX IF NOT EXISTS "AuthSession_userId_lastActiveAt_idx" ON "AuthSession"("userId", "lastActiveAt");
CREATE INDEX IF NOT EXISTS "EmailActionToken_userId_scope_createdAt_idx" ON "EmailActionToken"("userId", "scope", "createdAt");
CREATE INDEX IF NOT EXISTS "EmailActionToken_expiresAt_idx" ON "EmailActionToken"("expiresAt");
CREATE INDEX IF NOT EXISTS "SecurityActivity_userId_createdAt_idx" ON "SecurityActivity"("userId", "createdAt");

DO $$ BEGIN
  ALTER TABLE "AuthSession"
    ADD CONSTRAINT "AuthSession_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "EmailActionToken"
    ADD CONSTRAINT "EmailActionToken_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SecurityActivity"
    ADD CONSTRAINT "SecurityActivity_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
