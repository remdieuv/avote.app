/**
 * Journal d’activité sécurité — rétention bornée, pas d’historique inventé.
 */

const { prisma } = require("./prisma");
const { pruneExpiredAuthSecrets } = require("./authRetention");

/** Rétention documentée (jours) — purge pratique à l’écriture / lecture. */
const SECURITY_ACTIVITY_RETENTION_DAYS = 90;

const ACTIVITY_TYPES = Object.freeze({
  LOGIN: "LOGIN",
  LOGOUT: "LOGOUT",
  EMAIL_VERIFY_SENT: "EMAIL_VERIFY_SENT",
  EMAIL_VERIFIED: "EMAIL_VERIFIED",
  EMAIL_CHANGE_REQUESTED: "EMAIL_CHANGE_REQUESTED",
  EMAIL_CHANGE_RESENT: "EMAIL_CHANGE_RESENT",
  EMAIL_CHANGE_CANCELLED: "EMAIL_CHANGE_CANCELLED",
  EMAIL_CHANGED: "EMAIL_CHANGED",
  PASSWORD_CHANGED: "PASSWORD_CHANGED",
  PASSWORD_RESET: "PASSWORD_RESET",
  SESSION_REVOKED: "SESSION_REVOKED",
  SESSIONS_REVOKED_OTHERS: "SESSIONS_REVOKED_OTHERS",
});

/**
 * @returns {Date}
 */
function retentionCutoff() {
  return new Date(
    Date.now() - SECURITY_ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );
}

/**
 * @param {string} userId
 */
async function pruneSecurityActivity(userId) {
  const cutoff = retentionCutoff();
  await prisma.securityActivity.deleteMany({
    where: {
      OR: [
        { userId, createdAt: { lt: cutoff } },
        // Nettoyage opportuniste global borné
        { createdAt: { lt: cutoff } },
      ],
    },
  });
  await pruneExpiredAuthSecrets().catch(() => {});
}

/**
 * @param {string} userId
 * @param {string} type
 * @param {Record<string, unknown> | null} [meta]
 */
async function recordSecurityActivity(userId, type, meta = null) {
  const safeType = String(type || "").trim();
  if (!userId || !safeType) return;
  let metaJson = null;
  if (meta && typeof meta === "object") {
    // Jamais de secrets
    const scrubbed = { ...meta };
    for (const k of Object.keys(scrubbed)) {
      if (/password|token|hash|secret|jwt/i.test(k)) delete scrubbed[k];
    }
    try {
      metaJson = JSON.stringify(scrubbed).slice(0, 2000);
    } catch {
      metaJson = null;
    }
  }
  try {
    await prisma.securityActivity.create({
      data: { userId, type: safeType, metaJson },
    });
    // Purge best-effort (ne doit pas faire échouer la mutation)
    pruneSecurityActivity(userId).catch(() => {});
  } catch (e) {
    console.error("[security-activity] record failed", e?.message || e);
  }
}

/**
 * @param {string} userId
 * @param {{ limit?: number }} [opts]
 */
async function listSecurityActivity(userId, opts = {}) {
  await pruneSecurityActivity(userId).catch(() => {});
  const limit = Math.min(100, Math.max(1, Number(opts.limit) || 40));
  const cutoff = retentionCutoff();
  const rows = await prisma.securityActivity.findMany({
    where: { userId, createdAt: { gte: cutoff } },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, type: true, metaJson: true, createdAt: true },
  });
  return rows.map((r) => {
    let meta = null;
    if (r.metaJson) {
      try {
        meta = JSON.parse(r.metaJson);
      } catch {
        meta = null;
      }
    }
    return {
      id: r.id,
      type: r.type,
      meta,
      createdAt: r.createdAt.toISOString(),
    };
  });
}

module.exports = {
  SECURITY_ACTIVITY_RETENTION_DAYS,
  ACTIVITY_TYPES,
  retentionCutoff,
  pruneSecurityActivity,
  recordSecurityActivity,
  listSecurityActivity,
};
