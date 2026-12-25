/**
 * V1I.C — parcours participant et administration Libre-service du Quiz avancé.
 * Réutilise le moteur A+B. Le serveur reste seul autorité pour le score et le chrono.
 * Live non ouvert. Le Libre-service est jouable normalement.
 */

const {
  startOrResumeAttempt,
  openCurrentQuestion,
  submitAttemptAnswer,
  expireCurrentQuestion,
  closeQuizParticipation,
  finalizeExpiredIncompleteAttempts,
  buildParticipantQuestionView,
  participantRevealState,
  isQuestionExpired,
  resolveQuestionTimerSec,
  resolveQuestionPoints,
  loadQuizGraph,
} = require("./advancedQuizEngine");
const { payloadLeaksCorrection } = require("./advancedQuizCorrection");
const { SS_FINALIZE_GRACE_MS } = require("./advancedQuizScoring");
const { advancedQuizLivePlayEnabled } = require("./advancedQuizPlayFlags");
const { normalizeConsultationMode } = require("./consultationMode");
const {
  evaluatePublicTestParticipationAccess,
  readRehearsalGrantFromRequest,
} = require("./publicTestParticipation");
const { normalizePublicDisplayName } = require("./publicIdentity");
const {
  lockParticipantSession,
  claimParticipantSlot,
} = require("./participantCapacity");
const {
  transitionAdvancedQuiz,
  loadQuizForOwner,
  serializeQuiz,
  validateReady,
} = require("./advancedQuizService");

const GRACE_EXPIRED_MESSAGE =
  "Le délai pour terminer cette tentative est écoulé.";
const SESSION_REQUIRED_MESSAGE = "Session de participation requise.";

const LIVE_DISABLED_MESSAGE =
  "Le Quiz avancé en Live animé n’est pas encore ouvert.";

function fail(status, error, extra = {}) {
  return { ok: false, status, error, ...extra };
}

function generatedPseudo(seed) {
  const text = String(seed || "quiz");
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const n = (hash >>> 0) % 9000 + 1000;
  return `Joueur ${n}`;
}

function playModeLabel(playMode) {
  const mode = String(playMode || "").toUpperCase();
  if (mode === "TIMED") return "Défi chronométré";
  if (mode === "COMPETITION") return "Compétition";
  return "Connaissances";
}

function identityModeLabel(identityMode) {
  const mode = String(identityMode || "").toUpperCase();
  if (mode === "CHOSEN_PSEUDO") return "Pseudo choisi";
  if (mode === "VERIFIED_ACCOUNT") return "Compte AVOTE avec e-mail vérifié";
  return "Pseudo généré automatiquement";
}

function maxAttemptsFor(quiz) {
  if (quiz?.allowTrainingAttempts) return Math.max(1, Number(quiz.maxAttempts) || 1);
  return 1;
}

function quizMaxPoints(quiz) {
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  let total = 0;
  for (const question of questions) {
    const base = resolveQuestionPoints(quiz, question);
    const competition = String(quiz.playMode || "").toUpperCase() === "COMPETITION";
    total += competition ? base + Math.round(base * 0.5) : base;
  }
  return total;
}

function quizDurationSec(quiz) {
  if (!quiz?.timerEnabled && String(quiz?.playMode || "") === "KNOWLEDGE") return null;
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  const values = questions
    .map((question) => resolveQuestionTimerSec(quiz, question))
    .filter((value) => value != null);
  if (!values.length) return quiz.defaultTimerSec != null ? Number(quiz.defaultTimerSec) : null;
  const unique = [...new Set(values)];
  return unique.length === 1 ? unique[0] : null;
}

async function loadEventBySlug(db, slug) {
  const value = String(slug || "").trim();
  if (!value) return null;
  return db.event.findUnique({
    where: { slug: value },
    select: {
      id: true,
      slug: true,
      title: true,
      userId: true,
      status: true,
      visibility: true,
      isLocked: true,
      isLiveConsumed: true,
      consultationMode: true,
      selfServiceOpen: true,
      liveState: true,
      startsAt: true,
      participantsLimit: true,
      participantsUsed: true,
    },
  });
}

async function loadAccount(db, userId) {
  const id = String(userId || "").trim();
  if (!id) return null;
  return db.user.findUnique({
    where: { id },
    select: {
      id: true,
      emailVerifiedAt: true,
      publicDisplayName: true,
    },
  });
}

function eventAccessDenied(event, req) {
  if (!event) return fail(404, "Événement introuvable.");
  if (event.isLocked) return fail(403, "Cet événement est terminé.");
  const request = req || {};
  const gate = evaluatePublicTestParticipationAccess({
    event,
    userId: request.userId || null,
    hasRehearsalGrant: readRehearsalGrantFromRequest(request, event.id),
  });
  if (gate.locked && !gate.allowed) {
    return fail(403, gate.message || "Participation indisponible.", {
      code: "PUBLIC_TEST_PARTICIPATION_LOCKED",
    });
  }
  return null;
}

function assertSelfServicePlayAllowed(event) {
  if (normalizeConsultationMode(event.consultationMode) !== "SELF_SERVICE") {
    if (!advancedQuizLivePlayEnabled()) {
      return fail(403, LIVE_DISABLED_MESSAGE, { code: "ADVANCED_QUIZ_LIVE_DISABLED" });
    }
    return fail(409, "Le Quiz avancé n’est jouable qu’en Libre-service dans ce lot.");
  }
  return null;
}

async function applyAdvancedQuizSchedule(db, quiz, now = new Date()) {
  if (!quiz) return quiz;
  let current = quiz;
  if (
    (current.status === "READY" || current.status === "DRAFT") &&
    current.scheduledOpenAt &&
    new Date(current.scheduledOpenAt).getTime() <= now.getTime()
  ) {
    const graph = await loadQuizForOwner(db, current.eventId, current.id);
    if (graph && validateReady(graph) == null) {
      const launched = await transitionAdvancedQuiz(db, {
        eventId: current.eventId,
        quizId: current.id,
        action: "LAUNCH",
        allowLaunch: true,
      });
      if (launched.ok) {
        current = await db.advancedQuiz.findUnique({ where: { id: current.id } });
      }
    }
  }
  if (
    current &&
    current.status === "RUNNING" &&
    current.scheduledOpenAt &&
    !current.participationOpen &&
    !current.participationClosedAt &&
    new Date(current.scheduledOpenAt).getTime() <= now.getTime()
  ) {
    current = await db.advancedQuiz.update({
      where: { id: current.id },
      data: { participationOpen: true },
    });
  }
  if (
    current &&
    current.status === "RUNNING" &&
    current.scheduledCloseAt &&
    !current.finalizeDeadlineAt &&
    new Date(current.scheduledCloseAt).getTime() <= now.getTime()
  ) {
    await closeSelfServiceQuiz(db, {
      eventId: current.eventId,
      quizId: current.id,
      now,
    });
    current = await db.advancedQuiz.findUnique({ where: { id: current.id } });
  }
  if (current?.id) {
    await finalizeExpiredIncompleteAttempts(db, { quizId: current.id, now });
    current = await db.advancedQuiz.findUnique({ where: { id: current.id } });
  }
  return current;
}

async function applyEventQuizSchedules(db, eventId, now = new Date()) {
  const quizzes = await db.advancedQuiz.findMany({ where: { eventId } });
  for (const quiz of quizzes) {
    await applyAdvancedQuizSchedule(db, quiz, now);
  }
}

function quizCatalogVisible(quiz) {
  if (!quiz) return false;
  const status = String(quiz.status || "");
  if (status === "DRAFT" || status === "READY") return false;
  if (quiz.selfServiceVisible === false) return false;
  return status === "RUNNING" || status === "FINISHED";
}

function quizVisibleToParticipant(quiz, event) {
  if (!quiz || !event) return false;
  return quizCatalogVisible(quiz);
}

function quizStatusAllowsParticipantAccess(quiz) {
  const status = String(quiz?.status || "");
  return status === "RUNNING" || status === "FINISHED";
}

function participantClosedMessage(quiz, event) {
  if (!quiz) return null;
  if (quizParticipationClosedForever(quiz) || String(quiz.status) === "FINISHED") {
    return "Les participations à ce quiz sont terminées.";
  }
  if (
    quizParticipationPaused(quiz) ||
    (String(quiz.status) === "RUNNING" && !quiz.participationOpen) ||
    (Boolean(quiz.participationOpen) && event && !event.selfServiceOpen)
  ) {
    return "Les participations sont temporairement suspendues.";
  }
  return null;
}

function quizParticipationPaused(quiz) {
  return (
    String(quiz?.status || "") === "RUNNING" &&
    !quiz.participationOpen &&
    Boolean(quiz.participationClosedAt) &&
    !quiz.finalizeDeadlineAt
  );
}

function quizParticipationClosedForever(quiz) {
  if (!quiz) return false;
  if (String(quiz.status || "") === "FINISHED") return true;
  return Boolean(quiz.finalizeDeadlineAt);
}

function participantCanStartNewAttempt(quiz, event, now = new Date()) {
  if (!quiz || String(quiz.status) !== "RUNNING") return false;
  if (quiz.selfServiceVisible === false) return false;
  if (!quiz.participationOpen) return false;
  if (quiz.participationClosedAt) return false;
  if (quizParticipationPaused(quiz) || quizParticipationClosedForever(quiz)) return false;
  if (!event.selfServiceOpen) return false;
  if (event.isLocked) return false;
  if (quiz.scheduledOpenAt && new Date(quiz.scheduledOpenAt).getTime() > now.getTime()) {
    return false;
  }
  return true;
}

function catalogStatusForParticipant({ quiz, event, attempts, now }) {
  const inProgress = (attempts || []).find((row) => row.status === "IN_PROGRESS");
  const finishedAttempt = (attempts || []).find(
    (row) => row.status === "COMPLETED" || row.status === "INCOMPLETE",
  );
  if (inProgress && participantCanContinueAttempt(quiz, inProgress, now)) {
    return "IN_PROGRESS";
  }
  if (finishedAttempt) return "COMPLETED_BY_PARTICIPANT";
  if (String(quiz.status) === "FINISHED") return "FINISHED";
  if (
    quiz.scheduledOpenAt &&
    new Date(quiz.scheduledOpenAt).getTime() > now.getTime() &&
    !quiz.participationOpen &&
    !quiz.participationClosedAt
  ) {
    return "UPCOMING";
  }
  if (
    quizParticipationPaused(quiz) ||
    (!quiz.participationOpen &&
      !quizParticipationClosedForever(quiz) &&
      String(quiz.status) === "RUNNING")
  ) {
    return "PAUSED";
  }
  const open =
    Boolean(quiz.participationOpen) &&
    Boolean(event.selfServiceOpen) &&
    !quiz.participationClosedAt &&
    String(quiz.status) === "RUNNING";
  if (!open) {
    if (
      Boolean(quiz.participationOpen) &&
      !event.selfServiceOpen &&
      String(quiz.status) === "RUNNING"
    ) {
      return "PAUSED";
    }
    return "CLOSED";
  }
  return "AVAILABLE";
}

function participantCanContinueAttempt(quiz, attempt, now = new Date()) {
  if (!attempt || attempt.status !== "IN_PROGRESS") return false;
  if (!quiz) return false;
  if (String(quiz.status) === "FINISHED" && !attempt.finalizeDeadlineAt && !quiz.finalizeDeadlineAt) {
    return false;
  }
  const deadline = attempt.finalizeDeadlineAt || quiz.finalizeDeadlineAt;
  if (deadline && now.getTime() >= new Date(deadline).getTime()) return false;
  return String(quiz.status) === "RUNNING" || Boolean(deadline);
}

/**
 * Condition unique de grâce SS. Après expiration : tentative INCOMPLETE,
 * plus de question, plus de réponse, plus de point.
 */
async function enforceAttemptGrace(db, quiz, attempt, now = new Date()) {
  const quizRow = await applyAdvancedQuizSchedule(db, quiz, now);
  let current = await db.advancedQuizAttempt.findUnique({
    where: { id: attempt.id },
    include: { answers: true },
  });
  if (!current) {
    return { ok: false, status: 404, error: "Tentative introuvable.", quiz: quizRow };
  }
  if (
    current.status === "IN_PROGRESS" &&
    !participantCanContinueAttempt(quizRow, current, now)
  ) {
    await finalizeExpiredIncompleteAttempts(db, { quizId: quizRow.id, now });
    current = await db.advancedQuizAttempt.findUnique({
      where: { id: current.id },
      include: { answers: true },
    });
    return {
      ok: false,
      expired: true,
      status: 409,
      error: GRACE_EXPIRED_MESSAGE,
      quiz: quizRow,
      attempt: current,
    };
  }
  if (current.status === "INCOMPLETE") {
    return {
      ok: false,
      expired: true,
      status: 409,
      error: GRACE_EXPIRED_MESSAGE,
      quiz: quizRow,
      attempt: current,
    };
  }
  return { ok: true, expired: false, quiz: quizRow, attempt: current };
}

function resolveParticipantIdentity(quiz, input, account) {
  const identityMode = String(quiz.identityMode || "GENERATED_PSEUDO").toUpperCase();
  const sessionId = String(input.voterSessionId || "").trim();
  if (identityMode === "VERIFIED_ACCOUNT") {
    if (!account?.id) {
      return fail(401, "Connectez-vous avec un compte AVOTE pour participer.");
    }
    if (!account.emailVerifiedAt) {
      return fail(403, "Vérifiez l’adresse e-mail de votre compte AVOTE pour participer.");
    }
    const displayName =
      (account.publicDisplayName && String(account.publicDisplayName).trim()) ||
      generatedPseudo(account.id);
    return {
      ok: true,
      participantKey: `user:${account.id}`,
      displayName,
      userId: account.id,
      voterSessionId: sessionId || null,
    };
  }
  if (!sessionId) return fail(400, SESSION_REQUIRED_MESSAGE);
  if (identityMode === "CHOSEN_PSEUDO") {
    const chosen = normalizePublicDisplayName(input.chosenPseudo);
    if (!chosen.ok) {
      return fail(400, chosen.error || "Pseudo invalide.");
    }
    return {
      ok: true,
      participantKey: `session:${sessionId}`,
      displayName: chosen.value,
      userId: account?.id || null,
      voterSessionId: sessionId,
    };
  }
  return {
    ok: true,
    participantKey: `session:${sessionId}`,
    displayName: generatedPseudo(`${quiz.id}:${sessionId}`),
    userId: account?.id || null,
    voterSessionId: sessionId,
  };
}

async function findParticipantAttempts(db, quizId, identity, isTest) {
  return db.advancedQuizAttempt.findMany({
    where: {
      quizId,
      isTest,
      OR: [
        { participantKey: identity.participantKey },
        identity.userId ? { userId: identity.userId } : undefined,
        identity.voterSessionId ? { voterSessionId: identity.voterSessionId } : undefined,
      ].filter(Boolean),
    },
    orderBy: { attemptNumber: "asc" },
    include: { answers: true },
  });
}

async function sessionAlreadyCountedOnEvent(tx, eventId, voterSessionId, userId) {
  if (voterSessionId) {
    const vote = await tx.vote.findFirst({
      where: { voterSessionId, poll: { eventId } },
      select: { id: true },
    });
    if (vote) return true;
    const ranking = await tx.pollRanking.findFirst({
      where: { voterSessionId, poll: { eventId } },
      select: { id: true },
    });
    if (ranking) return true;
    const contribution = await tx.pollContribution.findFirst({
      where: { voterSessionId, poll: { eventId } },
      select: { id: true },
    });
    if (contribution) return true;
    const attempt = await tx.advancedQuizAttempt.findFirst({
      where: { voterSessionId, quiz: { eventId } },
      select: { id: true },
    });
    if (attempt) return true;
  }
  if (userId) {
    const participation = await tx.eventParticipation.findFirst({
      where: { userId, eventId },
      select: { id: true },
    });
    if (participation) return true;
    const byUser = await tx.advancedQuizAttempt.findFirst({
      where: { userId, quiz: { eventId } },
      select: { id: true },
    });
    if (byUser) return true;
  }
  return false;
}

async function lockCapacityKeys(tx, eventId, identity) {
  const sessionId = String(identity?.voterSessionId || "").trim();
  const userId = String(identity?.userId || "").trim();
  if (sessionId) await lockParticipantSession(tx, eventId, sessionId);
  if (userId) await lockParticipantSession(tx, eventId, `user:${userId}`);
}

/**
 * Claim de capacité et création de tentative dans la même transaction.
 * Sans session : jamais de contournement, même pour un compte vérifié.
 */
async function claimAndCreateAttempt(db, event, identity, startInput) {
  const sessionId = String(identity?.voterSessionId || "").trim();
  if (!sessionId) {
    return fail(400, SESSION_REQUIRED_MESSAGE);
  }
  try {
    return await db.$transaction(async (tx) => {
      await lockCapacityKeys(tx, event.id, identity);
      const inProgress = await tx.advancedQuizAttempt.findFirst({
        where: {
          quizId: startInput.quizId,
          isTest: startInput.isTest,
          status: "IN_PROGRESS",
          OR: [
            { participantKey: identity.participantKey },
            identity.userId ? { userId: identity.userId } : undefined,
            { voterSessionId: sessionId },
          ].filter(Boolean),
        },
        include: { answers: true },
      });
      if (inProgress) {
        return { ok: true, resumed: true, attempt: inProgress };
      }
      const exists = await sessionAlreadyCountedOnEvent(
        tx,
        event.id,
        sessionId,
        identity.userId,
      );
      if (!exists) {
        const claim = await claimParticipantSlot(tx, event.id);
        if (!claim.ok) {
          return fail(409, "Limite de participants atteinte", { code: "LIMIT_REACHED" });
        }
      }
      const started = await startOrResumeAttempt(tx, startInput);
      if (!started.ok) {
        const err = new Error(started.error || "Création de tentative impossible.");
        err.playResult = started;
        throw err;
      }
      return started;
    });
  } catch (error) {
    if (error && error.playResult) return error.playResult;
    throw error;
  }
}

function homeActions({ quiz, event, attempts, now }) {
  const inProgress = attempts.find((row) => row.status === "IN_PROGRESS");
  const completed = attempts.filter((row) => row.status === "COMPLETED");
  const maxAttempts = maxAttemptsFor(quiz);
  const canStart =
    participantCanStartNewAttempt(quiz, event, now) &&
    !inProgress &&
    attempts.length < maxAttempts;
  const canResume = Boolean(inProgress && participantCanContinueAttempt(quiz, inProgress, now));
  const canReplay =
    participantCanStartNewAttempt(quiz, event, now) &&
    !inProgress &&
    completed.length > 0 &&
    attempts.length < maxAttempts &&
    Boolean(quiz.allowTrainingAttempts);
  const lastFinished =
    [...attempts]
      .reverse()
      .find((row) => row.status === "COMPLETED" || row.status === "INCOMPLETE") || null;
  const canConsultResult = Boolean(lastFinished);
  return {
    canStart,
    canResume,
    canReplay,
    canConsultResult,
    attemptsUsed: attempts.length,
    attemptsMax: maxAttempts,
    inProgressAttemptId: inProgress?.id || null,
    lastAttemptId: lastFinished?.id || inProgress?.id || null,
    lastAttemptOfficial: lastFinished ? Boolean(lastFinished.official) : null,
    lastAttemptTraining: lastFinished ? Number(lastFinished.attemptNumber) > 1 : false,
  };
}

function serializeHome(quiz, event, attempts, now) {
  const actions = homeActions({ quiz, event, attempts, now });
  const lastFinished =
    [...attempts]
      .reverse()
      .find((row) => row.status === "COMPLETED" || row.status === "INCOMPLETE") || null;
  const revealLastScore = lastFinished ? scoreVisible(quiz, lastFinished) : false;
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description ?? null,
    coverUrl: quiz.coverUrl ?? null,
    introMessage: quiz.introMessage ?? null,
    endMessage: quiz.endMessage ?? null,
    questionCount: Array.isArray(quiz.questions) ? quiz.questions.length : 0,
    playMode: quiz.playMode,
    playModeLabel: playModeLabel(quiz.playMode),
    durationSec: quizDurationSec(quiz),
    maxPoints: quizMaxPoints(quiz),
    identityMode: quiz.identityMode,
    identityModeLabel: identityModeLabel(quiz.identityMode),
    correctionPolicy: quiz.correctionPolicy,
    attemptsMax: actions.attemptsMax,
    allowTrainingAttempts: Boolean(quiz.allowTrainingAttempts),
    status: quiz.status,
    participationOpen: Boolean(quiz.participationOpen),
    participationClosed: Boolean(quiz.participationClosedAt),
    participationPaused: quizParticipationPaused(quiz),
    consultationOpen: Boolean(event.selfServiceOpen),
    participationMessage: participantClosedMessage(quiz, event),
    selfServiceVisible: quiz.selfServiceVisible !== false,
    catalogStatus: catalogStatusForParticipant({ quiz, event, attempts, now }),
    lastScore: revealLastScore ? lastFinished.score : null,
    lastCorrectCount: revealLastScore ? lastFinished.correctCount : null,
    conditions: [
      identityModeLabel(quiz.identityMode),
      quiz.allowTrainingAttempts
        ? `${actions.attemptsMax} tentative${actions.attemptsMax > 1 ? "s" : ""}, dont entraînement`
        : "Une tentative",
    ],
    ...actions,
  };
}

function correctionVisible(quiz, attempt, questionClosed) {
  return participantRevealState(quiz, attempt, questionClosed);
}

function scoreVisible(quiz, attempt) {
  if (!attempt) return false;
  if (String(quiz.correctionPolicy) === "NEVER") return false;
  return correctionVisible(
    quiz,
    attempt,
    attempt.status === "COMPLETED" || attempt.status === "INCOMPLETE",
  );
}

async function syncExpiredQuestion(db, attempt, now) {
  if (!attempt || attempt.status !== "IN_PROGRESS") return attempt;
  if (!attempt.questionExpiresAt) return attempt;
  if (!isQuestionExpired(now, attempt.questionExpiresAt)) return attempt;
  const expired = await expireCurrentQuestion(db, { attemptId: attempt.id, now });
  if (expired.ok) return expired.attempt;
  return attempt;
}

function projectAnswerReview(quiz, attempt, question, answer, reveal) {
  if (!answer) return null;
  const view = {
    optionIds: Array.isArray(answer.optionIds) ? answer.optionIds : [],
    expired: Boolean(answer.expired),
    locked: true,
  };
  if (reveal) {
    view.correct = Boolean(answer.correct);
    view.points = Number(answer.points) || 0;
    view.bonus = Number(answer.bonus) || 0;
  }
  return view;
}

async function buildPlayState(db, quiz, attempt, now) {
  const order = Array.isArray(attempt.questionOrder) ? attempt.questionOrder : [];
  const total = order.length;
  const finished = attempt.status === "COMPLETED" || attempt.status === "INCOMPLETE";
  const revealScore = scoreVisible(quiz, attempt);
  const payload = {
    attemptId: attempt.id,
    status: attempt.status,
    displayName: attempt.displayName,
    currentIndex: attempt.currentIndex,
    questionCount: total,
    progressLabel: finished
      ? `Question ${total} sur ${total}`
      : `Question ${Math.min(attempt.currentIndex + 1, total)} sur ${total}`,
    serverNow: now.toISOString(),
    finished,
    incomplete: attempt.status === "INCOMPLETE",
    official: Boolean(attempt.official),
    training: Boolean(attempt.attemptNumber > 1),
  };
  if (revealScore) {
    payload.score = attempt.score;
    payload.maxPoints = quizMaxPoints(quiz);
    payload.correctCount = attempt.correctCount;
  } else if (finished) {
    payload.correctionDeferred = true;
    payload.correctionMessage =
      String(quiz.correctionPolicy) === "AFTER_SS_CLOSE"
        ? "Les corrections seront disponibles après la clôture du quiz."
        : String(quiz.correctionPolicy) === "NEVER"
          ? "Les corrections ne seront pas communiquées."
          : "Les corrections seront disponibles plus tard.";
  }

  if (
    !finished &&
    !attempt.questionOpenedAt &&
    attempt.currentIndex > 0 &&
    String(quiz.correctionPolicy) === "AFTER_EACH_QUESTION"
  ) {
    const previousId = order[attempt.currentIndex - 1];
    const previous = (quiz.questions || []).find((row) => row.id === previousId);
    const previousAnswer = (attempt.answers || []).find(
      (row) => row.questionId === previousId,
    );
    if (previous && previousAnswer) {
      const view = buildParticipantQuestionView(quiz, attempt, previous, true);
      payload.awaitingContinue = true;
      payload.question = {
        ...view,
        index: attempt.currentIndex - 1,
        locked: true,
        review: projectAnswerReview(quiz, attempt, previous, previousAnswer, true),
      };
      payload.lastPoints = previousAnswer.points;
      payload.score = attempt.score;
      payload.maxPoints = quizMaxPoints(quiz);
      return payload;
    }
  }

  if (attempt.status === "INCOMPLETE") {
    payload.graceExpired = true;
    payload.graceMessage = GRACE_EXPIRED_MESSAGE;
    payload.endMessage = GRACE_EXPIRED_MESSAGE;
  }

  if (finished) {
    payload.endMessage = payload.endMessage || quiz.endMessage || "Merci pour votre participation.";
    const reveal = correctionVisible(quiz, attempt, true);
    if (reveal) {
      payload.corrections = [];
      for (const questionId of order) {
        const question = (quiz.questions || []).find((row) => row.id === questionId);
        if (!question) continue;
        const answer = (attempt.answers || []).find((row) => row.questionId === questionId);
        const view = buildParticipantQuestionView(quiz, attempt, question, true);
        payload.corrections.push({
          ...view,
          selectedOptionIds: answer?.optionIds || [],
          correct: Boolean(answer?.correct),
          expired: Boolean(answer?.expired),
          points: Number(answer?.points) || 0,
          bonus: Number(answer?.bonus) || 0,
        });
      }
      const answers = Array.isArray(attempt.answers) ? attempt.answers : [];
      payload.basePoints = answers.reduce(
        (sum, row) => sum + (Number(row.points) || 0) - (Number(row.bonus) || 0),
        0,
      );
      payload.bonusPoints = answers.reduce((sum, row) => sum + (Number(row.bonus) || 0), 0);
    }
    return payload;
  }

  const questionId = order[attempt.currentIndex];
  const question = (quiz.questions || []).find((row) => row.id === questionId);
  if (!question) return payload;
  const answer = (attempt.answers || []).find((row) => row.questionId === question.id);
  const questionClosed = Boolean(answer) || isQuestionExpired(now, attempt.questionExpiresAt);
  const reveal = correctionVisible(quiz, attempt, questionClosed && Boolean(answer));
  const view = buildParticipantQuestionView(quiz, attempt, question, reveal);
  const durationSec = resolveQuestionTimerSec(quiz, question);
  payload.question = {
    ...view,
    index: attempt.currentIndex,
    allowMultiple:
      (question.poll?.options || []).filter((option) => option.isCorrect).length > 1,
    timerSec: durationSec,
    expiresAt: attempt.questionExpiresAt
      ? new Date(attempt.questionExpiresAt).toISOString()
      : null,
    openedAt: attempt.questionOpenedAt
      ? new Date(attempt.questionOpenedAt).toISOString()
      : null,
    remainingMs:
      attempt.questionExpiresAt != null
        ? Math.max(0, new Date(attempt.questionExpiresAt).getTime() - now.getTime())
        : null,
    locked: Boolean(answer) || isQuestionExpired(now, attempt.questionExpiresAt),
    review: projectAnswerReview(quiz, attempt, question, answer, reveal),
  };
  if (revealScore && answer) {
    payload.lastPoints = answer.points;
  }
  if (payloadLeaksCorrection(payload) && !reveal && !finished) {
    delete payload.question.correctOptionIds;
    delete payload.question.explanation;
  }
  return payload;
}

async function loadCatalogAttempts(db, quizIds, input, isTest) {
  const ids = Array.isArray(quizIds) ? quizIds.filter(Boolean) : [];
  if (!ids.length) return new Map();
  const sessionId = String(input.voterSessionId || "").trim();
  const userId = String(input.userId || "").trim();
  if (!sessionId && !userId) return new Map();
  const rows = await db.advancedQuizAttempt.findMany({
    where: {
      quizId: { in: ids },
      isTest,
      OR: [
        sessionId ? { voterSessionId: sessionId } : undefined,
        sessionId ? { participantKey: `session:${sessionId}` } : undefined,
        userId ? { userId } : undefined,
        userId ? { participantKey: `user:${userId}` } : undefined,
      ].filter(Boolean),
    },
    orderBy: { attemptNumber: "asc" },
  });
  const byQuiz = new Map();
  for (const row of rows) {
    const list = byQuiz.get(row.quizId) || [];
    list.push(row);
    byQuiz.set(row.quizId, list);
  }
  return byQuiz;
}

async function listParticipantQuizzes(db, input) {
  const event = await loadEventBySlug(db, input.slug);
  const denied = eventAccessDenied(event, input.req);
  if (denied) return denied;
  if (normalizeConsultationMode(event.consultationMode) !== "SELF_SERVICE") {
    return { ok: true, quizzes: [], playEnabled: false, selfServicePlayEnabled: true };
  }
  const now = input.now instanceof Date ? input.now : new Date();
  await applyEventQuizSchedules(db, event.id, now);
  const rows = await db.advancedQuiz.findMany({
    where: { eventId: event.id, status: { in: ["RUNNING", "FINISHED"] } },
    orderBy: { playlistOrder: "asc" },
    include: {
      _count: { select: { questions: true } },
      questions: { select: { points: true } },
    },
  });
  const visibleRows = rows.filter((quiz) => quizVisibleToParticipant(quiz, event, now));
  const isTest = !event.isLiveConsumed;
  const attemptsByQuiz = await loadCatalogAttempts(
    db,
    visibleRows.map((quiz) => quiz.id),
    input,
    isTest,
  );
  const quizzes = visibleRows.map((quiz) => {
    const attempts = attemptsByQuiz.get(quiz.id) || [];
    const actions = homeActions({ quiz, event, attempts, now });
    const lastFinished =
      [...attempts]
        .reverse()
        .find((row) => row.status === "COMPLETED" || row.status === "INCOMPLETE") || null;
    const revealScore = lastFinished ? scoreVisible(quiz, lastFinished) : false;
    return {
      id: quiz.id,
      title: quiz.title,
      questionCount: quiz._count.questions,
      playMode: quiz.playMode,
      playModeLabel: playModeLabel(quiz.playMode),
      status: quiz.status,
      order: Number.isFinite(Number(quiz.playlistOrder))
        ? Number(quiz.playlistOrder)
        : 0,
      playlistOrder: Number.isFinite(Number(quiz.playlistOrder))
        ? Number(quiz.playlistOrder)
        : 0,
      participationOpen: Boolean(quiz.participationOpen) && Boolean(event.selfServiceOpen),
      participationClosed: Boolean(quiz.participationClosedAt),
      participationPaused: quizParticipationPaused(quiz),
      catalogStatus: catalogStatusForParticipant({ quiz, event, attempts, now }),
      participationMessage: participantClosedMessage(quiz, event),
      attemptsMax: maxAttemptsFor(quiz),
      attemptsUsed: attempts.length,
      canStart: actions.canStart,
      canResume: actions.canResume,
      canConsultResult: actions.canConsultResult,
      lastScore: revealScore ? lastFinished.score : null,
      maxPoints: quizMaxPoints(quiz),
    };
  });
  return {
    ok: true,
    quizzes,
    playEnabled: false,
    selfServicePlayEnabled: true,
  };
}

async function getParticipantQuizHome(db, input) {
  const event = await loadEventBySlug(db, input.slug);
  const denied = eventAccessDenied(event, input.req);
  if (denied) return denied;
  const playDenied = assertSelfServicePlayAllowed(event);
  if (playDenied) return playDenied;
  const now = input.now instanceof Date ? input.now : new Date();
  let quiz = await db.advancedQuiz.findFirst({
    where: { id: input.quizId, eventId: event.id },
  });
  if (!quiz) return fail(404, "Quiz introuvable.");
  quiz = await applyAdvancedQuizSchedule(db, quiz, now);
  if (!quizStatusAllowsParticipantAccess(quiz) || quiz.status === "DRAFT" || quiz.status === "READY") {
    return fail(404, "Quiz introuvable.");
  }
  const graph = await loadQuizGraph(db, quiz.id);
  const account = await loadAccount(db, input.userId);
  let attempts = [];
  const isTest = !event.isLiveConsumed;
  if (String(graph.identityMode) === "VERIFIED_ACCOUNT" && account?.id) {
    attempts = await findParticipantAttempts(
      db,
      quiz.id,
      {
        participantKey: `user:${account.id}`,
        userId: account.id,
        voterSessionId: input.voterSessionId,
      },
      isTest,
    );
  } else if (input.voterSessionId) {
    attempts = await findParticipantAttempts(
      db,
      quiz.id,
      {
        participantKey: `session:${String(input.voterSessionId).trim()}`,
        voterSessionId: String(input.voterSessionId).trim(),
        userId: account?.id || null,
      },
      isTest,
    );
  }
  const inProgress = attempts.find((row) => row.status === "IN_PROGRESS");
  if (inProgress) {
    await enforceAttemptGrace(db, quiz, inProgress, now);
    if (String(graph.identityMode) === "VERIFIED_ACCOUNT" && account?.id) {
      attempts = await findParticipantAttempts(
        db,
        quiz.id,
        {
          participantKey: `user:${account.id}`,
          userId: account.id,
          voterSessionId: input.voterSessionId,
        },
        isTest,
      );
    } else if (input.voterSessionId) {
      attempts = await findParticipantAttempts(
        db,
        quiz.id,
        {
          participantKey: `session:${String(input.voterSessionId).trim()}`,
          voterSessionId: String(input.voterSessionId).trim(),
          userId: account?.id || null,
        },
        isTest,
      );
    }
  }
  if (!quizCatalogVisible(quiz) && attempts.length === 0) {
    return fail(404, "Quiz introuvable.");
  }
  return {
    ok: true,
    home: serializeHome(graph, event, attempts, now),
    serverNow: now.toISOString(),
  };
}

async function startParticipantAttempt(db, input) {
  const event = await loadEventBySlug(db, input.slug);
  const denied = eventAccessDenied(event, input.req);
  if (denied) return denied;
  const playDenied = assertSelfServicePlayAllowed(event);
  if (playDenied) return playDenied;
  const now = input.now instanceof Date ? input.now : new Date();
  let quiz = await db.advancedQuiz.findFirst({
    where: { id: input.quizId, eventId: event.id },
  });
  if (!quiz) return fail(404, "Quiz introuvable.");
  quiz = await applyAdvancedQuizSchedule(db, quiz, now);
  if (quiz.status === "DRAFT" || quiz.status === "READY") {
    return fail(404, "Quiz introuvable.");
  }
  if (!quizStatusAllowsParticipantAccess(quiz)) {
    return fail(404, "Quiz introuvable.");
  }
  const graph = await loadQuizGraph(db, quiz.id);
  const account = await loadAccount(db, input.userId);
  const identity = resolveParticipantIdentity(graph, input, account);
  if (!identity.ok) return identity;
  const isTest = !event.isLiveConsumed;
  const attempts = await findParticipantAttempts(db, quiz.id, identity, isTest);
  const inProgress = attempts.find((row) => row.status === "IN_PROGRESS");
  const intent = String(input.intent || "start").toLowerCase();

  if (inProgress) {
    const grace = await enforceAttemptGrace(db, quiz, inProgress, now);
    if (!grace.ok) {
      return fail(grace.status || 409, grace.error || GRACE_EXPIRED_MESSAGE);
    }
    const opened = await openCurrentQuestion(db, { attemptId: inProgress.id, now });
    if (!opened.ok) return opened;
    let attempt = opened.attempt;
    attempt = await syncExpiredQuestion(db, attempt, now);
    const refreshedQuiz = await loadQuizGraph(db, quiz.id);
    const play = await buildPlayState(db, refreshedQuiz, attempt, now);
    return { ok: true, resumed: true, play, home: serializeHome(refreshedQuiz, event, attempts, now) };
  }

  if (intent === "resume") {
    return fail(409, "Aucune tentative en cours à reprendre.");
  }
  if (!quizCatalogVisible(quiz)) {
    return fail(404, "Quiz introuvable.");
  }
  if (!participantCanStartNewAttempt(quiz, event, now)) {
    return fail(409, "Ce quiz n’accepte pas de nouvelle tentative.");
  }
  if (attempts.length >= maxAttemptsFor(quiz)) {
    return fail(409, "Nombre de tentatives atteint.");
  }
  if (attempts.length >= 1 && intent !== "replay" && !quiz.allowTrainingAttempts) {
    return fail(409, "Une seule tentative est autorisée.");
  }
  if (attempts.length >= 1 && intent !== "replay") {
    return fail(409, "Une tentative existe déjà. Reprenez-la ou rejouez explicitement.");
  }

  const started = await claimAndCreateAttempt(db, event, identity, {
    quizId: quiz.id,
    participantKey: identity.participantKey,
    displayName: identity.displayName,
    voterSessionId: identity.voterSessionId,
    userId: identity.userId,
    allowEngine: true,
    isTest,
    consultationMode: "SELF_SERVICE",
    clockScope: "ATTEMPT",
  });
  if (!started.ok) return started;
  if (started.resumed) {
    const grace = await enforceAttemptGrace(db, quiz, started.attempt, now);
    if (!grace.ok) {
      return fail(grace.status || 409, grace.error || GRACE_EXPIRED_MESSAGE);
    }
  }
  const opened = await openCurrentQuestion(db, { attemptId: started.attempt.id, now });
  if (!opened.ok) return opened;
  const play = await buildPlayState(db, opened.quiz, opened.attempt, now);
  return { ok: true, resumed: Boolean(started.resumed), play };
}

async function loadOwnedAttempt(db, input) {
  const event = await loadEventBySlug(db, input.slug);
  const denied = eventAccessDenied(event, input.req);
  if (denied) return denied;
  const playDenied = assertSelfServicePlayAllowed(event);
  if (playDenied) return playDenied;
  const attempt = await db.advancedQuizAttempt.findUnique({
    where: { id: input.attemptId },
    include: { answers: true, quiz: true },
  });
  if (!attempt || attempt.quiz.eventId !== event.id || attempt.quizId !== input.quizId) {
    return fail(404, "Tentative introuvable.");
  }
  const account = await loadAccount(db, input.userId);
  const identity = resolveParticipantIdentity(
    attempt.quiz,
    {
      voterSessionId: input.voterSessionId,
      chosenPseudo: attempt.displayName || "xx",
    },
    account,
  );
  const sessionId = String(input.voterSessionId || "").trim();
  const sameUser = account?.id && attempt.userId && account.id === attempt.userId;
  const sameSession =
    sessionId &&
    (attempt.voterSessionId === sessionId ||
      attempt.participantKey === `session:${sessionId}`);
  const sameKey = identity.ok && identity.participantKey === attempt.participantKey;
  if (!sameUser && !sameSession && !sameKey) {
    return fail(403, "Tentative inaccessible.");
  }
  return { ok: true, event, attempt };
}

async function getParticipantPlay(db, input) {
  const loaded = await loadOwnedAttempt(db, input);
  if (!loaded.ok) return loaded;
  const now = input.now instanceof Date ? input.now : new Date();
  const grace = await enforceAttemptGrace(db, loaded.attempt.quiz, loaded.attempt, now);
  let quizRow = grace.quiz;
  let attempt = grace.attempt;
  if (grace.expired) {
    const quiz = await loadQuizGraph(db, loaded.attempt.quizId);
    const play = await buildPlayState(db, quiz, attempt, now);
    return { ok: true, expired: true, play };
  }
  if (attempt.status === "IN_PROGRESS") {
    const waitingCorrection =
      !attempt.questionOpenedAt &&
      attempt.currentIndex > 0 &&
      String(quizRow.correctionPolicy) === "AFTER_EACH_QUESTION";
    if (!waitingCorrection) {
      const opened = await openCurrentQuestion(db, { attemptId: attempt.id, now });
      if (opened.ok) {
        attempt = opened.attempt;
        attempt = await syncExpiredQuestion(db, attempt, now);
      }
    }
  }
  const quiz = await loadQuizGraph(db, loaded.attempt.quizId);
  const play = await buildPlayState(db, quiz, attempt, now);
  return { ok: true, play };
}

async function submitParticipantAnswer(db, input) {
  const loaded = await loadOwnedAttempt(db, input);
  if (!loaded.ok) return loaded;
  const now = input.now instanceof Date ? input.now : new Date();
  const grace = await enforceAttemptGrace(db, loaded.attempt.quiz, loaded.attempt, now);
  if (!grace.ok) {
    return fail(grace.status || 409, grace.error || GRACE_EXPIRED_MESSAGE);
  }
  const opened = await openCurrentQuestion(db, { attemptId: loaded.attempt.id, now });
  if (!opened.ok && loaded.attempt.status === "IN_PROGRESS") return opened;
  if (opened.ok && isQuestionExpired(now, opened.attempt.questionExpiresAt)) {
    const expired = await expireCurrentQuestion(db, { attemptId: loaded.attempt.id, now });
    const quiz = await loadQuizGraph(db, loaded.attempt.quizId);
    const attempt = expired.ok
      ? expired.attempt
      : await db.advancedQuizAttempt.findUnique({
          where: { id: loaded.attempt.id },
          include: { answers: true },
        });
    const play = await buildPlayState(db, quiz, attempt, now);
    return { ok: true, expired: true, play };
  }
  const submitted = await submitAttemptAnswer(db, {
    attemptId: loaded.attempt.id,
    questionId: input.questionId,
    optionIds: input.optionIds,
    now,
  });
  if (!submitted.ok && !submitted.alreadySubmitted) return submitted;
  let attempt = submitted.attempt;
  if (!attempt) {
    attempt = await db.advancedQuizAttempt.findUnique({
      where: { id: loaded.attempt.id },
      include: { answers: true },
    });
  }
  const quiz = await loadQuizGraph(db, loaded.attempt.quizId);
  if (attempt.status === "IN_PROGRESS") {
    const revealNow = String(quiz.correctionPolicy) === "AFTER_EACH_QUESTION";
    if (!revealNow) {
      const next = await openCurrentQuestion(db, { attemptId: attempt.id, now });
      if (next.ok) attempt = next.attempt;
    }
  }
  const play = await buildPlayState(db, quiz, attempt, now);
  return { ok: true, alreadySubmitted: Boolean(submitted.alreadySubmitted), play };
}

async function continueParticipantPlay(db, input) {
  const loaded = await loadOwnedAttempt(db, input);
  if (!loaded.ok) return loaded;
  const now = input.now instanceof Date ? input.now : new Date();
  const grace = await enforceAttemptGrace(db, loaded.attempt.quiz, loaded.attempt, now);
  if (!grace.ok) {
    return fail(grace.status || 409, grace.error || GRACE_EXPIRED_MESSAGE);
  }
  let attempt = grace.attempt;
  if (attempt.status === "IN_PROGRESS") {
    const opened = await openCurrentQuestion(db, { attemptId: attempt.id, now });
    if (opened.ok) {
      attempt = opened.attempt;
      attempt = await syncExpiredQuestion(db, attempt, now);
    }
  }
  const quiz = await loadQuizGraph(db, loaded.attempt.quizId);
  const play = await buildPlayState(db, quiz, attempt, now);
  return { ok: true, play };
}

async function openSelfServiceQuiz(db, input) {
  const event = await db.event.findUnique({
    where: { id: input.eventId },
    select: { id: true, consultationMode: true, isLocked: true },
  });
  if (!event) return fail(404, "Événement introuvable.");
  if (normalizeConsultationMode(event.consultationMode) !== "SELF_SERVICE") {
    return fail(409, "L’ouverture Libre-service exige le mode Libre-service.");
  }
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  if (quiz.status === "READY" || quiz.status === "DRAFT") {
    const launched = await transitionAdvancedQuiz(db, {
      eventId: input.eventId,
      quizId: input.quizId,
      action: "LAUNCH",
      allowLaunch: true,
    });
    if (!launched.ok) return launched;
  } else if (quiz.status !== "RUNNING") {
    return fail(409, "Seul un quiz correctement configuré ou en cours peut être ouvert.");
  }
  if (quizParticipationClosedForever(quiz) || quiz.status === "FINISHED") {
    return fail(409, "Ce quiz est déjà terminé.");
  }
  const updated = await db.advancedQuiz.update({
    where: { id: input.quizId },
    data: { participationOpen: true, participationClosedAt: null },
  });
  const refreshed = await loadQuizForOwner(db, input.eventId, updated.id);
  return { ok: true, quiz: serializeQuiz(refreshed, { includeQuestions: true }) };
}

async function setSelfServiceQuizVisible(db, input) {
  const quiz = await db.advancedQuiz.findFirst({
    where: { id: input.quizId, eventId: input.eventId },
  });
  if (!quiz) return fail(404, "Quiz introuvable.");
  const visible = Boolean(input.visible);
  const updated = await db.advancedQuiz.update({
    where: { id: quiz.id },
    data: { selfServiceVisible: visible },
  });
  const refreshed = await loadQuizForOwner(db, input.eventId, updated.id);
  return { ok: true, quiz: serializeQuiz(refreshed, { includeQuestions: true }) };
}

async function pauseSelfServiceQuiz(db, input) {
  const quiz = await db.advancedQuiz.findFirst({
    where: { id: input.quizId, eventId: input.eventId },
  });
  if (!quiz) return fail(404, "Quiz introuvable.");
  if (quiz.status !== "RUNNING") {
    return fail(409, "Seul un quiz en cours peut être mis en pause.");
  }
  if (quizParticipationClosedForever(quiz)) {
    return fail(409, "Ce quiz est déjà terminé.");
  }
  const now = input.now instanceof Date ? input.now : new Date();
  await db.advancedQuiz.update({
    where: { id: quiz.id },
    data: {
      participationOpen: false,
      participationClosedAt: quiz.participationClosedAt || now,
    },
  });
  const refreshed = await loadQuizForOwner(db, input.eventId, quiz.id);
  return { ok: true, quiz: serializeQuiz(refreshed, { includeQuestions: true }) };
}

async function finishSelfServiceQuiz(db, input) {
  const quiz = await db.advancedQuiz.findFirst({
    where: { id: input.quizId, eventId: input.eventId },
  });
  if (!quiz) return fail(404, "Quiz introuvable.");
  if (quiz.status === "FINISHED") {
    return fail(409, "Ce quiz est déjà terminé.");
  }
  if (quiz.status !== "RUNNING") {
    return fail(409, "Seul un quiz en cours peut être terminé.");
  }
  const now = input.now instanceof Date ? input.now : new Date();
  if (!quiz.finalizeDeadlineAt) {
    await closeQuizParticipation(db, { quizId: quiz.id, now });
  }
  await db.advancedQuiz.update({
    where: { id: quiz.id },
    data: { participationOpen: false },
  });
  const finished = await transitionAdvancedQuiz(db, {
    eventId: input.eventId,
    quizId: quiz.id,
    action: "FINISH",
  });
  if (!finished.ok) return finished;
  await finalizeExpiredIncompleteAttempts(db, { quizId: quiz.id, now });
  const refreshed = await loadQuizForOwner(db, input.eventId, quiz.id);
  return {
    ok: true,
    quiz: serializeQuiz(refreshed, { includeQuestions: true }),
    graceMs: SS_FINALIZE_GRACE_MS,
  };
}

async function closeSelfServiceQuiz(db, input) {
  const quiz = await db.advancedQuiz.findFirst({
    where: { id: input.quizId, eventId: input.eventId },
  });
  if (!quiz) return fail(404, "Quiz introuvable.");
  if (quiz.status !== "RUNNING" && quiz.status !== "FINISHED") {
    return fail(409, "Seul un quiz en cours peut être fermé.");
  }
  const now = input.now instanceof Date ? input.now : new Date();
  if (!quiz.participationClosedAt) {
    await closeQuizParticipation(db, { quizId: quiz.id, now });
  }
  await db.advancedQuiz.update({
    where: { id: quiz.id },
    data: { participationOpen: false },
  });
  await finalizeExpiredIncompleteAttempts(db, { quizId: quiz.id, now });
  const refreshed = await loadQuizForOwner(db, input.eventId, quiz.id);
  return {
    ok: true,
    quiz: serializeQuiz(refreshed, { includeQuestions: true }),
    graceMs: SS_FINALIZE_GRACE_MS,
  };
}

module.exports = {
  LIVE_DISABLED_MESSAGE,
  generatedPseudo,
  applyAdvancedQuizSchedule,
  applyEventQuizSchedules,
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
  quizCatalogVisible,
  sessionAlreadyCountedOnEvent,
  enforceAttemptGrace,
  quizMaxPoints,
  GRACE_EXPIRED_MESSAGE,
};
