/**
 * V1I — helpers UI Quiz avancé (Gestion des questions).
 */

export const ADVANCED_QUIZ_TYPE = "ADVANCED_QUIZ";

export const ADVANCED_QUIZ_STATUS_LABELS = Object.freeze({
  DRAFT: "Brouillon",
  READY: "Prêt",
  RUNNING: "En cours",
  FINISHED: "Terminé",
});

export const ADVANCED_QUIZ_PLAY_MODES = Object.freeze([
  { id: "KNOWLEDGE", label: "Connaissances", help: "Sans chronomètre." },
  { id: "TIMED", label: "Défi chronométré", help: "Chronomètre, sans bonus de rapidité." },
  { id: "COMPETITION", label: "Compétition", help: "Chronomètre et bonus de rapidité." },
]);

export const ADVANCED_QUIZ_TIMER_PRESETS = Object.freeze([
  10, 15, 20, 30, 45, 60, 90, 120,
]);

export const ADVANCED_QUIZ_CORRECTION_POLICIES = Object.freeze([
  { id: "AFTER_EACH_QUESTION", label: "Après chaque question" },
  { id: "AFTER_QUIZ", label: "À la fin du quiz" },
  { id: "AFTER_SS_CLOSE", label: "Après la clôture Libre-service" },
  { id: "NEVER", label: "Jamais" },
]);

export const ADVANCED_QUIZ_IDENTITY_MODES = Object.freeze([
  { id: "GENERATED_PSEUDO", label: "Pseudo généré" },
  { id: "CHOSEN_PSEUDO", label: "Pseudo choisi" },
  { id: "VERIFIED_ACCOUNT", label: "Compte e-mail vérifié" },
]);

export const ADVANCED_QUIZ_RANKING_VISIBILITY = Object.freeze([
  { id: "PRIVATE", label: "Privé (organisateur)" },
  { id: "PARTICIPANTS", label: "Participants" },
  { id: "PUBLIC", label: "Public" },
]);

export const ADVANCED_QUIZ_RANKING_PUBLISH = Object.freeze([
  { id: "MANUAL", label: "Publication manuelle" },
  { id: "AUTO", label: "Publication automatique" },
]);

/**
 * Prépare le payload d’une question membre. Ignore les lignes vides
 * et recale les bonnes réponses, comme l’éditeur GQ.
 * @param {{
 *   question?: unknown;
 *   description?: unknown;
 *   explanation?: unknown;
 *   options?: unknown;
 *   correctOrders?: unknown;
 *   points?: unknown;
 *   timerSec?: unknown;
 * }} draft
 */
export function prepareAdvancedQuizMemberPayload(draft = {}) {
  const question = String(draft.question || "").trim();
  if (!question) {
    return { ok: false, error: "Le texte de la question est obligatoire." };
  }
  const rows = Array.isArray(draft.options) ? draft.options : [];
  /** @type {string[]} */
  const labels = [];
  /** @type {number[]} */
  const map = [];
  for (let i = 0; i < rows.length; i += 1) {
    const label = String(rows[i] ?? "").trim();
    if (!label) {
      map[i] = -1;
      continue;
    }
    map[i] = labels.length;
    labels.push(label);
  }
  if (labels.length < 2) {
    return { ok: false, error: "Au moins deux réponses sont requises." };
  }
  const source = Array.isArray(draft.correctOrders) ? draft.correctOrders : [];
  const correctOrders = [
    ...new Set(
      source
        .map((order) => {
          const idx = Math.floor(Number(order));
          if (!Number.isFinite(idx) || idx < 0 || idx >= map.length) return -1;
          return map[idx];
        })
        .filter((order) => order >= 0),
    ),
  ].sort((a, b) => a - b);
  if (correctOrders.length < 1) {
    return { ok: false, error: "Au moins une bonne réponse doit être définie." };
  }
  const description = String(draft.description || "").trim();
  const explanation = String(draft.explanation || "").trim();
  const pointsRaw = draft.points;
  const timerRaw = draft.timerSec;
  return {
    ok: true,
    error: null,
    payload: {
      question,
      description: description || null,
      explanation: explanation || null,
      options: labels,
      correctOrders,
      points: pointsRaw === "" || pointsRaw == null ? null : Number(pointsRaw),
      timerSec: timerRaw === "" || timerRaw == null ? null : Number(timerRaw),
    },
  };
}

export function advancedQuizIsReady(quiz) {
  if (quiz?.ready === true) return true;
  const status = String(quiz?.status || "").toUpperCase();
  return status === "READY" || status === "RUNNING" || status === "FINISHED";
}

export function advancedQuizIsPaused(quiz) {
  const status = String(quiz?.status || "").toUpperCase();
  return (
    status === "RUNNING" &&
    !quiz?.participationOpen &&
    Boolean(quiz?.participationClosedAt) &&
    !quiz?.finalizeDeadlineAt
  );
}

export function advancedQuizIsClosedForever(quiz) {
  const status = String(quiz?.status || "").toUpperCase();
  if (status === "FINISHED") return true;
  return Boolean(quiz?.finalizeDeadlineAt);
}

export function advancedQuizStatusLabel(quiz) {
  if (quiz?.stoppedEarly) return "Terminé (arrêt anticipé)";
  const status = String(quiz?.status || "").toUpperCase();
  if (status === "DRAFT" && advancedQuizIsReady(quiz)) return "Prêt";
  if (status === "RUNNING" && advancedQuizIsPaused(quiz)) return "En pause";
  if (status === "RUNNING" && advancedQuizIsClosedForever(quiz)) return "Participations terminées";
  return ADVANCED_QUIZ_STATUS_LABELS[status] || status || "Brouillon";
}

export function advancedQuizCatalogVisible(quiz) {
  const status = String(quiz?.status || "").toUpperCase();
  if (status !== "RUNNING" && status !== "FINISHED") return false;
  return quiz?.selfServiceVisible !== false;
}

export function advancedQuizVisibilityLabel(quiz) {
  return advancedQuizCatalogVisible(quiz) ? "Visible" : "Masqué";
}

/**
 * Statut opérationnel unique de la régie Libre-service.
 * Distinct de Visible/Masqué, et des libellés de préparation GQ.
 * @param {Record<string, unknown> | null | undefined} quiz
 * @param {Date} [now]
 */
export function advancedQuizRegieStatusLabel(quiz, now = new Date()) {
  if (quiz?.stoppedEarly) return "Terminé";
  const status = String(quiz?.status || "").toUpperCase();
  if (status === "FINISHED") return "Terminé";
  const deadlineRaw = quiz?.finalizeDeadlineAt;
  if (deadlineRaw) {
    const deadline = new Date(deadlineRaw);
    if (!Number.isNaN(deadline.getTime()) && deadline.getTime() > now.getTime()) {
      return "Clôture en cours";
    }
    return "Terminé";
  }
  if (status === "RUNNING" && quiz?.participationOpen) return "Ouvert";
  if (
    advancedQuizIsPaused(quiz) ||
    (status === "RUNNING" && !quiz?.participationOpen)
  ) {
    return "En pause";
  }
  if (advancedQuizIsReady(quiz)) return "Prêt";
  return "Incomplet";
}

/**
 * Applique immédiatement la réponse serveur d’une action de régie Libre-service.
 * @param {Record<string, unknown> | null | undefined} prev
 * @param {{
 *   selfServiceOpen?: boolean;
 *   quiz?: Record<string, unknown> | null;
 *   openPollIds?: unknown;
 * } | null | undefined} patch
 */
export function applySelfServiceRegiePatch(prev, patch) {
  if (!prev || typeof prev !== "object" || !patch || typeof patch !== "object") {
    return prev;
  }
  let next = prev;
  const assign = (partial) => {
    next = next === prev ? { ...prev, ...partial } : { ...next, ...partial };
  };
  if (typeof patch.selfServiceOpen === "boolean") {
    assign({ selfServiceOpen: patch.selfServiceOpen });
  }
  if (patch.quiz && typeof patch.quiz === "object" && patch.quiz.id) {
    const quizzes = Array.isArray(next.advancedQuizzes) ? next.advancedQuizzes : [];
    assign({
      advancedQuizzes: quizzes.map((quiz) =>
        String(quiz?.id) === String(patch.quiz.id)
          ? {
              ...quiz,
              ...patch.quiz,
              questions: Array.isArray(patch.quiz.questions)
                ? patch.quiz.questions
                : quiz.questions,
            }
          : quiz,
      ),
    });
  }
  if (Array.isArray(patch.openPollIds)) {
    const open = new Set(patch.openPollIds.map((id) => String(id)));
    const polls = Array.isArray(next.polls) ? next.polls : [];
    assign({
      polls: polls.map((poll) => {
        if (String(poll?.status || "").toUpperCase() === "ARCHIVED") return poll;
        return {
          ...poll,
          status: open.has(String(poll.id)) ? "ACTIVE" : "CLOSED",
        };
      }),
      selfServiceSelectedPollIds: [...open],
    });
  }
  return next;
}

export function formatAdvancedQuizProgressLabel(current, total) {
  const count = Math.max(0, Math.trunc(Number(total) || 0));
  const index = Math.max(1, Math.trunc(Number(current) || 1));
  if (count <= 0) return "Question";
  return `Question ${Math.min(index, count)} sur ${count}`;
}

export const ADVANCED_QUIZ_CATALOG_STATUS_LABELS = Object.freeze({
  UPCOMING: "À venir",
  AVAILABLE: "Quiz disponible",
  IN_PROGRESS: "Participation en cours",
  COMPLETED_BY_PARTICIPANT: "Quiz terminé",
  PAUSED: "Participations temporairement suspendues",
  CLOSED: "Participations terminées",
  FINISHED: "Participations terminées",
});

export function advancedQuizCatalogStatusLabel(quiz) {
  const key = String(quiz?.catalogStatus || "").toUpperCase();
  if (ADVANCED_QUIZ_CATALOG_STATUS_LABELS[key]) {
    return ADVANCED_QUIZ_CATALOG_STATUS_LABELS[key];
  }
  if (String(quiz?.status || "").toUpperCase() === "FINISHED") {
    return ADVANCED_QUIZ_CATALOG_STATUS_LABELS.FINISHED;
  }
  if (quiz?.participationOpen) return ADVANCED_QUIZ_CATALOG_STATUS_LABELS.AVAILABLE;
  return ADVANCED_QUIZ_CATALOG_STATUS_LABELS.CLOSED;
}

export function advancedQuizParticipantClosedMessage(quiz) {
  const status = String(quiz?.catalogStatus || quiz?.status || "").toUpperCase();
  if (status === "PAUSED") return ADVANCED_QUIZ_CATALOG_STATUS_LABELS.PAUSED;
  if (status === "CLOSED" || status === "FINISHED") {
    return ADVANCED_QUIZ_CATALOG_STATUS_LABELS.CLOSED;
  }
  if (typeof quiz?.participationMessage === "string" && quiz.participationMessage.trim()) {
    const raw = quiz.participationMessage.trim();
    if (/temporairement suspendues/i.test(raw)) {
      return ADVANCED_QUIZ_CATALOG_STATUS_LABELS.PAUSED;
    }
    if (/terminées/i.test(raw)) {
      return ADVANCED_QUIZ_CATALOG_STATUS_LABELS.CLOSED;
    }
    return raw;
  }
  if (quiz?.participationOpen) return null;
  if (String(quiz?.status || "").toUpperCase() === "RUNNING") {
    return ADVANCED_QUIZ_CATALOG_STATUS_LABELS.PAUSED;
  }
  return ADVANCED_QUIZ_CATALOG_STATUS_LABELS.CLOSED;
}

/**
 * Présentation compacte d’une carte quiz dans la salle publique.
 * @param {Record<string, unknown> | null | undefined} quiz
 */
export function advancedQuizCatalogCardPresentation(quiz) {
  const title = String(quiz?.title || "").trim() || "Quiz";
  const count = Math.max(0, Number(quiz?.questionCount) || 0);
  const mode = String(quiz?.playModeLabel || "").trim();
  const metaParts = [];
  if (count > 0) metaParts.push(`${count} question${count > 1 ? "s" : ""}`);
  if (mode) metaParts.push(mode);
  const questionsMeta = metaParts.join(" · ");
  const scoreVisible =
    typeof quiz?.lastScore === "number" && Number.isFinite(quiz.lastScore);
  const scoreLabel = scoreVisible
    ? typeof quiz?.maxPoints === "number" && Number.isFinite(quiz.maxPoints)
      ? `Score : ${quiz.lastScore}/${quiz.maxPoints}`
      : `Score : ${quiz.lastScore}`
    : null;

  if (quiz?.canResume) {
    return {
      kicker: "Participation en cours",
      title,
      secondary: questionsMeta,
      action: "Reprendre le quiz",
    };
  }
  if (quiz?.canConsultResult) {
    return {
      kicker: null,
      title,
      secondary: scoreLabel ? `Quiz terminé · ${scoreLabel}` : "Quiz terminé",
      action: "Consulter mon résultat",
    };
  }
  if (quiz?.canStart) {
    return {
      kicker: "Quiz disponible",
      title,
      secondary: questionsMeta,
      action: "Commencer le quiz",
    };
  }
  const closed = advancedQuizParticipantClosedMessage(quiz);
  return {
    kicker: null,
    title,
    secondary: closed || questionsMeta || "Participations terminées",
    action: null,
  };
}

export function advancedQuizAttemptsLabel(quiz) {
  const max = Math.max(1, Number(quiz?.attemptsMax ?? quiz?.maxAttempts) || 1);
  const used = Math.max(0, Number(quiz?.attemptsUsed) || 0);
  if (max === 1) {
    return used > 0
      ? "Une tentative autorisée par participant. Vous avez déjà participé."
      : "Une tentative autorisée par participant.";
  }
  return `${used} / ${max} tentatives autorisées par participant.`;
}

/**
 * Fusionne questions indépendantes et quiz dans l’ordre général.
 * @param {unknown} polls
 * @param {unknown} quizzes
 */
export function mergeLandingPlaylist(polls, quizzes) {
  const pollRows = (Array.isArray(polls) ? polls : []).map((poll, index) => ({
    kind: "poll",
    id: String(poll?.id || ""),
    order: Number.isFinite(Number(poll?.order)) ? Number(poll.order) : index,
    poll,
  }));
  const quizRows = (Array.isArray(quizzes) ? quizzes : []).map((quiz, index) => ({
    kind: "quiz",
    id: String(quiz?.id || ""),
    order: Number.isFinite(Number(quiz?.playlistOrder))
      ? Number(quiz.playlistOrder)
      : 1000 + index,
    quiz,
  }));
  return [...pollRows, ...quizRows]
    .filter((row) => row.id)
    .sort((a, b) => a.order - b.order || (a.kind === "poll" ? -1 : 1));
}

/**
 * Positions 1-based dans l’ordre général questions + Quiz avancés.
 * @param {Array<{ kind?: unknown; id?: unknown }> | null | undefined} playlist
 * @returns {Map<string, number>}
 */
export function landingPlaylistDisplayPositionMap(playlist) {
  const positions = new Map();
  (Array.isArray(playlist) ? playlist : []).forEach((row, index) => {
    const key = landingPlaylistItemKey(row);
    if (key) positions.set(key, index + 1);
  });
  return positions;
}

/**
 * Position d’une activité dans l’ordre général, ou null si absente.
 * @param {Map<string, number> | null | undefined} positions
 * @param {unknown} kind
 * @param {unknown} id
 */
export function landingActivityDisplayPosition(positions, kind, id) {
  const key = landingPlaylistItemKey({ kind, id });
  if (!key || !(positions instanceof Map)) return null;
  const value = positions.get(key);
  return Number.isInteger(value) ? value : null;
}

/**
 * Payload de persistance déjà utilisé par Gestion des questions.
 * @param {Array<{ kind?: unknown; id?: unknown }> | null | undefined} playlist
 */
export function landingPlaylistReorderItems(playlist) {
  return (Array.isArray(playlist) ? playlist : [])
    .map((row) => ({
      kind: String(row?.kind || ""),
      id: String(row?.id || ""),
    }))
    .filter((row) => row.id && (row.kind === "poll" || row.kind === "quiz"));
}

/**
 * Échange un élément de la playlist fusionnée (question ou quiz-bloc).
 * @param {Array<{ kind?: unknown; id?: unknown }> | null | undefined} playlist
 * @param {number} index
 * @param {number} delta
 */
export function swapLandingPlaylistItems(playlist, index, delta) {
  const items = landingPlaylistReorderItems(playlist);
  const next = index + delta;
  if (next < 0 || next >= items.length || index < 0 || index >= items.length) {
    return null;
  }
  const swap = items[index];
  items[index] = items[next];
  items[next] = swap;
  return items;
}

export function landingPlaylistItemKey(row) {
  const kind = String(row?.kind || "");
  const id = String(row?.id || "");
  if (!id || (kind !== "poll" && kind !== "quiz")) return "";
  return `${kind}:${id}`;
}

export function landingPlaylistKeys(playlist) {
  return landingPlaylistReorderItems(playlist)
    .map((row) => landingPlaylistItemKey(row))
    .filter(Boolean);
}

export function playlistItemsFromKeys(keys) {
  return (Array.isArray(keys) ? keys : [])
    .map((raw) => {
      const key = String(raw || "");
      const sep = key.indexOf(":");
      if (sep <= 0) return null;
      const kind = key.slice(0, sep);
      const id = key.slice(sep + 1);
      if (!id || (kind !== "poll" && kind !== "quiz")) return null;
      return { kind, id };
    })
    .filter(Boolean);
}

/**
 * Déplace un bloc (question ou quiz) dans l’ordre mixte.
 * @param {string[]} keys
 * @param {number} fromIndex
 * @param {number} toIndex
 */
export function moveLandingPlaylistKeys(keys, fromIndex, toIndex) {
  if (!Array.isArray(keys)) return null;
  const from = Number(fromIndex);
  const to = Number(toIndex);
  if (!Number.isInteger(from) || !Number.isInteger(to)) return null;
  if (from < 0 || to < 0 || from >= keys.length || to >= keys.length) return null;
  if (from === to) return keys.slice();
  const next = keys.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function applyLandingPlaylistPreview(playlist, keys) {
  const rows = Array.isArray(playlist) ? playlist : [];
  if (!Array.isArray(keys)) return rows;
  const byKey = new Map(rows.map((row) => [landingPlaylistItemKey(row), row]));
  return keys.map((key) => byKey.get(String(key))).filter(Boolean);
}

export function validateLandingPlaylistPermutation(
  referenceKeys,
  currentKeys,
  proposedKeys,
) {
  const reference = Array.isArray(referenceKeys)
    ? referenceKeys.map((key) => String(key))
    : [];
  const current = Array.isArray(currentKeys)
    ? currentKeys.map((key) => String(key))
    : [];
  if (reference.join("\n") !== current.join("\n")) {
    return {
      ok: false,
      error: "L’ordre de la playlist a changé. Rechargez puis réessayez.",
    };
  }
  if (!Array.isArray(proposedKeys) || proposedKeys.length !== current.length) {
    return { ok: false, error: "Permutation incomplète." };
  }
  const expected = new Set(current);
  const seen = new Set();
  for (const raw of proposedKeys) {
    const key = String(raw || "");
    if (!expected.has(key) || seen.has(key)) {
      return { ok: false, error: "Permutation incomplète." };
    }
    seen.add(key);
  }
  if (seen.size !== expected.size) {
    return { ok: false, error: "Permutation incomplète." };
  }
  return {
    ok: true,
    keys: proposedKeys.map((key) => String(key)),
    items: playlistItemsFromKeys(proposedKeys),
  };
}

export function advancedQuizPlayModeLabel(quiz) {
  const id = String(quiz?.playMode || "KNOWLEDGE").toUpperCase();
  return (
    ADVANCED_QUIZ_PLAY_MODES.find((mode) => mode.id === id)?.label || "Quiz avancé"
  );
}

/**
 * Commandes Libre-service selon l’état réel du quiz.
 * @param {Record<string, unknown> | null | undefined} quiz
 */
export function advancedQuizSelfServiceActions(quiz) {
  const status = String(quiz?.status || "").toUpperCase();
  const ready = advancedQuizIsReady(quiz);
  const paused = advancedQuizIsPaused(quiz);
  const closedForever = advancedQuizIsClosedForever(quiz);
  const participationOpen = Boolean(quiz?.participationOpen);
  const launched = status === "RUNNING" || status === "FINISHED";
  return {
    canComplete: !launched && !ready,
    canOpen: !launched && ready,
    canPause: status === "RUNNING" && participationOpen && !closedForever,
    canResume: paused || (status === "RUNNING" && !participationOpen && !closedForever),
    canFinish: status === "RUNNING",
    canConsult: launched,
    canOpenLegacy:
      (status === "READY" || (status === "RUNNING" && !participationOpen)) &&
      !Boolean(quiz?.participationClosedAt),
    canClose: status === "RUNNING" && participationOpen,
  };
}

export function formatAdvancedQuizScheduleLabel(value) {
  if (value == null || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function eventHasRunningAdvancedQuiz(quizzes) {
  return (Array.isArray(quizzes) ? quizzes : []).some(
    (quiz) => String(quiz?.status || "").toUpperCase() === "RUNNING",
  );
}

export const ADVANCED_QUIZ_TITLE_REQUIRED = "Le titre du quiz est obligatoire.";

export function emptyAdvancedQuizDraft() {
  return {
    title: "",
    description: "",
    coverUrl: "",
    introMessage: "",
    endMessage: "",
    status: "DRAFT",
    playMode: "KNOWLEDGE",
    defaultPoints: 100,
    defaultTimerSec: null,
    shuffleAnswers: false,
    shuffleQuestions: false,
    correctionPolicy: "AFTER_EACH_QUESTION",
    identityMode: "GENERATED_PSEUDO",
    maxAttempts: 1,
    allowTrainingAttempts: false,
    rankingVisibility: "PARTICIPANTS",
    rankingPublishMode: "AUTO",
    scheduledOpenAt: "",
    scheduledCloseAt: "",
    questions: [],
    questionCount: 0,
    locked: false,
  };
}

export function advancedQuizDefaultTab(creating) {
  return creating ? "config" : "questions";
}

function textOrEmpty(value) {
  return value == null ? "" : String(value);
}

/**
 * Instantané comparable de la configuration éditable du quiz.
 * @param {Record<string, unknown> | null | undefined} config
 */
export function snapshotAdvancedQuizConfig(config) {
  const playMode = textOrEmpty(config?.playMode || "KNOWLEDGE") || "KNOWLEDGE";
  const timed = playMode !== "KNOWLEDGE";
  return {
    title: textOrEmpty(config?.title),
    description: textOrEmpty(config?.description),
    coverUrl: textOrEmpty(config?.coverUrl),
    introMessage: textOrEmpty(config?.introMessage),
    endMessage: textOrEmpty(config?.endMessage),
    playMode,
    defaultPoints: Number(config?.defaultPoints) || 100,
    defaultTimerSec: timed && config?.defaultTimerSec ? Number(config.defaultTimerSec) : null,
    shuffleAnswers: Boolean(config?.shuffleAnswers),
    shuffleQuestions: Boolean(config?.shuffleQuestions),
    correctionPolicy: textOrEmpty(config?.correctionPolicy || "AFTER_EACH_QUESTION"),
    identityMode: textOrEmpty(config?.identityMode || "GENERATED_PSEUDO"),
    maxAttempts: Number(config?.maxAttempts) || 1,
    allowTrainingAttempts: Boolean(config?.allowTrainingAttempts),
    rankingVisibility: textOrEmpty(config?.rankingVisibility || "PRIVATE"),
    rankingPublishMode: textOrEmpty(config?.rankingPublishMode || "MANUAL"),
    scheduledOpenAt: textOrEmpty(config?.scheduledOpenAt),
    scheduledCloseAt: textOrEmpty(config?.scheduledCloseAt),
  };
}

export function advancedQuizConfigPayload(config) {
  const snap = snapshotAdvancedQuizConfig(config);
  return {
    title: snap.title.trim(),
    description: snap.description,
    coverUrl: snap.coverUrl,
    introMessage: snap.introMessage,
    endMessage: snap.endMessage,
    playMode: snap.playMode,
    defaultPoints: snap.defaultPoints,
    defaultTimerSec: snap.defaultTimerSec,
    shuffleAnswers: snap.shuffleAnswers,
    shuffleQuestions: snap.shuffleQuestions,
    correctionPolicy: snap.correctionPolicy,
    identityMode: snap.identityMode,
    maxAttempts: snap.maxAttempts,
    allowTrainingAttempts: snap.allowTrainingAttempts,
    rankingVisibility: snap.rankingVisibility,
    rankingPublishMode: snap.rankingPublishMode,
    scheduledOpenAt: snap.scheduledOpenAt
      ? new Date(snap.scheduledOpenAt).toISOString()
      : null,
    scheduledCloseAt: snap.scheduledCloseAt
      ? new Date(snap.scheduledCloseAt).toISOString()
      : null,
  };
}

export function isAdvancedQuizConfigDirty(baseline, current) {
  if (baseline == null) return false;
  try {
    return (
      JSON.stringify(snapshotAdvancedQuizConfig(baseline)) !==
      JSON.stringify(snapshotAdvancedQuizConfig(current))
    );
  } catch {
    return false;
  }
}

export function isAdvancedQuizTimerPreset(seconds) {
  const n = Math.trunc(Number(seconds));
  return ADVANCED_QUIZ_TIMER_PRESETS.includes(n);
}

export function isAdvancedQuizCustomTimer(seconds) {
  if (seconds == null || seconds === "") return false;
  const n = Math.trunc(Number(seconds));
  return Number.isFinite(n) && !isAdvancedQuizTimerPreset(n);
}

export function advancedQuizTimerSelectValue(seconds, customChosen = false) {
  if (customChosen || isAdvancedQuizCustomTimer(seconds)) return "custom";
  if (seconds == null || seconds === "") return "";
  const n = Math.trunc(Number(seconds));
  return isAdvancedQuizTimerPreset(n) ? String(n) : "";
}

export function quizMatchesSearch(quiz, query) {
  const needle = String(query || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (!needle) return true;
  const title = String(quiz?.title || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const description = String(quiz?.description || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return title.includes(needle) || description.includes(needle);
}
