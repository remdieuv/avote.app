/**
 * V1H Lot A.2 — reconnaissance RANKING, rendu régie, libellés.
 * node backend/scripts/test-v1h-lot-a2-corrections.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const { rankingResultsFromRows } = require("../lib/ratingRanking.js");
const { ratingStatsFromPoll } = require("../lib/ratingRanking.js");
const {
  getRegiePollTypeLabel,
  resolveRegiePollType,
} = await import(
  pathToFileURL(path.resolve("frontend/lib/regieDesktopLayout.js")).href
);

const options = [
  { id: "a", label: "Renforcer la sécurité" },
  { id: "b", label: "Dynamiser les commerces" },
  { id: "c", label: "Améliorer les transports" },
  { id: "d", label: "Développer les espaces verts" },
  { id: "e", label: "Développer les équipements sportifs" },
];
const rows = options.map((option, index) => ({
  optionId: option.id,
  voterSessionId: "session-test",
  position: index + 1,
}));
const ranking = rankingResultsFromRows(options, rows);
assert.equal(ranking.participantCount, 1);
assert.deepEqual(
  ranking.ranking.map((row) => [row.label, row.points, row.averageRank]),
  [
    ["Renforcer la sécurité", 5, 1],
    ["Dynamiser les commerces", 4, 2],
    ["Améliorer les transports", 3, 3],
    ["Développer les espaces verts", 2, 4],
    ["Développer les équipements sportifs", 1, 5],
  ],
);

const rating = ratingStatsFromPoll({
  type: "RATING",
  ratingScale: "1_5",
  options: [
    { label: "1", voteCount: 0 },
    { label: "2", voteCount: 0 },
    { label: "3", voteCount: 0 },
    { label: "4", voteCount: 1 },
    { label: "5", voteCount: 0 },
  ],
});
assert.equal(rating.mean, 4);
assert.equal(rating.median, 4);
assert.equal(rating.responseCount, 1);

assert.equal(getRegiePollTypeLabel({ type: "RATING" }), "Échelle de notation");
assert.equal(getRegiePollTypeLabel({ type: "RANKING" }), "Classement par préférence");
assert.equal(getRegiePollTypeLabel({ type: "SINGLE_CHOICE" }), "Sondage");
assert.equal(
  resolveRegiePollType({ rankingResults: { participantCount: 1, ranking: [] } }),
  "RANKING",
);
assert.equal(
  getRegiePollTypeLabel({ ratingResults: { responseCount: 1 } }),
  "Échelle de notation",
);

const modal = readFileSync("frontend/components/admin/SelfServiceResultsModal.jsx", "utf8");
assert.match(modal, /resolveRegiePollType/);
assert.match(modal, /RankingResultsBlock results=\{poll\?\.rankingResults\}/);
assert.match(modal, /RatingResultsBlock results=\{poll\?\.ratingResults\}/);

const live = readFileSync("frontend/app/admin/event/[eventId]/page.jsx", "utf8");
assert.match(live, /resolveRegiePollType\(selectedPoll \|\| \{\}\) === "RANKING"/);
assert.match(live, /resolveRegiePollType\(activePoll \|\| \{\}\) === "RATING"/);
assert.match(live, /type: data\.type \|\| p\.type/);

const room = readFileSync("frontend/components/PollExperience.jsx", "utf8");
assert.match(room, /participation-status/);
assert.match(room, /localStorage\.setItem\(cleVotePourPoll\(pollId\), "true"\)/);
const rankingSubmit = room.slice(room.indexOf("async function submitRanking"));
assert.match(rankingSubmit, /localStorage\.setItem\(cleVotePourPoll\(pollId\), "true"\)/);

const hub = readFileSync("frontend/components/JoinLiveHub.jsx", "utf8");
assert.match(hub, /participation-status/);

const server = readFileSync("backend/server.js", "utf8");
assert.match(server, /\/polls\/:pollId\/participation-status/);
assert.match(server, /participated: Boolean\(vote \|\| ranking\)/);
assert.match(server, /Vous avez déjà classé cette question/);

const css = readFileSync("frontend/components/question-editor/question-editor.css", "utf8");
assert.match(css, /padding: 0\.85rem 4px 0\.5rem/);
assert.match(css, /outline: 2px solid #7c3aed/);

console.log("test-v1h-lot-a2-corrections: ok");
