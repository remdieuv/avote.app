/**
 * GQ.1 — simulation du contrat HTTP PATCH /polls/:id pour la description.
 *
 * Distingue :
 * - Unitaire pur : helpers pollDescription (déjà dans test-poll-description-gq1.mjs)
 * - Simulation handler : même décision que server.js PATCH (état rechargé → guard)
 *
 * Pas de base de production. Pas de serveur requis.
 *
 * Exécution : node backend/scripts/test-poll-description-gq1-http-sim.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  resolvePollDescriptionPatch,
  isPollDescriptionUnchanged,
  isPollOpenForVotes,
  evaluatePollDescriptionChangeGuards,
  DESCRIPTION_OPEN_VOTE_ERROR,
} = require("../lib/pollDescription.js");
const { canAcceptSelfServiceVote } = require("../lib/consultationMode.js");

const here = dirname(fileURLToPath(import.meta.url));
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

/**
 * Miroir du flux PATCH description (lecture état → décision).
 * @param {{
 *   body: Record<string, unknown>;
 *   poll: {
 *     id: string;
 *     description?: string | null;
 *     status: string;
 *     type: string;
 *     event: Record<string, unknown>;
 *     voteCount?: number;
 *   };
 * }} input
 */
function simulatePatchDescriptionDecision(input) {
  const descPatch = resolvePollDescriptionPatch(input.body);
  if (!descPatch.ok) {
    return {
      ok: false,
      status: descPatch.status,
      error: descPatch.error,
      applied: false,
      votesPreserved: true,
      idsPreserved: true,
    };
  }
  const descriptionChanging =
    descPatch.present &&
    !isPollDescriptionUnchanged(input.poll.description, descPatch.value);

  const open = isPollOpenForVotes({
    consultationMode: input.poll.event.consultationMode,
    voteState: input.poll.event.voteState,
    activePollId: input.poll.event.activePollId,
    pollId: input.poll.id,
    pollStatus: input.poll.status,
    pollType: input.poll.type,
    selfServiceOpen: input.poll.event.selfServiceOpen,
    selectedPollIds: input.poll.event.selfServiceSelectedPollIds,
    isLocked: input.poll.event.isLocked,
    canAcceptSelfServiceVote,
  });

  const guard = evaluatePollDescriptionChangeGuards({
    isLocked: input.poll.event.isLocked,
    descriptionChanging,
    pollOpenForVotes: open,
  });

  if (!guard.ok) {
    return {
      ok: false,
      status: guard.status,
      error: guard.error,
      applied: false,
      descriptionChanging,
      votesPreserved: true,
      idsPreserved: true,
      pollOpenForVotes: open,
    };
  }

  return {
    ok: true,
    status: 200,
    error: null,
    applied: descriptionChanging,
    nextDescription: descriptionChanging
      ? descPatch.value
      : input.poll.description ?? null,
    descriptionChanging,
    votesPreserved: true,
    idsPreserved: true,
    pollOpenForVotes: open,
  };
}

test("HTTP-sim Live : PATCH description pendant vote ouvert → 409", () => {
  const r = simulatePatchDescriptionDecision({
    body: { description: "Nouvelle" },
    poll: {
      id: "p1",
      description: null,
      status: "ACTIVE",
      type: "SINGLE_CHOICE",
      voteCount: 2,
      event: {
        consultationMode: "LIVE",
        voteState: "OPEN",
        activePollId: "p1",
        isLocked: false,
        selfServiceOpen: false,
        selfServiceSelectedPollIds: [],
      },
    },
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 409);
  assert.equal(r.error, DESCRIPTION_OPEN_VOTE_ERROR);
  assert.equal(r.applied, false);
  assert.equal(r.votesPreserved, true);
  assert.equal(r.idsPreserved, true);
});

test("HTTP-sim Libre-service : PATCH description pendant consultation ouverte → 409", () => {
  const r = simulatePatchDescriptionDecision({
    body: { description: "Nouvelle" },
    poll: {
      id: "p1",
      description: "Ancienne",
      status: "ACTIVE",
      type: "SINGLE_CHOICE",
      voteCount: 1,
      event: {
        consultationMode: "SELF_SERVICE",
        voteState: "CLOSED",
        activePollId: null,
        isLocked: false,
        selfServiceOpen: true,
        selfServiceSelectedPollIds: ["p1"],
      },
    },
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 409);
  assert.equal(r.error, DESCRIPTION_OPEN_VOTE_ERROR);
});

test("HTTP-sim événement verrouillé → 403", () => {
  const r = simulatePatchDescriptionDecision({
    body: { description: "X" },
    poll: {
      id: "p1",
      description: null,
      status: "CLOSED",
      type: "QUIZ",
      event: {
        consultationMode: "LIVE",
        voteState: "CLOSED",
        activePollId: null,
        isLocked: true,
        selfServiceOpen: false,
        selfServiceSelectedPollIds: [],
      },
    },
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 403);
});

test("HTTP-sim description inchangée pendant vote ouvert → OK (no-op)", () => {
  const r = simulatePatchDescriptionDecision({
    body: { description: "Stable" },
    poll: {
      id: "p1",
      description: "Stable",
      status: "ACTIVE",
      type: "SINGLE_CHOICE",
      event: {
        consultationMode: "LIVE",
        voteState: "OPEN",
        activePollId: "p1",
        isLocked: false,
        selfServiceOpen: false,
        selfServiceSelectedPollIds: [],
      },
    },
  });
  assert.equal(r.ok, true);
  assert.equal(r.applied, false);
  assert.equal(r.descriptionChanging, false);
});

test("HTTP-sim champ description absent → OK (conserve)", () => {
  const r = simulatePatchDescriptionDecision({
    body: { question: "Titre mis à jour" },
    poll: {
      id: "p1",
      description: "Gardée",
      status: "ACTIVE",
      type: "SINGLE_CHOICE",
      event: {
        consultationMode: "LIVE",
        voteState: "OPEN",
        activePollId: "p1",
        isLocked: false,
        selfServiceOpen: false,
        selfServiceSelectedPollIds: [],
      },
    },
  });
  assert.equal(r.ok, true);
  assert.equal(r.applied, false);
  assert.equal(r.nextDescription, "Gardée");
});

test("HTTP-sim après votes + vote fermé → OK + applied", () => {
  const r = simulatePatchDescriptionDecision({
    body: { description: "Contexte mis à jour" },
    poll: {
      id: "p1",
      description: "Ancien contexte",
      status: "CLOSED",
      type: "MULTIPLE_CHOICE",
      voteCount: 12,
      event: {
        consultationMode: "LIVE",
        voteState: "CLOSED",
        activePollId: "p1",
        isLocked: false,
        selfServiceOpen: false,
        selfServiceSelectedPollIds: [],
      },
    },
  });
  assert.equal(r.ok, true);
  assert.equal(r.applied, true);
  assert.equal(r.nextDescription, "Contexte mis à jour");
  assert.equal(r.votesPreserved, true);
  assert.equal(r.idsPreserved, true);
});

test("HTTP-sim changement d’état formulaire→save : relecture bloque", () => {
  // Formulaire ouvert vote fermé ; à l’enregistrement l’état est ouvert.
  const atFormOpen = simulatePatchDescriptionDecision({
    body: { description: "Edit" },
    poll: {
      id: "p1",
      description: null,
      status: "CLOSED",
      type: "SINGLE_CHOICE",
      event: {
        consultationMode: "LIVE",
        voteState: "CLOSED",
        activePollId: "p1",
        isLocked: false,
        selfServiceOpen: false,
        selfServiceSelectedPollIds: [],
      },
    },
  });
  assert.equal(atFormOpen.ok, true);

  const atSave = simulatePatchDescriptionDecision({
    body: { description: "Edit" },
    poll: {
      id: "p1",
      description: null,
      status: "ACTIVE",
      type: "SINGLE_CHOICE",
      event: {
        consultationMode: "LIVE",
        voteState: "OPEN",
        activePollId: "p1",
        isLocked: false,
        selfServiceOpen: false,
        selfServiceSelectedPollIds: [],
      },
    },
  });
  assert.equal(atSave.ok, false);
  assert.equal(atSave.status, 409);
});

test("server.js : relecture fraîche avant écriture description", () => {
  const src = readFileSync(join(here, "../server.js"), "utf8");
  const patchIdx = src.indexOf('app.patch("/polls/:pollId"');
  assert.ok(patchIdx > 0);
  const nextRoute = src.indexOf("\napp.", patchIdx + 10);
  const slice = src.slice(
    patchIdx,
    nextRoute > patchIdx ? nextRoute : patchIdx + 25000,
  );
  assert.ok(slice.includes("resolvePollDescriptionPatch"));
  assert.ok(slice.includes("evaluatePollDescriptionChangeGuards"));
  assert.ok(slice.includes("descriptionChanging"));
  // Relecture concurrence (commentaire GQ.1 + findUnique poll)
  assert.ok(slice.includes("relecture juste avant écriture"));
  assert.ok(slice.includes("fresh = await prisma.poll.findUnique"));
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests GQ.1 HTTP-sim OK");
