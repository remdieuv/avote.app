/**
 * V1I — routes organisateur et participant du Quiz avancé.
 * Libre-service ouvert. Live animé fermé tant que V1I.D n’est pas développé.
 */

const { assertEventOwnedBy } = require("./eventAccess");
const { PLAY_DISABLED_MESSAGE } = require("./advancedQuizEngine");
const { normalizeConsultationMode } = require("./consultationMode");
const {
  listEventQuizzes,
  loadQuizForOwner,
  serializeQuiz,
  createAdvancedQuiz,
  updateAdvancedQuiz,
  createMemberQuestion,
  updateMemberQuestion,
  deleteMemberQuestion,
  reorderMemberQuestions,
  duplicateMemberQuestion,
  copyIndependentQuizQuestion,
  transitionAdvancedQuiz,
  duplicateAdvancedQuiz,
  deleteAdvancedQuiz,
  reorderEventPlaylist,
} = require("./advancedQuizService");
const {
  listParticipantQuizzes,
  getParticipantQuizHome,
  startParticipantAttempt,
  getParticipantPlay,
  submitParticipantAnswer,
  continueParticipantPlay,
  openSelfServiceQuiz,
  pauseSelfServiceQuiz,
  finishSelfServiceQuiz,
  closeSelfServiceQuiz,
  setSelfServiceQuizVisible,
  LIVE_DISABLED_MESSAGE,
} = require("./advancedQuizPlay");

/**
 * @param {import("express").Express} app
 * @param {{ prisma: object; requireAuth: Function }} deps
 */
function registerAdvancedQuizRoutes(app, deps) {
  const { prisma, requireAuth, optionalAuth, notifyEventLive } = deps;
  const maybeAuth = optionalAuth || ((_req, _res, next) => next());

  function pingLive(eventId) {
    if (typeof notifyEventLive === "function" && eventId) {
      void notifyEventLive(eventId);
    }
  }

  async function pingLiveBySlug(slug) {
    const value = String(slug || "").trim();
    if (!value) return;
    const event = await prisma.event.findUnique({
      where: { slug: value },
      select: { id: true },
    });
    if (event?.id) pingLive(event.id);
  }

  async function owned(req, res) {
    const eventId = String(req.params.eventId || "").trim();
    const check = await assertEventOwnedBy(eventId, req.userId);
    if (!check.ok) {
      res.status(check.status).json({ error: "Événement introuvable." });
      return null;
    }
    return eventId;
  }

  function send(res, result) {
    if (!result.ok) {
      const payload = { error: result.error };
      if (result.code) payload.code = result.code;
      return res.status(result.status || 400).json(payload);
    }
    return res.json(result);
  }

  app.get("/events/:eventId/advanced-quizzes", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      const quizzes = await listEventQuizzes(prisma, eventId);
      return res.json({
        quizzes,
        playEnabled: false,
        selfServicePlayEnabled: true,
        livePlayEnabled: false,
      });
    } catch (error) {
      console.error("GET advanced-quizzes", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.post("/events/:eventId/advanced-quizzes", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      const result = await createAdvancedQuiz(prisma, {
        eventId,
        title: req.body?.title,
        description: req.body?.description,
      });
      if (!result.ok) return res.status(result.status).json({ error: result.error });
      return res.status(201).json(result);
    } catch (error) {
      console.error("POST advanced-quizzes", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.get("/events/:eventId/advanced-quizzes/:quizId", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      const quiz = await loadQuizForOwner(prisma, eventId, req.params.quizId);
      if (!quiz) return res.status(404).json({ error: "Quiz introuvable." });
      return res.json({
        quiz: serializeQuiz(quiz, { includeQuestions: true, revealCorrect: true }),
        playEnabled: false,
        selfServicePlayEnabled: true,
        livePlayEnabled: false,
      });
    } catch (error) {
      console.error("GET advanced-quiz", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.patch("/events/:eventId/advanced-quizzes/:quizId", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      return send(
        res,
        await updateAdvancedQuiz(prisma, {
          eventId,
          quizId: req.params.quizId,
          body: req.body || {},
        }),
      );
    } catch (error) {
      console.error("PATCH advanced-quiz", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.delete("/events/:eventId/advanced-quizzes/:quizId", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      return send(
        res,
        await deleteAdvancedQuiz(prisma, {
          eventId,
          quizId: req.params.quizId,
        }),
      );
    } catch (error) {
      console.error("DELETE advanced-quiz", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/questions",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await createMemberQuestion(prisma, {
            eventId,
            quizId: req.params.quizId,
            body: req.body || {},
          }),
        );
      } catch (error) {
        console.error("POST advanced-quiz question", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.patch(
    "/events/:eventId/advanced-quizzes/:quizId/questions/:questionId",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await updateMemberQuestion(prisma, {
            eventId,
            quizId: req.params.quizId,
            questionId: req.params.questionId,
            body: req.body || {},
          }),
        );
      } catch (error) {
        console.error("PATCH advanced-quiz question", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.delete(
    "/events/:eventId/advanced-quizzes/:quizId/questions/:questionId",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await deleteMemberQuestion(prisma, {
            eventId,
            quizId: req.params.quizId,
            questionId: req.params.questionId,
          }),
        );
      } catch (error) {
        console.error("DELETE advanced-quiz question", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/questions/reorder",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await reorderMemberQuestions(prisma, {
            eventId,
            quizId: req.params.quizId,
            questionIds: req.body?.questionIds,
          }),
        );
      } catch (error) {
        console.error("reorder advanced-quiz questions", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/questions/:questionId/duplicate",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await duplicateMemberQuestion(prisma, {
            eventId,
            quizId: req.params.quizId,
            questionId: req.params.questionId,
          }),
        );
      } catch (error) {
        console.error("duplicate advanced-quiz question", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/questions/copy-independent",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await copyIndependentQuizQuestion(prisma, {
            eventId,
            quizId: req.params.quizId,
            pollId: req.body?.pollId,
          }),
        );
      } catch (error) {
        console.error("copy independent quiz", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/transition",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        const action = String(req.body?.action || "").toUpperCase();
        if (action === "LAUNCH") {
          const event = await prisma.event.findUnique({
            where: { id: eventId },
            select: { consultationMode: true },
          });
          const selfService =
            normalizeConsultationMode(event?.consultationMode) === "SELF_SERVICE";
          if (!selfService) {
            return res.status(403).json({
              error: LIVE_DISABLED_MESSAGE,
              code: "ADVANCED_QUIZ_LIVE_DISABLED",
            });
          }
          return send(
            res,
            await transitionAdvancedQuiz(prisma, {
              eventId,
              quizId: req.params.quizId,
              action,
              allowLaunch: true,
            }),
          );
        }
        return send(
          res,
          await transitionAdvancedQuiz(prisma, {
            eventId,
            quizId: req.params.quizId,
            action,
          }),
        );
      } catch (error) {
        console.error("transition advanced-quiz", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/duplicate",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        const result = await duplicateAdvancedQuiz(prisma, {
          eventId,
          quizId: req.params.quizId,
        });
        if (!result.ok) return res.status(result.status).json({ error: result.error });
        return res.status(201).json(result);
      } catch (error) {
        console.error("duplicate advanced-quiz", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/:eventId/advanced-quizzes/:quizId/preview",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        const quiz = await loadQuizForOwner(prisma, eventId, req.params.quizId);
        if (!quiz) return res.status(404).json({ error: "Quiz introuvable." });
        return res.json({
          preview: true,
          participationCreated: false,
          capacityConsumed: false,
          quiz: serializeQuiz(quiz, { includeQuestions: true, revealCorrect: true }),
        });
      } catch (error) {
        console.error("preview advanced-quiz", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.patch("/events/:eventId/questions-playlist/reorder", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      return send(
        res,
        await reorderEventPlaylist(prisma, {
          eventId,
          items: req.body?.items,
        }),
      );
    } catch (error) {
      console.error("questions-playlist reorder", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/self-service/open",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        const result = await openSelfServiceQuiz(prisma, {
          eventId,
          quizId: req.params.quizId,
        });
        if (result.ok) pingLive(eventId);
        return send(res, result);
      } catch (error) {
        console.error("open advanced-quiz SS", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/self-service/pause",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        const result = await pauseSelfServiceQuiz(prisma, {
          eventId,
          quizId: req.params.quizId,
        });
        if (result.ok) pingLive(eventId);
        return send(res, result);
      } catch (error) {
        console.error("pause advanced-quiz SS", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/self-service/finish",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        const result = await finishSelfServiceQuiz(prisma, {
          eventId,
          quizId: req.params.quizId,
        });
        if (result.ok) pingLive(eventId);
        return send(res, result);
      } catch (error) {
        console.error("finish advanced-quiz SS", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/self-service/close",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        const result = await closeSelfServiceQuiz(prisma, {
          eventId,
          quizId: req.params.quizId,
        });
        if (result.ok) pingLive(eventId);
        return send(res, result);
      } catch (error) {
        console.error("close advanced-quiz SS", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/advanced-quizzes/:quizId/self-service/visibility",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        const result = await setSelfServiceQuizVisible(prisma, {
          eventId,
          quizId: req.params.quizId,
          visible: req.body?.visible,
        });
        if (result.ok) pingLive(eventId);
        return send(res, result);
      } catch (error) {
        console.error("visibility advanced-quiz SS", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  function playInput(req) {
    return {
      slug: req.params.slug,
      quizId: req.params.quizId,
      attemptId: req.params.attemptId,
      req,
      userId: req.userId || null,
      voterSessionId: req.body?.voterSessionId || req.query?.voterSessionId,
      chosenPseudo: req.body?.chosenPseudo,
      intent: req.body?.intent,
      questionId: req.body?.questionId,
      optionIds: req.body?.optionIds,
    };
  }

  app.get(
    "/events/slug/:slug/advanced-quizzes",
    maybeAuth,
    async (req, res) => {
      try {
        return send(res, await listParticipantQuizzes(prisma, playInput(req)));
      } catch (error) {
        console.error("GET participant advanced-quizzes", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/slug/:slug/advanced-quizzes/:quizId",
    maybeAuth,
    async (req, res) => {
      try {
        return send(res, await getParticipantQuizHome(prisma, playInput(req)));
      } catch (error) {
        console.error("GET participant advanced-quiz", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/slug/:slug/advanced-quizzes/:quizId/attempts",
    maybeAuth,
    async (req, res) => {
      try {
        const result = await startParticipantAttempt(prisma, playInput(req));
        if (result.ok) await pingLiveBySlug(req.params.slug);
        return send(res, result);
      } catch (error) {
        console.error("POST participant advanced-quiz attempt", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/slug/:slug/advanced-quizzes/:quizId/attempts/:attemptId",
    maybeAuth,
    async (req, res) => {
      try {
        return send(res, await getParticipantPlay(prisma, playInput(req)));
      } catch (error) {
        console.error("GET participant advanced-quiz play", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/slug/:slug/advanced-quizzes/:quizId/attempts/:attemptId/answer",
    maybeAuth,
    async (req, res) => {
      try {
        const result = await submitParticipantAnswer(prisma, playInput(req));
        if (result.ok && result.play?.finished) await pingLiveBySlug(req.params.slug);
        return send(res, result);
      } catch (error) {
        console.error("POST participant advanced-quiz answer", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/slug/:slug/advanced-quizzes/:quizId/attempts/:attemptId/continue",
    maybeAuth,
    async (req, res) => {
      try {
        return send(res, await continueParticipantPlay(prisma, playInput(req)));
      } catch (error) {
        console.error("POST participant advanced-quiz continue", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  const refusePlay = (_req, res) =>
    res.status(403).json({
      error: PLAY_DISABLED_MESSAGE,
      code: "ADVANCED_QUIZ_PLAY_DISABLED",
    });

  app.post("/advanced-quizzes/:quizId/attempts", refusePlay);
  app.post("/advanced-quizzes/:quizId/attempts/:attemptId/answer", refusePlay);
  app.get("/advanced-quizzes/:quizId/play", refusePlay);
}
module.exports = { registerAdvancedQuizRoutes };
