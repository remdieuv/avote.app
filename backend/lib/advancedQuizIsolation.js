/**
 * V1I — isolation des questions membres d’un Quiz avancé.
 * Les membres restent des Poll QUIZ, mais ne doivent jamais être traités
 * comme des questions indépendantes dans les parcours existants.
 */

const INDEPENDENT_POLL_WHERE = Object.freeze({
  advancedQuizQuestion: { is: null },
});

/**
 * @param {unknown} poll
 * @returns {boolean}
 */
function isAdvancedQuizMemberPoll(poll) {
  if (!poll || typeof poll !== "object") return false;
  if (poll.isAdvancedQuizMember === true) return true;
  if (poll.advancedQuizQuestion && typeof poll.advancedQuizQuestion === "object") {
    return true;
  }
  if (typeof poll.advancedQuizQuestionId === "string" && poll.advancedQuizQuestionId.trim()) {
    return true;
  }
  return false;
}

/**
 * @param {unknown} polls
 * @returns {object[]}
 */
function excludeAdvancedQuizMemberPolls(polls) {
  const list = Array.isArray(polls) ? polls : [];
  return list.filter((poll) => !isAdvancedQuizMemberPoll(poll));
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 * @param {string} eventId
 * @returns {Promise<Set<string>>}
 */
async function loadAdvancedQuizMemberPollIds(db, eventId) {
  const id = String(eventId || "").trim();
  if (!id) return new Set();
  const rows = await db.advancedQuizQuestion.findMany({
    where: { quiz: { eventId: id } },
    select: { pollId: true },
  });
  return new Set(rows.map((row) => String(row.pollId)));
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 * @param {string} pollId
 * @returns {Promise<boolean>}
 */
async function pollIsAdvancedQuizMember(db, pollId) {
  const id = String(pollId || "").trim();
  if (!id) return false;
  const row = await db.advancedQuizQuestion.findUnique({
    where: { pollId: id },
    select: { id: true },
  });
  return Boolean(row);
}

/**
 * @param {Record<string, unknown>} where
 * @returns {Record<string, unknown>}
 */
function withIndependentPolls(where) {
  return { ...(where || {}), ...INDEPENDENT_POLL_WHERE };
}

module.exports = {
  INDEPENDENT_POLL_WHERE,
  isAdvancedQuizMemberPoll,
  excludeAdvancedQuizMemberPolls,
  loadAdvancedQuizMemberPollIds,
  pollIsAdvancedQuizMember,
  withIndependentPolls,
};
