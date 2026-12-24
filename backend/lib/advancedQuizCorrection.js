/**
 * V1I — politiques de correction et projection sans fuite.
 * Aucune bonne réponse, explication ou score dérivé n’est exposé trop tôt.
 */

/**
 * @param {{
 *   policy?: unknown;
 *   quizStatus?: unknown;
 *   questionClosed?: boolean;
 *   attemptCompleted?: boolean;
 *   participationClosed?: boolean;
 *   audience?: "organizer" | "participant";
 * }} input
 */
function canRevealAdvancedQuizCorrection(input = {}) {
  if (input.audience === "organizer") return true;
  const policy = String(input.policy || "NEVER").toUpperCase();
  if (policy === "NEVER") return false;
  if (policy === "AFTER_EACH_QUESTION") return Boolean(input.questionClosed);
  if (policy === "AFTER_QUIZ") {
    return (
      Boolean(input.attemptCompleted) ||
      String(input.quizStatus || "").toUpperCase() === "FINISHED"
    );
  }
  if (policy === "AFTER_SS_CLOSE") return Boolean(input.participationClosed);
  return false;
}

/**
 * Projection participant d’une question. Retire isCorrect, explication et score
 * tant que la politique ne l’autorise pas.
 * @param {object} question
 * @param {boolean} reveal
 */
function projectParticipantQuestion(question, reveal) {
  const options = Array.isArray(question?.options) ? question.options : [];
  return {
    id: question.id,
    pollId: question.pollId,
    question: question.question,
    description: question.description ?? null,
    options: options.map((option) => ({
      id: option.id,
      label: option.label,
      order: option.order,
      imageUrl: option.imageUrl ?? null,
    })),
    ...(reveal
      ? {
          explanation: question.explanation ?? null,
          correctOptionIds: options
            .filter((option) => option.isCorrect)
            .map((option) => option.id),
        }
      : {}),
  };
}

/**
 * @param {unknown} payload
 * @returns {boolean}
 */
function payloadLeaksCorrection(payload) {
  const text = JSON.stringify(payload ?? null);
  if (!text) return false;
  return (
    text.includes('"isCorrect"') ||
    text.includes('"correctOptionIds"') ||
    text.includes('"explanation"')
  );
}

module.exports = {
  canRevealAdvancedQuizCorrection,
  projectParticipantQuestion,
  payloadLeaksCorrection,
};
