/**
 * Vérification / changement d’e-mail — jetons hashés, usage unique, scopes distincts.
 */

const crypto = require("crypto");
const { prisma } = require("./prisma");
const { clientOrigin } = require("./passwordReset");
const {
  buildEmailVerifyEmail,
  buildEmailChangeConfirmEmail,
  buildEmailChangedNotifyOldEmail,
  sendMail,
} = require("./mail");
const {
  bumpAuthTokenVersionAndRevokeOthers,
} = require("./authSession");
const {
  ACTIVITY_TYPES,
  recordSecurityActivity,
} = require("./securityActivity");

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const CHANGE_TTL_MS = 60 * 60 * 1000;
const VERIFY_COOLDOWN_MS = 60 * 1000;
/** EE.0.5 / EE.3 — plafond 5 demandes de vérification / heure / compte. */
const VERIFY_MAX_PER_HOUR = 5;
const VERIFY_HOUR_MS = 60 * 60 * 1000;
/** Même plafond pour renvoi / nouvelle demande de changement d’e-mail. */
const CHANGE_COOLDOWN_MS = 60 * 1000;
const VERIFY_TTL_MINUTES = 24 * 60;
const CHANGE_TTL_MINUTES = 60;

/**
 * @param {string} raw
 */
function hashEmailActionToken(raw) {
  return crypto.createHash("sha256").update(String(raw), "utf8").digest("hex");
}

function generateEmailActionToken() {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * @param {string} emailRaw
 */
function normalizeEmail(emailRaw) {
  return String(emailRaw || "")
    .trim()
    .toLowerCase();
}

function isValidEmail(email) {
  return Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
}

/**
 * @param {string} userId
 * @param {"VERIFY_EMAIL"|"CONFIRM_EMAIL_CHANGE"} scope
 */
async function invalidateOpenEmailTokens(userId, scope) {
  await prisma.emailActionToken.updateMany({
    where: { userId, scope, usedAt: null },
    data: { usedAt: new Date() },
  });
}

/**
 * Envoi / renvoi vérification e-mail (plafonné).
 * @param {string} userId
 */
async function requestEmailVerification(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      emailVerifiedAt: true,
      passwordHash: true,
      provider: true,
    },
  });
  if (!user) return { ok: false, status: 401, error: "Compte introuvable." };
  if (!user.passwordHash) {
    return {
      ok: false,
      status: 400,
      error: "Ce compte n’utilise pas d’identifiants e-mail / mot de passe.",
    };
  }
  if (user.emailVerifiedAt) {
    return { ok: false, status: 400, error: "Cette adresse e-mail est déjà vérifiée." };
  }

  const latest = await prisma.emailActionToken.findFirst({
    where: { userId, scope: "VERIFY_EMAIL" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (
    latest &&
    Date.now() - latest.createdAt.getTime() < VERIFY_COOLDOWN_MS
  ) {
    const waitSec = Math.ceil(
      (VERIFY_COOLDOWN_MS - (Date.now() - latest.createdAt.getTime())) / 1000,
    );
    return {
      ok: false,
      status: 429,
      error: `Veuillez patienter ${waitSec} s avant un nouvel envoi.`,
      code: "EMAIL_VERIFY_COOLDOWN",
    };
  }

  const hourStart = new Date(Date.now() - VERIFY_HOUR_MS);
  const sentLastHour = await prisma.emailActionToken.count({
    where: {
      userId,
      scope: "VERIFY_EMAIL",
      createdAt: { gte: hourStart },
    },
  });
  if (sentLastHour >= VERIFY_MAX_PER_HOUR) {
    return {
      ok: false,
      status: 429,
      error:
        "Trop de demandes de vérification pour cette heure. Réessayez plus tard.",
      code: "EMAIL_VERIFY_HOUR_LIMIT",
    };
  }

  const origin = clientOrigin();
  if (!origin) {
    return {
      ok: false,
      status: 503,
      error: "Configuration CLIENT_URL manquante — e-mail non envoyé.",
    };
  }

  const rawToken = generateEmailActionToken();
  const tokenHash = hashEmailActionToken(rawToken);
  const expiresAt = new Date(Date.now() + VERIFY_TTL_MS);

  await prisma.$transaction([
    prisma.emailActionToken.updateMany({
      where: { userId, scope: "VERIFY_EMAIL", usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.emailActionToken.create({
      data: {
        userId,
        tokenHash,
        scope: "VERIFY_EMAIL",
        targetEmail: user.email,
        expiresAt,
      },
    }),
  ]);

  const confirmUrl = `${origin}/confirm-email?token=${encodeURIComponent(rawToken)}`;
  const mailPayload = buildEmailVerifyEmail({
    email: user.email,
    confirmUrl,
    expiresMinutes: VERIFY_TTL_MINUTES,
  });
  const sent = await sendMail(mailPayload);
  await recordSecurityActivity(userId, ACTIVITY_TYPES.EMAIL_VERIFY_SENT, {
    email: user.email,
  });

  /** @type {Record<string, unknown>} */
  const out = {
    ok: true,
    message: "E-mail de vérification envoyé.",
    mailOk: sent.ok,
  };
  if (!sent.ok) {
    out.mailWarning =
      "La demande est enregistrée mais l’e-mail n’a pas pu être envoyé.";
  }
  if (
    process.env.NODE_ENV !== "production" &&
    String(process.env.MAIL_DEBUG_TOKEN || "").trim() === "1"
  ) {
    out.debugToken = rawToken;
  }
  return out;
}

/**
 * Demande de changement d’e-mail (reauth mdp + dispo).
 * @param {string} userId
 * @param {{ password: string; newEmail: string }} input
 */
async function requestEmailChange(userId, input) {
  const { verifyPassword } = require("./auth");
  const password = typeof input.password === "string" ? input.password : "";
  const newEmail = normalizeEmail(input.newEmail);

  if (!password) {
    return { ok: false, status: 400, error: "Mot de passe requis pour confirmer." };
  }
  if (!isValidEmail(newEmail)) {
    return { ok: false, status: 400, error: "Nouvelle adresse e-mail invalide." };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      pendingEmail: true,
    },
  });
  if (!user) return { ok: false, status: 401, error: "Compte introuvable." };
  if (!user.passwordHash) {
    return {
      ok: false,
      status: 400,
      error: "Ce compte n’utilise pas d’identifiants e-mail / mot de passe.",
    };
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    return { ok: false, status: 400, error: "Mot de passe incorrect." };
  }
  if (newEmail === user.email) {
    return {
      ok: false,
      status: 400,
      error: "La nouvelle adresse doit être différente de l’actuelle.",
    };
  }

  const taken = await prisma.user.findUnique({
    where: { email: newEmail },
    select: { id: true },
  });
  if (taken) {
    return {
      ok: false,
      status: 409,
      error: "Cette adresse e-mail est déjà utilisée.",
    };
  }

  const cooldown = await assertEmailChangeCooldown(userId);
  if (!cooldown.ok) return cooldown;

  return issueEmailChangeConfirmation(userId, newEmail, {
    activityType: ACTIVITY_TYPES.EMAIL_CHANGE_REQUESTED,
    message:
      "Un lien de confirmation a été envoyé à la nouvelle adresse. L’adresse actuelle reste active jusqu’à confirmation.",
  });
}

/**
 * @param {string} userId
 * @param {{ findFirst: Function }} [db]
 * @returns {Promise<{ ok: true } | { ok: false; status: number; error: string; code: string }>}
 */
async function assertEmailChangeCooldown(userId, db = prisma) {
  const latest = await db.emailActionToken.findFirst({
    where: { userId, scope: "CONFIRM_EMAIL_CHANGE" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (
    latest &&
    Date.now() - latest.createdAt.getTime() < CHANGE_COOLDOWN_MS
  ) {
    const waitSec = Math.ceil(
      (CHANGE_COOLDOWN_MS - (Date.now() - latest.createdAt.getTime())) / 1000,
    );
    return {
      ok: false,
      status: 429,
      error: `Veuillez patienter ${waitSec} s avant un nouvel envoi.`,
      code: "EMAIL_CHANGE_COOLDOWN",
    };
  }
  return { ok: true };
}

/**
 * Verrouille la ligne User (Postgres FOR UPDATE) pour sérialiser
 * demande / renvoi / annulation du changement d’e-mail.
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {string} userId
 */
async function lockUserRowForEmailChange(tx, userId) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}

/**
 * EE.0.5.1 — snapshot à persister dans SecurityActivity lors du 1er passage
 * en pending (pas sur renvoi : emailVerifiedAt est déjà null).
 * @param {boolean} hadPending
 * @param {Date | string | null | undefined} emailVerifiedAt
 * @returns {{ priorEmailVerifiedAt: string | null } | Record<string, never>}
 */
function buildPriorEmailVerifiedAtMeta(hadPending, emailVerifiedAt) {
  if (hadPending) return {};
  if (emailVerifiedAt instanceof Date && !Number.isNaN(emailVerifiedAt.getTime())) {
    return { priorEmailVerifiedAt: emailVerifiedAt.toISOString() };
  }
  if (typeof emailVerifiedAt === "string" && emailVerifiedAt.trim()) {
    const d = new Date(emailVerifiedAt);
    if (!Number.isNaN(d.getTime())) {
      return { priorEmailVerifiedAt: d.toISOString() };
    }
  }
  // Compte non vérifié avant la demande — restaurer null à l’annulation.
  return { priorEmailVerifiedAt: null };
}

/**
 * Lit le snapshot priorEmailVerifiedAt depuis metaJson d’activité.
 * @param {string | null | undefined} metaJson
 * @returns {{ found: boolean; value: Date | null }}
 */
function parsePriorEmailVerifiedAtFromMeta(metaJson) {
  if (typeof metaJson !== "string" || !metaJson.trim()) {
    return { found: false, value: null };
  }
  try {
    const meta = JSON.parse(metaJson);
    if (!meta || typeof meta !== "object") {
      return { found: false, value: null };
    }
    if (!Object.prototype.hasOwnProperty.call(meta, "priorEmailVerifiedAt")) {
      return { found: false, value: null };
    }
    const raw = /** @type {{ priorEmailVerifiedAt: unknown }} */ (meta)
      .priorEmailVerifiedAt;
    if (raw === null) return { found: true, value: null };
    if (typeof raw === "string" && raw.trim()) {
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime())) return { found: true, value: d };
    }
    // Snapshot illisible → ne pas inventer une vérification.
    return { found: true, value: null };
  } catch {
    return { found: false, value: null };
  }
}

/**
 * Choisit emailVerifiedAt à restaurer à l’annulation.
 * Sans snapshot trouvé : laisse null (ne jamais accorder une vérif indue).
 * @param {Array<{ metaJson?: string | null }>} activitiesNewestFirst
 * @returns {Date | null}
 */
function resolveEmailVerifiedAtForCancel(activitiesNewestFirst) {
  const list = Array.isArray(activitiesNewestFirst) ? activitiesNewestFirst : [];
  for (const row of list) {
    const parsed = parsePriorEmailVerifiedAtFromMeta(row?.metaJson);
    if (parsed.found) return parsed.value;
  }
  return null;
}

/**
 * Crée un jeton CONFIRM_EMAIL_CHANGE sous verrou User : invalide tous les
 * jetons ouverts du scope puis n’en laisse qu’un seul actif (anti-concurrence).
 * @param {string} userId
 * @param {string} newEmail
 * @param {{ activityType: string; message: string; requireExistingPending?: boolean }} opts
 */
async function issueEmailChangeConfirmation(userId, newEmail, opts) {
  const origin = clientOrigin();
  if (!origin) {
    return {
      ok: false,
      status: 503,
      error: "Configuration CLIENT_URL manquante — e-mail non envoyé.",
    };
  }

  const rawToken = generateEmailActionToken();
  const tokenHash = hashEmailActionToken(rawToken);
  const expiresAt = new Date(Date.now() + CHANGE_TTL_MS);
  const requirePending = Boolean(opts.requireExistingPending);

  /** @type {{ ok: false; status: number; error: string; code?: string } | null} */
  let gateError = null;
  /** Snapshot priorEmailVerifiedAt à journaliser (1er passage en pending seulement). */
  /** @type {{ priorEmailVerifiedAt: string | null } | Record<string, never>} */
  let priorMeta = {};

  try {
    await prisma.$transaction(async (tx) => {
      await lockUserRowForEmailChange(tx, userId);
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          pendingEmail: true,
          passwordHash: true,
          emailVerifiedAt: true,
        },
      });
      if (!user || !user.passwordHash) {
        gateError = {
          ok: false,
          status: user ? 400 : 401,
          error: user
            ? "Ce compte n’utilise pas d’identifiants e-mail / mot de passe."
            : "Compte introuvable.",
        };
        return;
      }

      if (requirePending) {
        const pending = normalizeEmail(user.pendingEmail);
        if (!isValidEmail(pending) || pending !== normalizeEmail(newEmail)) {
          gateError = {
            ok: false,
            status: 400,
            error: "Aucun changement d’adresse e-mail n’est en attente.",
          };
          return;
        }
      }

      const cooldown = await assertEmailChangeCooldown(userId, tx);
      if (!cooldown.ok) {
        gateError = cooldown;
        return;
      }

      const now = new Date();
      const hadPending = Boolean(
        typeof user.pendingEmail === "string" && user.pendingEmail.trim(),
      );
      // EE.0.5.1 — invalide emailVerifiedAt au 1er passage en pending uniquement ;
      // snapshot pour restauration fidèle à l’annulation (y compris null).
      priorMeta = buildPriorEmailVerifiedAtMeta(hadPending, user.emailVerifiedAt);
      /** @type {{ pendingEmail: string; emailVerifiedAt?: null }} */
      const userData = { pendingEmail: newEmail };
      if (!hadPending) {
        userData.emailVerifiedAt = null;
      }
      await tx.user.update({
        where: { id: userId },
        data: userData,
      });
      // Invalide d’abord tout jeton ouvert (y compris concurrent sous verrou).
      await tx.emailActionToken.updateMany({
        where: { userId, scope: "CONFIRM_EMAIL_CHANGE", usedAt: null },
        data: { usedAt: now },
      });
      // EE.0.5 — invalide aussi les VERIFY_EMAIL ouverts : l’ancienne adresse
      // ne doit plus pouvoir être « re-vérifiée » pendant un changement en cours.
      await tx.emailActionToken.updateMany({
        where: { userId, scope: "VERIFY_EMAIL", usedAt: null },
        data: { usedAt: now },
      });
      await tx.emailActionToken.create({
        data: {
          userId,
          tokenHash,
          scope: "CONFIRM_EMAIL_CHANGE",
          targetEmail: newEmail,
          expiresAt,
        },
      });
      // Filet : aucun autre jeton ouvert ne doit survivre à cette émission.
      await tx.emailActionToken.updateMany({
        where: {
          userId,
          scope: "CONFIRM_EMAIL_CHANGE",
          usedAt: null,
          tokenHash: { not: tokenHash },
        },
        data: { usedAt: now },
      });
    });
  } catch (e) {
    console.error("[email-change] issue under lock failed", e?.message || e);
    return {
      ok: false,
      status: 500,
      error: "Demande de changement impossible.",
    };
  }

  if (gateError) return gateError;

  const confirmUrl = `${origin}/confirm-email?token=${encodeURIComponent(rawToken)}`;
  const mailPayload = buildEmailChangeConfirmEmail({
    email: newEmail,
    confirmUrl,
    expiresMinutes: CHANGE_TTL_MINUTES,
  });
  // sendMail hors transaction : retry SMTP réutilise ce même payload (même jeton).
  const sent = await sendMail(mailPayload);
  await recordSecurityActivity(userId, opts.activityType, {
    pendingEmail: newEmail,
    ...priorMeta,
  });

  /** @type {Record<string, unknown>} */
  const out = {
    ok: true,
    message: opts.message,
    pendingEmail: newEmail,
    mailOk: sent.ok,
  };
  if (!sent.ok) {
    out.mailWarning =
      "La demande est enregistrée mais l’e-mail n’a pas pu être envoyé.";
  }
  if (
    process.env.NODE_ENV !== "production" &&
    String(process.env.MAIL_DEBUG_TOKEN || "").trim() === "1"
  ) {
    out.debugToken = rawToken;
  }
  return out;
}

/**
 * Renvoi du lien de confirmation (même adresse en attente).
 * Sous verrou User : invalide les jetons ouverts puis un seul nouveau jeton.
 * @param {string} userId
 */
async function resendEmailChange(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      pendingEmail: true,
    },
  });
  if (!user) return { ok: false, status: 401, error: "Compte introuvable." };
  if (!user.passwordHash) {
    return {
      ok: false,
      status: 400,
      error: "Ce compte n’utilise pas d’identifiants e-mail / mot de passe.",
    };
  }
  const pending = normalizeEmail(user.pendingEmail);
  if (!isValidEmail(pending)) {
    return {
      ok: false,
      status: 400,
      error: "Aucun changement d’adresse e-mail n’est en attente.",
    };
  }
  if (pending === normalizeEmail(user.email)) {
    return {
      ok: false,
      status: 400,
      error: "Aucun changement d’adresse e-mail n’est en attente.",
    };
  }

  const taken = await prisma.user.findUnique({
    where: { email: pending },
    select: { id: true },
  });
  if (taken && taken.id !== userId) {
    return {
      ok: false,
      status: 409,
      error: "Cette adresse e-mail est déjà utilisée.",
    };
  }

  return issueEmailChangeConfirmation(userId, pending, {
    activityType: ACTIVITY_TYPES.EMAIL_CHANGE_RESENT,
    requireExistingPending: true,
    message:
      "Un nouveau lien de confirmation a été envoyé. Les liens précédents ne sont plus valides. L’adresse actuelle reste active.",
  });
}

/**
 * Annule le changement d’e-mail en attente et invalide les liens ouverts.
 * Verrou User partagé avec renvoi/émission → pas de jeton survivant concurrent.
 * L’adresse actuelle est inchangée.
 * @param {string} userId
 */
async function cancelEmailChange(userId) {
  const prelim = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      passwordHash: true,
      pendingEmail: true,
    },
  });
  if (!prelim) return { ok: false, status: 401, error: "Compte introuvable." };
  if (!prelim.passwordHash) {
    return {
      ok: false,
      status: 400,
      error: "Ce compte n’utilise pas d’identifiants e-mail / mot de passe.",
    };
  }

  /** @type {string | null} */
  let cancelled = null;
  /** @type {{ ok: false; status: number; error: string } | null} */
  let gateError = null;

  try {
    await prisma.$transaction(async (tx) => {
      await lockUserRowForEmailChange(tx, userId);
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { pendingEmail: true },
      });
      if (!user?.pendingEmail) {
        gateError = {
          ok: false,
          status: 400,
          error: "Aucun changement d’adresse e-mail n’est en attente.",
        };
        return;
      }
      cancelled = normalizeEmail(user.pendingEmail);
      const now = new Date();
      // EE.0.5.1 — restaurer l’état emailVerifiedAt antérieur (snapshot),
      // jamais « now » (sinon compte non vérifié → indûment vérifié).
      const priorActs = await tx.securityActivity.findMany({
        where: { userId, type: ACTIVITY_TYPES.EMAIL_CHANGE_REQUESTED },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { metaJson: true },
      });
      const restoredVerifiedAt = resolveEmailVerifiedAtForCancel(priorActs);
      await tx.user.update({
        where: { id: userId },
        data: {
          pendingEmail: null,
          emailVerifiedAt: restoredVerifiedAt,
        },
      });
      await tx.emailActionToken.updateMany({
        where: { userId, scope: "CONFIRM_EMAIL_CHANGE", usedAt: null },
        data: { usedAt: now },
      });
    });
  } catch (e) {
    console.error("[email-change] cancel under lock failed", e?.message || e);
    return { ok: false, status: 500, error: "Annulation impossible." };
  }

  if (gateError) return gateError;

  await recordSecurityActivity(
    userId,
    ACTIVITY_TYPES.EMAIL_CHANGE_CANCELLED,
    { cancelledPendingEmail: cancelled },
  );

  return {
    ok: true,
    message:
      "Changement d’adresse annulé. L’adresse actuelle est conservée ; les liens de confirmation ne sont plus valides.",
    pendingEmail: null,
  };
}

/**
 * Confirmation atomique (vérif ou changement).
 * @param {string} rawToken
 * @param {{ keepSessionId?: string | null }} [opts]
 */
async function confirmEmailActionToken(rawToken, opts = {}) {
  const token = String(rawToken || "").trim();
  if (!token) {
    return { ok: false, status: 400, error: "Lien invalide ou expiré." };
  }
  const tokenHash = hashEmailActionToken(token);
  const row = await prisma.emailActionToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      scope: true,
      targetEmail: true,
      expiresAt: true,
      usedAt: true,
    },
  });
  if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) {
    return { ok: false, status: 400, error: "Lien invalide ou expiré." };
  }

  const keepSessionId =
    typeof opts.keepSessionId === "string" ? opts.keepSessionId : null;

  if (row.scope === "VERIFY_EMAIL") {
    const user = await prisma.user.findUnique({
      where: { id: row.userId },
      select: { id: true, email: true },
    });
    if (!user) {
      return { ok: false, status: 400, error: "Lien invalide ou expiré." };
    }
    // EE.0.5.1 — un jeton émis pour une ancienne adresse ne peut pas
    // « vérifier » la nouvelle (ni une autre) adresse courante.
    const target = normalizeEmail(row.targetEmail);
    if (!isValidEmail(target) || target !== normalizeEmail(user.email)) {
      await prisma.emailActionToken.updateMany({
        where: { id: row.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      return { ok: false, status: 400, error: "Lien invalide ou expiré." };
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: row.userId },
        data: { emailVerifiedAt: new Date() },
      }),
      prisma.emailActionToken.update({
        where: { id: row.id },
        data: { usedAt: new Date() },
      }),
      prisma.emailActionToken.updateMany({
        where: {
          userId: row.userId,
          scope: "VERIFY_EMAIL",
          usedAt: null,
          id: { not: row.id },
        },
        data: { usedAt: new Date() },
      }),
    ]);
    await recordSecurityActivity(row.userId, ACTIVITY_TYPES.EMAIL_VERIFIED, null);
    return {
      ok: true,
      kind: "VERIFY_EMAIL",
      message: "Votre adresse e-mail est maintenant vérifiée.",
    };
  }

  if (row.scope === "CONFIRM_EMAIL_CHANGE") {
    const target = normalizeEmail(row.targetEmail);
    if (!isValidEmail(target)) {
      return { ok: false, status: 400, error: "Lien invalide ou expiré." };
    }

    const user = await prisma.user.findUnique({
      where: { id: row.userId },
      select: { id: true, email: true, pendingEmail: true },
    });
    if (!user) {
      return { ok: false, status: 400, error: "Lien invalide ou expiré." };
    }
    if (normalizeEmail(user.pendingEmail) !== target) {
      return {
        ok: false,
        status: 400,
        error: "Cette demande de changement n’est plus valide.",
      };
    }

    const oldEmail = user.email;
    try {
      await prisma.$transaction(async (tx) => {
        await lockUserRowForEmailChange(tx, user.id);
        // Re-check pending sous verrou (annulation concurrente).
        const fresh = await tx.user.findUnique({
          where: { id: user.id },
          select: { pendingEmail: true },
        });
        if (normalizeEmail(fresh?.pendingEmail) !== target) {
          const err = new Error("PENDING_GONE");
          throw err;
        }
        // Concurrence / unicité
        const clash = await tx.user.findFirst({
          where: { email: target, id: { not: user.id } },
          select: { id: true },
        });
        if (clash) {
          const err = new Error("EMAIL_TAKEN");
          throw err;
        }
        const claimed = await tx.emailActionToken.updateMany({
          where: { id: row.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        if (claimed.count !== 1) {
          const err = new Error("TOKEN_USED");
          throw err;
        }
        await tx.user.update({
          where: { id: user.id },
          data: {
            email: target,
            pendingEmail: null,
            emailVerifiedAt: new Date(),
          },
        });
        await tx.emailActionToken.updateMany({
          where: {
            userId: user.id,
            usedAt: null,
            id: { not: row.id },
          },
          data: { usedAt: new Date() },
        });
        await tx.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        });
      });
    } catch (e) {
      if (e?.message === "EMAIL_TAKEN") {
        return {
          ok: false,
          status: 409,
          error: "Cette adresse e-mail est déjà utilisée.",
        };
      }
      if (e?.message === "PENDING_GONE" || e?.message === "TOKEN_USED") {
        return { ok: false, status: 400, error: "Lien invalide ou expiré." };
      }
      throw e;
    }

    await bumpAuthTokenVersionAndRevokeOthers(user.id, {
      keepSessionId,
    });

    await recordSecurityActivity(user.id, ACTIVITY_TYPES.EMAIL_CHANGED, {
      from: oldEmail,
      to: target,
    });

    // Notification ancienne adresse — post-commit ; échec mail ≠ rollback
    const notify = buildEmailChangedNotifyOldEmail({
      oldEmail,
      newEmail: target,
    });
    const sent = await sendMail(notify);

    return {
      ok: true,
      kind: "CONFIRM_EMAIL_CHANGE",
      message: "Adresse e-mail mise à jour. Reconnectez les autres appareils.",
      mailNotifyOk: sent.ok,
      userId: user.id,
    };
  }

  return { ok: false, status: 400, error: "Lien invalide ou expiré." };
}

module.exports = {
  VERIFY_TTL_MS,
  CHANGE_TTL_MS,
  VERIFY_COOLDOWN_MS,
  VERIFY_MAX_PER_HOUR,
  VERIFY_HOUR_MS,
  CHANGE_COOLDOWN_MS,
  hashEmailActionToken,
  generateEmailActionToken,
  normalizeEmail,
  isValidEmail,
  invalidateOpenEmailTokens,
  buildPriorEmailVerifiedAtMeta,
  parsePriorEmailVerifiedAtFromMeta,
  resolveEmailVerifiedAtForCancel,
  requestEmailVerification,
  requestEmailChange,
  resendEmailChange,
  cancelEmailChange,
  confirmEmailActionToken,
};
