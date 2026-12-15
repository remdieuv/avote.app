-- V1A Lot 3 — modèles d’événements réutilisables (additif).

CREATE TABLE "EventTemplate" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "organizerProfileId" TEXT,
    "name" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "settings" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventTemplate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EventTemplate_ownerUserId_createdAt_idx" ON "EventTemplate"("ownerUserId", "createdAt");
CREATE INDEX "EventTemplate_ownerUserId_organizerProfileId_idx" ON "EventTemplate"("ownerUserId", "organizerProfileId");
CREATE INDEX "EventTemplate_organizerProfileId_isDefault_idx" ON "EventTemplate"("organizerProfileId", "isDefault");

ALTER TABLE "EventTemplate" ADD CONSTRAINT "EventTemplate_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventTemplate" ADD CONSTRAINT "EventTemplate_organizerProfileId_fkey" FOREIGN KEY ("organizerProfileId") REFERENCES "OrganizerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
