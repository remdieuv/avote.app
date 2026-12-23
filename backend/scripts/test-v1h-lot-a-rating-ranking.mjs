/**
 * V1H Lot A — échelle et classement.
 * node scripts/test-v1h-lot-a-rating-ranking.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  prepareRatingCreate,
  ratingScaleLabels,
  inferRatingScaleFromLabels,
  validateRankingSubmission,
  validateRankingLabels,
  ratingStatsFromCounts,
  ratingStatsFromPoll,
  rankingResultsFromRows,
  resolveLotACreateFields,
} = require("../lib/ratingRanking.js");
const { evaluateVoteAcceptance } = require("../lib/submitVote.js");
const { isSelfServiceCatalogType } = require("../lib/consultationMode.js");
const { isMinisiteResultsSupportedType } = require("../lib/miniSiteResults.js");
const { questionTypeLabelFr } = require("../lib/eventAnalyticsExportShared.js");
assert.equal(questionTypeLabelFr("rating"), "Échelle de notation");
assert.equal(questionTypeLabelFr("RANKING"), "Classement par préférence");
assert.equal(questionTypeLabelFr("RATING"), "Échelle de notation");

assert.deepEqual(ratingScaleLabels("1_5"), ["1", "2", "3", "4", "5"]);
assert.deepEqual(ratingScaleLabels("0_10")[0], "0");
assert.equal(inferRatingScaleFromLabels(["1", "2", "3", "4", "5"]), "1_5");
assert.equal(inferRatingScaleFromLabels(["Faible", "Moyen", "Fort"]), null);
const historical = ratingStatsFromPoll({
  type: "RATING",
  options: [
    { label: "Faible", voteCount: 2 },
    { label: "Fort", voteCount: 1 },
  ],
});
assert.equal(historical.historical, true);
assert.equal(historical.mean, null);
assert.equal(historical.responseCount, 3);
assert.equal(historical.distribution[0].value, "Faible");
assert.equal(prepareRatingCreate({ ratingScale: "1_10" }).labels.length, 10);
assert.equal(resolveLotACreateFields("RATING", { ratingScale: "1_5" }, ["x"]).labels[0], "1");

const even = ratingStatsFromCounts([
  { value: 1, count: 1 },
  { value: 5, count: 1 },
]);
assert.equal(even.mean, 3);
assert.equal(even.median, 3);
assert.equal(even.responseCount, 2);

const empty = ratingStatsFromCounts([{ value: 1, count: 0 }]);
assert.equal(empty.mean, null);
assert.equal(empty.median, null);

const options = [
  { id: "a", label: "A" },
  { id: "b", label: "B" },
  { id: "c", label: "C" },
];
assert.equal(validateRankingSubmission(options, ["a", "b", "c"]).ok, true);
assert.equal(validateRankingSubmission(options, ["a", "a", "c"]).ok, false);
assert.equal(validateRankingSubmission(options, ["a", "b"]).ok, false);
assert.equal(validateRankingSubmission(options, ["a", "b", "z"]).ok, false);
assert.equal(validateRankingLabels(["A", "B"]).ok, true);
assert.equal(validateRankingLabels(["A"]).ok, false);

const ranking = rankingResultsFromRows(options, [
  { voterSessionId: "s1", optionId: "a", position: 1 },
  { voterSessionId: "s1", optionId: "b", position: 2 },
  { voterSessionId: "s1", optionId: "c", position: 3 },
  { voterSessionId: "s2", optionId: "b", position: 1 },
  { voterSessionId: "s2", optionId: "a", position: 2 },
  { voterSessionId: "s2", optionId: "c", position: 3 },
]);
assert.equal(ranking.participantCount, 2);
const byId = Object.fromEntries(ranking.ranking.map((row) => [row.optionId, row]));
assert.equal(byId.a.points, 5);
assert.equal(byId.b.points, 5);
assert.equal(byId.c.points, 2);
assert.equal(byId.a.tied, true);
assert.equal(byId.b.tied, true);
assert.equal(byId.a.rank, byId.b.rank);

const openPoll = {
  id: "p1",
  eventId: "e1",
  type: "RANKING",
  status: "ACTIVE",
  options,
  event: {
    id: "e1",
    isLocked: false,
    voteState: "OPEN",
    consultationMode: "LIVE",
  },
};
assert.equal(evaluateVoteAcceptance(openPoll, ["a"]).ok, true);
assert.equal(isSelfServiceCatalogType("RANKING"), true);
assert.equal(isSelfServiceCatalogType("RATING"), true);
assert.equal(isSelfServiceCatalogType("SINGLE_CHOICE"), true);
assert.equal(isMinisiteResultsSupportedType("RANKING"), true);

console.log("ok — échelle, médiane, Borda, ex æquo, validations");
