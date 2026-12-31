/**
 * V1J.A — routes organisateur du module Concours.
 * Aucune route participant : le parcours de participation relève de V1J.B.
 */

const { assertEventOwnedBy } = require("./eventAccess");
const {
  listEventContests,
  loadContestForOwner,
  serializeContest,
  createContest,
  updateContest,
  regenerateContestRules,
  validateContestRules,
  markContestReady,
  createContestQuestion,
  updateContestQuestion,
  deleteContestQuestion,
  importContestQuestions,
  duplicateContest,
  deleteContest,
} = require("./contestService");

/**
 * @param {import("express").Express} app
 * @param {{ prisma: object; requireAuth: Function }} deps
 */
function registerContestRoutes(app, deps) {
  const { prisma, requireAuth } = deps;

  async function owned(req, res) {
    const eventId = String(req.params.eventId || "").trim();
    const check = await assertEventOwnedBy(eventId, req.userId);
    if (!check.ok) {
      res.status(check.status).json({ error: "Événement introuvable." });
      return null;
    }
    return eventId;
  }

  function send(res, result, status = 200) {
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.status(status).json(result);
  }

  app.get("/events/:eventId/contests", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      const contests = await listEventContests(prisma, eventId);
      return res.json({ contests });
    } catch (error) {
      console.error("GET contests", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.post("/events/:eventId/contests", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      return send(
        res,
        await createContest(prisma, {
          eventId,
          title: req.body?.title,
          description: req.body?.description,
        }),
        201,
      );
    } catch (error) {
      console.error("POST contests", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.get("/events/:eventId/contests/:contestId", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      const contest = await loadContestForOwner(prisma, eventId, req.params.contestId);
      if (!contest) return res.status(404).json({ error: "Concours introuvable." });
      return res.json({ contest: serializeContest(contest) });
    } catch (error) {
      console.error("GET contest", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.patch("/events/:eventId/contests/:contestId", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      try {
        return send(
          res,
          await updateContest(prisma, {
            eventId,
            contestId: req.params.contestId,
            body: req.body || {},
          }),
        );
      } catch (error) {
        if (error?.contestFail) return send(res, error.contestFail);
        throw error;
      }
    } catch (error) {
      console.error("PATCH contest", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.delete("/events/:eventId/contests/:contestId", requireAuth, async (req, res) => {
    try {
      const eventId = await owned(req, res);
      if (!eventId) return;
      return send(
        res,
        await deleteContest(prisma, {
          eventId,
          contestId: req.params.contestId,
        }),
      );
    } catch (error) {
      console.error("DELETE contest", error);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });

  app.post(
    "/events/:eventId/contests/:contestId/duplicate",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await duplicateContest(prisma, {
            eventId,
            contestId: req.params.contestId,
          }),
          201,
        );
      } catch (error) {
        console.error("duplicate contest", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.get(
    "/events/:eventId/contests/:contestId/preview",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        const contest = await loadContestForOwner(prisma, eventId, req.params.contestId);
        if (!contest) return res.status(404).json({ error: "Concours introuvable." });
        return res.json({
          preview: true,
          participationCreated: false,
          contest: serializeContest(contest),
        });
      } catch (error) {
        console.error("preview contest", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/contests/:contestId/rules/generate",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await regenerateContestRules(prisma, {
            eventId,
            contestId: req.params.contestId,
          }),
        );
      } catch (error) {
        console.error("generate contest rules", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/contests/:contestId/rules/validate",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await validateContestRules(prisma, {
            eventId,
            contestId: req.params.contestId,
            body: req.body || {},
          }),
        );
      } catch (error) {
        console.error("validate contest rules", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/contests/:contestId/ready",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await markContestReady(prisma, {
            eventId,
            contestId: req.params.contestId,
          }),
        );
      } catch (error) {
        console.error("ready contest", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/contests/:contestId/questions/bulk",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await importContestQuestions(prisma, {
            eventId,
            contestId: req.params.contestId,
            body: req.body || {},
          }),
          201,
        );
      } catch (error) {
        console.error("POST contest questions bulk", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.post(
    "/events/:eventId/contests/:contestId/questions",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await createContestQuestion(prisma, {
            eventId,
            contestId: req.params.contestId,
            body: req.body || {},
          }),
          201,
        );
      } catch (error) {
        console.error("POST contest question", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.patch(
    "/events/:eventId/contests/:contestId/questions/:questionId",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await updateContestQuestion(prisma, {
            eventId,
            contestId: req.params.contestId,
            questionId: req.params.questionId,
            body: req.body || {},
          }),
        );
      } catch (error) {
        console.error("PATCH contest question", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );

  app.delete(
    "/events/:eventId/contests/:contestId/questions/:questionId",
    requireAuth,
    async (req, res) => {
      try {
        const eventId = await owned(req, res);
        if (!eventId) return;
        return send(
          res,
          await deleteContestQuestion(prisma, {
            eventId,
            contestId: req.params.contestId,
            questionId: req.params.questionId,
          }),
        );
      } catch (error) {
        console.error("DELETE contest question", error);
        return res.status(500).json({ error: "Erreur serveur." });
      }
    },
  );
}

module.exports = { registerContestRoutes };
