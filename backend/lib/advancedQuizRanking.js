/**
 * V1I — classement serveur par quiz.
 * Points, puis bonnes réponses, puis temps cumulé en Compétition, puis ex æquo.
 * La disqualification n’altère pas le score d’origine.
 */

/**
 * @param {object} attempt
 * @param {{ playMode?: unknown; isTest?: boolean }} quiz
 */
function isAttemptRankingEligible(attempt, quiz = {}) {
  if (!attempt) return false;
  if (Boolean(attempt.isTest) !== Boolean(quiz.isTest)) return false;
  if (String(attempt.status || "") !== "COMPLETED") return false;
  if (!attempt.official) return false;
  return true;
}

/**
 * @param {object[]} attempts
 * @param {{ playMode?: unknown; isTest?: boolean }} options
 */
function buildAdvancedQuizRanking(attempts, options = {}) {
  const playMode = String(options.playMode || "").toUpperCase();
  const eligible = (Array.isArray(attempts) ? attempts : []).filter((attempt) =>
    isAttemptRankingEligible(attempt, options),
  );
  const sorted = eligible.slice().sort((a, b) => {
    const scoreDiff = Number(b.score || 0) - Number(a.score || 0);
    if (scoreDiff !== 0) return scoreDiff;
    const correctDiff = Number(b.correctCount || 0) - Number(a.correctCount || 0);
    if (correctDiff !== 0) return correctDiff;
    if (playMode === "COMPETITION") {
      const timeDiff = Number(a.correctTimeMs || 0) - Number(b.correctTimeMs || 0);
      if (timeDiff !== 0) return timeDiff;
    }
    return 0;
  });

  /** @type {object[]} */
  const rows = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const attempt = sorted[i];
    const prev = rows[i - 1];
    let rank = i + 1;
    let tied = false;
    if (prev) {
      const sameScore = Number(prev.score) === Number(attempt.score || 0);
      const sameCorrect = Number(prev.correctCount) === Number(attempt.correctCount || 0);
      const sameTime =
        playMode !== "COMPETITION" ||
        Number(prev.correctTimeMs) === Number(attempt.correctTimeMs || 0);
      if (sameScore && sameCorrect && sameTime) {
        rank = prev.rank;
        tied = true;
        prev.tied = true;
      }
    }
    rows.push({
      attemptId: attempt.id,
      participantKey: attempt.participantKey,
      displayName: attempt.displayName ?? null,
      score: Number(attempt.score || 0),
      correctCount: Number(attempt.correctCount || 0),
      correctTimeMs: Number(attempt.correctTimeMs || 0),
      disqualified: Boolean(attempt.disqualified),
      rank,
      tied,
    });
  }
  return rows;
}

/**
 * Disqualification future : le score reste inchangé.
 * @param {object} attempt
 * @param {boolean} disqualified
 */
function markAttemptDisqualification(attempt, disqualified) {
  return {
    ...attempt,
    disqualified: Boolean(disqualified),
    score: Number(attempt?.score || 0),
  };
}

module.exports = {
  isAttemptRankingEligible,
  buildAdvancedQuizRanking,
  markAttemptDisqualification,
};
