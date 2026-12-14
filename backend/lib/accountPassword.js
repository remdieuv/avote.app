/**
 * Changement de mot de passe compte — révocation sessions + mail post-commit.
 */

const { prisma } = require("./prisma");
const { hashPassword, verifyPassword, signToken } = require("./auth");
const {
  bumpAuthTokenVersionAndRevokeOthers,
  createAuthSession,
} = require("./authSession");
const {
  ACTIVITY_TYPES,
  recordSecurityActivity,
} = require("./securityActivity");
const { buildPasswordChangedEmail, sendMail } = require("./mail");

/**
 * @param {{
 *   userId: string;
 *   currentPassword: string;
 *   newPassword: string;
 *   keepSessionId: string | null;
 *   req: import("express").Request;
 * }} input
 */
async function changeAccountPassword(input) {
  const currentPassword = String(input.currentPassword || "");
  const newPassword = String(input.newPassword || "");
  if (!currentPassword) {
    return { ok: false, status: 400, error: "Mot de passe actuel requis." };
  }
  if (!newPassword) {
    return { ok: false, status: 400, error: "Nouveau mot de passe requis." };
  }
  if (newPassword.length < 8) {
    return {
      ok: false,
      status: 400,
      error: "Mot de passe : au moins 8 caractères.",
    };
  }
  if (newPassword === currentPassword) {
    return {
      ok: false,
      status: 400,
      error: "Le nouveau mot de passe doit être différent de l’actuel.",
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      authTokenVersion: true,
    },
  });
  if (!user) {
    return { ok: false, status: 401, error: "Compte introuvable." };
  }
  if (!user.passwordHash) {
    return {
      ok: false,
      status: 400,
      error:
        "Ce compte utilise une connexion externe. La modification du mot de passe n’est pas disponible.",
    };
  }
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    return { ok: false, status: 400, error: "Mot de passe actuel incorrect." };
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
    select: { id: true },
  });

  const { authTokenVersion } = await bumpAuthTokenVersionAndRevokeOthers(
    user.id,
    { keepSessionId: input.keepSessionId },
  );

  let sessionId = input.keepSessionId;
  if (!sessionId) {
    const session = await createAuthSession(user.id, input.req, authTokenVersion);
    sessionId = session.id;
  }

  const token = signToken(user.id, user.email, {
    sessionId,
    authTokenVersion,
  });

  await recordSecurityActivity(user.id, ACTIVITY_TYPES.PASSWORD_CHANGED, null);

  const sent = await sendMail(buildPasswordChangedEmail({ email: user.email }));
  /** @type {Record<string, unknown>} */
  const out = {
    ok: true,
    success: true,
    message: "Mot de passe mis à jour. Les autres sessions ont été déconnectées.",
    token,
    mailOk: sent.ok,
  };
  if (!sent.ok) {
    out.mailWarning =
      "Mot de passe mis à jour, mais l’e-mail de notification n’a pas pu être envoyé.";
  }
  return out;
}

module.exports = { changeAccountPassword };
