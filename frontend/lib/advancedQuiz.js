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

export function advancedQuizStatusLabel(quiz) {
  if (quiz?.stoppedEarly) return "Terminé (arrêt anticipé)";
  const status = String(quiz?.status || "").toUpperCase();
  return ADVANCED_QUIZ_STATUS_LABELS[status] || status || "Brouillon";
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
