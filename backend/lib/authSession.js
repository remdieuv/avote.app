/**
 * Sessions compte + résolution JWT versionné (HTTP / chemins compte).
 * Ne touche pas aux jetons invité / QR / partage / régie.
 */

const { prisma } = require("./prisma");
const {
  verifyToken,
  readTokenFromRequest,
  LEGACY_ACCOUNT_JWT_MAX_AGE_SEC,
} = require("./auth");
const { parseUserAgent } = require("./userAgentParse");
const { pruneExpiredAuthSecrets } = require("./authRetention");

const LAST_ACTIVE_THROTTLE_MS = 5 * 60 * 1000;

/**
 * @param {string} userId
 * @param {import("express").Request | { headers?: { "user-agent"?: string } }} req
 * @param {number} [authTokenVersion]
 */
async function createAuthSession(userId, req, authTokenVersion = 0) {
  const ua = parseUserAgent(req?.headers?.["user-agent"]);
  const version = Math.max(0, Math.floor(Number(authTokenVersion) || 0));
  return prisma.authSession.create({
    data: {
      userId,
      authTokenVersion: version,
      userAgent: ua.userAgent,
      browser: ua.browser,
      os: ua.os,
      deviceLabel: ua.deviceLabel,
    },
    select: {
      id: true,
      userId: true,
      authTokenVersion: true,
      browser: true,
      os: true,
      deviceLabel: true,
      createdAt: true,
      lastActiveAt: true,
    },
  });
}

/**
 * Incrémente authTokenVersion et révoque les sessions (sauf keepSessionId).
 * @param {string} userId
 * @param {{ keepSessionId?: string | null }} [opts]
 * @returns {Promise<{ authTokenVersion: number }>}
 */
async function bumpAuthTokenVersionAndRevokeOthers(userId, opts = {}) {
  const keepSessionId =
    typeof opts.keepSessionId === "string" && opts.keepSessionId.trim()
      ? opts.keepSessionId.trim()
      : null;
  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: userId },
      data: { authTokenVersion: { increment: 1 } },
      select: { authTokenVersion: true },
    });
    await tx.authSession.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(keepSessionId ? { id: { not: keepSessionId } } : {}),
      },
      data: { revokedAt: now },
    });
    if (keepSessionId) {
      await tx.authSession.updateMany({
        where: { id: keepSessionId, userId },
        data: { authTokenVersion: user.authTokenVersion, revokedAt: null },
      });
    }
    return user;
  });
  return { authTokenVersion: result.authTokenVersion };
}

/**
 * @param {string} userId
 * @param {string} sessionId
 * @param {string | null} currentSessionId
 */
async function revokeAuthSession(userId, sessionId, currentSessionId) {
  const id = String(sessionId || "").trim();
  if (!id) return { ok: false, status: 400, error: "Session invalide." };
  if (currentSessionId && id === currentSessionId) {
    return {
      ok: false,
      status: 400,
      error: "Impossible de révoquer la session actuelle ici. Déconnectez-vous.",
    };
  }
  const row = await prisma.authSession.findFirst({
    where: { id, userId, revokedAt: null },
    select: { id: true },
  });
  if (!row) {
    return { ok: false, status: 404, error: "Session introuvable." };
  }
  await prisma.authSession.update({
    where: { id },
    data: { revokedAt: new Date() },
  });
  return { ok: true };
}

/**
 * @param {string} userId
 * @param {string | null} currentSessionId
 */
async function revokeOtherAuthSessions(userId, currentSessionId) {
  if (!currentSessionId) {
    // Legacy sans sid : on bump pour invalider tous les JWT legacy / sessions
    return bumpAuthTokenVersionAndRevokeOthers(userId, { keepSessionId: null });
  }
  const now = new Date();
  await prisma.authSession.updateMany({
    where: { userId, revokedAt: null, id: { not: currentSessionId } },
    data: { revokedAt: now },
  });
  return { ok: true };
}

/**
 * @param {string} userId
 * @param {string | null} currentSessionId
 */
async function listAuthSessions(userId, currentSessionId) {
  await pruneExpiredAuthSecrets().catch(() => {});
  const rows = await prisma.authSession.findMany({
    where: { userId, revokedAt: null },
    orderBy: { lastActiveAt: "desc" },
    select: {
      id: true,
      browser: true,
      os: true,
      deviceLabel: true,
      createdAt: true,
      lastActiveAt: true,
    },
  });
  return rows.map((r) => ({
    id: r.id,
    browser: r.browser || "Navigateur inconnu",
    os: r.os || "Système inconnu",
    deviceLabel: r.deviceLabel || "Appareil inconnu",
    createdAt: r.createdAt.toISOString(),
    lastActiveAt: r.lastActiveAt.toISOString(),
    current: Boolean(currentSessionId && r.id === currentSessionId),
  }));
}

/**
 * @param {string} sessionId
 */
async function touchAuthSession(sessionId) {
  if (!sessionId) return;
  const now = new Date();
  const row = await prisma.authSession.findUnique({
    where: { id: sessionId },
    select: { lastActiveAt: true, revokedAt: true },
  });
  if (!row || row.revokedAt) return;
  if (now.getTime() - row.lastActiveAt.getTime() < LAST_ACTIVE_THROTTLE_MS) {
    return;
  }
  await prisma.authSession.update({
    where: { id: sessionId },
    data: { lastActiveAt: now },
  });
}

/**
 * Résout un JWT de compte (version + session). Ne valide pas les jetons partage/QR.
 * @param {string | null | undefined} token
 * @returns {Promise<{
 *   ok: true;
 *   userId: string;
 *   email: string;
 *   sessionId: string | null;
 *   authTokenVersion: number;
 *   legacy: boolean;
 * } | { ok: false; reason: string }>}
 */
async function resolveAccountToken(token) {
  const payload = verifyToken(token);
  if (!payload) return { ok: false, reason: "invalid_token" };

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, authTokenVersion: true, accountSuspendedAt: true, accountDeletedAt: true },
  });
  if (!user) return { ok: false, reason: "user_missing" };
  if (user.accountDeletedAt) return { ok: false, reason: "account_deleted" };
  if (user.accountSuspendedAt) return { ok: false, reason: "account_suspended" };

  const currentVersion = Math.max(0, Number(user.authTokenVersion) || 0);

  if (payload.legacy) {
    // Legacy accepté uniquement tant que aucune révocation n’a bumpé la version,
    // et dans la fenêtre temporelle (iat).
    if (currentVersion !== 0) {
      return { ok: false, reason: "legacy_revoked" };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.iat == null ||
      nowSec - payload.iat > LEGACY_ACCOUNT_JWT_MAX_AGE_SEC
    ) {
      return { ok: false, reason: "legacy_expired" };
    }
    return {
      ok: true,
      userId: user.id,
      email: user.email,
      sessionId: null,
      authTokenVersion: currentVersion,
      legacy: true,
    };
  }

  if (payload.v !== currentVersion) {
    return { ok: false, reason: "version_mismatch" };
  }

  const session = await prisma.authSession.findFirst({
    where: {
      id: payload.sid,
      userId: user.id,
      revokedAt: null,
    },
    select: { id: true, authTokenVersion: true },
  });
  if (!session) return { ok: false, reason: "session_revoked" };
  if (session.authTokenVersion !== currentVersion) {
    return { ok: false, reason: "session_version_mismatch" };
  }

  touchAuthSession(session.id).catch(() => {});

  return {
    ok: true,
    userId: user.id,
    email: user.email,
    sessionId: session.id,
    authTokenVersion: currentVersion,
    legacy: false,
  };
}

/**
 * @param {import("express").Request} req
 */
async function resolveAccountAuthFromRequest(req) {
  const token = readTokenFromRequest(req);
  return resolveAccountToken(token);
}

module.exports = {
  LAST_ACTIVE_THROTTLE_MS,
  createAuthSession,
  bumpAuthTokenVersionAndRevokeOthers,
  revokeAuthSession,
  revokeOtherAuthSessions,
  listAuthSessions,
  touchAuthSession,
  resolveAccountToken,
  resolveAccountAuthFromRequest,
};
