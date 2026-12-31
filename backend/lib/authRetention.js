/**
 * Purge des sessions déjà révoquées et des jetons déjà expirés ou utilisés.
 * Aucune durée supplémentaire n’est inventée : une session non révoquée
 * n’est pas supprimée. Aligné sur la purge opportuniste des journaux de sécurité.
 */

const { prisma } = require("./prisma");

const PRUNE_THROTTLE_MS = 60 * 1000;
let lastPruneAt = 0;
let pruneInFlight = null;

/**
 * @param {{ force?: boolean }} [opts]
 * @returns {Promise<{ sessions: number, passwordResetTokens: number, emailActionTokens: number } | null>}
 */
async function pruneExpiredAuthSecrets(opts = {}) {
  const now = Date.now();
  if (!opts.force && now - lastPruneAt < PRUNE_THROTTLE_MS) {
    return null;
  }
  if (pruneInFlight) return pruneInFlight;

  pruneInFlight = (async () => {
    const at = new Date();
    const [sessions, passwordResetTokens, emailActionTokens] = await Promise.all([
      prisma.authSession.deleteMany({
        where: { revokedAt: { not: null } },
      }),
      prisma.passwordResetToken.deleteMany({
        where: {
          OR: [{ expiresAt: { lt: at } }, { usedAt: { not: null } }],
        },
      }),
      prisma.emailActionToken.deleteMany({
        where: {
          OR: [{ expiresAt: { lt: at } }, { usedAt: { not: null } }],
        },
      }),
    ]);
    lastPruneAt = Date.now();
    return {
      sessions: sessions.count,
      passwordResetTokens: passwordResetTokens.count,
      emailActionTokens: emailActionTokens.count,
    };
  })();

  try {
    return await pruneInFlight;
  } finally {
    pruneInFlight = null;
  }
}

function resetAuthRetentionThrottleForTests() {
  lastPruneAt = 0;
  pruneInFlight = null;
}

module.exports = {
  PRUNE_THROTTLE_MS,
  pruneExpiredAuthSecrets,
  resetAuthRetentionThrottleForTests,
};
