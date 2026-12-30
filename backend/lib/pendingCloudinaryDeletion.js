/**
 * JUR.4.2 — conservation des publicId Cloudinary dont la suppression a échoué.
 * Accès administration uniquement. Aucun secret Cloudinary n’est stocké.
 */

const { recordAdminJournal } = require("./adminJournal");
const {
  destroyCloudinaryByPublicIdDetailed,
  sanitizeCloudinaryError,
} = require("./cloudinary");

const ACTION = "CLOUDINARY_MEDIA_DELETE";
const RETRY_ACTION = "CLOUDINARY_MEDIA_DELETE_RETRY";
const ALLOWED_TYPES = new Set(["upload", "authenticated", "private"]);
const PAGE_SIZE_DEFAULT = 25;
const PAGE_SIZE_MAX = 50;

/**
 * @param {unknown} value
 * @returns {"upload"|"authenticated"|"private"|null}
 */
function normalizeResourceType(value) {
  const type = String(value || "").trim();
  return ALLOWED_TYPES.has(type) ? type : null;
}

/**
 * Déduit le type Cloudinary depuis l’URL stockée, sans exposer de secret.
 * @param {unknown} url
 * @returns {"upload"|"authenticated"|null}
 */
function inferCloudinaryResourceType(url) {
  if (typeof url !== "string") return null;
  const value = url.trim();
  if (!value) return null;
  if (value.startsWith("protected://")) return "authenticated";
  if (value.includes("/authenticated/")) return "authenticated";
  if (value.includes("/image/upload/") || value.includes("/upload/")) return "upload";
  return null;
}

/**
 * @param {Array<{ publicId?: string | null, resourceType?: string | null, url?: string | null }>} items
 */
function uniqueCloudinaryAssets(items) {
  const seen = new Set();
  const assets = [];
  for (const item of items || []) {
    const publicId = typeof item?.publicId === "string" ? item.publicId.trim() : "";
    if (!publicId) continue;
    const resourceType =
      normalizeResourceType(item.resourceType) || inferCloudinaryResourceType(item.url);
    const key = `${publicId}::${resourceType || "*"}`;
    if (seen.has(key)) continue;
    seen.add(key);
    assets.push({ publicId, resourceType });
  }
  return assets;
}

function mapPendingRow(row) {
  return {
    id: row.id,
    publicId: row.publicId,
    resourceType: row.resourceType,
    userId: row.userId,
    lastError: row.lastError,
    attemptCount: row.attemptCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * @param {{ pendingCloudinaryDeletion: { upsert: Function } }} db
 * @param {{
 *   publicId: string;
 *   resourceType: string;
 *   userId: string;
 *   lastError?: string | null;
 * }} input
 */
async function recordPendingCloudinaryDeletion(db, input) {
  const publicId = String(input.publicId || "").trim();
  const resourceType = normalizeResourceType(input.resourceType);
  const userId = String(input.userId || "").trim();
  if (!publicId || !resourceType || !userId) {
    const err = new Error("Référence média résiduelle incomplète.");
    err.status = 400;
    err.code = "PENDING_CLOUDINARY_INVALID";
    throw err;
  }
  const lastError = sanitizeCloudinaryError(input.lastError);
  return db.pendingCloudinaryDeletion.upsert({
    where: { publicId_resourceType: { publicId, resourceType } },
    create: {
      publicId,
      resourceType,
      userId,
      lastError,
      attemptCount: 1,
    },
    update: {
      userId,
      lastError,
      attemptCount: { increment: 1 },
    },
  });
}

async function journalCloudinaryDeletion(db, input) {
  try {
    await recordAdminJournal(db, {
      actorUserId: input.actorUserId,
      action: input.action,
      targetType: "USER",
      targetId: input.userId,
      previousValue: input.resourceType,
      newValue: input.result === "SUCCESS" ? "DELETED" : "PENDING",
      reason: input.reason,
      result: input.result,
      technicalRef: input.publicId,
    });
  } catch (e) {
    console.error("cloudinary-media journal", e?.code || e?.message || e);
  }
}

/**
 * Tente la suppression Cloudinary. En cas d’échec, conserve publicId + type.
 * `ok` et `not found` ne conservent rien.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   publicId: string;
 *   resourceType?: string | null;
 *   userId: string;
 *   actorUserId: string;
 *   reason?: string;
 *   destroyFn?: typeof destroyCloudinaryByPublicIdDetailed;
 * }} input
 */
async function destroyTrackedCloudinaryAsset(prisma, input) {
  const publicId = String(input.publicId || "").trim();
  if (!publicId) return { cleared: true, pending: [] };

  const destroyFn = input.destroyFn || destroyCloudinaryByPublicIdDetailed;
  const knownType = normalizeResourceType(input.resourceType);
  const types = knownType ? [knownType] : ["authenticated", "upload"];
  const pending = [];

  for (const resourceType of types) {
    const result = await destroyFn(publicId, { type: resourceType });
    if (result?.ok || result?.absent) continue;

    const lastError = sanitizeCloudinaryError(result?.error);
    let row = null;
    try {
      row = await recordPendingCloudinaryDeletion(prisma, {
        publicId,
        resourceType,
        userId: input.userId,
        lastError,
      });
    } catch (e) {
      console.error("pending cloudinary deletion", e?.code || e?.message || e);
    }
    await journalCloudinaryDeletion(prisma, {
      actorUserId: input.actorUserId,
      action: ACTION,
      userId: input.userId,
      publicId,
      resourceType,
      reason: lastError,
      result: "FAILURE",
    });
    pending.push(row ? mapPendingRow(row) : { publicId, resourceType, userId: input.userId, lastError });
  }

  return { cleared: pending.length === 0, pending };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {Record<string, unknown>} [query]
 */
async function listPendingCloudinaryDeletions(prisma, query = {}) {
  const src = query && typeof query === "object" ? query : {};
  const pageRaw = Number(src.page);
  const sizeRaw = Number(src.pageSize);
  const page = Number.isFinite(pageRaw) ? Math.max(1, Math.floor(pageRaw)) : 1;
  const pageSize = Number.isFinite(sizeRaw)
    ? Math.min(PAGE_SIZE_MAX, Math.max(1, Math.floor(sizeRaw)))
    : PAGE_SIZE_DEFAULT;
  const userId = typeof src.userId === "string" ? src.userId.trim() : "";
  const where = userId ? { userId } : {};
  const skip = (page - 1) * pageSize;
  const [total, rows] = await Promise.all([
    prisma.pendingCloudinaryDeletion.count({ where }),
    prisma.pendingCloudinaryDeletion.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
  ]);
  return {
    page,
    pageSize,
    total,
    deletions: rows.map(mapPendingRow),
  };
}

/**
 * Relance manuelle. La ligne n’est retirée qu’après confirmation ok / not found.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   id: string;
 *   actorUserId: string;
 *   reason: string;
 *   destroyFn?: typeof destroyCloudinaryByPublicIdDetailed;
 * }} input
 */
async function retryPendingCloudinaryDeletion(prisma, input) {
  const id = String(input.id || "").trim();
  const row = id
    ? await prisma.pendingCloudinaryDeletion.findUnique({ where: { id } })
    : null;
  if (!row) {
    const err = new Error("Suppression média introuvable.");
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }

  const destroyFn = input.destroyFn || destroyCloudinaryByPublicIdDetailed;
  const result = await destroyFn(row.publicId, { type: row.resourceType });
  if (result?.ok || result?.absent) {
    await prisma.pendingCloudinaryDeletion.delete({ where: { id: row.id } });
    await journalCloudinaryDeletion(prisma, {
      actorUserId: input.actorUserId,
      action: RETRY_ACTION,
      userId: row.userId,
      publicId: row.publicId,
      resourceType: row.resourceType,
      reason: input.reason,
      result: "SUCCESS",
    });
    return { ok: true, deleted: true, id: row.id, publicId: row.publicId };
  }

  const lastError = sanitizeCloudinaryError(result?.error);
  const updated = await prisma.pendingCloudinaryDeletion.update({
    where: { id: row.id },
    data: {
      lastError,
      attemptCount: { increment: 1 },
    },
  });
  await journalCloudinaryDeletion(prisma, {
    actorUserId: input.actorUserId,
    action: RETRY_ACTION,
    userId: row.userId,
    publicId: row.publicId,
    resourceType: row.resourceType,
    reason: lastError,
    result: "FAILURE",
  });
  return {
    ok: false,
    deleted: false,
    error: lastError,
    deletion: mapPendingRow(updated),
  };
}

module.exports = {
  ACTION,
  RETRY_ACTION,
  normalizeResourceType,
  inferCloudinaryResourceType,
  uniqueCloudinaryAssets,
  recordPendingCloudinaryDeletion,
  destroyTrackedCloudinaryAsset,
  listPendingCloudinaryDeletions,
  retryPendingCloudinaryDeletion,
};
