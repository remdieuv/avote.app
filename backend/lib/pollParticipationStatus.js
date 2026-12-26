/**
 * PERF.4.3 — lecture groupée des statuts de participation.
 * Aucune règle de vote : uniquement un booléen par question, pour une session.
 */

const PARTICIPATION_BATCH_MAX = 100;
const PARTICIPATION_ID_MAX_LENGTH = 80;

/**
 * @param {unknown} value
 * @returns {string}
 */
function normalizeParticipationId(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isValidParticipationId(value) {
  const id = normalizeParticipationId(value);
  return Boolean(id) && id.length <= PARTICIPATION_ID_MAX_LENGTH;
}

/**
 * @param {unknown} raw
 * @returns {{ ok: true, pollIds: string[] } | { ok: false, error: string }}
 */
function parseParticipationPollIds(raw) {
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Participation incomplète." };
  }
  if (raw.length === 0) {
    return { ok: false, error: "Participation incomplète." };
  }
  if (raw.length > PARTICIPATION_BATCH_MAX) {
    return { ok: false, error: "Trop de questions demandées." };
  }
  const pollIds = [];
  const seen = new Set();
  for (const item of raw) {
    if (!isValidParticipationId(item)) {
      return { ok: false, error: "Identifiant de question invalide." };
    }
    const id = normalizeParticipationId(item);
    if (seen.has(id)) continue;
    seen.add(id);
    pollIds.push(id);
  }
  if (pollIds.length === 0) {
    return { ok: false, error: "Participation incomplète." };
  }
  return { ok: true, pollIds };
}

/**
 * @param {unknown} value
 * @returns {{ ok: true, voterSessionId: string } | { ok: false, error: string }}
 */
function parseVoterSessionId(value) {
  if (!isValidParticipationId(value)) {
    return { ok: false, error: "Participation incomplète." };
  }
  return { ok: true, voterSessionId: normalizeParticipationId(value) };
}

/**
 * Charge les statuts d’une session pour des questions d’un événement.
 * Les questions absentes, d’un autre événement ou membres d’un quiz avancé
 * sont omises. Aucun choix, classement, texte ni identifiant de session
 * n’est renvoyé.
 *
 * Requêtes SQL constantes : événement, questions, votes, classements, contributions.
 *
 * @param {import("@prisma/client").PrismaClient | {
 *   event: { findUnique: Function };
 *   poll: { findMany: Function };
 *   vote: { findMany: Function };
 *   pollRanking: { findMany: Function };
 *   pollContribution: { findMany: Function };
 * }} db
 * @param {{
 *   eventId?: unknown;
 *   pollIds?: unknown;
 *   voterSessionId?: unknown;
 * }} input
 * @returns {Promise<
 *   | { ok: true, statuses: Array<{ pollId: string, participated: boolean }> }
 *   | { ok: false, status: number, error: string }
 * >}
 */
async function loadEventParticipationStatuses(db, input = {}) {
  const eventId = normalizeParticipationId(input.eventId);
  if (!isValidParticipationId(eventId)) {
    return { ok: false, status: 400, error: "Participation incomplète." };
  }
  const session = parseVoterSessionId(input.voterSessionId);
  if (!session.ok) {
    return { ok: false, status: 400, error: session.error };
  }
  const parsedIds = parseParticipationPollIds(input.pollIds);
  if (!parsedIds.ok) {
    return { ok: false, status: 400, error: parsedIds.error };
  }

  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { id: true },
  });
  if (!event) {
    return { ok: false, status: 404, error: "Événement introuvable." };
  }

  const polls = await db.poll.findMany({
    where: {
      id: { in: parsedIds.pollIds },
      eventId,
      advancedQuizQuestion: { is: null },
    },
    select: { id: true },
  });
  const allowedIds = polls.map((poll) => String(poll.id));
  if (allowedIds.length === 0) {
    return { ok: true, statuses: [] };
  }

  const sessionWhere = {
    pollId: { in: allowedIds },
    voterSessionId: session.voterSessionId,
  };
  const [votes, rankings, contributions] = await Promise.all([
    db.vote.findMany({
      where: sessionWhere,
      select: { pollId: true },
      distinct: ["pollId"],
    }),
    db.pollRanking.findMany({
      where: sessionWhere,
      select: { pollId: true },
      distinct: ["pollId"],
    }),
    db.pollContribution.findMany({
      where: sessionWhere,
      select: { pollId: true },
      distinct: ["pollId"],
    }),
  ]);

  const participated = new Set();
  for (const row of votes) participated.add(String(row.pollId));
  for (const row of rankings) participated.add(String(row.pollId));
  for (const row of contributions) participated.add(String(row.pollId));

  const allowed = new Set(allowedIds);
  const statuses = [];
  for (const pollId of parsedIds.pollIds) {
    if (!allowed.has(pollId)) continue;
    statuses.push({
      pollId,
      participated: participated.has(pollId),
    });
  }
  return { ok: true, statuses };
}

module.exports = {
  PARTICIPATION_BATCH_MAX,
  PARTICIPATION_ID_MAX_LENGTH,
  normalizeParticipationId,
  isValidParticipationId,
  parseParticipationPollIds,
  parseVoterSessionId,
  loadEventParticipationStatuses,
};
