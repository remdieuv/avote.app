/**
 * JUR.4.2 — aperçu et exécution manuelle de la suppression d’un compte.
 * Jamais de prisma.user.delete naïf : factures conservées, événements dépubliés,
 * agrégats anonymes puis suppression des votes pseudonymisés.
 */

const { recordAdminJournal } = require("./adminJournal");
const { prepareAccountExchangesDeletion } = require("./eventCommentsAdmin");
const { parseStoredPhotoRef } = require("./userProfile");
const { OPEN_STATUSES, REQUEST_STATUS } = require("./personalDataRequests");
const {
  destroyTrackedCloudinaryAsset,
  inferCloudinaryResourceType,
  uniqueCloudinaryAssets,
} = require("./pendingCloudinaryDeletion");

const DELETE_CONFIRM_PHRASE = "supprimer le compte";

function normalizePhrase(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function deletedEmailFor(userId) {
  return `deleted-${userId}@deleted.invalid`;
}

async function countActiveOwnedEvents(prisma, userId) {
  return prisma.event.count({
    where: {
      userId,
      OR: [{ status: "LIVE" }, { liveState: { in: ["VOTING", "PAUSED", "RESULTS"] } }],
    },
  });
}

async function countActiveAdmins(prisma) {
  return prisma.user.count({
    where: { role: "ADMIN", accountSuspendedAt: null, accountDeletedAt: null },
  });
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} userId
 */
async function previewAccountDeletion(prisma, userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      role: true,
      accountDeletedAt: true,
      stripeCustomerId: true,
    },
  });
  if (!user) return null;

  const eventIds = (
    await prisma.event.findMany({
      where: { userId },
      select: { id: true },
    })
  ).map((e) => e.id);

  const [
    organizerProfiles,
    events,
    activeEvents,
    participations,
    comments,
    payments,
    activations,
    unusedActivations,
    journalAsActor,
    leads,
    votes,
    sessions,
  ] = await Promise.all([
    prisma.organizerProfile.count({ where: { ownerUserId: userId } }),
    prisma.event.count({ where: { userId } }),
    countActiveOwnedEvents(prisma, userId),
    prisma.eventParticipation.count({ where: { userId } }),
    prisma.eventComment.count({ where: { authorUserId: userId } }),
    prisma.payment.count({ where: { userId } }),
    prisma.eventActivation.count({ where: { userId } }),
    prisma.eventActivation.count({ where: { userId, consumedAt: null } }),
    prisma.adminJournalEntry.count({ where: { actorUserId: userId } }),
    eventIds.length
      ? prisma.leadCapture.count({ where: { eventId: { in: eventIds } } })
      : 0,
    eventIds.length
      ? prisma.vote.count({ where: { poll: { eventId: { in: eventIds } } } })
      : 0,
    prisma.authSession.count({ where: { userId, revokedAt: null } }),
  ]);

  const blockers = [];
  if (user.accountDeletedAt) {
    blockers.push("Ce compte a déjà été supprimé.");
  }
  if (String(user.role || "").toUpperCase() === "ADMIN") {
    const adminCount = await countActiveAdmins(prisma);
    if (adminCount <= 1) {
      blockers.push("Le dernier administrateur actif ne peut pas être supprimé.");
    }
  }
  if (activeEvents > 0) {
    blockers.push("Un événement du compte est encore en direct ou en vote. Clôturez-le avant la suppression.");
  }

  const deletionAvailable = blockers.length === 0 && !user.accountDeletedAt;

  return {
    userId,
    email: user.email,
    alreadyDeleted: Boolean(user.accountDeletedAt),
    deletionAvailable,
    deletionDeferred: !deletionAvailable,
    confirmPhrase: DELETE_CONFIRM_PHRASE,
    reason: deletionAvailable
      ? "La suppression peut être exécutée après vérification d’identité et confirmation explicite."
      : blockers[0] || "La suppression n’est pas disponible.",
    consequences: [
      "Les événements et mini-sites du compte seront immédiatement dépubliés.",
      "Les contacts, contributions identifiantes et médias personnels seront supprimés.",
      "Les votes pseudonymisés seront remplacés par des totaux anonymes puis supprimés.",
      "Les factures et données de facturation légalement nécessaires seront conservées.",
      "Les sessions, jetons et la double authentification seront révoqués.",
      "Le compte sera rendu inutilisable et anonymisé. L’e-mail d’origine ne restera pas en clair.",
    ],
    preserved: [
      "Factures et identifiants de paiement",
      "Profil de facturation nécessaire à la conservation légale",
      "Journal administratif",
      "Agrégats statistiques anonymes (totaux par option)",
    ],
    dependencies: {
      organizerProfiles,
      events,
      activeEvents,
      participations,
      contributions: comments,
      payments,
      activations,
      unusedActivations,
      adminJournalEntries: journalAsActor,
      leads,
      votes,
      activeSessions: sessions,
      stripeCustomerKept: Boolean(user.stripeCustomerId && payments > 0),
    },
    blockers,
  };
}

async function collectEventMedia(prisma, eventIds) {
  if (!eventIds.length) return { publicIds: [], assets: [], localUrls: [] };
  const [events, photos, showcase, articles, partners] = await Promise.all([
    prisma.event.findMany({
      where: { id: { in: eventIds } },
      select: { logoUrl: true, backgroundUrl: true, landingCoverUrl: true },
    }),
    prisma.eventLandingPhoto.findMany({
      where: { eventId: { in: eventIds } },
      select: { url: true, cloudinaryPublicId: true },
    }),
    prisma.eventLandingShowcasePhoto.findMany({
      where: { eventId: { in: eventIds } },
      select: { url: true, cloudinaryPublicId: true },
    }),
    prisma.eventArticle.findMany({
      where: { eventId: { in: eventIds } },
      select: { coverUrl: true, coverCloudinaryPublicId: true },
    }),
    prisma.eventAboutPartner.findMany({
      where: { eventId: { in: eventIds } },
      select: { logoUrl: true, cloudinaryPublicId: true },
    }),
  ]);
  const collected = [];
  const localUrls = [];
  const pushMedia = (url, publicId) => {
    if (publicId) {
      collected.push({
        publicId,
        resourceType: inferCloudinaryResourceType(url),
        url,
      });
    }
    if (typeof url === "string" && url.startsWith("/uploads/")) localUrls.push(url);
  };
  for (const e of events) {
    pushMedia(e.logoUrl, null);
    pushMedia(e.backgroundUrl, null);
    pushMedia(e.landingCoverUrl, null);
  }
  for (const p of photos) pushMedia(p.url, p.cloudinaryPublicId);
  for (const p of showcase) pushMedia(p.url, p.cloudinaryPublicId);
  for (const a of articles) pushMedia(a.coverUrl, a.coverCloudinaryPublicId);
  for (const p of partners) pushMedia(p.logoUrl, p.cloudinaryPublicId);
  const assets = uniqueCloudinaryAssets(collected);
  return { publicIds: assets.map((a) => a.publicId), assets, localUrls };
}

async function anonymizeEventVotes(tx, eventId) {
  const polls = await tx.poll.findMany({
    where: { eventId },
    select: { id: true, type: true, options: { select: { id: true } } },
  });
  for (const poll of polls) {
    const optionBased = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "YES_NO", "RATING", "QUIZ"].includes(
      String(poll.type),
    );
    if (optionBased && poll.options.length) {
      for (const option of poll.options) {
        const voteCount = await tx.vote.count({ where: { pollId: poll.id, optionId: option.id } });
        await tx.anonymizedPollResult.create({
          data: {
            eventId,
            pollId: poll.id,
            pollType: String(poll.type),
            optionId: option.id,
            voteCount,
          },
        });
      }
    } else if (String(poll.type) === "RANKING") {
      for (const option of poll.options) {
        const voteCount = await tx.pollRanking.count({
          where: { pollId: poll.id, optionId: option.id },
        });
        await tx.anonymizedPollResult.create({
          data: {
            eventId,
            pollId: poll.id,
            pollType: "RANKING",
            optionId: option.id,
            voteCount,
          },
        });
      }
    }
    await tx.vote.deleteMany({ where: { pollId: poll.id } });
    await tx.pollRanking.deleteMany({ where: { pollId: poll.id } });
    await tx.pollContribution.deleteMany({ where: { pollId: poll.id } });
    await tx.pollWordTerm.deleteMany({ where: { pollId: poll.id } });
  }
  await tx.contestDrawWinner.deleteMany({ where: { poll: { eventId } } });
  await tx.advancedQuizAttempt.deleteMany({
    where: { quiz: { eventId } },
  });
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   userId: string;
 *   actorUserId: string;
 *   reason: string;
 *   confirmPhrase: string;
 *   identityVerified: boolean;
 *   destroyUserPhoto?: (storedRef: string | null) => Promise<void>;
 *   unlinkLocalUpload?: (url: string) => void;
 *   destroyCloudinary?: (publicId: string, opts?: { type?: string }) => Promise<{ ok: boolean, absent: boolean, error: string | null }>;
 * }} input
 */
async function executeAccountDeletion(prisma, input) {
  const userId = String(input.userId || "").trim();
  if (!userId) {
    const err = new Error("Utilisateur introuvable.");
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }
  if (input.actorUserId === userId) {
    const err = new Error("Vous ne pouvez pas supprimer votre propre compte depuis l’administration.");
    err.status = 400;
    err.code = "SELF_DELETE_FORBIDDEN";
    throw err;
  }
  if (input.identityVerified !== true) {
    const err = new Error("Vérification d’identité obligatoire avant suppression.");
    err.status = 400;
    err.code = "IDENTITY_REQUIRED";
    throw err;
  }
  if (normalizePhrase(input.confirmPhrase) !== normalizePhrase(DELETE_CONFIRM_PHRASE)) {
    const err = new Error(`Confirmation incorrecte. Saisissez exactement : « ${DELETE_CONFIRM_PHRASE} ».`);
    err.status = 400;
    err.code = "CONFIRM_REQUIRED";
    throw err;
  }

  const preview = await previewAccountDeletion(prisma, userId);
  if (!preview) {
    const err = new Error("Utilisateur introuvable.");
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }
  if (!preview.deletionAvailable) {
    const err = new Error(preview.blockers[0] || "Suppression refusée.");
    err.status = 409;
    err.code = preview.blockers.some((b) => /administrateur/i.test(b))
      ? "LAST_ADMIN"
      : preview.blockers.some((b) => /direct|vote/i.test(b))
        ? "ACTIVE_EVENT"
        : "DELETION_BLOCKED";
    err.blockers = preview.blockers;
    throw err;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      photoUrl: true,
      stripeCustomerId: true,
      role: true,
    },
  });
  const events = await prisma.event.findMany({
    where: { userId },
    select: { id: true },
  });
  const eventIds = events.map((e) => e.id);
  const media = await collectEventMedia(prisma, eventIds);
  const profiles = await prisma.organizerProfile.findMany({
    where: { ownerUserId: userId },
    select: { id: true, imageUrl: true },
  });

  const exchanges = await prepareAccountExchangesDeletion(prisma, {
    userId,
    dryRun: false,
    actorUserId: input.actorUserId,
    confirmPhrase: "appliquer placeholders echanges",
  });
  if (!exchanges.ok) {
    const err = new Error(exchanges.error || "Placeholders échanges impossibles.");
    err.status = exchanges.status || 500;
    err.code = exchanges.code || "EXCHANGES_FAILED";
    throw err;
  }

  const paymentsCount = await prisma.payment.count({ where: { userId } });
  const keepStripeCustomer = Boolean(user.stripeCustomerId && paymentsCount > 0);

  await prisma.$transaction(async (tx) => {
    if (eventIds.length) {
      await tx.event.updateMany({
        where: { id: { in: eventIds } },
        data: {
          visibility: "PRIVATE",
          landingEnabled: false,
          status: "ARCHIVED",
          liveState: "FINISHED",
          voteState: "CLOSED",
          selfServiceOpen: false,
          organizerProfileId: null,
          aboutEmail: null,
          aboutPhone: null,
          aboutOrganizerName: null,
          aboutBio: null,
          aboutWebsite: null,
          aboutSocialLinks: [],
          landingCoverUrl: null,
          logoUrl: null,
          backgroundUrl: null,
        },
      });
      await tx.leadCapture.deleteMany({ where: { eventId: { in: eventIds } } });
      await tx.eventLandingPhoto.deleteMany({ where: { eventId: { in: eventIds } } });
      await tx.eventLandingShowcasePhoto.deleteMany({ where: { eventId: { in: eventIds } } });
      await tx.eventLandingMessage.deleteMany({ where: { eventId: { in: eventIds } } });
      await tx.eventArticle.updateMany({
        where: { eventId: { in: eventIds } },
        data: { status: "HIDDEN", coverUrl: null, coverCloudinaryPublicId: null },
      });
      await tx.eventAboutPartner.deleteMany({ where: { eventId: { in: eventIds } } });
      for (const eventId of eventIds) {
        await anonymizeEventVotes(tx, eventId);
      }
    }

    await tx.eventTemplate.deleteMany({ where: { ownerUserId: userId } });
    await tx.eventFavorite.deleteMany({ where: { userId } });
    await tx.organizerFollow.deleteMany({ where: { userId } });
    await tx.eventGuestAccess.deleteMany({ where: { userId } });
    await tx.eventParticipation.deleteMany({ where: { userId } });
    await tx.accountReportShareToken.deleteMany({ where: { userId } });
    await tx.organizerProfile.deleteMany({ where: { ownerUserId: userId } });

    await tx.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.authSession.deleteMany({ where: { userId } });
    await tx.passwordResetToken.deleteMany({ where: { userId } });
    await tx.emailActionToken.deleteMany({ where: { userId } });
    await tx.adminMfaRecoveryCode.deleteMany({ where: { userId } });
    await tx.securityActivity.deleteMany({ where: { userId } });

    await tx.eventActivation.deleteMany({ where: { userId, consumedAt: null } });
    await tx.user.update({
      where: { id: userId },
      data: { eventCredits: 0 },
    });

    if (!keepStripeCustomer) {
      await tx.user.update({
        where: { id: userId },
        data: { stripeCustomerId: null },
      });
    }

    const now = new Date();
    await tx.user.update({
      where: { id: userId },
      data: {
        email: deletedEmailFor(userId),
        passwordHash: null,
        googleId: null,
        firstName: null,
        lastName: null,
        photoUrl: null,
        phone: null,
        countryCode: null,
        pendingEmail: null,
        publicDisplayName: null,
        publicDisplayNameUpdatedAt: now,
        emailVerifiedAt: null,
        adminTotpSecretEnc: null,
        adminTotpPendingEnc: null,
        adminTotpEnabledAt: null,
        adminTotpLastStep: null,
        adminMfaFailedCount: 0,
        adminMfaLockedUntil: null,
        role: "USER",
        accountSuspendedAt: now,
        accountDeletedAt: now,
        authTokenVersion: { increment: 1 },
        contributionRulesAcceptedVersion: null,
        contributionRulesAcceptedAt: null,
      },
    });

    const openRequests = await tx.accountDeletionRequest.findMany({
      where: { userId, status: { in: [...OPEN_STATUSES] } },
    });
    for (const reqRow of openRequests) {
      const log = Array.isArray(reqRow.actionLog) ? reqRow.actionLog.slice() : [];
      log.push({
        at: now.toISOString(),
        actorUserId: input.actorUserId,
        action: "ACCOUNT_DELETED",
        reason: input.reason,
      });
      await tx.accountDeletionRequest.update({
        where: { id: reqRow.id },
        data: {
          status: REQUEST_STATUS.COMPLETED,
          processedAt: now,
          identityVerifiedAt: reqRow.identityVerifiedAt || now,
          actionLog: log,
        },
      });
    }

    await recordAdminJournal(tx, {
      actorUserId: input.actorUserId,
      action: "USER_ACCOUNT_DELETE",
      targetType: "USER",
      targetId: userId,
      previousValue: "ACTIVE",
      newValue: "DELETED",
      reason: input.reason,
      result: "SUCCESS",
    });
  });

  const assets = [...(media.assets || [])];
  if (user.photoUrl) {
    const parsed = parseStoredPhotoRef(user.photoUrl);
    if (parsed?.kind === "cldauth") {
      assets.push({ publicId: parsed.publicId, resourceType: "authenticated" });
    } else if (typeof input.destroyUserPhoto === "function") {
      await input.destroyUserPhoto(user.photoUrl);
    }
  }

  let pendingCloudinaryDeletions = 0;
  for (const asset of uniqueCloudinaryAssets(assets)) {
    const outcome = await destroyTrackedCloudinaryAsset(prisma, {
      publicId: asset.publicId,
      resourceType: asset.resourceType,
      userId,
      actorUserId: input.actorUserId,
      reason: input.reason,
      destroyFn: input.destroyCloudinary,
    });
    pendingCloudinaryDeletions += outcome.pending.length;
  }

  if (typeof input.unlinkLocalUpload === "function") {
    for (const url of media.localUrls) input.unlinkLocalUpload(url);
  }
  for (const profile of profiles) {
    if (typeof profile.imageUrl === "string" && profile.imageUrl.startsWith("/uploads/") && input.unlinkLocalUpload) {
      input.unlinkLocalUpload(profile.imageUrl);
    }
  }

  return {
    ok: true,
    userId,
    unpublishedEvents: eventIds.length,
    invoicesPreserved: paymentsCount,
    stripeCustomerKept: keepStripeCustomer,
    pendingCloudinaryDeletions,
  };
}

module.exports = {
  DELETE_CONFIRM_PHRASE,
  previewAccountDeletion,
  executeAccountDeletion,
  deletedEmailFor,
  countActiveOwnedEvents,
};
