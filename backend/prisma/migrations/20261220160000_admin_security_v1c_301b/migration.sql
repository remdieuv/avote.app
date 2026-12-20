-- V1C.3.01B — double authentification administrative.
-- Migration additive : aucune donnée existante n’est supprimée ni transformée.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adminTotpSecretEnc" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adminTotpPendingEnc" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adminTotpEnabledAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adminTotpLastStep" INTEGER;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adminMfaFailedCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adminMfaLockedUntil" TIMESTAMP(3);

ALTER TABLE "AuthSession" ADD COLUMN IF NOT EXISTS "adminMfaVerifiedAt" TIMESTAMP(3);
ALTER TABLE "AuthSession" ADD COLUMN IF NOT EXISTS "adminReauthAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "AdminMfaRecoveryCode" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdminMfaRecoveryCode_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AdminMfaRecoveryCode_userId_usedAt_idx"
  ON "AdminMfaRecoveryCode"("userId", "usedAt");

DO $$ BEGIN
  ALTER TABLE "AdminMfaRecoveryCode"
    ADD CONSTRAINT "AdminMfaRecoveryCode_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
