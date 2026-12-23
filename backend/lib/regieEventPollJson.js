/**
 * GQ.1.1 — sérialisation d’un Poll pour GET /events/:eventId (régie).
 * La régie recharge l’état depuis cet endpoint (pas pollToJson).
 * Omettre `description` ici produit un formulaire d’édition vide après create/PATCH/Ctrl+F5.
 * Omettre les paramètres RATING produit des libellés vides à la réouverture de GQ.
 */

const { ratingStatsFromPoll } = require("./ratingRanking");
const {
  isOpenTextPollType,
  isWordCloudPollType,
} = require("./openContribution");

/**
 * @param {unknown} description
 * @returns {string | null}
 */
function pollDescriptionForApi(description) {
  return typeof description === "string" && description.length > 0
    ? description
    : null;
}

/**
 * @param {{
 *   id: string;
 *   title?: string | null;
 *   question?: string | null;
 *   description?: string | null;
 *   contestPrize?: string | null;
 *   contestWinnerCount?: number | null;
 *   quizRevealed?: boolean | null;
 *   order?: number | null;
 *   status?: string | null;
 *   type?: string | null;
 *   leadEnabled?: boolean | null;
 *   leadTriggerOptionId?: string | null;
 *   landingResultHidden?: boolean | null;
 *   formDefinition?: unknown;
 *   formTemplateKey?: string | null;
 *   formSchemaVersion?: number | null;
 *   options?: Array<{
 *     id: string;
 *     label?: string | null;
 *     order?: number | null;
 *     isCorrect?: boolean | null;
 *   }>;
 *   articleReferenced?: boolean | null;
 *   _count?: { votes?: number; contestWinners?: number; contestDraws?: number; leads?: number };
 * }} p
 * @param {Record<string, number>} [optionVoteCounts]
 */
function mapRegieEventPollJson(p, optionVoteCounts = {}) {
  const counts = optionVoteCounts && typeof optionVoteCounts === "object"
    ? optionVoteCounts
    : {};
  const type = String(p.type || "").toUpperCase();
  const ranking = type === "RANKING";
  const rating = type === "RATING";
  const rankingResults = ranking
    ? p._rankingResults || { participantCount: 0, ranking: [] }
    : null;
  const options = (p.options || []).map((option) => {
    const n = counts[option.id] || 0;
    /** Régie (auth propriétaire) : isCorrect pour Modifier / badge après révélation. */
    const base = {
      id: option.id,
      label: option.label,
      order: option.order,
      votes: n,
      voteCount: n,
    };
    if (type === "QUIZ") {
      return { ...base, isCorrect: Boolean(option.isCorrect) };
    }
    return base;
  });
  return {
    id: p.id,
    eventId: p.eventId ?? null,
    title: p.title,
    question: p.question,
    description: pollDescriptionForApi(p.description),
    contestPrize: p.contestPrize ?? null,
    contestWinnerCount: Number(p.contestWinnerCount || 1),
    contestWinnersCount: Number(p._count?.contestWinners || 0),
    contestDrawsCount: Number(p._count?.contestDraws || 0),
    articleReferenced: Boolean(p.articleReferenced),
    quizRevealed: Boolean(p.quizRevealed),
    order: p.order,
    status: p.status,
    type: p.type,
    leadEnabled: Boolean(p.leadEnabled),
    leadTriggerOptionId: p.leadTriggerOptionId ?? null,
    landingResultHidden: Boolean(p.landingResultHidden),
    /** GQ.2.0.1 — définition réellement enregistrée (jamais un template par défaut). */
    formDefinition:
      p.formDefinition && typeof p.formDefinition === "object"
        ? p.formDefinition
        : null,
    formTemplateKey:
      typeof p.formTemplateKey === "string" && p.formTemplateKey.trim()
        ? p.formTemplateKey
        : null,
    formSchemaVersion:
      p.formSchemaVersion != null ? Number(p.formSchemaVersion) : null,
    ratingScale: p.ratingScale ?? null,
    ratingMinLabel: p.ratingMinLabel ?? null,
    ratingMaxLabel: p.ratingMaxLabel ?? null,
    rankingShuffle: p.rankingShuffle !== false,
    openTextPublic: Boolean(p.openTextPublic),
    openTextResults: isOpenTextPollType(type) ? p._openTextResults || null : null,
    wordCloudResults: isWordCloudPollType(type) ? p._wordCloudResults || null : null,
    ratingResults: rating
      ? ratingStatsFromPoll({
          ...p,
          options,
        })
      : null,
    rankingResults,
    /**
     * RANKING : une session = un participant, jamais une ligne PollRanking.
     * Les autres types conservent le compteur de votes.
     */
    voteCount: ranking
      ? Math.max(0, Number(rankingResults?.participantCount) || 0)
      : isOpenTextPollType(type)
        ? Math.max(0, Number(p._openTextResults?.contributionCount) || 0)
        : isWordCloudPollType(type)
          ? Math.max(0, Number(p._wordCloudResults?.participantCount) || 0)
          : Number(p._count?.votes || 0),
    /** Compteur uniquement — aucune donnée personnelle de contact. */
    leadsCount: Number(p._count?.leads || 0),
    options,
  };
}

module.exports = {
  pollDescriptionForApi,
  mapRegieEventPollJson,
};
