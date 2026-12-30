-- JUR.4.2 — conservation des publicId Cloudinary après échec de suppression.
-- Migration additive uniquement. Aucune suppression de données métier.
-- Aucun secret Cloudinary. Pas de DROP TABLE / DROP COLUMN.

CREATE TABLE IF NOT EXISTS "PendingCloudinaryDeletion" (
  "id" TEXT NOT NULL,
  "publicId" TEXT NOT NULL,
  "resourceType" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "lastError" TEXT,
  "attemptCount" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PendingCloudinaryDeletion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PendingCloudinaryDeletion_publicId_resourceType_key"
  ON "PendingCloudinaryDeletion"("publicId", "resourceType");

CREATE INDEX IF NOT EXISTS "PendingCloudinaryDeletion_userId_idx"
  ON "PendingCloudinaryDeletion"("userId");

CREATE INDEX IF NOT EXISTS "PendingCloudinaryDeletion_createdAt_idx"
  ON "PendingCloudinaryDeletion"("createdAt");
