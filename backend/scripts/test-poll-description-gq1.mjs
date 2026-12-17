/**
 * GQ.1 — description facultative (normalisation, guards, vote ouvert).
 * Exécution : node backend/scripts/test-poll-description-gq1.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  POLL_DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_OPEN_VOTE_ERROR,
  normalizePollDescription,
  resolvePollDescriptionPatch,
  isPollDescriptionUnchanged,
  isPollOpenForVotes,
  evaluatePollDescriptionChangeGuards,
} = require("../lib/pollDescription.js");
const { canAcceptSelfServiceVote } = require("../lib/consultationMode.js");

let failed = 0;

/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

test("création / normalisation : absent → null", () => {
  const n = normalizePollDescription(undefined);
  assert.equal(n.ok, true);
  assert.equal(n.value, null);
});

test("création : chaîne vide / espaces → null", () => {
  assert.equal(normalizePollDescription("").value, null);
  assert.equal(normalizePollDescription("   \n  ").value, null);
});

test("création : multiligne conservée", () => {
  const n = normalizePollDescription("Ligne 1\nLigne 2\n");
  assert.equal(n.ok, true);
  assert.equal(n.value, "Ligne 1\nLigne 2");
});

test("création : 1000 caractères OK", () => {
  const s = "a".repeat(POLL_DESCRIPTION_MAX_LENGTH);
  const n = normalizePollDescription(s);
  assert.equal(n.ok, true);
  assert.equal(n.value?.length, 1000);
});

test("création : 1001 caractères rejetés (pas de troncature)", () => {
  const s = "a".repeat(POLL_DESCRIPTION_MAX_LENGTH + 1);
  const n = normalizePollDescription(s);
  assert.equal(n.ok, false);
  assert.equal(n.status, 400);
  assert.match(String(n.error), /1000/);
});

test("création : type invalide rejeté", () => {
  const n = normalizePollDescription(42);
  assert.equal(n.ok, false);
  assert.equal(n.status, 400);
});

test("PATCH : champ absent → present=false", () => {
  const p = resolvePollDescriptionPatch({ question: "x" });
  assert.equal(p.present, false);
  assert.equal(p.ok, true);
});

test("PATCH : null / vide → value null (suppression)", () => {
  assert.equal(resolvePollDescriptionPatch({ description: null }).value, null);
  assert.equal(resolvePollDescriptionPatch({ description: "" }).value, null);
  assert.equal(resolvePollDescriptionPatch({ description: "  " }).value, null);
});

test("PATCH : nouvelle valeur valide", () => {
  const p = resolvePollDescriptionPatch({ description: "  Hello\nWorld  " });
  assert.equal(p.present, true);
  assert.equal(p.ok, true);
  assert.equal(p.value, "Hello\nWorld");
});

test("isPollDescriptionUnchanged", () => {
  assert.equal(isPollDescriptionUnchanged(null, null), true);
  assert.equal(isPollDescriptionUnchanged("a", "a"), true);
  assert.equal(isPollDescriptionUnchanged("a", null), false);
  assert.equal(isPollDescriptionUnchanged(null, "a"), false);
});

test("Live : vote ouvert sur antenne", () => {
  assert.equal(
    isPollOpenForVotes({
      consultationMode: "LIVE",
      voteState: "OPEN",
      activePollId: "p1",
      pollId: "p1",
      pollStatus: "ACTIVE",
      canAcceptSelfServiceVote,
    }),
    true,
  );
  assert.equal(
    isPollOpenForVotes({
      consultationMode: "LIVE",
      voteState: "OPEN",
      activePollId: "p2",
      pollId: "p1",
      pollStatus: "ACTIVE",
      canAcceptSelfServiceVote,
    }),
    false,
  );
  assert.equal(
    isPollOpenForVotes({
      consultationMode: "LIVE",
      voteState: "CLOSED",
      activePollId: "p1",
      pollId: "p1",
      pollStatus: "ACTIVE",
      canAcceptSelfServiceVote,
    }),
    false,
  );
});

test("Libre-service : ouvert si ACTIVE + consultation open", () => {
  assert.equal(
    isPollOpenForVotes({
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      pollId: "p1",
      pollStatus: "ACTIVE",
      pollType: "SINGLE_CHOICE",
      selectedPollIds: ["p1"],
      canAcceptSelfServiceVote,
    }),
    true,
  );
  assert.equal(
    isPollOpenForVotes({
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: false,
      pollId: "p1",
      pollStatus: "ACTIVE",
      pollType: "SINGLE_CHOICE",
      selectedPollIds: ["p1"],
      canAcceptSelfServiceVote,
    }),
    false,
  );
});

test("Guard : changement bloqué si vote ouvert", () => {
  const g = evaluatePollDescriptionChangeGuards({
    descriptionChanging: true,
    pollOpenForVotes: true,
    isLocked: false,
  });
  assert.equal(g.ok, false);
  assert.equal(g.status, 409);
  assert.equal(g.error, DESCRIPTION_OPEN_VOTE_ERROR);
});

test("Guard : no-op description ne bloque pas", () => {
  const g = evaluatePollDescriptionChangeGuards({
    descriptionChanging: false,
    pollOpenForVotes: true,
    isLocked: false,
  });
  assert.equal(g.ok, true);
});

test("Guard : événement verrouillé", () => {
  const g = evaluatePollDescriptionChangeGuards({
    descriptionChanging: true,
    pollOpenForVotes: false,
    isLocked: true,
  });
  assert.equal(g.ok, false);
  assert.equal(g.status, 403);
});

test("Guard : votes fermés → OK même avec historique", () => {
  const g = evaluatePollDescriptionChangeGuards({
    descriptionChanging: true,
    pollOpenForVotes: false,
    isLocked: false,
  });
  assert.equal(g.ok, true);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests GQ.1 poll-description OK");
