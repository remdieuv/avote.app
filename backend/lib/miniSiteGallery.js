/**
 * Lot 4 — Galerie mini-site.
 * Réutilise EventLandingShowcasePhoto (showInGallery=true) — pas de stockage parallèle.
 */

/** Capacité incluse par défaut (augmentable via Event.galleryPhotoLimit). */
const DEFAULT_GALLERY_PHOTO_LIMIT = 10;

/**
 * @param {{ galleryPhotoLimit?: unknown } | null | undefined} event
 * @returns {number}
 */
function resolveGalleryPhotoLimit(event) {
  const n = Number(event?.galleryPhotoLimit);
  if (Number.isFinite(n) && n >= 1) {
    return Math.min(Math.floor(n), 500);
  }
  return DEFAULT_GALLERY_PHOTO_LIMIT;
}

/**
 * @param {{
 *   eventLandingShowcasePhoto: { findMany: Function; count: Function };
 * }} db
 * @param {object} event
 * @param {{
 *   slug: string;
 *   resolveMediaUrl?: (url: string | null | undefined, publicId?: string | null, opts?: { width?: number }) => string | null;
 *   limitPreview?: number;
 * }} ctx
 */
async function buildMinisiteGallery(db, event, ctx) {
  const limit = resolveGalleryPhotoLimit(event);
  const rows = await db.eventLandingShowcasePhoto.findMany({
    where: { eventId: event.id, showInGallery: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      url: true,
      cloudinaryPublicId: true,
      caption: true,
      sortOrder: true,
      createdAt: true,
    },
  });

  const photos = rows.map((p) => {
    const resolve = ctx.resolveMediaUrl;
    const url =
      typeof resolve === "function"
        ? resolve(p.url, p.cloudinaryPublicId, {})
        : p.url;
    const thumbUrl =
      typeof resolve === "function"
        ? resolve(p.url, p.cloudinaryPublicId, { width: 640 }) || url
        : url;
    return {
      id: String(p.id),
      url,
      thumbUrl,
      caption:
        typeof p.caption === "string" && p.caption.trim()
          ? p.caption.trim()
          : null,
      sortOrder:
        typeof p.sortOrder === "number" && Number.isFinite(p.sortOrder)
          ? p.sortOrder
          : 0,
      createdAt:
        p.createdAt instanceof Date
          ? p.createdAt.toISOString()
          : p.createdAt
            ? new Date(p.createdAt).toISOString()
            : null,
    };
  });

  const previewLimit =
    typeof ctx.limitPreview === "number" && ctx.limitPreview > 0
      ? ctx.limitPreview
      : null;

  return {
    enabled: true,
    slug: ctx.slug,
    limit,
    used: photos.length,
    remaining: Math.max(0, limit - photos.length),
    grandfatheredOverLimit: photos.length > limit,
    photos: previewLimit ? photos.slice(0, previewLimit) : photos,
    totalCount: photos.length,
  };
}

module.exports = {
  DEFAULT_GALLERY_PHOTO_LIMIT,
  resolveGalleryPhotoLimit,
  buildMinisiteGallery,
};
