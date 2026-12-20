/**
 * V1C.3.03 — annuaire administratif des utilisateurs et des profils organisateurs.
 * Pagination et filtres côté serveur. Aucun secret n’est sélectionné.
 */

const { recordAdminJournal } = require("./adminJournal");
const { isDataClassification } = require("./dataClassification");

const PAGE_SIZES = new Set([25, 50, 100]);

function parsePage(query) {
  const src = query && typeof query === "object" ? query : {};
  const pageRaw = Number(src.page);
  const sizeRaw = Number(src.pageSize);
  const page = Number.isFinite(pageRaw) ? Math.max(1, Math.floor(pageRaw)) : 1;
  const pageSize = PAGE_SIZES.has(sizeRaw) ? sizeRaw : 25;
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function clip(value, max) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function parseUserListQuery(query) {
  const src = query && typeof query === "object" ? query : {};
  const page = parsePage(src);
  const q = clip(src.q, 80);
  const role = src.role === "ADMIN" || src.role === "USER" ? src.role : null;
  const classification = isDataClassification(src.classification) ? src.classification : null;
  const status = src.status === "SUSPENDED" || src.status === "ACTIVE" ? src.status : null;
  const emailVerified = src.emailVerified === "yes" || src.emailVerified === "no" ? src.emailVerified : null;
  const sort = src.sort === "createdAt_asc" ? "createdAt_asc" : "createdAt_desc";
  return { ...page, q, role, classification, status, emailVerified, sort };
}

function userWhere(parsed) {
  /** @type {Record<string, unknown>} */
  const where = {};
  if (parsed.role) where.role = parsed.role;
  if (parsed.classification) where.dataClassification = parsed.classification;
  if (parsed.status === "SUSPENDED") where.accountSuspendedAt = { not: null };
  if (parsed.status === "ACTIVE") where.accountSuspendedAt = null;
  if (parsed.emailVerified === "yes") where.emailVerifiedAt = { not: null };
  if (parsed.emailVerified === "no") where.emailVerifiedAt = null;
  if (parsed.q) {
    where.OR = [
      { email: { contains: parsed.q, mode: "insensitive" } },
      { publicDisplayName: { contains: parsed.q, mode: "insensitive" } },
      { firstName: { contains: parsed.q, mode: "insensitive" } },
      { lastName: { contains: parsed.q, mode: "insensitive" } },
    ];
  }
  return where;
}

function displayName(user) {
  const personal = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return personal || user.publicDisplayName || null;
}

async function listAdminUsers(prisma, query) {
  const parsed = parseUserListQuery(query);
  const where = userWhere(parsed);
  const orderBy = { createdAt: parsed.sort === "createdAt_asc" ? "asc" : "desc" };
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy,
      skip: parsed.skip,
      take: parsed.pageSize,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        publicDisplayName: true,
        role: true,
        emailVerifiedAt: true,
        dataClassification: true,
        accountSuspendedAt: true,
        createdAt: true,
        _count: { select: { events: true, organizerProfiles: true } },
      },
    }),
  ]);
  return {
    page: parsed.page,
    pageSize: parsed.pageSize,
    total,
    users: rows.map((user) => ({
      id: user.id,
      email: user.email,
      name: displayName(user),
      publicDisplayName: user.publicDisplayName ?? null,
      role: user.role || "USER",
      emailVerified: Boolean(user.emailVerifiedAt),
      classification: user.dataClassification,
      accountStatus: user.accountSuspendedAt ? "SUSPENDED" : "ACTIVE",
      createdAt: user.createdAt,
      organizerProfileCount: user._count?.organizerProfiles ?? 0,
      eventCount: user._count?.events ?? 0,
    })),
  };
}

async function getAdminUser(prisma, userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      publicDisplayName: true,
      role: true,
      emailVerifiedAt: true,
      dataClassification: true,
      accountSuspendedAt: true,
      contributionsSuspendedAt: true,
      createdAt: true,
      lastLoginAt: true,
      adminTotpEnabledAt: true,
      _count: {
        select: {
          events: true,
          organizerProfiles: true,
          eventParticipations: true,
          payments: true,
        },
      },
    },
  });
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: displayName(user),
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
    publicDisplayName: user.publicDisplayName ?? null,
    role: user.role || "USER",
    emailVerified: Boolean(user.emailVerifiedAt),
    emailVerifiedAt: user.emailVerifiedAt,
    classification: user.dataClassification,
    accountStatus: user.accountSuspendedAt ? "SUSPENDED" : "ACTIVE",
    accountSuspendedAt: user.accountSuspendedAt,
    contributionsSuspendedAt: user.contributionsSuspendedAt,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    adminMfaEnabled: Boolean(user.adminTotpEnabledAt),
    eventCount: user._count?.events ?? 0,
    organizerProfileCount: user._count?.organizerProfiles ?? 0,
    participationCount: user._count?.eventParticipations ?? 0,
    paymentCount: user._count?.payments ?? 0,
  };
}

async function listUserOrganizers(prisma, userId) {
  const rows = await prisma.organizerProfile.findMany({
    where: { ownerUserId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      displayName: true,
      slug: true,
      type: true,
      isPublic: true,
      publicVisibilityRestrictedAt: true,
      createdAt: true,
      _count: { select: { events: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    displayName: row.displayName,
    slug: row.slug,
    type: row.type,
    isPublic: row.isPublic,
    visibilityRestricted: Boolean(row.publicVisibilityRestrictedAt),
    createdAt: row.createdAt,
    eventCount: row._count?.events ?? 0,
  }));
}

async function listUserEvents(prisma, userId) {
  const rows = await prisma.event.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      startsAt: true,
      createdAt: true,
      dataClassification: true,
      status: true,
      visibility: true,
      isLiveConsumed: true,
      liveState: true,
      _count: { select: { participations: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    startsAt: row.startsAt,
    createdAt: row.createdAt,
    classification: row.dataClassification,
    status: row.status,
    visibility: row.visibility,
    isLiveConsumed: Boolean(row.isLiveConsumed),
    liveState: row.liveState,
    participationCount: row._count?.participations ?? 0,
  }));
}

async function listUserPurchases(prisma, userId) {
  const [payments, activations, grants] = await Promise.all([
    prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        amount: true,
        credits: true,
        kind: true,
        quantity: true,
        createdAt: true,
        invoiceNumber: true,
      },
    }),
    prisma.eventActivation.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        planType: true,
        participantsLimit: true,
        consumedAt: true,
        createdAt: true,
        source: true,
        paymentId: true,
      },
    }),
    prisma.activationLedger.findMany({
      where: { userId, kind: { in: ["grant", "purchase", "topup"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        kind: true,
        quantity: true,
        capacity: true,
        paymentId: true,
        note: true,
        createdAt: true,
      },
    }),
  ]);
  return {
    payments: payments.map((row) => ({
      id: row.id,
      amount: row.amount,
      credits: row.credits,
      kind: row.kind,
      quantity: row.quantity,
      invoiceNumber: row.invoiceNumber,
      createdAt: row.createdAt,
      realPurchase: true,
    })),
    activations: activations.map((row) => ({
      id: row.id,
      planType: row.planType,
      participantsLimit: row.participantsLimit,
      consumedAt: row.consumedAt,
      createdAt: row.createdAt,
      source: row.source,
      offered: row.source === "admin" || !row.paymentId,
    })),
    ledger: grants.map((row) => ({
      id: row.id,
      kind: row.kind,
      quantity: row.quantity,
      capacity: row.capacity,
      createdAt: row.createdAt,
      offered: !row.paymentId,
      note: row.note,
    })),
  };
}

async function listTargetJournal(prisma, targetType, targetId) {
  const rows = await prisma.adminJournalEntry.findMany({
    where: { targetType, targetId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const actorIds = [...new Set(rows.map((row) => row.actorUserId))];
  const actors = actorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, email: true },
      })
    : [];
  const emailById = new Map(actors.map((actor) => [actor.id, actor.email]));
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt,
    actorEmail: emailById.get(row.actorUserId) || null,
    action: row.action,
    reason: row.reason,
    result: row.result,
    previousValue: row.previousValue,
    newValue: row.newValue,
  }));
}

function parseOrganizerListQuery(query) {
  const src = query && typeof query === "object" ? query : {};
  const page = parsePage(src);
  const q = clip(src.q, 80);
  const classification = isDataClassification(src.classification) ? src.classification : null;
  const visibility = src.visibility === "public" || src.visibility === "private" ? src.visibility : null;
  const restriction = src.restriction === "restricted" || src.restriction === "none" ? src.restriction : null;
  const sort = src.sort === "createdAt_asc" ? "createdAt_asc" : "createdAt_desc";
  return { ...page, q, classification, visibility, restriction, sort };
}

async function listAdminOrganizers(prisma, query) {
  const parsed = parseOrganizerListQuery(query);
  /** @type {Record<string, unknown>} */
  const where = {};
  if (parsed.visibility === "public") where.isPublic = true;
  if (parsed.visibility === "private") where.isPublic = false;
  if (parsed.restriction === "restricted") where.publicVisibilityRestrictedAt = { not: null };
  if (parsed.restriction === "none") where.publicVisibilityRestrictedAt = null;
  if (parsed.classification) where.owner = { dataClassification: parsed.classification };
  if (parsed.q) {
    where.OR = [
      { displayName: { contains: parsed.q, mode: "insensitive" } },
      { owner: { email: { contains: parsed.q, mode: "insensitive" } } },
    ];
  }
  const [total, rows] = await Promise.all([
    prisma.organizerProfile.count({ where }),
    prisma.organizerProfile.findMany({
      where,
      orderBy: { createdAt: parsed.sort === "createdAt_asc" ? "asc" : "desc" },
      skip: parsed.skip,
      take: parsed.pageSize,
      select: {
        id: true,
        displayName: true,
        slug: true,
        type: true,
        isPublic: true,
        publicVisibilityRestrictedAt: true,
        createdAt: true,
        owner: { select: { id: true, email: true, dataClassification: true } },
        _count: { select: { events: true, follows: true } },
      },
    }),
  ]);
  return {
    page: parsed.page,
    pageSize: parsed.pageSize,
    total,
    organizers: rows.map((row) => ({
      id: row.id,
      displayName: row.displayName,
      slug: row.slug,
      type: row.type,
      isPublic: row.isPublic,
      visibilityRestricted: Boolean(row.publicVisibilityRestrictedAt),
      classification: row.owner?.dataClassification || "UNCLASSIFIED",
      ownerId: row.owner?.id || null,
      ownerEmail: row.owner?.email || null,
      createdAt: row.createdAt,
      eventCount: row._count?.events ?? 0,
      followerCount: row._count?.follows ?? 0,
    })),
  };
}

async function getAdminOrganizer(prisma, profileId) {
  const row = await prisma.organizerProfile.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      displayName: true,
      slug: true,
      type: true,
      bio: true,
      city: true,
      countryCode: true,
      websiteUrl: true,
      isPublic: true,
      publicVisibilityRestrictedAt: true,
      createdAt: true,
      updatedAt: true,
      owner: {
        select: { id: true, email: true, dataClassification: true },
      },
      _count: { select: { events: true, follows: true } },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    displayName: row.displayName,
    slug: row.slug,
    type: row.type,
    bio: row.bio,
    city: row.city,
    countryCode: row.countryCode,
    websiteUrl: row.websiteUrl,
    isPublic: row.isPublic,
    visibilityRestricted: Boolean(row.publicVisibilityRestrictedAt),
    publicVisibilityRestrictedAt: row.publicVisibilityRestrictedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    classification: row.owner?.dataClassification || "UNCLASSIFIED",
    ownerId: row.owner?.id || null,
    ownerEmail: row.owner?.email || null,
    eventCount: row._count?.events ?? 0,
    followerCount: row._count?.follows ?? 0,
    publicPath: row.isPublic && !row.publicVisibilityRestrictedAt ? `/organizers/${row.slug}` : null,
  };
}

async function listOrganizerEvents(prisma, profileId) {
  const rows = await prisma.event.findMany({
    where: { organizerProfileId: profileId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      status: true,
      visibility: true,
      dataClassification: true,
      startsAt: true,
      isLiveConsumed: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    status: row.status,
    visibility: row.visibility,
    classification: row.dataClassification,
    startsAt: row.startsAt,
    isLiveConsumed: Boolean(row.isLiveConsumed),
  }));
}

async function getOrganizerActivity(prisma, profileId) {
  const events = await prisma.event.findMany({
    where: { organizerProfileId: profileId },
    select: { id: true, visibility: true, isLiveConsumed: true, updatedAt: true },
  });
  const eventIds = events.map((event) => event.id);
  const participationCount = eventIds.length
    ? await prisma.eventParticipation.count({ where: { eventId: { in: eventIds } } })
    : 0;
  const last = events.reduce((latest, event) => {
    if (!latest || event.updatedAt > latest) return event.updatedAt;
    return latest;
  }, null);
  return {
    eventCount: events.length,
    publishedCount: events.filter((event) => event.visibility === "PUBLIC").length,
    launchedCount: events.filter((event) => event.isLiveConsumed).length,
    participationCount,
    lastActivityAt: last,
  };
}

async function previewAccountDeletion(prisma, userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true },
  });
  if (!user) return null;
  const [
    organizerProfiles,
    events,
    activeEvents,
    participations,
    comments,
    payments,
    activations,
    journalAsActor,
  ] = await Promise.all([
    prisma.organizerProfile.count({ where: { ownerUserId: userId } }),
    prisma.event.count({ where: { userId } }),
    prisma.event.count({
      where: {
        userId,
        OR: [{ status: "LIVE" }, { liveState: { in: ["VOTING", "PAUSED", "RESULTS"] } }],
      },
    }),
    prisma.eventParticipation.count({ where: { userId } }),
    prisma.eventComment.count({ where: { authorUserId: userId } }),
    prisma.payment.count({ where: { userId } }),
    prisma.eventActivation.count({ where: { userId } }),
    prisma.adminJournalEntry.count({ where: { actorUserId: userId } }),
  ]);
  const blockers = [];
  if (payments > 0) blockers.push("Des achats existent et doivent être conservés.");
  if (journalAsActor > 0) blockers.push("Le journal administratif lié à ce compte doit être conservé.");
  if (activeEvents > 0) blockers.push("Un événement actif est encore rattaché à ce compte.");
  return {
    userId,
    email: user.email,
    deletionAvailable: false,
    deletionDeferred: true,
    reason:
      "La suppression définitive est différée : les règles de conservation ne sont pas établies pour ce lot.",
    dependencies: {
      organizerProfiles,
      events,
      activeEvents,
      participations,
      contributions: comments,
      payments,
      activations,
      adminJournalEntries: journalAsActor,
    },
    blockers,
  };
}

async function countActiveOwnedEvents(prisma, userId) {
  return prisma.event.count({
    where: {
      userId,
      OR: [{ status: "LIVE" }, { liveState: { in: ["VOTING", "PAUSED", "RESULTS"] } }],
    },
  });
}

async function setAccountSuspended(prisma, input) {
  const userId = String(input.userId || "");
  const suspend = Boolean(input.suspend);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, accountSuspendedAt: true },
    });
    if (!user) {
      const err = new Error("Utilisateur introuvable.");
      err.status = 404;
      err.code = "NOT_FOUND";
      throw err;
    }
    if (suspend && input.actorUserId === userId) {
      const err = new Error("Vous ne pouvez pas suspendre votre propre compte.");
      err.status = 400;
      err.code = "SELF_SUSPEND_FORBIDDEN";
      throw err;
    }
    if (suspend && String(user.role || "").toUpperCase() === "ADMIN") {
      const adminCount = await tx.user.count({
        where: { role: "ADMIN", accountSuspendedAt: null },
      });
      if (adminCount <= 1) {
        const err = new Error("Le dernier administrateur actif ne peut pas être suspendu.");
        err.status = 409;
        err.code = "LAST_ADMIN";
        throw err;
      }
    }
    if (suspend) {
      const activeEvents = await countActiveOwnedEvents(tx, userId);
      if (activeEvents > 0) {
        const err = new Error(
          "La suspension est refusée : un événement actif serait exposé à une interruption. Terminez ou mettez en pause cet événement avant de suspendre le compte.",
        );
        err.status = 409;
        err.code = "ACTIVE_EVENT";
        err.activeEvents = activeEvents;
        throw err;
      }
    }
    const already = Boolean(user.accountSuspendedAt) === suspend;
    if (!already) {
      await tx.user.update({
        where: { id: userId },
        data: {
          accountSuspendedAt: suspend ? new Date() : null,
          ...(suspend ? { authTokenVersion: { increment: 1 } } : {}),
        },
      });
      if (suspend) {
        await tx.authSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    }
    await recordAdminJournal(tx, {
      actorUserId: input.actorUserId,
      action: suspend ? "USER_ACCOUNT_SUSPEND" : "USER_ACCOUNT_REACTIVATE",
      targetType: "USER",
      targetId: userId,
      previousValue: user.accountSuspendedAt ? "SUSPENDED" : "ACTIVE",
      newValue: suspend ? "SUSPENDED" : "ACTIVE",
      reason: input.reason,
      result: "SUCCESS",
    });
    return { ok: true, unchanged: already, accountStatus: suspend ? "SUSPENDED" : "ACTIVE" };
  });
}

async function setOrganizerVisibilityRestriction(prisma, input) {
  const profileId = String(input.profileId || "");
  const restrict = Boolean(input.restrict);
  return prisma.$transaction(async (tx) => {
    const profile = await tx.organizerProfile.findUnique({
      where: { id: profileId },
      select: { id: true, isPublic: true, publicVisibilityRestrictedAt: true },
    });
    if (!profile) {
      const err = new Error("Profil organisateur introuvable.");
      err.status = 404;
      err.code = "NOT_FOUND";
      throw err;
    }
    const already = Boolean(profile.publicVisibilityRestrictedAt) === restrict;
    if (!already) {
      await tx.organizerProfile.update({
        where: { id: profileId },
        data: { publicVisibilityRestrictedAt: restrict ? new Date() : null },
      });
    }
    await recordAdminJournal(tx, {
      actorUserId: input.actorUserId,
      action: restrict ? "ORGANIZER_VISIBILITY_RESTRICT" : "ORGANIZER_VISIBILITY_RESTORE",
      targetType: "ORGANIZER_PROFILE",
      targetId: profileId,
      previousValue: profile.publicVisibilityRestrictedAt ? "RESTRICTED" : "OPEN",
      newValue: restrict ? "RESTRICTED" : "OPEN",
      reason: input.reason,
      result: "SUCCESS",
    });
    return {
      ok: true,
      unchanged: already,
      isPublic: profile.isPublic,
      visibilityRestricted: restrict,
    };
  });
}

module.exports = {
  parsePage,
  parseUserListQuery,
  parseOrganizerListQuery,
  listAdminUsers,
  getAdminUser,
  listUserOrganizers,
  listUserEvents,
  listUserPurchases,
  listTargetJournal,
  listAdminOrganizers,
  getAdminOrganizer,
  listOrganizerEvents,
  getOrganizerActivity,
  previewAccountDeletion,
  setAccountSuspended,
  setOrganizerVisibilityRestriction,
};
