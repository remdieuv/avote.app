/**
 * Coordination vote / réécriture des réponses / suppression.
 *
 * Le vote prend un verrou partagé sur la seule ligne Poll concernée.
 * Les votes de questions distinctes, et les votes simultanés d’une même
 * question, restent concurrents : FOR SHARE est compatible avec FOR SHARE.
 *
 * La réécriture des réponses prend FOR UPDATE sur cette même ligne Poll,
 * puis recompte les votes avant toute suppression d’option.
 *
 * La suppression conserve l’ordre existant : Event FOR UPDATE, puis Poll FOR UPDATE.
 * Le vote ne prend jamais Event FOR UPDATE, et ne prend le verrou Poll
 * qu’après un éventuel claim de capacité (UPDATE Event), pour éviter
 * un interblocage avec la suppression.
 */

/**
 * @param {{ $queryRaw: Function }} tx
 * @param {string} pollId
 * @returns {Promise<boolean>}
 */
async function lockPollRowForVote(tx, pollId) {
  const pid = String(pollId || "").trim();
  if (!pid) return false;
  const rows = await tx.$queryRaw`
    SELECT "id" FROM "Poll" WHERE "id" = ${pid} FOR SHARE
  `;
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * @param {{ $queryRaw: Function }} tx
 * @param {string} pollId
 * @returns {Promise<boolean>}
 */
async function lockPollRowForMutation(tx, pollId) {
  const pid = String(pollId || "").trim();
  if (!pid) return false;
  const rows = await tx.$queryRaw`
    SELECT "id" FROM "Poll" WHERE "id" = ${pid} FOR UPDATE
  `;
  return Array.isArray(rows) && rows.length > 0;
}

module.exports = {
  lockPollRowForVote,
  lockPollRowForMutation,
};
