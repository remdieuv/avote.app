-- Lot 4 : capacité Galerie par événement (défaut 10, augmentable).
-- Expand-only ; photos historiques conservées même si count > limit.

ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "galleryPhotoLimit" INTEGER NOT NULL DEFAULT 10;
