/**
 * V1I — gestion organisateur des Quiz avancés.
 * Transitions serveur, verrouillage après lancement, duplication sans tentatives.
 */

const {
  DEFAULT_POINTS,
  normalizePoints,
  validateTimerSeconds,
  playModeDefaults,
} = require("./advancedQuizScoring");
const { PLAY_DISABLED_MESSAGE } = require("./advancedQuizEngine");

const LOCKED_AFTER_LAUNCH =
  "Ce quiz est lancé : questions, bonnes réponses, ordre, barème, chronomètre, bonus et classement sont verrouillés.";

const STATUS_LABELS = Object.freeze({
  DRAFT: "Brouillon",
  READY: "Prêt",
  RUNNING: "En cours",
  FINISHED: "Terminé",
});

function fail(status, error) {
  return { ok: false, status, error };
}

function cleanText(value, max) {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.slice(0, max);
}

function isLockedStatus(status) {
  const s = String(status || "").toUpperCase();
  return s === "RUNNING" || s === "FINISHED";
}

async function nextPlaylistOrder(db, eventId) {
  const [pollAgg, quizAgg] = await Promise.all([
    db.poll.aggregate({
      where: { eventId, advancedQuizQuestion: { is: null } },
      _max: { order: true },
    }),
    db.advancedQuiz.aggregate({
      where: { eventId },
      _max: { playlistOrder: true },
    }),
  ]);
  const pollMax = pollAgg._max.order ?? -1;
  const quizMax = quizAgg._max.playlistOrder ?? -1;
  return Math.max(pollMax, quizMax) + 1;
}

function serializeQuestion(row, { revealCorrect = true } = {}) {
  const poll = row.poll || {};
  const options = Array.isArray(poll.options) ? poll.options : [];
  return {
    id: row.id,
    pollId: row.pollId,
    position: row.position,
    points: row.points,
    timerSec: row.timerSec,
    explanation: row.explanation ?? null,
    question: poll.question || poll.title || "",
    description: poll.description ?? null,
    options: options.map((option) => ({
      id: option.id,
      label: option.label,
      order: option.order,
      ...(revealCorrect ? { isCorrect: Boolean(option.isCorrect) } : {}),
    })),
  };
}

function serializeQuiz(quiz, { includeQuestions = false, revealCorrect = true } = {}) {
  const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
  return {
    id: quiz.id,
    eventId: quiz.eventId,
    title: quiz.title,
    description: quiz.description ?? null,
    coverUrl: quiz.coverUrl ?? null,
    introMessage: quiz.introMessage ?? null,
    endMessage: quiz.endMessage ?? null,
    status: quiz.status,
    statusLabel: quiz.stoppedEarly
      ? "Terminé (arrêt anticipé)"
      : STATUS_LABELS[quiz.status] || quiz.status,
    stoppedEarly: Boolean(quiz.stoppedEarly),
    playlistOrder: quiz.playlistOrder,
    playMode: quiz.playMode,
    defaultPoints: quiz.defaultPoints,
    timerEnabled: Boolean(quiz.timerEnabled),
    defaultTimerSec: quiz.defaultTimerSec,
    shuffleAnswers: Boolean(quiz.shuffleAnswers),
    shuffleQuestions: Boolean(quiz.shuffleQuestions),
    correctionPolicy: quiz.correctionPolicy,
    identityMode: quiz.identityMode,
    maxAttempts: quiz.maxAttempts,
    allowTrainingAttempts: Boolean(quiz.allowTrainingAttempts),
    rankingVisibility: quiz.rankingVisibility,
    rankingPublishMode: quiz.rankingPublishMode,
    participationClosedAt: quiz.participationClosedAt
      ? new Date(quiz.participationClosedAt).toISOString()
      : null,
    finalizeDeadlineAt: quiz.finalizeDeadlineAt
      ? new Date(quiz.finalizeDeadlineAt).toISOString()
      : null,
    participationOpen: Boolean(quiz.participationOpen),
    selfServiceVisible: quiz.selfServiceVisible !== false,
    scheduledOpenAt: quiz.scheduledOpenAt
      ? new Date(quiz.scheduledOpenAt).toISOString()
      : null,
    scheduledCloseAt: quiz.scheduledCloseAt
      ? new Date(quiz.scheduledCloseAt).toISOString()
      : null,
    startedAttempts: Number(quiz._count?.attempts || 0),
    completedAttempts: Number(quiz.completedAttempts || 0),
    questionCount: questions.length || Number(quiz._count?.questions || 0),
    locked: isLockedStatus(quiz.status),
    ready: quizIsReady(quiz),
    playEnabled: false,
    selfServicePlayEnabled: true,
    livePlayEnabled: false,
    questions: includeQuestions
      ? questions
          .slice()
          .sort((a, b) => a.position - b.position)
          .map((row) => serializeQuestion(row, { revealCorrect }))
      : undefined,
  };
}

async function loadQuizForOwner(db, eventId, quizId) {
  return db.advancedQuiz.findFirst({
    where: { id: quizId, eventId },
    include: {
      questions: {
        orderBy: { position: "asc" },
        include: { poll: { include: { options: { orderBy: { order: "asc" } } } } },
      },
      _count: { select: { attempts: true, questions: true } },
    },
  });
}

async function attachAttemptStats(db, quizzes) {
  const list = Array.isArray(quizzes) ? quizzes : [];
  if (!list.length) return list;
  const ids = list.map((quiz) => quiz.id);
  const grouped = await db.advancedQuizAttempt.groupBy({
    by: ["quizId", "status"],
    where: { quizId: { in: ids } },
    _count: { _all: true },
  });
  const stats = new Map();
  for (const row of grouped) {
    const current = stats.get(row.quizId) || { started: 0, completed: 0 };
    current.started += row._count._all;
    if (row.status === "COMPLETED") current.completed += row._count._all;
    stats.set(row.quizId, current);
  }
  return list.map((quiz) => {
    const row = stats.get(quiz.id) || { started: 0, completed: 0 };
    return {
      ...quiz,
      startedAttempts: row.started,
      completedAttempts: row.completed,
    };
  });
}

async function listEventQuizzes(db, eventId, opts = {}) {
  const includeQuestions = opts.includeQuestions !== false;
  const rows = await db.advancedQuiz.findMany({
    where: { eventId },
    orderBy: { playlistOrder: "asc" },
    include: includeQuestions
      ? {
          questions: {
            orderBy: { position: "asc" },
            include: { poll: { include: { options: { orderBy: { order: "asc" } } } } },
          },
          _count: { select: { questions: true, attempts: true } },
        }
      : {
          _count: { select: { questions: true, attempts: true } },
        },
  });
  return attachAttemptStats(
    db,
    rows.map((row) => serializeQuiz(row, { includeQuestions })),
  );
}

function parsePlayMode(raw) {
  const mode = String(raw || "KNOWLEDGE").toUpperCase();
  if (mode === "KNOWLEDGE" || mode === "TIMED" || mode === "COMPETITION") return mode;
  return null;
}

function parseCorrection(raw) {
  const policy = String(raw || "AFTER_QUIZ").toUpperCase();
  if (
    policy === "AFTER_EACH_QUESTION" ||
    policy === "AFTER_QUIZ" ||
    policy === "AFTER_SS_CLOSE" ||
    policy === "NEVER"
  ) {
    return policy;
  }
  return null;
}

function parseIdentity(raw) {
  const mode = String(raw || "GENERATED_PSEUDO").toUpperCase();
  if (
    mode === "GENERATED_PSEUDO" ||
    mode === "CHOSEN_PSEUDO" ||
    mode === "VERIFIED_ACCOUNT"
  ) {
    return mode;
  }
  return null;
}

async function createAdvancedQuiz(db, input) {
  const title = cleanText(input.title, 160);
  if (!title) return fail(400, "Le titre du quiz est obligatoire.");
  const event = await db.event.findUnique({
    where: { id: input.eventId },
    select: { id: true, isLocked: true },
  });
  if (!event) return fail(404, "Événement introuvable.");
  if (event.isLocked) return fail(403, "Cet événement est terminé.");
  const playlistOrder = await nextPlaylistOrder(db, input.eventId);
  const quiz = await db.advancedQuiz.create({
    data: {
      eventId: input.eventId,
      title,
      description: cleanText(input.description, 1000),
      playlistOrder,
      defaultPoints: DEFAULT_POINTS,
      playMode: "KNOWLEDGE",
      timerEnabled: false,
      shuffleAnswers: false,
      shuffleQuestions: false,
      correctionPolicy: "AFTER_EACH_QUESTION",
      maxAttempts: 1,
      allowTrainingAttempts: false,
      rankingVisibility: "PARTICIPANTS",
      rankingPublishMode: "AUTO",
    },
    include: { questions: true, _count: { select: { questions: true, attempts: true } } },
  });
  return { ok: true, quiz: serializeQuiz(quiz, { includeQuestions: true }) };
}

function applyConfigPatch(quiz, body) {
  if (isLockedStatus(quiz.status)) {
    return fail(409, LOCKED_AFTER_LAUNCH);
  }
  /** @type {Record<string, unknown>} */
  const data = {};
  if (body.title != null) {
    const title = cleanText(body.title, 160);
    if (!title) return fail(400, "Le titre du quiz est obligatoire.");
    data.title = title;
  }
  if (body.description !== undefined) data.description = cleanText(body.description, 1000);
  if (body.coverUrl !== undefined) data.coverUrl = cleanText(body.coverUrl, 2048);
  if (body.introMessage !== undefined) data.introMessage = cleanText(body.introMessage, 2000);
  if (body.endMessage !== undefined) data.endMessage = cleanText(body.endMessage, 2000);
  if (body.playMode != null) {
    const playMode = parsePlayMode(body.playMode);
    if (!playMode) return fail(400, "Configuration de jeu invalide.");
    data.playMode = playMode;
    const defaults = playModeDefaults(playMode);
    data.timerEnabled = defaults.timerEnabled;
  }
  if (body.defaultPoints != null) data.defaultPoints = normalizePoints(body.defaultPoints);
  if (body.timerEnabled != null && body.playMode == null) {
    data.timerEnabled = Boolean(body.timerEnabled);
  }
  if (body.defaultTimerSec !== undefined) {
    if (body.defaultTimerSec == null || body.defaultTimerSec === "") {
      data.defaultTimerSec = null;
    } else {
      const timer = validateTimerSeconds(body.defaultTimerSec);
      if (!timer.ok) return fail(400, timer.error);
      data.defaultTimerSec = timer.seconds;
    }
  }
  if (body.shuffleAnswers != null) data.shuffleAnswers = Boolean(body.shuffleAnswers);
  if (body.shuffleQuestions != null) data.shuffleQuestions = Boolean(body.shuffleQuestions);
  if (body.correctionPolicy != null) {
    const policy = parseCorrection(body.correctionPolicy);
    if (!policy) return fail(400, "Politique de correction invalide.");
    data.correctionPolicy = policy;
  }
  if (body.identityMode != null) {
    const identity = parseIdentity(body.identityMode);
    if (!identity) return fail(400, "Mode d’identification invalide.");
    data.identityMode = identity;
  }
  if (body.maxAttempts != null) {
    const n = Math.trunc(Number(body.maxAttempts));
    if (!Number.isFinite(n) || n < 1 || n > 20) {
      return fail(400, "Nombre de tentatives invalide.");
    }
    data.maxAttempts = n;
  }
  if (body.allowTrainingAttempts != null) {
    data.allowTrainingAttempts = Boolean(body.allowTrainingAttempts);
  }
  if (body.rankingVisibility != null) {
    const vis = String(body.rankingVisibility).toUpperCase();
    if (!["PRIVATE", "PARTICIPANTS", "PUBLIC"].includes(vis)) {
      return fail(400, "Visibilité de classement invalide.");
    }
    data.rankingVisibility = vis;
  }
  if (body.rankingPublishMode != null) {
    const mode = String(body.rankingPublishMode).toUpperCase();
    if (!["AUTO", "MANUAL"].includes(mode)) {
      return fail(400, "Mode de publication invalide.");
    }
    data.rankingPublishMode = mode;
  }
  if (body.scheduledOpenAt !== undefined) {
    data.scheduledOpenAt = parseOptionalDate(body.scheduledOpenAt);
    if (body.scheduledOpenAt && !data.scheduledOpenAt) {
      return fail(400, "Date d’ouverture programmée invalide.");
    }
  }
  if (body.scheduledCloseAt !== undefined) {
    data.scheduledCloseAt = parseOptionalDate(body.scheduledCloseAt);
    if (body.scheduledCloseAt && !data.scheduledCloseAt) {
      return fail(400, "Date de fermeture programmée invalide.");
    }
  }
  const openAt =
    data.scheduledOpenAt !== undefined ? data.scheduledOpenAt : quiz.scheduledOpenAt;
  const closeAt =
    data.scheduledCloseAt !== undefined ? data.scheduledCloseAt : quiz.scheduledCloseAt;
  if (openAt && closeAt && new Date(closeAt).getTime() <= new Date(openAt).getTime()) {
    return fail(400, "La fermeture programmée doit suivre l’ouverture.");
  }
  return { ok: true, data };
}

function parseOptionalDate(raw) {
  if (raw == null || raw === "") return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

async function updateAdvancedQuiz(db, input) {
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  const parsed = applyConfigPatch(quiz, input.body || {});
  if (!parsed.ok) return parsed;
  const updated = await db.advancedQuiz.update({
    where: { id: quiz.id },
    data: parsed.data,
    include: {
      questions: {
        orderBy: { position: "asc" },
        include: { poll: { include: { options: { orderBy: { order: "asc" } } } } },
      },
      _count: { select: { questions: true, attempts: true } },
    },
  });
  return { ok: true, quiz: serializeQuiz(updated, { includeQuestions: true }) };
}

function normalizeMemberOptions(body) {
  const labels = Array.isArray(body.options)
    ? body.options.map((row) => String(row || "").trim()).filter(Boolean)
    : [];
  if (labels.length < 2) return fail(400, "Au moins deux réponses sont requises.");
  const correctOrders = Array.isArray(body.correctOrders)
    ? [...new Set(body.correctOrders.map((n) => Math.trunc(Number(n))))]
    : body.quizCorrectOrder != null
      ? [Math.trunc(Number(body.quizCorrectOrder))]
      : [];
  if (correctOrders.length < 1) {
    return fail(400, "Au moins une bonne réponse doit être définie.");
  }
  if (correctOrders.some((n) => !Number.isFinite(n) || n < 0 || n >= labels.length)) {
    return fail(400, "Bonne réponse hors limites.");
  }
  return { ok: true, labels, correctOrders };
}

async function createMemberQuestion(db, input) {
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  if (isLockedStatus(quiz.status)) return fail(409, LOCKED_AFTER_LAUNCH);
  const questionText = cleanText(input.body?.question, 2000);
  if (!questionText) return fail(400, "Le texte de la question est obligatoire.");
  const options = normalizeMemberOptions(input.body || {});
  if (!options.ok) return options;
  let points = null;
  if (input.body?.points != null && input.body.points !== "") {
    points = normalizePoints(input.body.points);
  }
  let timerSec = null;
  if (input.body?.timerSec != null && input.body.timerSec !== "") {
    const timer = validateTimerSeconds(input.body.timerSec);
    if (!timer.ok) return fail(400, timer.error);
    timerSec = timer.seconds;
  }
  const position = quiz.questions.length;
  const created = await db.$transaction(async (tx) => {
    const poll = await tx.poll.create({
      data: {
        eventId: input.eventId,
        title: questionText,
        question: questionText,
        description: cleanText(input.body?.description, 1000),
        type: "QUIZ",
        status: "DRAFT",
        order: quiz.playlistOrder,
        quizRevealed: false,
        options: {
          create: options.labels.map((label, order) => ({
            label,
            order,
            isCorrect: options.correctOrders.includes(order),
          })),
        },
      },
    });
    await tx.advancedQuizQuestion.create({
      data: {
        quizId: quiz.id,
        pollId: poll.id,
        position,
        points,
        timerSec,
        explanation: cleanText(input.body?.explanation, 2000),
      },
    });
    if (quiz.status === "READY") {
      await tx.advancedQuiz.update({
        where: { id: quiz.id },
        data: { status: "DRAFT" },
      });
    }
    return poll.id;
  });
  const refreshed = await loadQuizForOwner(db, input.eventId, input.quizId);
  return {
    ok: true,
    pollId: created,
    quiz: serializeQuiz(refreshed, { includeQuestions: true }),
  };
}

async function updateMemberQuestion(db, input) {
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  if (isLockedStatus(quiz.status)) return fail(409, LOCKED_AFTER_LAUNCH);
  const member = quiz.questions.find((q) => q.id === input.questionId);
  if (!member) return fail(404, "Question introuvable.");
  const questionText = cleanText(input.body?.question, 2000);
  if (!questionText) return fail(400, "Le texte de la question est obligatoire.");
  const options = normalizeMemberOptions(input.body || {});
  if (!options.ok) return options;
  let points = member.points;
  if (input.body?.points !== undefined) {
    points =
      input.body.points == null || input.body.points === ""
        ? null
        : normalizePoints(input.body.points);
  }
  let timerSec = member.timerSec;
  if (input.body?.timerSec !== undefined) {
    if (input.body.timerSec == null || input.body.timerSec === "") timerSec = null;
    else {
      const timer = validateTimerSeconds(input.body.timerSec);
      if (!timer.ok) return fail(400, timer.error);
      timerSec = timer.seconds;
    }
  }
  await db.$transaction(async (tx) => {
    await tx.poll.update({
      where: { id: member.pollId },
      data: {
        title: questionText,
        question: questionText,
        description: cleanText(input.body?.description, 1000),
      },
    });
    await tx.pollOption.deleteMany({ where: { pollId: member.pollId } });
    for (let order = 0; order < options.labels.length; order += 1) {
      await tx.pollOption.create({
        data: {
          pollId: member.pollId,
          label: options.labels[order],
          order,
          isCorrect: options.correctOrders.includes(order),
        },
      });
    }
    await tx.advancedQuizQuestion.update({
      where: { id: member.id },
      data: {
        points,
        timerSec,
        explanation:
          input.body?.explanation !== undefined
            ? cleanText(input.body.explanation, 2000)
            : member.explanation,
      },
    });
  });
  const refreshed = await loadQuizForOwner(db, input.eventId, input.quizId);
  return { ok: true, quiz: serializeQuiz(refreshed, { includeQuestions: true }) };
}

async function deleteMemberQuestion(db, input) {
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  if (isLockedStatus(quiz.status)) return fail(409, LOCKED_AFTER_LAUNCH);
  if ((quiz._count?.attempts || 0) > 0) {
    return fail(409, "Des participations existent : suppression impossible.");
  }
  const member = quiz.questions.find((q) => q.id === input.questionId);
  if (!member) return fail(404, "Question introuvable.");
  await db.$transaction(async (tx) => {
    await tx.advancedQuizQuestion.delete({ where: { id: member.id } });
    await tx.poll.delete({ where: { id: member.pollId } });
    const remaining = await tx.advancedQuizQuestion.findMany({
      where: { quizId: quiz.id },
      orderBy: { position: "asc" },
    });
    for (let i = 0; i < remaining.length; i += 1) {
      await tx.advancedQuizQuestion.update({
        where: { id: remaining[i].id },
        data: { position: i },
      });
    }
    if (quiz.status === "READY") {
      await tx.advancedQuiz.update({
        where: { id: quiz.id },
        data: { status: "DRAFT" },
      });
    }
  });
  const refreshed = await loadQuizForOwner(db, input.eventId, input.quizId);
  return { ok: true, quiz: serializeQuiz(refreshed, { includeQuestions: true }) };
}

async function reorderMemberQuestions(db, input) {
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  if (isLockedStatus(quiz.status)) return fail(409, LOCKED_AFTER_LAUNCH);
  const ids = Array.isArray(input.questionIds)
    ? input.questionIds.map((id) => String(id || "").trim()).filter(Boolean)
    : [];
  const current = quiz.questions.map((q) => q.id);
  if (ids.length !== current.length || ids.some((id) => !current.includes(id))) {
    return fail(400, "Ordre des questions invalide.");
  }
  await db.$transaction(async (tx) => {
    for (let i = 0; i < ids.length; i += 1) {
      await tx.advancedQuizQuestion.update({
        where: { id: ids[i] },
        data: { position: i + 1000 },
      });
    }
    for (let i = 0; i < ids.length; i += 1) {
      await tx.advancedQuizQuestion.update({
        where: { id: ids[i] },
        data: { position: i },
      });
    }
  });
  const refreshed = await loadQuizForOwner(db, input.eventId, input.quizId);
  return { ok: true, quiz: serializeQuiz(refreshed, { includeQuestions: true }) };
}

async function duplicateMemberQuestion(db, input) {
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  const member = quiz.questions.find((q) => q.id === input.questionId);
  if (!member) return fail(404, "Question introuvable.");
  return createMemberQuestion(db, {
    eventId: input.eventId,
    quizId: input.quizId,
    body: {
      question: member.poll.question,
      description: member.poll.description,
      explanation: member.explanation,
      points: member.points,
      timerSec: member.timerSec,
      options: member.poll.options.map((o) => o.label),
      correctOrders: member.poll.options
        .map((o, index) => (o.isCorrect ? index : -1))
        .filter((index) => index >= 0),
    },
  });
}

async function copyIndependentQuizQuestion(db, input) {
  const source = await db.poll.findFirst({
    where: {
      id: input.pollId,
      eventId: input.eventId,
      type: "QUIZ",
      advancedQuizQuestion: { is: null },
    },
    include: { options: { orderBy: { order: "asc" } } },
  });
  if (!source) return fail(404, "Question Quiz indépendante introuvable.");
  return createMemberQuestion(db, {
    eventId: input.eventId,
    quizId: input.quizId,
    body: {
      question: source.question,
      description: source.description,
      options: source.options.map((o) => o.label),
      correctOrders: source.options
        .map((o, index) => (o.isCorrect ? index : -1))
        .filter((index) => index >= 0),
    },
  });
}

function quizUsesTimer(quiz) {
  const mode = String(quiz?.playMode || "").toUpperCase();
  return mode === "TIMED" || mode === "COMPETITION" || Boolean(quiz?.timerEnabled);
}

function effectiveQuestionTimerSec(quiz, question) {
  if (question?.timerSec != null && question.timerSec !== "") {
    return Number(question.timerSec);
  }
  if (quiz?.defaultTimerSec != null && quiz.defaultTimerSec !== "") {
    return Number(quiz.defaultTimerSec);
  }
  return null;
}

function validateReady(quiz) {
  if (!cleanText(quiz.title, 160)) return "Le titre du quiz est obligatoire.";
  if (!quiz.questions.length) return "Ajoutez au moins une question.";
  for (const question of quiz.questions) {
    const options = question.poll?.options || [];
    if (options.length < 2) return "Chaque question doit avoir au moins deux réponses.";
    if (!options.some((o) => o.isCorrect)) {
      return "Chaque question doit avoir au moins une bonne réponse.";
    }
  }
  if (quizUsesTimer(quiz)) {
    for (const question of quiz.questions) {
      const seconds = effectiveQuestionTimerSec(quiz, question);
      if (seconds == null || !Number.isFinite(seconds)) {
        return "Définissez une durée de chronomètre.";
      }
      const timer = validateTimerSeconds(seconds);
      if (!timer.ok) return timer.error;
    }
  }
  return null;
}

function quizHasLoadedQuestions(quiz) {
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  if (questions.length > 0) {
    return questions.every((question) => Array.isArray(question?.poll?.options));
  }
  return Number(quiz?._count?.questions || 0) === 0 && Array.isArray(quiz?.questions);
}

function quizIsReady(quiz) {
  const status = String(quiz?.status || "").toUpperCase();
  if (status === "RUNNING" || status === "FINISHED") return true;
  if (quizHasLoadedQuestions(quiz)) return validateReady(quiz) == null;
  return status === "READY";
}

async function transitionAdvancedQuiz(db, input) {
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  const action = String(input.action || "").toUpperCase();
  const now = new Date();
  if (action === "READY") {
    if (quiz.status !== "DRAFT") return fail(409, "Seul un brouillon peut passer à Prêt.");
    const error = validateReady(quiz);
    if (error) return fail(400, error);
    await db.advancedQuiz.update({ where: { id: quiz.id }, data: { status: "READY" } });
  } else if (action === "DRAFT") {
    if (quiz.status !== "READY") {
      return fail(409, "Seul un quiz Prêt peut revenir en Brouillon.");
    }
    await db.advancedQuiz.update({ where: { id: quiz.id }, data: { status: "DRAFT" } });
  } else if (action === "LAUNCH") {
    if (!input.allowLaunch) {
      return {
        ok: false,
        status: 403,
        error: PLAY_DISABLED_MESSAGE,
        code: "ADVANCED_QUIZ_PLAY_DISABLED",
      };
    }
    if (quiz.status !== "READY" && quiz.status !== "DRAFT") {
      return fail(409, "Seul un quiz correctement configuré peut être lancé.");
    }
    const error = validateReady(quiz);
    if (error) return fail(400, error);
    const scheduledOpenAt = quiz.scheduledOpenAt
      ? new Date(quiz.scheduledOpenAt)
      : null;
    const openNow = !scheduledOpenAt || scheduledOpenAt.getTime() <= now.getTime();
    await db.advancedQuiz.update({
      where: { id: quiz.id },
      data: {
        status: "RUNNING",
        startedAt: now,
        stoppedEarly: false,
        participationOpen: openNow,
        participationClosedAt: null,
        finalizeDeadlineAt: null,
      },
    });
  } else if (action === "FINISH" || action === "STOP") {
    if (quiz.status !== "RUNNING") return fail(409, "Seul un quiz en cours peut être terminé.");
    await db.advancedQuiz.update({
      where: { id: quiz.id },
      data: {
        status: "FINISHED",
        finishedAt: now,
        stoppedEarly: action === "STOP",
        participationOpen: false,
        participationClosedAt: quiz.participationClosedAt || now,
      },
    });
  } else {
    return fail(400, "Transition inconnue.");
  }
  const refreshed = await loadQuizForOwner(db, input.eventId, input.quizId);
  return { ok: true, quiz: serializeQuiz(refreshed, { includeQuestions: true }) };
}

async function duplicateAdvancedQuiz(db, input) {
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  const playlistOrder = await nextPlaylistOrder(db, input.eventId);
  const copy = await db.$transaction(async (tx) => {
    const created = await tx.advancedQuiz.create({
      data: {
        eventId: input.eventId,
        title: `${quiz.title} (copie)`,
        description: quiz.description,
        coverUrl: quiz.coverUrl,
        introMessage: quiz.introMessage,
        endMessage: quiz.endMessage,
        status: "DRAFT",
        stoppedEarly: false,
        playlistOrder,
        playMode: quiz.playMode,
        defaultPoints: quiz.defaultPoints,
        timerEnabled: quiz.timerEnabled,
        defaultTimerSec: quiz.defaultTimerSec,
        shuffleAnswers: quiz.shuffleAnswers,
        shuffleQuestions: quiz.shuffleQuestions,
        correctionPolicy: quiz.correctionPolicy,
        identityMode: quiz.identityMode,
        maxAttempts: quiz.maxAttempts,
        allowTrainingAttempts: quiz.allowTrainingAttempts,
        rankingVisibility: quiz.rankingVisibility,
        rankingPublishMode: quiz.rankingPublishMode,
        participationOpen: false,
        scheduledOpenAt: null,
        scheduledCloseAt: null,
      },
    });
    for (const member of quiz.questions) {
      const poll = await tx.poll.create({
        data: {
          eventId: input.eventId,
          title: member.poll.title,
          question: member.poll.question,
          description: member.poll.description,
          type: "QUIZ",
          status: "DRAFT",
          order: playlistOrder,
          options: {
            create: member.poll.options.map((option) => ({
              label: option.label,
              order: option.order,
              isCorrect: Boolean(option.isCorrect),
            })),
          },
        },
      });
      await tx.advancedQuizQuestion.create({
        data: {
          quizId: created.id,
          pollId: poll.id,
          position: member.position,
          points: member.points,
          timerSec: member.timerSec,
          explanation: member.explanation,
        },
      });
    }
    return created.id;
  });
  const refreshed = await loadQuizForOwner(db, input.eventId, copy);
  return { ok: true, quiz: serializeQuiz(refreshed, { includeQuestions: true }) };
}

async function deleteAdvancedQuiz(db, input) {
  const quiz = await loadQuizForOwner(db, input.eventId, input.quizId);
  if (!quiz) return fail(404, "Quiz introuvable.");
  if (isLockedStatus(quiz.status)) {
    return fail(409, "Un quiz lancé ou terminé ne peut pas être supprimé.");
  }
  if ((quiz._count?.attempts || 0) > 0) {
    return fail(409, "Des participations existent : suppression impossible.");
  }
  await db.$transaction(async (tx) => {
    const pollIds = quiz.questions.map((q) => q.pollId);
    await tx.advancedQuiz.delete({ where: { id: quiz.id } });
    if (pollIds.length) {
      await tx.poll.deleteMany({ where: { id: { in: pollIds } } });
    }
  });
  return { ok: true };
}

async function reorderEventPlaylist(db, input) {
  const eventId = input.eventId;
  const items = Array.isArray(input.items) ? input.items : [];
  const [polls, quizzes] = await Promise.all([
    db.poll.findMany({
      where: { eventId, advancedQuizQuestion: { is: null } },
      select: { id: true },
    }),
    db.advancedQuiz.findMany({
      where: { eventId },
      select: { id: true, status: true },
    }),
  ]);
  const expected = polls.length + quizzes.length;
  if (items.length !== expected) return fail(409, "L’ordre a changé. Rechargez puis réessayez.");
  const pollIds = new Set(polls.map((p) => p.id));
  const quizIds = new Set(quizzes.map((q) => q.id));
  const seen = new Set();
  for (const item of items) {
    const kind = String(item?.kind || "");
    const id = String(item?.id || "");
    const key = `${kind}:${id}`;
    if (seen.has(key)) return fail(400, "Ordre invalide.");
    seen.add(key);
    if (kind === "poll" && !pollIds.has(id)) return fail(400, "Ordre invalide.");
    if (kind === "quiz" && !quizIds.has(id)) return fail(400, "Ordre invalide.");
    if (kind !== "poll" && kind !== "quiz") return fail(400, "Ordre invalide.");
  }
  const runningQuiz = quizzes.find((q) => String(q.status) === "RUNNING");
  if (runningQuiz) {
    return fail(409, "Un quiz en cours ne peut plus être réordonné.");
  }
  await db.$transaction(async (tx) => {
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.kind === "poll") {
        await tx.poll.update({ where: { id: item.id }, data: { order: i } });
      } else {
        await tx.advancedQuiz.update({
          where: { id: item.id },
          data: { playlistOrder: i },
        });
      }
    }
  });
  return { ok: true };
}

async function eventHasRunningAdvancedQuiz(db, eventId) {
  const row = await db.advancedQuiz.findFirst({
    where: { eventId, status: "RUNNING" },
    select: { id: true },
  });
  return Boolean(row);
}

async function copyAdvancedQuizzesForDuplicate(tx, sourceEventId, targetEventId) {
  const quizzes = await tx.advancedQuiz.findMany({
    where: { eventId: sourceEventId },
    orderBy: { playlistOrder: "asc" },
    include: {
      questions: {
        orderBy: { position: "asc" },
        include: { poll: { include: { options: { orderBy: { order: "asc" } } } } },
      },
    },
  });
  for (const quiz of quizzes) {
    const created = await tx.advancedQuiz.create({
      data: {
        eventId: targetEventId,
        title: quiz.title,
        description: quiz.description,
        coverUrl: quiz.coverUrl,
        introMessage: quiz.introMessage,
        endMessage: quiz.endMessage,
        status: "DRAFT",
        playlistOrder: quiz.playlistOrder,
        playMode: quiz.playMode,
        defaultPoints: quiz.defaultPoints,
        timerEnabled: quiz.timerEnabled,
        defaultTimerSec: quiz.defaultTimerSec,
        shuffleAnswers: quiz.shuffleAnswers,
        shuffleQuestions: quiz.shuffleQuestions,
        correctionPolicy: quiz.correctionPolicy,
        identityMode: quiz.identityMode,
        maxAttempts: quiz.maxAttempts,
        allowTrainingAttempts: quiz.allowTrainingAttempts,
        rankingVisibility: quiz.rankingVisibility,
        rankingPublishMode: quiz.rankingPublishMode,
        participationOpen: false,
        scheduledOpenAt: null,
        scheduledCloseAt: null,
      },
    });
    for (const member of quiz.questions) {
      const poll = await tx.poll.create({
        data: {
          eventId: targetEventId,
          title: member.poll.title,
          question: member.poll.question,
          description: member.poll.description,
          type: "QUIZ",
          status: "DRAFT",
          order: quiz.playlistOrder,
          options: {
            create: member.poll.options.map((option) => ({
              label: option.label,
              order: option.order,
              isCorrect: Boolean(option.isCorrect),
            })),
          },
        },
      });
      await tx.advancedQuizQuestion.create({
        data: {
          quizId: created.id,
          pollId: poll.id,
          position: member.position,
          points: member.points,
          timerSec: member.timerSec,
          explanation: member.explanation,
        },
      });
    }
  }
}

async function resetAdvancedQuizzesOnStartReal(tx, eventId) {
  const quizzes = await tx.advancedQuiz.findMany({
    where: { eventId },
    select: { id: true },
  });
  const quizIds = quizzes.map((q) => q.id);
  if (!quizIds.length) return;
  await tx.advancedQuizAnswer.deleteMany({
    where: { attempt: { quizId: { in: quizIds }, isTest: true } },
  });
  await tx.advancedQuizAttempt.deleteMany({
    where: { quizId: { in: quizIds }, isTest: true },
  });
  await tx.advancedQuizRun.deleteMany({
    where: { quizId: { in: quizIds }, isTest: true },
  });
  await tx.advancedQuiz.updateMany({
    where: { eventId, status: { in: ["RUNNING", "FINISHED"] } },
    data: {
      status: "READY",
      startedAt: null,
      finishedAt: null,
      stoppedEarly: false,
      participationClosedAt: null,
      finalizeDeadlineAt: null,
      participationOpen: false,
      selfServiceVisible: true,
    },
  });
  await tx.poll.updateMany({
    where: { eventId, advancedQuizQuestion: { isNot: null } },
    data: { status: "DRAFT", quizRevealed: false },
  });
}

module.exports = {
  LOCKED_AFTER_LAUNCH,
  STATUS_LABELS,
  serializeQuiz,
  listEventQuizzes,
  loadQuizForOwner,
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
  eventHasRunningAdvancedQuiz,
  copyAdvancedQuizzesForDuplicate,
  resetAdvancedQuizzesOnStartReal,
  nextPlaylistOrder,
  validateReady,
  quizIsReady,
  attachAttemptStats,
};
