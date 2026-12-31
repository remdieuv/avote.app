/**
 * JUR.5 — leviers de retrait dans l’administration générale.
 * Dépublication et masquage uniquement : aucune suppression de données.
 */

const { recordAdminJournal } = require("./adminJournal");

const REASON_MIN = 3;

function cleanReason(value) {
  return typeof value === "string" ? value.trim().slice(0, 240) : "";
}

function fail(status, code, error) {
  return { ok: false, status, code, error };
}

function requireReason(reason) {
  const cleaned = cleanReason(reason);
  if (cleaned.length < REASON_MIN) {
    return fail(400, "REASON_REQUIRED", "Un motif est requis.");
  }
  return { ok: true, reason: cleaned };
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} eventId
 */
async function getEventModerationContents(prisma, eventId) {
  const event = await prisma.event.findUnique({
    where: { id: String(eventId || "") },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      liveState: true,
      visibility: true,
      landingEnabled: true,
      userId: true,
    },
  });
  if (!event) return fail(404, "NOT_FOUND", "Événement introuvable.");

  const [articles, messages, photos, polls] = await Promise.all([
    prisma.eventArticle.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, title: true, status: true },
    }),
    prisma.eventLandingMessage.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, title: true, body: true, hidden: true },
    }),
    prisma.eventLandingPhoto.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, caption: true, hidden: true },
    }),
    prisma.poll.findMany({
      where: { eventId: event.id },
      select: { id: true, question: true, title: true, type: true },
    }),
  ]);

  const pollIds = polls.map((p) => p.id);
  const [contributions, wordTerms] = pollIds.length
    ? await Promise.all([
        prisma.pollContribution.findMany({
          where: { pollId: { in: pollIds }, status: "APPROVED" },
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            pollId: true,
            text: true,
            status: true,
          },
        }),
        prisma.pollWordTerm.findMany({
          where: { pollId: { in: pollIds }, status: "APPROVED" },
          orderBy: { updatedAt: "desc" },
          take: 50,
          select: {
            id: true,
            pollId: true,
            normalizedTerm: true,
            displayText: true,
            status: true,
          },
        }),
      ])
    : [[], []];

  return {
    ok: true,
    event: {
      id: event.id,
      title: event.title,
      slug: event.slug,
      status: event.status,
      liveState: event.liveState,
      visibility: event.visibility,
      landingEnabled: Boolean(event.landingEnabled),
      ownerId: event.userId,
    },
    articles,
    messages: messages.map((m) => ({
      id: m.id,
      title: m.title,
      body: String(m.body || "").slice(0, 180),
      hidden: Boolean(m.hidden),
    })),
    photos,
    contributions,
    wordTerms,
  };
}

/**
 * Dépublie un événement : visibilité privée et mini-site désactivé.
 * Autorisé même si un live est en cours. Ne supprime aucune donnée.
 */
async function unpublishEvent(prisma, opts) {
  const reasonCheck = requireReason(opts.reason);
  if (!reasonCheck.ok) return reasonCheck;
  const eventId = String(opts.eventId || "").trim();
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      visibility: true,
      landingEnabled: true,
      status: true,
      liveState: true,
    },
  });
  if (!event) return fail(404, "NOT_FOUND", "Événement introuvable.");

  const already =
    event.visibility === "PRIVATE" && event.landingEnabled === false;
  if (!already) {
    await prisma.event.update({
      where: { id: event.id },
      data: { visibility: "PRIVATE", landingEnabled: false },
    });
  }
  await recordAdminJournal(prisma, {
    actorUserId: opts.actorUserId,
    action: "EVENT_UNPUBLISH",
    targetType: "EVENT",
    targetId: event.id,
    previousValue: `${event.visibility}/${event.landingEnabled ? "LANDING_ON" : "LANDING_OFF"}`,
    newValue: "PRIVATE/LANDING_OFF",
    reason: reasonCheck.reason,
    result: "SUCCESS",
  });
  return {
    ok: true,
    unchanged: already,
    eventId: event.id,
    visibility: "PRIVATE",
    landingEnabled: false,
    liveState: event.liveState,
    status: event.status,
  };
}

async function hideArticle(prisma, opts) {
  const reasonCheck = requireReason(opts.reason);
  if (!reasonCheck.ok) return reasonCheck;
  const article = await prisma.eventArticle.findUnique({
    where: { id: String(opts.articleId || "") },
    select: { id: true, eventId: true, status: true },
  });
  if (!article) return fail(404, "NOT_FOUND", "Article introuvable.");
  if (opts.eventId && article.eventId !== String(opts.eventId)) {
    return fail(404, "NOT_FOUND", "Article introuvable.");
  }
  if (article.status !== "HIDDEN") {
    await prisma.eventArticle.update({
      where: { id: article.id },
      data: { status: "HIDDEN" },
    });
  }
  await recordAdminJournal(prisma, {
    actorUserId: opts.actorUserId,
    action: "ARTICLE_HIDE",
    targetType: "ARTICLE",
    targetId: article.id,
    previousValue: article.status,
    newValue: "HIDDEN",
    reason: reasonCheck.reason,
    result: "SUCCESS",
  });
  return { ok: true, articleId: article.id, status: "HIDDEN" };
}

async function hideMessage(prisma, opts) {
  const reasonCheck = requireReason(opts.reason);
  if (!reasonCheck.ok) return reasonCheck;
  const message = await prisma.eventLandingMessage.findUnique({
    where: { id: String(opts.messageId || "") },
    select: { id: true, eventId: true, hidden: true },
  });
  if (!message) return fail(404, "NOT_FOUND", "Message introuvable.");
  if (opts.eventId && message.eventId !== String(opts.eventId)) {
    return fail(404, "NOT_FOUND", "Message introuvable.");
  }
  if (!message.hidden) {
    await prisma.eventLandingMessage.update({
      where: { id: message.id },
      data: { hidden: true },
    });
  }
  await recordAdminJournal(prisma, {
    actorUserId: opts.actorUserId,
    action: "MESSAGE_HIDE",
    targetType: "MESSAGE",
    targetId: message.id,
    previousValue: message.hidden ? "HIDDEN" : "VISIBLE",
    newValue: "HIDDEN",
    reason: reasonCheck.reason,
    result: "SUCCESS",
  });
  return { ok: true, messageId: message.id, hidden: true };
}

async function hidePhoto(prisma, opts) {
  const reasonCheck = requireReason(opts.reason);
  if (!reasonCheck.ok) return reasonCheck;
  const photo = await prisma.eventLandingPhoto.findUnique({
    where: { id: String(opts.photoId || "") },
    select: { id: true, eventId: true, hidden: true },
  });
  if (!photo) return fail(404, "NOT_FOUND", "Photo introuvable.");
  if (opts.eventId && photo.eventId !== String(opts.eventId)) {
    return fail(404, "NOT_FOUND", "Photo introuvable.");
  }
  if (!photo.hidden) {
    await prisma.eventLandingPhoto.update({
      where: { id: photo.id },
      data: { hidden: true },
    });
  }
  await recordAdminJournal(prisma, {
    actorUserId: opts.actorUserId,
    action: "PHOTO_HIDE",
    targetType: "PHOTO",
    targetId: photo.id,
    previousValue: photo.hidden ? "HIDDEN" : "VISIBLE",
    newValue: "HIDDEN",
    reason: reasonCheck.reason,
    result: "SUCCESS",
  });
  return { ok: true, photoId: photo.id, hidden: true };
}

async function hideContribution(prisma, opts) {
  const reasonCheck = requireReason(opts.reason);
  if (!reasonCheck.ok) return reasonCheck;
  const contribution = await prisma.pollContribution.findUnique({
    where: { id: String(opts.contributionId || "") },
    select: { id: true, pollId: true, status: true },
  });
  if (!contribution) return fail(404, "NOT_FOUND", "Contribution introuvable.");
  if (contribution.status !== "HIDDEN") {
    await prisma.pollContribution.update({
      where: { id: contribution.id },
      data: { status: "HIDDEN", featured: false },
    });
  }
  await recordAdminJournal(prisma, {
    actorUserId: opts.actorUserId,
    action: "CONTRIBUTION_HIDE",
    targetType: "CONTRIBUTION",
    targetId: contribution.id,
    previousValue: contribution.status,
    newValue: "HIDDEN",
    reason: reasonCheck.reason,
    result: "SUCCESS",
  });
  return { ok: true, contributionId: contribution.id, status: "HIDDEN" };
}

async function hideWordTerm(prisma, opts) {
  const reasonCheck = requireReason(opts.reason);
  if (!reasonCheck.ok) return reasonCheck;
  const pollId = String(opts.pollId || "").trim();
  const term = String(opts.term || "").trim();
  if (!pollId || !term) {
    return fail(400, "TERM_REQUIRED", "Question et terme requis.");
  }
  const existing = await prisma.pollWordTerm.findUnique({
    where: { pollId_normalizedTerm: { pollId, normalizedTerm: term } },
    select: { id: true, status: true },
  });
  if (!existing) return fail(404, "NOT_FOUND", "Terme introuvable.");
  await prisma.pollWordTerm.update({
    where: { id: existing.id },
    data: { status: "HIDDEN" },
  });
  await prisma.pollContribution.updateMany({
    where: { pollId, normalizedTerm: term },
    data: { status: "HIDDEN", featured: false },
  });
  await recordAdminJournal(prisma, {
    actorUserId: opts.actorUserId,
    action: "WORD_TERM_HIDE",
    targetType: "WORD_TERM",
    targetId: existing.id,
    previousValue: existing.status,
    newValue: "HIDDEN",
    reason: reasonCheck.reason,
    result: "SUCCESS",
  });
  return { ok: true, wordTermId: existing.id, status: "HIDDEN" };
}

/**
 * Coupe l’accès public aux événements d’un compte (suspension).
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 */
async function unpublishEventsForUser(db, opts) {
  const userId = String(opts.userId || "");
  const events = await db.event.findMany({
    where: { userId },
    select: { id: true, visibility: true, landingEnabled: true },
  });
  const toUnpublish = events.filter(
    (e) => e.visibility !== "PRIVATE" || e.landingEnabled !== false,
  );
  if (toUnpublish.length) {
    await db.event.updateMany({
      where: { id: { in: toUnpublish.map((e) => e.id) } },
      data: { visibility: "PRIVATE", landingEnabled: false },
    });
  }
  if (opts.actorUserId) {
    await recordAdminJournal(db, {
      actorUserId: opts.actorUserId,
      action: "USER_EVENTS_UNPUBLISH",
      targetType: "USER",
      targetId: userId,
      previousValue: String(events.length),
      newValue: String(toUnpublish.length),
      reason: opts.reason,
      result: "SUCCESS",
    });
  }
  return { unpublishedCount: toUnpublish.length, eventCount: events.length };
}

module.exports = {
  getEventModerationContents,
  unpublishEvent,
  hideArticle,
  hideMessage,
  hidePhoto,
  hideContribution,
  hideWordTerm,
  unpublishEventsForUser,
};
