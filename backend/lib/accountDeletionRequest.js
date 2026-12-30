/**
 * V1A Lot 6.2 — demande de suppression de compte (traitement manuel).
 * Aucune suppression automatique / destructive.
 */
const { verifyPassword } = require("./auth");
const {
  sendMail,
  buildAccountDeletionRequestStaffEmail,
  buildAccountDeletionRequestUserEmail,
} = require("./mail");
const {
  REQUEST_STATUS,
  OPEN_STATUSES,
  REQUEST_KIND,
  addCalendarMonth,
} = require("./personalDataRequests");

const DELETION_STATUS = Object.freeze({
  PENDING: "PENDING",
  CANCELLED: "CANCELLED",
  PROCESSED: "PROCESSED",
  TO_PROCESS: REQUEST_STATUS.TO_PROCESS,
  IN_PROGRESS: REQUEST_STATUS.IN_PROGRESS,
  COMPLETED: REQUEST_STATUS.COMPLETED,
  REFUSED: REQUEST_STATUS.REFUSED,
});

const STAFF_INBOX = "contact@avote.app";

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   userId: string;
 *   password: string;
 *   confirmPhrase: string;
 *   note?: string;
 * }} opts
 */
async function createAccountDeletionRequest(prisma, opts) {
  const userId = String(opts.userId || "").trim();
  const password = typeof opts.password === "string" ? opts.password : "";
  const confirmPhrase = String(opts.confirmPhrase || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  const noteRaw = typeof opts.note === "string" ? opts.note.trim() : "";
  const note = noteRaw ? noteRaw.slice(0, 1000) : null;

  if (!userId) {
    return { ok: false, status: 401, error: "Non authentifié." };
  }

  const expected = "supprimer mon compte";
  const normalizedExpected = expected
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  if (confirmPhrase !== normalizedExpected) {
    return {
      ok: false,
      status: 400,
      error:
        'Confirmation incorrecte. Saisissez exactement : « supprimer mon compte ».',
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      /** EE.0.5 — à traiter manuellement avec le reste du compte (pas de purge auto). */
      publicDisplayName: true,
      publicDisplayNameUpdatedAt: true,
      passwordHash: true,
      provider: true,
      _count: {
        select: {
          events: true,
          organizerProfiles: true,
          eventActivations: true,
          eventComments: true,
        },
      },
    },
  });
  if (!user) {
    return { ok: false, status: 404, error: "Utilisateur introuvable." };
  }

  if (!user.passwordHash) {
    return {
      ok: false,
      status: 400,
      error:
        "Impossible de confirmer l’identité par mot de passe sur ce compte. Contactez contact@avote.app.",
    };
  }

  if (!password || !(await verifyPassword(password, user.passwordHash))) {
    return { ok: false, status: 401, error: "Mot de passe incorrect." };
  }

  const existing = await prisma.accountDeletionRequest.findFirst({
    where: { userId, status: { in: [...OPEN_STATUSES] } },
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    return {
      ok: true,
      alreadyPending: true,
      request: {
        id: existing.id,
        status: existing.status,
        createdAt: existing.createdAt.toISOString(),
      },
      message:
        "Une demande de suppression est déjà en cours. Notre équipe la traitera manuellement.",
    };
  }

  const unusedActivations = await prisma.eventActivation.count({
    where: { userId, consumedAt: null },
  });

  const receivedAt = new Date();
  const requesterName = [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || null;
  const request = await prisma.accountDeletionRequest.create({
    data: {
      userId,
      status: REQUEST_STATUS.TO_PROCESS,
      requestKind: REQUEST_KIND.ACCOUNT_DELETION,
      requesterEmail: user.email,
      requesterName,
      receivedAt,
      dueAt: addCalendarMonth(receivedAt),
      note,
      actionLog: [
        {
          at: receivedAt.toISOString(),
          action: "CREATED_BY_USER",
        },
      ],
    },
  });

  const summary = {
    requestId: request.id,
    userId: user.id,
    email: user.email,
    firstName: user.firstName || null,
    lastName: user.lastName || null,
    publicDisplayName: user.publicDisplayName || null,
    publicDisplayNameUpdatedAt: user.publicDisplayNameUpdatedAt
      ? user.publicDisplayNameUpdatedAt.toISOString()
      : null,
    eventsCount: user._count.events,
    organizerProfilesCount: user._count.organizerProfiles,
    /** EE.5 — contributions échanges à traiter manuellement (placeholders, pas de purge auto). */
    eventCommentsCount: user._count.eventComments,
    unusedActivations,
    note,
    createdAt: request.createdAt.toISOString(),
  };

  const staffMail = buildAccountDeletionRequestStaffEmail(summary);
  const userMail = buildAccountDeletionRequestUserEmail({
    email: user.email,
    requestId: request.id,
  });

  const [staffResult, userResult] = await Promise.all([
    sendMail(staffMail),
    sendMail(userMail),
  ]);

  const mailWarning =
    !staffResult.ok || !userResult.ok
      ? "Demande enregistrée, mais l’envoi d’e-mail a rencontré un problème. Conservez votre numéro de demande."
      : undefined;

  return {
    ok: true,
    alreadyPending: false,
    request: {
      id: request.id,
      status: request.status,
      createdAt: request.createdAt.toISOString(),
    },
    message:
      "Votre demande de suppression a été enregistrée. Elle sera traitée manuellement par l’équipe AVOTE.",
    mailWarning,
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} userId
 */
async function getPendingDeletionRequest(prisma, userId) {
  const row = await prisma.accountDeletionRequest.findFirst({
    where: { userId, status: { in: [...OPEN_STATUSES] } },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, createdAt: true, note: true, dueAt: true, requestKind: true },
  });
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    note: row.note,
    dueAt: row.dueAt ? row.dueAt.toISOString() : null,
    requestKind: row.requestKind || REQUEST_KIND.ACCOUNT_DELETION,
  };
}

module.exports = {
  DELETION_STATUS,
  STAFF_INBOX,
  createAccountDeletionRequest,
  getPendingDeletionRequest,
};
