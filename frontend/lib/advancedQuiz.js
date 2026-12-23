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
