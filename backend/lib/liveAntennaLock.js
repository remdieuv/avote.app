/**
 * Verrous d’antenne — même ordre que la suppression : Event, puis Poll.
 * Aucune clé étrangère n’est ajoutée sur activePollId.
 */

/**
 * @param {{ $executeRaw: Function }} tx
 * @param {string} eventId
 */
async function lockEventForAntenna(tx, eventId) {
  const id = String(eventId || "").trim();
  if (!id) return;
  await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${id} FOR UPDATE`;
}

/**
 * @param {{ $queryRaw: Function }} tx
 * @param {string} pollId
 * @param {string} eventId
 * @returns {Promise<boolean>}
 */
async function lockPollForAntenna(tx, pollId, eventId) {
  const pid = String(pollId || "").trim();
  const eid = String(eventId || "").trim();
  if (!pid || !eid) return false;
  const rows = await tx.$queryRaw`
    SELECT "id" FROM "Poll"
    WHERE "id" = ${pid} AND "eventId" = ${eid}
    FOR UPDATE
  `;
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * Prochaine question d’antenne : hors ARCHIVED, ordre de file conservé.
 * Une question absente de la liste relue ne peut pas être choisie.
 * @param {Array<{ id?: unknown; status?: unknown; order?: unknown }>|null|undefined} polls
 * @param {unknown} activePollId
 * @returns {{ id: string; status?: unknown; type?: unknown } | null}
 */
function resolveNextAntennaPoll(polls, activePollId) {
  const list = (Array.isArray(polls) ? polls : [])
    .filter((poll) => poll && poll.status !== "ARCHIVED")
    .slice()
    .sort((a, b) => (Number(a?.order) || 0) - (Number(b?.order) || 0));
  const idx = list.findIndex((poll) => poll.id === activePollId);
  const next = idx >= 0 ? list[idx + 1] : list[0];
  if (!next || !next.id) return null;
  return next;
}

module.exports = {
  lockEventForAntenna,
  lockPollForAntenna,
  resolveNextAntennaPoll,
};
