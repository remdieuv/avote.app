-- Lot 2 — OrganizerProfile : catégories orga, contacts publics, geo, réseaux, alias slug, unicité PERSONAL.

-- CreateEnum
CREATE TYPE "OrganizerOrganizationCategory" AS ENUM (
  'COMPANY',
  'ASSOCIATION',
  'LOCAL_AUTHORITY',
  'PUBLIC_INSTITUTION',
  'POLITICAL_ORGANIZATION',
  'MEDIA',
  'CONTENT_CREATOR',
  'OTHER'
);

-- AlterTable OrganizerProfile (additive)
ALTER TABLE "OrganizerProfile"
  ADD COLUMN IF NOT EXISTS "organizationCategory" "OrganizerOrganizationCategory",
  ADD COLUMN IF NOT EXISTS "publicEmail" TEXT,
  ADD COLUMN IF NOT EXISTS "publicPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "city" TEXT,
  ADD COLUMN IF NOT EXISTS "countryCode" TEXT,
  ADD COLUMN IF NOT EXISTS "socialLinks" JSONB;

-- CreateTable slug aliases
CREATE TABLE IF NOT EXISTS "OrganizerProfileSlugAlias" (
  "id" TEXT NOT NULL,
  "profileId" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrganizerProfileSlugAlias_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "OrganizerProfileSlugAlias_slug_key"
  ON "OrganizerProfileSlugAlias"("slug");

CREATE INDEX IF NOT EXISTS "OrganizerProfileSlugAlias_profileId_idx"
  ON "OrganizerProfileSlugAlias"("profileId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'OrganizerProfileSlugAlias_profileId_fkey'
  ) THEN
    ALTER TABLE "OrganizerProfileSlugAlias"
      ADD CONSTRAINT "OrganizerProfileSlugAlias_profileId_fkey"
      FOREIGN KEY ("profileId") REFERENCES "OrganizerProfile"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "OrganizerProfile_organizationCategory_idx"
  ON "OrganizerProfile"("organizationCategory");

-- Unicité concurrente : au plus un profil PERSONAL par compte.
-- Si des doublons historiques existent, on refuse clairement (rollback migration)
-- plutôt qu’un échec opaque de CREATE UNIQUE INDEX.
DO $$
DECLARE
  dup_owners int;
BEGIN
  SELECT COUNT(*)::int INTO dup_owners
  FROM (
    SELECT "ownerUserId"
    FROM "OrganizerProfile"
    WHERE "type" = 'PERSONAL'
    GROUP BY "ownerUserId"
    HAVING COUNT(*) > 1
  ) d;

  IF dup_owners > 0 THEN
    RAISE EXCEPTION
      'Lot 2 OrganizerProfile: % compte(s) ont plusieurs profils PERSONAL — résoudre les doublons avant l’index unique partiel OrganizerProfile_ownerUserId_personal_unique',
      dup_owners;
  END IF;

  CREATE UNIQUE INDEX IF NOT EXISTS "OrganizerProfile_ownerUserId_personal_unique"
    ON "OrganizerProfile"("ownerUserId")
    WHERE "type" = 'PERSONAL';
END $$;
