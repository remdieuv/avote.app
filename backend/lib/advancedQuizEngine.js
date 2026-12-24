/**
 * V1I — moteur commun Live / Libre-service.
 * Chrono propre à la tentative ou à la manche, jamais le chrono événementiel.
 * Pas de pause, reset, prolongation ni réouverture. Reprise sans reset.
 */

const {
  exactAnswerSetMatch,
  scoreAdvancedQuizAnswer,
  normalizePoints,
  SS_FINALIZE_GRACE_MS,
} = require("./advancedQuizScoring");
const {
  buildAttemptQuestionOrder,
  buildAttemptOptionOrder,
} = require("./advancedQuizShuffle");
const {
  canRevealAdvancedQuizCorrection,
  projectParticipantQuestion,
} = require("./advancedQuizCorrection");

const PLAY_DISABLED_MESSAGE =
  "Le Quiz avancé n’est pas encore ouvert aux participants.";

/**
 * @param {Date} now
 * @param {Date | null | undefined} expiresAt
 */
function isQuestionExpired(now, expiresAt) {
  if (!expiresAt) return false;
  return now.getTime() >= new Date(expiresAt).getTime();
}

/**
 * @param {object} quiz
 * @param {object} question
 */
function resolveQuestionTimerSec(quiz, question) {
  if (!quiz?.timerEnabled) return null;
  if (question?.timerSec != null) return Number(question.timerSec);
  if (quiz.defaultTimerSec != null) return Number(quiz.defaultTimerSec);
  return null;
}

/**
 * @param {object} quiz
 * @param {object} question
 */
function resolveQuestionPoints(quiz, question) {
  if (question?.points != null) return normalizePoints(question.points);
  return normalizePoints(quiz?.defaultPoints);
}

async function loadQuizGraph(db, quizId) {
  return db.advancedQuiz.findUnique({
    where: { id: quizId },
    include: {
      event: {
        select: {
          id: true,
          isLiveConsumed: true,
          consultationMode: true,
          participantsUsed: true,
        },
      },
      questions: {
        orderBy: { position: "asc" },
        include: {
          poll: {
            include: { options: { orderBy: { order: "asc" } } },
          },
        },
      },
    },
  });
}

function questionById(quiz, questionId) {
  return (quiz.questions || []).find((q) => q.id === questionId) || null;
}

/**
 * Démarre ou reprend une tentative. Ne consomme pas de capacité participant.
 * Les participants publics sont refusés tant que le jeu n’est pas activé.
 */
async function startOrResumeAttempt(db, input) {
  if (!input?.allowEngine) {
    return { ok: false, status: 403, error: PLAY_DISABLED_MESSAGE };
  }
  const quiz = await loadQuizGraph(db, input.quizId);
  if (!quiz) return { ok: false, status: 404, error: "Quiz introuvable." };
  if (quiz.status !== "RUNNING") {
    return { ok: false, status: 409, error: "Ce quiz n’est pas en cours." };
  }
  const participantKey = String(input.participantKey || "").trim();
  if (!participantKey) {
    return { ok: false, status: 400, error: "Identifiant de participation requis." };
  }
  const isTest = input.isTest != null ? Boolean(input.isTest) : !quiz.event.isLiveConsumed;

  const existing = await db.advancedQuizAttempt.findFirst({
    where: {
      quizId: quiz.id,
      participantKey,
      isTest,
      status: "IN_PROGRESS",
    },
    include: { answers: true },
  });
  if (existing) {
    return { ok: true, resumed: true, attempt: existing, quiz };
  }

  const previousCount = await db.advancedQuizAttempt.count({
    where: { quizId: quiz.id, participantKey, isTest },
  });
  const maxAttempts = quiz.allowTrainingAttempts
    ? Math.max(1, Number(quiz.maxAttempts) || 1)
    : 1;
  if (previousCount >= maxAttempts) {
    return { ok: false, status: 409, error: "Nombre de tentatives atteint." };
  }
  if (previousCount >= 1 && !quiz.allowTrainingAttempts) {
    return { ok: false, status: 409, error: "Une seule tentative est autorisée." };
  }

  const questionIds = quiz.questions.map((q) => q.id);
  const seed = `${quiz.id}:${participantKey}:${previousCount + 1}:${isTest ? "t" : "r"}`;
  const questionOrder = buildAttemptQuestionOrder({
    questionIds,
    shuffleQuestions: quiz.shuffleQuestions,
    consultationMode: input.consultationMode || quiz.event.consultationMode,
    seed,
  });
  /** @type {Record<string, string[]>} */
  const optionOrders = {};
  for (const question of quiz.questions) {
    optionOrders[question.id] = buildAttemptOptionOrder({
      optionIds: question.poll.options.map((o) => o.id),
      shuffleAnswers: quiz.shuffleAnswers,
      seed,
      questionId: question.id,
    });
  }

  const clockScope =
    String(input.clockScope || "").toUpperCase() === "RUN" ? "RUN" : "ATTEMPT";
  const attempt = await db.advancedQuizAttempt.create({
    data: {
      quizId: quiz.id,
      isTest,
      participantKey,
      displayName: input.displayName ? String(input.displayName).slice(0, 80) : null,
      voterSessionId: input.voterSessionId
        ? String(input.voterSessionId).slice(0, 80)
        : null,
      userId: input.userId ? String(input.userId).slice(0, 80) : null,
      identityMode: quiz.identityMode,
      attemptNumber: previousCount + 1,
      questionOrder,
      optionOrders,
      clockScope,
      runId: input.runId || null,
    },
    include: { answers: true },
  });
  return { ok: true, resumed: false, attempt, quiz };
}

/**
 * Ouvre la question courante. Si déjà ouverte, conserve l’échéance (reprise sans reset).
 */
async function openCurrentQuestion(db, input) {
  const attempt = await db.advancedQuizAttempt.findUnique({
    where: { id: input.attemptId },
    include: { answers: true },
  });
  if (!attempt) return { ok: false, status: 404, error: "Tentative introuvable." };
  if (attempt.status !== "IN_PROGRESS") {
    return { ok: false, status: 409, error: "Cette tentative est close." };
  }
  const quiz = await loadQuizGraph(db, attempt.quizId);
  const order = Array.isArray(attempt.questionOrder) ? attempt.questionOrder : [];
  const questionId = order[attempt.currentIndex];
  const question = questionById(quiz, questionId);
  if (!question) return { ok: false, status: 409, error: "Question introuvable." };

  const now = input.now instanceof Date ? input.now : new Date();
  if (attempt.questionOpenedAt && attempt.questionExpiresAt) {
    return {
      ok: true,
      resumed: true,
      attempt,
      question,
      quiz,
      expired: isQuestionExpired(now, attempt.questionExpiresAt),
    };
  }
  if (attempt.questionOpenedAt && !quiz.timerEnabled) {
    return { ok: true, resumed: true, attempt, question, quiz, expired: false };
  }

  const durationSec = resolveQuestionTimerSec(quiz, question);
  const openedAt = now;
  const expiresAt =
    durationSec != null ? new Date(now.getTime() + durationSec * 1000) : null;
  const updated = await db.advancedQuizAttempt.update({
    where: { id: attempt.id },
    data: {
      questionOpenedAt: openedAt,
      questionExpiresAt: expiresAt,
    },
    include: { answers: true },
  });
  return {
    ok: true,
    resumed: false,
    attempt: updated,
    question,
    quiz,
    expired: false,
  };
}

/**
 * Soumission immuable, anti double soumission et concurrence.
 */
async function submitAttemptAnswer(db, input) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "AdvancedQuizAttempt" WHERE "id" = ${input.attemptId} FOR UPDATE`;
    const attempt = await tx.advancedQuizAttempt.findUnique({
      where: { id: input.attemptId },
      include: { answers: true },
    });
    if (!attempt) return { ok: false, status: 404, error: "Tentative introuvable." };
    if (attempt.status !== "IN_PROGRESS") {
      return { ok: false, status: 409, error: "Cette tentative est close." };
    }
    const quiz = await loadQuizGraph(tx, attempt.quizId);
    const order = Array.isArray(attempt.questionOrder) ? attempt.questionOrder : [];
    const requestedId = String(input.questionId || "").trim();
    if (requestedId) {
      const prior = attempt.answers.find((row) => row.questionId === requestedId);
      if (prior) {
        return {
          ok: false,
          status: 409,
          alreadySubmitted: true,
          error: "Cette réponse a déjà été enregistrée.",
          answer: prior,
        };
      }
    }
    const questionId = order[attempt.currentIndex];
    const question = questionById(quiz, questionId);
    if (!question) return { ok: false, status: 409, error: "Question introuvable." };
    if (requestedId && requestedId !== question.id) {
      return { ok: false, status: 409, error: "Cette question n’est pas la question courante." };
    }

    const already = attempt.answers.find((row) => row.questionId === question.id);
    if (already) {
      return {
        ok: false,
        status: 409,
        alreadySubmitted: true,
        error: "Cette réponse a déjà été enregistrée.",
        answer: already,
      };
    }

    const now = input.now instanceof Date ? input.now : new Date();
    if (!attempt.questionOpenedAt) {
      return { ok: false, status: 409, error: "La question n’est pas ouverte." };
    }
    const expired = isQuestionExpired(now, attempt.questionExpiresAt);
    const optionIds = Array.isArray(input.optionIds)
      ? [...new Set(input.optionIds.map((id) => String(id || "").trim()).filter(Boolean))]
      : [];
    const allowed = new Set(question.poll.options.map((o) => o.id));
    const cleaned = optionIds.filter((id) => allowed.has(id));
    const ignored = cleaned.length === 0;
    const correctIds = question.poll.options
      .filter((o) => o.isCorrect)
      .map((o) => o.id);
    const correct =
      !expired && !ignored && exactAnswerSetMatch(cleaned, correctIds);
    const elapsedMs = Math.max(
      0,
      now.getTime() - new Date(attempt.questionOpenedAt).getTime(),
    );
    const scored = scoreAdvancedQuizAnswer({
      correct,
      expired,
      ignored,
      playMode: quiz.playMode,
      basePoints: resolveQuestionPoints(quiz, question),
      durationSec: resolveQuestionTimerSec(quiz, question),
      elapsedMs,
    });

    try {
      const answer = await tx.advancedQuizAnswer.create({
        data: {
          attemptId: attempt.id,
          questionId: question.id,
          pollId: question.pollId,
          optionIds: cleaned,
          elapsedMs,
          expired,
          correct: scored.correct,
          points: scored.points,
          bonus: scored.bonus,
        },
      });
      const nextIndex = attempt.currentIndex + 1;
      const finished = nextIndex >= order.length;
      let official = attempt.official;
      if (finished) {
        const priorOfficial = await tx.advancedQuizAttempt.findFirst({
          where: {
            quizId: quiz.id,
            participantKey: attempt.participantKey,
            isTest: attempt.isTest,
            official: true,
            id: { not: attempt.id },
          },
          select: { id: true },
        });
        official = !priorOfficial;
      }
      const updated = await tx.advancedQuizAttempt.update({
        where: { id: attempt.id },
        data: {
          score: attempt.score + scored.points,
          correctCount: attempt.correctCount + (scored.correct ? 1 : 0),
          correctTimeMs:
            attempt.correctTimeMs + (scored.correct ? elapsedMs : 0),
          currentIndex: finished ? attempt.currentIndex : nextIndex,
          status: finished ? "COMPLETED" : "IN_PROGRESS",
          official: finished ? official : false,
          completedAt: finished ? now : null,
          questionOpenedAt: finished ? attempt.questionOpenedAt : null,
          questionExpiresAt: finished ? attempt.questionExpiresAt : null,
        },
        include: { answers: true },
      });
      return { ok: true, answer, attempt: updated, scored };
    } catch (error) {
      if (error && error.code === "P2002") {
        const raced = await tx.advancedQuizAnswer.findUnique({
          where: {
            attemptId_questionId: {
              attemptId: attempt.id,
              questionId: question.id,
            },
          },
        });
        return {
          ok: false,
          status: 409,
          alreadySubmitted: true,
          error: "Cette réponse a déjà été enregistrée.",
          answer: raced,
        };
      }
      throw error;
    }
  });
}

/**
 * Expire la question courante sans réouverture : enregistre 0 et avance.
 */
async function expireCurrentQuestion(db, input) {
  const opened = await openCurrentQuestion(db, input);
  if (!opened.ok) return opened;
  const now = input.now instanceof Date ? input.now : new Date();
  if (!isQuestionExpired(now, opened.attempt.questionExpiresAt)) {
    return { ok: false, status: 409, error: "Le chronomètre n’est pas écoulé." };
  }
  return submitAttemptAnswer(db, {
    attemptId: input.attemptId,
    optionIds: [],
    now,
  });
}

/**
 * Clôture SS : pose le délai de 15 min. Les incomplètes restent hors classement.
 */
async function closeQuizParticipation(db, input) {
  const now = input.now instanceof Date ? input.now : new Date();
  const deadline = new Date(now.getTime() + SS_FINALIZE_GRACE_MS);
  const quiz = await db.advancedQuiz.update({
    where: { id: input.quizId },
    data: {
      participationClosedAt: now,
      finalizeDeadlineAt: deadline,
    },
  });
  await db.advancedQuizAttempt.updateMany({
    where: { quizId: input.quizId, status: "IN_PROGRESS" },
    data: {
      participationClosedAt: now,
      finalizeDeadlineAt: deadline,
    },
  });
  return { ok: true, quiz, finalizeDeadlineAt: deadline };
}

/**
 * Après le délai, les tentatives encore ouvertes deviennent incomplètes.
 */
async function finalizeExpiredIncompleteAttempts(db, input) {
  const now = input.now instanceof Date ? input.now : new Date();
  const result = await db.advancedQuizAttempt.updateMany({
    where: {
      quizId: input.quizId,
      status: "IN_PROGRESS",
      finalizeDeadlineAt: { lte: now },
    },
    data: { status: "INCOMPLETE", completedAt: now, official: false },
  });
  return { ok: true, count: result.count };
}

/**
 * Vue participant sans fuite. Réservée au moteur ; les routes publiques restent fermées.
 */
function buildParticipantQuestionView(quiz, attempt, question, reveal) {
  const optionOrders =
    attempt.optionOrders && typeof attempt.optionOrders === "object"
      ? attempt.optionOrders[question.id]
      : null;
  const options = question.poll.options.slice();
  if (Array.isArray(optionOrders) && optionOrders.length > 0) {
    options.sort(
      (a, b) => optionOrders.indexOf(a.id) - optionOrders.indexOf(b.id),
    );
  }
  return projectParticipantQuestion(
    {
      id: question.id,
      pollId: question.pollId,
      question: question.poll.question,
      description: question.poll.description,
      explanation: question.explanation,
      options,
    },
    reveal,
  );
}

function participantRevealState(quiz, attempt, questionClosed) {
  return canRevealAdvancedQuizCorrection({
    policy: quiz.correctionPolicy,
    quizStatus: quiz.status,
    questionClosed,
    attemptCompleted: attempt.status === "COMPLETED",
    participationClosed: Boolean(quiz.participationClosedAt),
    audience: "participant",
  });
}

module.exports = {
  PLAY_DISABLED_MESSAGE,
  isQuestionExpired,
  resolveQuestionTimerSec,
  resolveQuestionPoints,
  loadQuizGraph,
  startOrResumeAttempt,
  openCurrentQuestion,
  submitAttemptAnswer,
  expireCurrentQuestion,
  closeQuizParticipation,
  finalizeExpiredIncompleteAttempts,
  buildParticipantQuestionView,
  participantRevealState,
};
