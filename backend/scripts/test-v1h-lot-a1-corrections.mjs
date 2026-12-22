/**
 * V1H Lot A.1 — compteurs RANKING, paramètres RATING, transitions.
 * node backend/scripts/test-v1h-lot-a1-corrections.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const { mapRegieEventPollJson } = require("../lib/regieEventPollJson.js");
const {
  rankingResultsFromRows,
  rankingResultsByPollId,
  ratingStatsFromPoll,
} = require("../lib/ratingRanking.js");
const { getRegiePollTypeLabel } = await import(
  pathToFileURL(path.resolve("frontend/lib/regieDesktopLayout.js")).href
);
const { pollToQuestionEditorDraft, buildDuplicateQuestionDraft } = await import(
  pathToFileURL(path.resolve("frontend/lib/landingQuestionDraft.js")).href
);
const {
  lotATypeChangeWarning,
  draftOptionsForTypeChange,
} = await import(
  pathToFileURL(path.resolve("frontend/lib/questionTypeTransition.js")).href
);
const { applyQuestionType } = await import(
  pathToFileURL(path.resolve("frontend/lib/createEventForm.js")).href
);
const { buildRegiePollEditPayload } = await import(
  pathToFileURL(path.resolve("frontend/lib/regiePollEditPayload.js")).href
);

const rankingPoll = {
  id: "poll-rank",
  type: "RANKING",
  question: "Classez",
  rankingShuffle: true,
  _count: { votes: 0, leads: 0 },
  options: [
    { id: "a", label: "Alpha", order: 0 },
    { id: "b", label: "Bravo", order: 1 },
    { id: "c", label: "Charlie", order: 2 },
  ],
};
const rankingRows = [
  { pollId: "poll-rank", optionId: "a", voterSessionId: "s1", position: 1 },
  { pollId: "poll-rank", optionId: "b", voterSessionId: "s1", position: 2 },
  { pollId: "poll-rank", optionId: "c", voterSessionId: "s1", position: 3 },
];
const rankingResults = rankingResultsFromRows(rankingPoll.options, rankingRows);
assert.equal(rankingResults.participantCount, 1);
assert.equal(rankingResults.ranking[0].points, 3);
assert.equal(rankingResults.ranking[0].averageRank, 1);

const mappedRanking = mapRegieEventPollJson(
  { ...rankingPoll, _rankingResults: rankingResults },
  {},
);
assert.equal(mappedRanking.voteCount, 1);
assert.equal(mappedRanking.rankingResults.participantCount, 1);
assert.equal(mappedRanking.options.every((option) => option.voteCount === 0), true);
assert.equal(JSON.stringify(mappedRanking).includes("s1"), false);
assert.equal(mappedRanking.rankingShuffle, true);

const byPoll = rankingResultsByPollId([rankingPoll], rankingRows);
assert.equal(byPoll.get("poll-rank").participantCount, 1);

const ratingPoll = {
  id: "poll-rate",
  type: "RATING",
  question: "Notez",
  ratingScale: "1_5",
  ratingMinLabel: "Pas du tout satisfait",
  ratingMaxLabel: "Très satisfait",
  _count: { votes: 2 },
  options: [
    { id: "n1", label: "1", order: 0 },
    { id: "n2", label: "2", order: 1 },
    { id: "n3", label: "3", order: 2 },
    { id: "n4", label: "4", order: 3 },
    { id: "n5", label: "5", order: 4 },
  ],
};
const mappedRating = mapRegieEventPollJson(ratingPoll, { n5: 2 });
assert.equal(mappedRating.ratingMinLabel, "Pas du tout satisfait");
assert.equal(mappedRating.ratingMaxLabel, "Très satisfait");
assert.equal(mappedRating.ratingScale, "1_5");
assert.equal(mappedRating.voteCount, 2);
assert.equal(mappedRating.ratingResults.mean, 5);
assert.equal(mappedRating.ratingResults.distribution[0].value, 1);

const draft = pollToQuestionEditorDraft(mappedRating);
assert.equal(draft.ratingMinLabel, "Pas du tout satisfait");
assert.equal(draft.ratingMaxLabel, "Très satisfait");
const copy = buildDuplicateQuestionDraft(mappedRating);
assert.equal(copy.ratingMinLabel, "Pas du tout satisfait");
assert.equal(copy.ratingMaxLabel, "Très satisfait");
assert.equal(copy.ratingScale, "1_5");

const editableRating = mapRegieEventPollJson(
  { ...ratingPoll, _count: { votes: 0 } },
  {},
);
const scaleChange = buildRegiePollEditPayload({
  poll: editableRating,
  question: editableRating.question,
  description: "",
  draftType: "RATING",
  optionLabels: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
  ratingScale: "1_10",
  ratingMinLabel: "Pas du tout satisfait",
  ratingMaxLabel: "Très satisfait",
});
assert.equal(scaleChange.ok, true);
assert.equal(scaleChange.payload.ratingMinLabel, "Pas du tout satisfait");
assert.equal(scaleChange.payload.ratingMaxLabel, "Très satisfait");
assert.equal(scaleChange.payload.ratingScale, "1_10");

const historical = ratingStatsFromPoll({
  type: "RATING",
  options: [
    { label: "Faible", voteCount: 2 },
    { label: "Fort", voteCount: 1 },
  ],
});
assert.equal(historical.mean, null);
assert.equal(historical.median, null);

assert.equal(getRegiePollTypeLabel({ type: "RATING" }), "Échelle de notation");
assert.equal(getRegiePollTypeLabel({ type: "RANKING" }), "Classement par préférence");
assert.equal(getRegiePollTypeLabel({ type: "SINGLE_CHOICE" }), "Sondage");

const fromScale = {
  type: "RATING",
  question: "Satisfaction",
  description: "Desc",
  options: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
  ratingScale: "0_10",
  ratingMinLabel: "Pas du tout satisfait",
  ratingMaxLabel: "Très satisfait",
};
assert.equal(lotATypeChangeWarning(fromScale, "RANKING"), null);
const rankingDraft = applyQuestionType(fromScale, "RANKING");
assert.deepEqual(rankingDraft.options, ["", ""]);
assert.equal(rankingDraft.question, "Satisfaction");
assert.equal(rankingDraft.description, "Desc");

const rankingSource = {
  type: "RANKING",
  question: "Classez",
  options: ["A", "B", "C"],
  rankingShuffle: true,
};
assert.match(lotATypeChangeWarning(rankingSource, "RATING"), /propositions/i);
const rated = applyQuestionType(rankingSource, "RATING");
assert.deepEqual(rated.options, ["1", "2", "3", "4", "5"]);
assert.deepEqual(rated.stashedPropositionOptions, ["A", "B", "C"]);
const back = applyQuestionType(rated, "RANKING");
assert.deepEqual(back.options, ["A", "B", "C"]);

const many = {
  type: "SINGLE_CHOICE",
  options: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"],
};
assert.match(lotATypeChangeWarning(many, "RANKING"), /10/);
assert.deepEqual(draftOptionsForTypeChange(many, "RANKING").length, 10);

const classic = mapRegieEventPollJson(
  {
    id: "classic",
    type: "SINGLE_CHOICE",
    question: "Choix",
    _count: { votes: 4 },
    options: [
      { id: "o1", label: "Oui", order: 0 },
      { id: "o2", label: "Non", order: 1 },
    ],
  },
  { o1: 3, o2: 1 },
);
assert.equal(classic.voteCount, 4);
assert.equal(classic.options[0].voteCount, 3);
assert.equal(classic.rankingResults, null);
assert.equal(classic.ratingResults, null);

console.log("test-v1h-lot-a1-corrections: ok");
