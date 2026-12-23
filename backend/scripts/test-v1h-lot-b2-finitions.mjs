/**
 * V1H Lot B.2 — terminologie GQ et formulaires de signalement.
 * node backend/scripts/test-v1h-lot-b2-finitions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const { getRegiePollEditGuardState } = await import(
  pathToFileURL(path.resolve("frontend/lib/regiePollEditGuards.js")).href
);
const { pollDescriptionConfirmForType } = await import(
  pathToFileURL(path.resolve("frontend/lib/pollDescription.js")).href
);

const open = getRegiePollEditGuardState({
  voteCount: 1,
  pollType: "OPEN_TEXT",
  pollOpenForVotes: true,
  allowsOptionEdit: false,
});
assert.equal(
  open.typeChangeBlockedReason,
  "Le type de question ne peut plus être modifié après la première contribution.",
);
assert.equal(
  open.descriptionBlockedReason,
  "La description ne peut pas être modifiée tant que cette question est ouverte aux contributions.",
);
assert.equal(open.softWarning, "Cette question a déjà reçu des contributions.");
assert.equal(open.canChangeType, false);

const vote = getRegiePollEditGuardState({
  voteCount: 1,
  pollType: "SINGLE_CHOICE",
  pollOpenForVotes: true,
});
assert.equal(
  vote.typeChangeBlockedReason,
  "Le type de question ne peut plus être modifié après le premier vote.",
);
assert.match(pollDescriptionConfirmForType("WORD_CLOUD"), /contributions/);
assert.match(pollDescriptionConfirmForType("RATING"), /votes/);

const results = readFileSync("frontend/components/results/LotBResults.jsx", "utf8");
assert.match(results, /Motif du signalement/);
assert.match(results, /Confirmer le signalement/);
assert.match(results, /Annuler/);
assert.match(results, /Terme concerné/);
assert.match(results, /Signaler un terme/);
assert.equal(results.includes("placeholder=\"Motif\""), false);
assert.equal((results.match(/Signaler un terme/g) || []).length >= 1, true);

const room = readFileSync("frontend/components/PollExperience.jsx", "utf8");
assert.match(room, /Tu as déjà envoyé ta contribution pour cette question/);
assert.match(room, /Tu as déjà voté pour ce sondage/);
assert.match(room, /Contributions fermées — les résultats arrivent bientôt/);
assert.match(room, /Contributions publiées pour cette question/);
assert.match(room, /Vote fermé — les résultats arrivent bientôt|getClosedParticipantTitle/);

console.log("ok — formulaires de signalement et terminologie B.2");
