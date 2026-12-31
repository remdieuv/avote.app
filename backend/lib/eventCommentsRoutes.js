/**
 * EE.1 — enregistrement des routes HTTP commentaires.
 * Isolé de server.js pour limiter la surface ; permissions serveur à chaque R/W.
 */

const {
  CURRENT_CONTRIBUTION_RULES_VERSION,
  CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
  CONTRIBUTION_RULES_TEXT,
  isContributionRulesVersionAccepted,
  acceptContributionRules,
  mapExchangesSettingsPublic,
  mapExchangesOrgaSettingsResponse,
  resolveCommentTarget,
  listRootComments,
  listAllPublicRootComments,
  getPublicCommentCounts,
  listReplies,
  createComment,
  editComment,
  deleteOwnComment,
  moderateCommentStatus,
  setCommentPinned,
  reportComment,
  blockUserOnEvent,
  unblockUserOnEvent,
  updateExchangesSettings,
  setTargetCommentsClosed,
  mapCommentPublicJson,
  listOwnContributions,
  commentPublicInclude,
  listModerationComments,
  getModerationCounters,
  listEventCommentBlocks,
  listCommentReportsForOrga,
  reviewCommentReport,
} = require("./eventComments");
const adminMod = require("./eventCommentsAdmin");
const contentMod = require("./adminContentModeration");
const {
  assertEventOwnedBy,
  assertEventOwnedByOrPlatformAdmin,
} = require("./eventAccess");

const EVENT_COMMENT_SELECT = Object.freeze({
  id: true,
  slug: true,
  userId: true,
  landingEnabled: true,
  inviteEnabled: true,
  inviteCodeHash: true,
  visibility: true,
  exchangesGeneralMode: true,
  exchangesJournalMode: true,
  exchangesRequirePremoderation: true,
  miniSiteShowLatestExchanges: true,
  exchangesAdminRestrictedAt: true,
  exchangesAdminRestrictionScope: true,
  exchangesAdminRestrictionMode: true,
  exchangesAdminRestrictionReason: true,
  exchangesAdminRestrictionLiftedAt: true,
});

/**
 * @param {import("express").Express} app
 * @param {{
 *   prisma: import("@prisma/client").PrismaClient;
 *   requireAuth: Function;
 *   optionalAuth: Function;
 *   requireAdmin: Function;
 *   resolveLandingSouvenirAccess: Function;
 * }} deps
 */
function registerEventCommentRoutes(app, deps) {
  const {
    prisma,
    requireAuth,
    optionalAuth,
    requireAdmin,
    resolveLandingSouvenirAccess,
  } = deps;

  /**
   * Charge l’événement + soft-gate souvenirs.
   * @param {import("express").Request} req
   * @param {string} slug
   */
  async function loadSlugEventAccess(req, slug) {
    const event = await prisma.event.findUnique({
      where: { slug },
      select: EVENT_COMMENT_SELECT,
    });
    if (!event) {
      return { ok: false, status: 404, error: "Événement introuvable.", code: "NOT_FOUND" };
    }
    if (!event.landingEnabled) {
      return {
        ok: false,
        status: 404,
        error: "Mini-site indisponible.",
        code: "LANDING_DISABLED",
      };
    }
    const access = await resolveLandingSouvenirAccess(event, req);
    if (!access.allowed) {
      return {
        ok: false,
        status: 401,
        error: "Souvenirs protégés — connexion et invitation requises.",
        code: "INVITE_REQUIRED",
        invitePath: `/invite/${event.slug}`,
      };
    }
    return { ok: true, event, access };
  }

  async function loadOwnedEvent(req, eventId, { allowPlatformAdmin = false } = {}) {
    const id = String(eventId || "").trim();
    if (!id) {
      return { ok: false, status: 400, error: "Événement invalide." };
    }
    const owned = allowPlatformAdmin
      ? await assertEventOwnedByOrPlatformAdmin(id, req.userId)
      : await assertEventOwnedBy(id, req.userId);
    if (!owned.ok) {
      return {
        ok: false,
        status: owned.status,
        error: owned.status === 404 ? "Événement introuvable." : "Accès refusé.",
      };
    }
    const event = await prisma.event.findUnique({
      where: { id },
      select: EVENT_COMMENT_SELECT,
    });
    if (!event) {
      return { ok: false, status: 404, error: "Événement introuvable." };
    }
    return { ok: true, event };
  }

  // ——— Acceptation règles de contribution (mécanisme serveur ; UI EE.3) ———
  app.get("/me/contribution-rules", requireAuth, async (req, res) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.userId },
        select: {
          contributionRulesAcceptedVersion: true,
          contributionRulesAcceptedAt: true,
        },
      });
      if (!user) {
        return res.status(401).json({ error: "Compte introuvable." });
      }
      return res.json({
        currentVersion: CURRENT_CONTRIBUTION_RULES_VERSION,
        acceptedVersion: user.contributionRulesAcceptedVersion || null,
        acceptedAt:
          user.contributionRulesAcceptedAt instanceof Date
            ? user.contributionRulesAcceptedAt.toISOString()
            : user.contributionRulesAcceptedAt || null,
        accepted: isContributionRulesVersionAccepted(
          user.contributionRulesAcceptedVersion,
        ),
        legalText: CONTRIBUTION_RULES_TEXT,
        legallyEffective: CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
        provisional: !CONTRIBUTION_RULES_LEGALLY_EFFECTIVE,
        note: CONTRIBUTION_RULES_TEXT,
      });
    } catch (e) {
      console.error("GET /me/contribution-rules", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.post("/me/contribution-rules/accept", requireAuth, async (req, res) => {
    try {
      const result = await acceptContributionRules(prisma, {
        userId: req.userId,
        version: req.body?.version,
      });
      if (!result.ok) {
        return res.status(result.status || 400).json({
          error: result.error,
          code: result.code,
          currentVersion: result.currentVersion,
        });
      }
      return res.json(result);
    } catch (e) {
      console.error("POST /me/contribution-rules/accept", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  // ——— Contributions du compte (V1B Lot 3) — moteur EE.1 existant ———
  app.get("/me/contributions", requireAuth, async (req, res) => {
    try {
      const listed = await listOwnContributions(prisma, {
        userId: req.userId,
        limit: req.query.limit,
        resolveLandingAccess: (event) =>
          resolveLandingSouvenirAccess(event, req),
      });
      if (!listed.ok) {
        return res.status(listed.status || 400).json({ error: listed.error });
      }
      return res.json({
        total: listed.total,
        contributions: listed.contributions,
        events: listed.events,
      });
    } catch (e) {
      console.error("GET /me/contributions", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  // ——— Lecture publique paginée ———
  app.get(
    "/events/slug/:slug/comments/counts",
    optionalAuth,
    async (req, res) => {
      try {
        const slug =
          typeof req.params.slug === "string" ? req.params.slug.trim() : "";
        const loaded = await loadSlugEventAccess(req, slug);
        if (!loaded.ok) {
          return res.status(loaded.status).json({
            error: loaded.error,
            code: loaded.code,
            invitePath: loaded.invitePath,
          });
        }
        const counts = await getPublicCommentCounts(prisma, {
          event: loaded.event,
        });
        return res.json(counts);
      } catch (e) {
        console.error("GET /events/slug/:slug/comments/counts", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/slug/:slug/comments",
    optionalAuth,
    async (req, res) => {
      try {
        const slug =
          typeof req.params.slug === "string" ? req.params.slug.trim() : "";
        const loaded = await loadSlugEventAccess(req, slug);
        if (!loaded.ok) {
          return res.status(loaded.status).json({
            error: loaded.error,
            code: loaded.code,
            invitePath: loaded.invitePath,
          });
        }
        const context = String(req.query.context || "EVENT").toUpperCase();
        const articleIdQuery =
          typeof req.query.articleId === "string" ? req.query.articleId.trim() : "";
        const photoIdQuery =
          typeof req.query.photoId === "string" ? req.query.photoId.trim() : "";
        const aggregatedCategory =
          context === "ALL"
            ? "ALL"
            : context === "ARTICLE" && !articleIdQuery
              ? "ARTICLE"
              : context === "PHOTO" && !photoIdQuery
                ? "PHOTO"
                : null;
        if (aggregatedCategory) {
          const listed = await listAllPublicRootComments(prisma, {
            event: loaded.event,
            cursor: typeof req.query.cursor === "string" ? req.query.cursor : null,
            limit: req.query.limit,
            viewerUserId: loaded.access.userId || null,
            slug,
            category: aggregatedCategory,
          });
          if (!listed.ok) {
            return res.status(listed.status || 400).json({
              error: listed.error,
              code: listed.code,
            });
          }
          return res.json({
            ...listed,
            settings: mapExchangesSettingsPublic(loaded.event),
            context: aggregatedCategory,
            articleId: null,
            photoId: null,
            targetCommentsClosed: false,
          });
        }
        const target = await resolveCommentTarget(prisma, {
          event: loaded.event,
          context,
          articleId: articleIdQuery || null,
          photoId: photoIdQuery || null,
          forPublicRead: true,
        });
        if (!target.ok) {
          return res.status(target.status).json({
            error: target.error,
            code: target.code,
          });
        }
        const variantRaw =
          typeof req.query.variant === "string"
            ? req.query.variant.trim().toLowerCase()
            : "default";
        const variant = variantRaw === "latest" ? "latest" : "default";
        // Teaser Accueil : discussion générale EVENT uniquement.
        if (variant === "latest" && target.context !== "EVENT") {
          return res.status(400).json({
            error: "Le teaser Accueil ne concerne que la discussion générale.",
            code: "VARIANT_CONTEXT_MISMATCH",
          });
        }
        const listed = await listRootComments(prisma, {
          eventId: loaded.event.id,
          context: target.context,
          articleId: target.articleId,
          photoId: target.photoId,
          cursor: typeof req.query.cursor === "string" ? req.query.cursor : null,
          limit: req.query.limit,
          viewerUserId: loaded.access.userId || null,
          variant,
          slug,
        });
        const targetCommentsClosed =
          target.context === "ARTICLE"
            ? Boolean(target.article?.commentsClosed)
            : target.context === "PHOTO"
              ? Boolean(target.photo?.commentsClosed)
              : false;
        return res.json({
          ...listed,
          settings: mapExchangesSettingsPublic(loaded.event),
          context: target.context,
          articleId: target.articleId,
          photoId: target.photoId,
          /** Fermeture individuelle article/Moment (lecture toujours possible si mode journal OK). */
          targetCommentsClosed,
        });
      } catch (e) {
        console.error("GET /events/slug/:slug/comments", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/slug/:slug/comments/:commentId/replies",
    optionalAuth,
    async (req, res) => {
      try {
        const slug =
          typeof req.params.slug === "string" ? req.params.slug.trim() : "";
        const commentId =
          typeof req.params.commentId === "string"
            ? req.params.commentId.trim()
            : "";
        const loaded = await loadSlugEventAccess(req, slug);
        if (!loaded.ok) {
          return res.status(loaded.status).json({
            error: loaded.error,
            code: loaded.code,
            invitePath: loaded.invitePath,
          });
        }
        const parent = await prisma.eventComment.findUnique({
          where: { id: commentId },
          select: {
            id: true,
            eventId: true,
            context: true,
            articleId: true,
            photoId: true,
            parentId: true,
            status: true,
            deletedBy: true,
          },
        });
        if (!parent || parent.eventId !== loaded.event.id || parent.parentId) {
          return res.status(404).json({ error: "Commentaire introuvable." });
        }
        const target = await resolveCommentTarget(prisma, {
          event: loaded.event,
          context: parent.context,
          articleId: parent.articleId,
          photoId: parent.photoId,
          forPublicRead: true,
        });
        if (!target.ok) {
          return res.status(target.status).json({
            error: target.error,
            code: target.code,
          });
        }
        // Parent accessible : PUBLISHED ou placeholder auteur
        const parentOk =
          parent.status === "PUBLISHED" ||
          (parent.status === "DELETED" && parent.deletedBy === "AUTHOR");
        if (!parentOk) {
          return res.status(404).json({ error: "Commentaire introuvable." });
        }
        const listed = await listReplies(prisma, {
          parentId: parent.id,
          cursor: typeof req.query.cursor === "string" ? req.query.cursor : null,
          limit: req.query.limit,
          viewerUserId: loaded.access.userId || null,
        });
        return res.json(listed);
      } catch (e) {
        console.error("GET .../comments/:commentId/replies", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  // ——— Écriture auth ———
  app.post(
    "/events/slug/:slug/comments",
    requireAuth,
    async (req, res) => {
      try {
        const slug =
          typeof req.params.slug === "string" ? req.params.slug.trim() : "";
        const loaded = await loadSlugEventAccess(req, slug);
        if (!loaded.ok) {
          return res.status(loaded.status).json({
            error: loaded.error,
            code: loaded.code,
            invitePath: loaded.invitePath,
          });
        }
        const user = await prisma.user.findUnique({
          where: { id: req.userId },
          select: {
            id: true,
            emailVerifiedAt: true,
            publicDisplayName: true,
            contributionRulesAcceptedVersion: true,
            contributionsSuspendedAt: true,
            role: true,
          },
        });
        if (!user) {
          return res.status(401).json({ error: "Compte introuvable." });
        }
        const body = req.body ?? {};
        const result = await createComment(prisma, {
          event: loaded.event,
          user,
          context: body.context || "EVENT",
          articleId: body.articleId,
          photoId: body.photoId,
          parentId: null,
          body: body.body,
          asOfficial: Boolean(body.asOfficial),
          honeypot: body.website || body.honeypot,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
            requiredVersion: result.requiredVersion,
            retryAfterSec: result.retryAfterSec,
          });
        }
        return res.status(201).json(result);
      } catch (e) {
        console.error("POST /events/slug/:slug/comments", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/slug/:slug/comments/:commentId/replies",
    requireAuth,
    async (req, res) => {
      try {
        const slug =
          typeof req.params.slug === "string" ? req.params.slug.trim() : "";
        const commentId =
          typeof req.params.commentId === "string"
            ? req.params.commentId.trim()
            : "";
        const loaded = await loadSlugEventAccess(req, slug);
        if (!loaded.ok) {
          return res.status(loaded.status).json({
            error: loaded.error,
            code: loaded.code,
            invitePath: loaded.invitePath,
          });
        }
        const parent = await prisma.eventComment.findUnique({
          where: { id: commentId },
          select: {
            id: true,
            eventId: true,
            context: true,
            articleId: true,
            photoId: true,
          },
        });
        if (!parent || parent.eventId !== loaded.event.id) {
          return res.status(404).json({ error: "Commentaire introuvable." });
        }
        const user = await prisma.user.findUnique({
          where: { id: req.userId },
          select: {
            id: true,
            emailVerifiedAt: true,
            publicDisplayName: true,
            contributionRulesAcceptedVersion: true,
            contributionsSuspendedAt: true,
            role: true,
          },
        });
        if (!user) {
          return res.status(401).json({ error: "Compte introuvable." });
        }
        const body = req.body ?? {};
        const result = await createComment(prisma, {
          event: loaded.event,
          user,
          context: parent.context,
          articleId: parent.articleId,
          photoId: parent.photoId,
          parentId: parent.id,
          body: body.body,
          asOfficial: Boolean(body.asOfficial),
          honeypot: body.website || body.honeypot,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
            requiredVersion: result.requiredVersion,
            retryAfterSec: result.retryAfterSec,
          });
        }
        return res.status(201).json(result);
      } catch (e) {
        console.error("POST .../replies", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.patch(
    "/events/slug/:slug/comments/:commentId",
    requireAuth,
    async (req, res) => {
      try {
        const slug =
          typeof req.params.slug === "string" ? req.params.slug.trim() : "";
        const commentId =
          typeof req.params.commentId === "string"
            ? req.params.commentId.trim()
            : "";
        const loaded = await loadSlugEventAccess(req, slug);
        if (!loaded.ok) {
          return res.status(loaded.status).json({
            error: loaded.error,
            code: loaded.code,
            invitePath: loaded.invitePath,
          });
        }
        const user = await prisma.user.findUnique({
          where: { id: req.userId },
          select: {
            id: true,
            emailVerifiedAt: true,
            publicDisplayName: true,
            contributionRulesAcceptedVersion: true,
            contributionsSuspendedAt: true,
          },
        });
        if (!user) {
          return res.status(401).json({ error: "Compte introuvable." });
        }
        const result = await editComment(prisma, {
          commentId,
          user,
          event: loaded.event,
          body: req.body?.body,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
            requiredVersion: result.requiredVersion,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("PATCH .../comments/:commentId", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.delete(
    "/events/slug/:slug/comments/:commentId",
    requireAuth,
    async (req, res) => {
      try {
        const slug =
          typeof req.params.slug === "string" ? req.params.slug.trim() : "";
        const commentId =
          typeof req.params.commentId === "string"
            ? req.params.commentId.trim()
            : "";
        const loaded = await loadSlugEventAccess(req, slug);
        if (!loaded.ok) {
          return res.status(loaded.status).json({
            error: loaded.error,
            code: loaded.code,
            invitePath: loaded.invitePath,
          });
        }
        const result = await deleteOwnComment(prisma, {
          commentId,
          userId: req.userId,
          eventId: loaded.event.id,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("DELETE .../comments/:commentId", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/slug/:slug/comments/:commentId/report",
    requireAuth,
    async (req, res) => {
      try {
        const slug =
          typeof req.params.slug === "string" ? req.params.slug.trim() : "";
        const commentId =
          typeof req.params.commentId === "string"
            ? req.params.commentId.trim()
            : "";
        const loaded = await loadSlugEventAccess(req, slug);
        if (!loaded.ok) {
          return res.status(loaded.status).json({
            error: loaded.error,
            code: loaded.code,
            invitePath: loaded.invitePath,
          });
        }
        const result = await reportComment(prisma, {
          commentId,
          eventId: loaded.event.id,
          reporterUserId: req.userId,
          reason: req.body?.reason,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.status(201).json({ ok: true });
      } catch (e) {
        console.error("POST .../report", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  // ——— Orga : settings + modération (UI EE.4) ———
  app.get(
    "/events/:eventId/exchanges-settings",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId);
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        // EE.6 — settings toujours disponibles (config même si modes OFF).
        return res.json(mapExchangesOrgaSettingsResponse(loaded.event));
      } catch (e) {
        console.error("GET exchanges-settings", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.patch(
    "/events/:eventId/exchanges-settings",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId);
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const body = req.body ?? {};
        const result = await updateExchangesSettings(prisma, {
          eventId: loaded.event.id,
          actorUserId: req.userId,
          exchangesGeneralMode: body.exchangesGeneralMode,
          exchangesJournalMode: body.exchangesJournalMode,
          exchangesRequirePremoderation: body.exchangesRequirePremoderation,
          miniSiteShowLatestExchanges: body.miniSiteShowLatestExchanges,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json({ ok: true, available: true, settings: result.settings });
      } catch (e) {
        console.error("PATCH exchanges-settings", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.patch(
    "/events/:eventId/articles/:articleId/comments-closed",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId);
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const result = await setTargetCommentsClosed(prisma, {
          eventId: loaded.event.id,
          actorUserId: req.userId,
          target: "ARTICLE",
          targetId: String(req.params.articleId || ""),
          commentsClosed: Boolean(req.body?.commentsClosed),
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("PATCH article comments-closed", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.patch(
    "/events/:eventId/landing/photos/:photoId/comments-closed",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId);
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const result = await setTargetCommentsClosed(prisma, {
          eventId: loaded.event.id,
          actorUserId: req.userId,
          target: "PHOTO",
          targetId: String(req.params.photoId || ""),
          commentsClosed: Boolean(req.body?.commentsClosed),
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("PATCH photo comments-closed", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/:eventId/comments/moderation",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId);
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const reported =
          String(req.query.reported || "").toLowerCase() === "1" ||
          String(req.query.reported || "").toLowerCase() === "true";
        const listed = await listModerationComments(prisma, {
          eventId: loaded.event.id,
          viewerUserId: req.userId,
          status:
            typeof req.query.status === "string" ? req.query.status : "ALL",
          context:
            typeof req.query.context === "string" ? req.query.context : "ALL",
          reported,
          q: typeof req.query.q === "string" ? req.query.q : "",
          cursor:
            typeof req.query.cursor === "string" ? req.query.cursor : null,
          limit: req.query.limit,
        });
        if (!listed.ok) {
          return res.status(listed.status || 400).json({
            error: listed.error,
            code: listed.code,
          });
        }
        return res.json(listed);
      } catch (e) {
        console.error("GET comments/moderation", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/:eventId/comments/moderation/counters",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId);
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const counters = await getModerationCounters(prisma, {
          eventId: loaded.event.id,
        });
        return res.json({ ok: true, counters });
      } catch (e) {
        console.error("GET comments/moderation/counters", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  function moderationActionHandler(action) {
    return async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId);
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const actor = await prisma.user.findUnique({
          where: { id: req.userId },
          select: { role: true },
        });
        const result = await moderateCommentStatus(prisma, {
          commentId: String(req.params.commentId || ""),
          eventId: loaded.event.id,
          actorUserId: req.userId,
          action,
          reason: req.body?.reason,
          isPlatformAdmin:
            String(actor?.role || "").toUpperCase() === "ADMIN",
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        // EE.5 — actions restrictives orga → ModerationDecision réelle.
        let organizerDecision = null;
        if (["REJECT", "HIDE", "DELETE"].includes(action)) {
          const commentRow = await prisma.eventComment.findUnique({
            where: { id: String(req.params.commentId || "") },
            select: { id: true, authorUserId: true },
          });
          const recorded = await adminMod.recordOrganizerRestrictiveDecision(
            prisma,
            {
              actorUserId: req.userId,
              eventId: loaded.event.id,
              commentId: commentRow?.id || null,
              subjectUserId: commentRow?.authorUserId || null,
              nature: action,
              reason: req.body?.reason,
              notify: req.body?.notify !== false,
            },
          );
          organizerDecision = recorded.decision;
          result.organizerDecision = organizerDecision;
          result.communication = recorded.communication;
        }
        return res.json(result);
      } catch (e) {
        console.error(`moderation ${action}`, e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    };
  }

  app.post(
    "/events/:eventId/comments/:commentId/approve",
    requireAuth,
    moderationActionHandler("APPROVE"),
  );
  app.post(
    "/events/:eventId/comments/:commentId/reject",
    requireAuth,
    moderationActionHandler("REJECT"),
  );
  app.post(
    "/events/:eventId/comments/:commentId/hide",
    requireAuth,
    moderationActionHandler("HIDE"),
  );
  app.post(
    "/events/:eventId/comments/:commentId/restore",
    requireAuth,
    moderationActionHandler("RESTORE"),
  );
  app.post(
    "/events/:eventId/comments/:commentId/moderate-delete",
    requireAuth,
    moderationActionHandler("DELETE"),
  );

  app.post(
    "/events/:eventId/comments/:commentId/pin",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId, {
          allowPlatformAdmin: false,
        });
        if (!loaded.ok) {
          // Admin plateforme : pas de pin auto (brief §18)
          const asAdmin = await assertEventOwnedByOrPlatformAdmin(
            String(req.params.eventId || ""),
            req.userId,
          );
          if (asAdmin.ok) {
            const ownedOnly = await assertEventOwnedBy(
              String(req.params.eventId || ""),
              req.userId,
            );
            if (!ownedOnly.ok) {
              return res.status(403).json({
                error:
                  "L’épinglage est réservé à l’organisateur de l’événement.",
                code: "PIN_ORG_ONLY",
              });
            }
          }
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const result = await setCommentPinned(prisma, {
          commentId: String(req.params.commentId || ""),
          eventId: loaded.event.id,
          actorUserId: req.userId,
          pin: true,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST pin", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/comments/:commentId/unpin",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId, {
          allowPlatformAdmin: false,
        });
        if (!loaded.ok) {
          const asAdmin = await assertEventOwnedByOrPlatformAdmin(
            String(req.params.eventId || ""),
            req.userId,
          );
          if (asAdmin.ok) {
            const ownedOnly = await assertEventOwnedBy(
              String(req.params.eventId || ""),
              req.userId,
            );
            if (!ownedOnly.ok) {
              return res.status(403).json({
                error:
                  "L’épinglage est réservé à l’organisateur de l’événement.",
                code: "PIN_ORG_ONLY",
              });
            }
          }
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const result = await setCommentPinned(prisma, {
          commentId: String(req.params.commentId || ""),
          eventId: loaded.event.id,
          actorUserId: req.userId,
          pin: false,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST unpin", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/:eventId/comment-blocks",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId, {
          allowPlatformAdmin: false,
        });
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const listed = await listEventCommentBlocks(prisma, {
          eventId: loaded.event.id,
        });
        if (!listed.ok) {
          return res.status(listed.status || 400).json({
            error: listed.error,
            code: listed.code,
          });
        }
        return res.json(listed);
      } catch (e) {
        console.error("GET comment-blocks", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/comment-blocks",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId, {
          allowPlatformAdmin: false,
        });
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const blockedUserId = String(req.body?.userId || "");
        const result = await blockUserOnEvent(prisma, {
          eventId: loaded.event.id,
          userId: blockedUserId,
          actorUserId: req.userId,
          reason: req.body?.reason,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        let organizerDecision = null;
        let communication = null;
        if (!result.alreadyBlocked) {
          const recorded = await adminMod.recordOrganizerRestrictiveDecision(
            prisma,
            {
              actorUserId: req.userId,
              eventId: loaded.event.id,
              subjectUserId: blockedUserId,
              nature: "EVENT_COMMENT_BLOCK",
              reason: req.body?.reason,
              targetType: "USER_EVENT_BLOCK",
              targetId: blockedUserId,
              notify: req.body?.notify !== false,
            },
          );
          organizerDecision = recorded.decision;
          communication = recorded.communication;
        }
        return res.status(201).json({
          ok: true,
          blockId: result.block?.id,
          alreadyBlocked: Boolean(result.alreadyBlocked),
          organizerDecision,
          communication,
        });
      } catch (e) {
        console.error("POST comment-blocks", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.delete(
    "/events/:eventId/comment-blocks/:userId",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId, {
          allowPlatformAdmin: false,
        });
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const result = await unblockUserOnEvent(prisma, {
          eventId: loaded.event.id,
          userId: String(req.params.userId || ""),
          actorUserId: req.userId,
        });
        return res.json(result);
      } catch (e) {
        console.error("DELETE comment-blocks", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/:eventId/comments/:commentId/reports",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId);
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const listed = await listCommentReportsForOrga(prisma, {
          eventId: loaded.event.id,
          commentId: String(req.params.commentId || ""),
        });
        if (!listed.ok) {
          return res.status(listed.status || 400).json({
            error: listed.error,
            code: listed.code,
          });
        }
        return res.json(listed);
      } catch (e) {
        console.error("GET comment reports", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/comment-reports/:reportId/review",
    requireAuth,
    async (req, res) => {
      try {
        const loaded = await loadOwnedEvent(req, req.params.eventId);
        if (!loaded.ok) {
          return res.status(loaded.status).json({ error: loaded.error });
        }
        const result = await reviewCommentReport(prisma, {
          eventId: loaded.event.id,
          reportId: String(req.params.reportId || ""),
          actorUserId: req.userId,
          status: String(req.body?.status || "").toUpperCase(),
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST comment-reports review", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  /** Publication / réponse officielle depuis l’admin événement (ownership, pas soft-gate slug). */
  async function orgaPublishHandler(req, res, { parentId }) {
    const loaded = await loadOwnedEvent(req, req.params.eventId, {
      allowPlatformAdmin: false,
    });
    if (!loaded.ok) {
      return res.status(loaded.status).json({ error: loaded.error });
    }
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        emailVerifiedAt: true,
        publicDisplayName: true,
        contributionRulesAcceptedVersion: true,
        contributionsSuspendedAt: true,
        role: true,
      },
    });
    if (!user) {
      return res.status(401).json({ error: "Compte introuvable." });
    }
    const body = req.body ?? {};
    /** @type {any} */
    let context = body.context || "EVENT";
    /** @type {any} */
    let articleId = body.articleId;
    /** @type {any} */
    let photoId = body.photoId;
    let resolvedParentId = parentId;

    if (parentId) {
      const parent = await prisma.eventComment.findUnique({
        where: { id: parentId },
        select: {
          id: true,
          eventId: true,
          context: true,
          articleId: true,
          photoId: true,
        },
      });
      if (!parent || parent.eventId !== loaded.event.id) {
        return res.status(404).json({ error: "Commentaire introuvable." });
      }
      context = parent.context;
      articleId = parent.articleId;
      photoId = parent.photoId;
      resolvedParentId = parent.id;
    }

    const result = await createComment(prisma, {
      event: loaded.event,
      user,
      context,
      articleId,
      photoId,
      parentId: resolvedParentId,
      body: body.body,
      asOfficial: body.asOfficial !== false,
      honeypot: body.website || body.honeypot,
    });
    if (!result.ok) {
      return res.status(result.status || 400).json({
        error: result.error,
        code: result.code,
        requiredVersion: result.requiredVersion,
        retryAfterSec: result.retryAfterSec,
      });
    }
    return res.status(201).json(result);
  }

  app.post(
    "/events/:eventId/comments/official",
    requireAuth,
    async (req, res) => {
      try {
        return await orgaPublishHandler(req, res, { parentId: null });
      } catch (e) {
        console.error("POST comments/official", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/comments/:commentId/official-reply",
    requireAuth,
    async (req, res) => {
      try {
        return await orgaPublishHandler(req, res, {
          parentId: String(req.params.commentId || ""),
        });
      } catch (e) {
        console.error("POST comments/official-reply", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  // ——— Admin plateforme : suspension contributions (EE.1 + EE.5 motif/décision) ———
  app.post(
    "/internal/users/:userId/contributions-suspend",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await adminMod.platformSetContributionsSuspended(prisma, {
          userId: String(req.params.userId || ""),
          actorUserId: req.userId,
          suspend: true,
          reason: body.reason,
          notify: body.notify !== false,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("contributions-suspend", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/users/:userId/contributions-unsuspend",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await adminMod.platformSetContributionsSuspended(prisma, {
          userId: String(req.params.userId || ""),
          actorUserId: req.userId,
          suspend: false,
          reason: body.reason || "Rétablissement des droits de contribution",
          notify: body.notify !== false,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("contributions-unsuspend", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  // ——— EE.5 — Modération plateforme (rubrique admin-internal) ———
  // Continuité dossiers/RGPD : routes admin ci-dessous restent accessibles
  // EE.6 — requireAdmin seul (pas de verrou global).

  app.get(
    "/internal/moderation/availability",
    requireAuth,
    requireAdmin,
    (_req, res) => {
      return res.json(adminMod.mapModerationAdminAvailability());
    },
  );

  app.get(
    "/internal/moderation/counters",
    requireAuth,
    requireAdmin,
    async (_req, res) => {
      try {
        const counters = await adminMod.getPlatformModerationCounters(prisma);
        const availability = adminMod.mapModerationAdminAvailability();
        return res.json({
          ok: true,
          ...availability,
          counters,
        });
      } catch (e) {
        console.error("GET internal/moderation/counters", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/internal/moderation/comments",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const result = await adminMod.listPlatformComments(prisma, {
          eventId: req.query.eventId,
          organizerUserId: req.query.organizerUserId,
          context: req.query.context,
          status: req.query.status,
          publicDisplayName: req.query.publicDisplayName,
          reportedOnly:
            String(req.query.reported || "").toLowerCase() === "1" ||
            String(req.query.reported || "").toLowerCase() === "true",
          createdFrom: req.query.createdFrom,
          createdTo: req.query.createdTo,
          page: req.query.page,
          limit: req.query.limit,
        });
        return res.json(result);
      } catch (e) {
        console.error("GET internal/moderation/comments", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/comments/:commentId/:action",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const action = String(req.params.action || "").toUpperCase();
        const body = req.body ?? {};
        const result = await adminMod.platformModerateComment(prisma, {
          commentId: String(req.params.commentId || ""),
          actorUserId: req.userId,
          action,
          reason: body.reason,
          notify: body.notify !== false,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST internal/moderation/comments action", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/internal/moderation/reports",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const result = await adminMod.listPlatformOrdinaryReports(prisma, {
          status: req.query.status,
          page: req.query.page,
          limit: req.query.limit,
        });
        return res.json(result);
      } catch (e) {
        console.error("GET internal/moderation/reports", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/internal/moderation/suspended-users",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const result = await adminMod.listSuspendedContributionUsers(prisma, {
          page: req.query.page,
          limit: req.query.limit,
        });
        return res.json(result);
      } catch (e) {
        console.error("GET internal/moderation/suspended-users", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/events/:eventId/restrict-exchanges",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await adminMod.setEventExchangesAdminRestriction(prisma, {
          eventId: String(req.params.eventId || ""),
          actorUserId: req.userId,
          scope: body.scope,
          mode: body.mode,
          reason: body.reason,
          notifyOrganizer: body.notify !== false,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST restrict-exchanges", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/events/:eventId/lift-exchanges-restriction",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await adminMod.liftEventExchangesAdminRestriction(prisma, {
          eventId: String(req.params.eventId || ""),
          actorUserId: req.userId,
          reason: body.reason,
          notifyOrganizer: body.notify !== false,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST lift-exchanges-restriction", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/internal/moderation/illicit-reports",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const result = await adminMod.listIllicitContentReports(prisma, {
          status: req.query.status,
          page: req.query.page,
          limit: req.query.limit,
        });
        return res.json(result);
      } catch (e) {
        console.error("GET illicit-reports", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/internal/moderation/illicit-reports/:reportId",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const result = await adminMod.getIllicitContentReport(prisma, {
          reportId: String(req.params.reportId || ""),
          actorUserId: req.userId,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("GET illicit-report", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/illicit-reports/:reportId",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await adminMod.updateIllicitContentReport(prisma, {
          reportId: String(req.params.reportId || ""),
          actorUserId: req.userId,
          status: body.status,
          decisionNotes: body.decisionNotes,
          notifyReporter: body.notify !== false,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST illicit-report", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/internal/moderation/appeals",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const result = await adminMod.listModerationAppeals(prisma, {
          status: req.query.status,
          page: req.query.page,
          limit: req.query.limit,
        });
        return res.json(result);
      } catch (e) {
        console.error("GET appeals", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/appeals/:appealId/review",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await adminMod.reviewModerationAppeal(prisma, {
          appealId: String(req.params.appealId || ""),
          actorUserId: req.userId,
          status: body.status,
          finalDecisionNote: body.finalDecisionNote,
          notify: body.notify !== false,
          applyRemediation: body.applyRemediation === true,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST appeal review", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  // Simulation conservation — accessible admin (obligation RGPD).
  app.get(
    "/internal/moderation/retention-simulation",
    requireAuth,
    requireAdmin,
    async (_req, res) => {
      try {
        const result = await adminMod.simulateRetentionPurge(prisma);
        return res.json(result);
      } catch (e) {
        console.error("GET retention-simulation", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/users/:userId/exchanges-deletion-preview",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const result = await adminMod.prepareAccountExchangesDeletion(prisma, {
          userId: String(req.params.userId || ""),
          dryRun: true,
          actorUserId: req.userId,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST exchanges-deletion-preview", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  // Exécution destructive protégée (confirmPhrase + requireAdmin) — jamais auto.
  app.post(
    "/internal/moderation/users/:userId/exchanges-deletion-execute",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await adminMod.prepareAccountExchangesDeletion(prisma, {
          userId: String(req.params.userId || ""),
          dryRun: false,
          actorUserId: req.userId,
          confirmPhrase: body.confirmPhrase,
        });
        if (!result.ok) {
          return res.status(result.status || 400).json({
            error: result.error,
            code: result.code,
          });
        }
        return res.json(result);
      } catch (e) {
        console.error("POST exchanges-deletion-execute", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  // Signalement illicite public (sans compte).
  app.post("/public/illicit-content-reports", async (req, res) => {
    try {
      const body = req.body ?? {};
      const result = await adminMod.submitIllicitContentReport(prisma, {
        commentId: body.commentId,
        eventId: body.eventId,
        contentContext: body.contentContext,
        contentLocator: body.contentLocator,
        explanation: body.explanation,
        additionalInfo: body.additionalInfo,
        contactEmail: body.contactEmail,
        contactName: body.contactName,
        minorAbuseException: body.minorAbuseException === true,
        declareGoodFaith: body.declareGoodFaith,
        honeypot: body.website || body.honeypot || body.company_url,
        ip: req.ip || req.headers["x-forwarded-for"] || null,
        userAgent: req.headers["user-agent"] || null,
      });
      if (!result.ok) {
        return res.status(result.status || 400).json({
          error: result.error,
          code: result.code,
        });
      }
      return res.status(201).json({
        ok: true,
        reference: result.reference,
        message: result.message,
        duplicate: Boolean(result.duplicate),
        acknowledgement: result.acknowledgement || null,
      });
    } catch (e) {
      console.error("POST public/illicit-content-reports", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  // Recours — utilisateur authentifié concerné uniquement.
  app.post("/me/moderation-appeals", requireAuth, async (req, res) => {
    try {
      const body = req.body ?? {};
      const result = await adminMod.fileModerationAppeal(prisma, {
        decisionId: String(body.decisionId || ""),
        appellantUserId: req.userId,
        motive: body.motive,
      });
      if (!result.ok) {
        return res.status(result.status || 400).json({
          error: result.error,
          code: result.code,
        });
      }
      return res.status(result.alreadyOpen ? 200 : 201).json(result);
    } catch (e) {
      console.error("POST me/moderation-appeals", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.get("/me/moderation-appeals", requireAuth, async (req, res) => {
    try {
      const rows = await prisma.moderationAppeal.findMany({
        where: { appellantUserId: req.userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { decision: true },
      });
      return res.json({
        ok: true,
        appeals: rows.map((a) => ({
          ...adminMod.mapAppealJson(a),
          decision: adminMod.mapDecisionJson(a.decision),
        })),
      });
    } catch (e) {
      console.error("GET me/moderation-appeals", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.get("/me/moderation-decisions", requireAuth, async (req, res) => {
    try {
      const result = await adminMod.listMyModerationDecisions(prisma, {
        userId: req.userId,
      });
      return res.json(result);
    } catch (e) {
      console.error("GET me/moderation-decisions", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  function sendModerationResult(res, result) {
    if (!result.ok) {
      return res.status(result.status || 400).json({
        error: result.error,
        code: result.code,
      });
    }
    return res.json(result);
  }

  app.get(
    "/internal/moderation/events/:eventId/contents",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const result = await contentMod.getEventModerationContents(
          prisma,
          String(req.params.eventId || ""),
        );
        return sendModerationResult(res, result);
      } catch (e) {
        console.error("GET moderation event contents", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/events/:eventId/unpublish",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await contentMod.unpublishEvent(prisma, {
          eventId: String(req.params.eventId || ""),
          actorUserId: req.userId,
          reason: body.reason,
        });
        return sendModerationResult(res, result);
      } catch (e) {
        console.error("POST unpublish event", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/articles/:articleId/hide",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await contentMod.hideArticle(prisma, {
          articleId: String(req.params.articleId || ""),
          eventId: body.eventId,
          actorUserId: req.userId,
          reason: body.reason,
        });
        return sendModerationResult(res, result);
      } catch (e) {
        console.error("POST hide article", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/messages/:messageId/hide",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await contentMod.hideMessage(prisma, {
          messageId: String(req.params.messageId || ""),
          eventId: body.eventId,
          actorUserId: req.userId,
          reason: body.reason,
        });
        return sendModerationResult(res, result);
      } catch (e) {
        console.error("POST hide message", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/photos/:photoId/hide",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await contentMod.hidePhoto(prisma, {
          photoId: String(req.params.photoId || ""),
          eventId: body.eventId,
          actorUserId: req.userId,
          reason: body.reason,
        });
        return sendModerationResult(res, result);
      } catch (e) {
        console.error("POST hide photo", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/contributions/:contributionId/hide",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await contentMod.hideContribution(prisma, {
          contributionId: String(req.params.contributionId || ""),
          actorUserId: req.userId,
          reason: body.reason,
        });
        return sendModerationResult(res, result);
      } catch (e) {
        console.error("POST hide contribution", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/internal/moderation/word-terms/hide",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body ?? {};
        const result = await contentMod.hideWordTerm(prisma, {
          pollId: body.pollId,
          term: body.term,
          actorUserId: req.userId,
          reason: body.reason,
        });
        return sendModerationResult(res, result);
      } catch (e) {
        console.error("POST hide word term", e);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );
}

module.exports = {
  registerEventCommentRoutes,
  EVENT_COMMENT_SELECT,
};
