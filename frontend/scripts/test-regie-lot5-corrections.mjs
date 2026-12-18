/**
 * Lot 5 — sync compteurs régie, type éditable, modal Terminer.
 * Exécution : node frontend/scripts/test-regie-lot5-corrections.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const backendRoot = join(root, "../backend");
const require = createRequire(import.meta.url);

const page = readFileSync(join(root, "app/admin/event/[eventId]/page.jsx"), "utf8");
const modal = readFileSync(
  join(root, "components/admin/RegieFinishEventModal.jsx"),
  "utf8",
);
const telecommande = readFileSync(join(root, "lib/regieTelecommande.js"), "utf8");
const snapshot = readFileSync(
  join(backendRoot, "lib/eventLiveSnapshot.js"),
  "utf8",
);
const server = readFileSync(join(backendRoot, "server.js"), "utf8");
const patchGuards = readFileSync(
  join(backendRoot, "lib/pollPatchGuards.js"),
  "utf8",
);

const { getRegiePollEditGuardState } = require(
  join(root, "lib/regiePollEditGuards.js"),
);
const { buildRegiePollEditPayload } = require(
  join(root, "lib/regiePollEditPayload.js"),
);
const { buildEventLiveUpdatedPayload } = require(
  join(backendRoot, "lib/eventLiveSnapshot.js"),
);
const { evaluatePollPatchGuards, normalizeRegieChangeablePollType } = require(
  join(backendRoot, "lib/pollPatchGuards.js"),
);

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

test("Cause sync : payload live expose participantsUsed + vote émet event_live_updated", () => {
  assert.match(snapshot, /participantsUsed/);
  const payload = buildEventLiveUpdatedPayload(
    {
      id: "ev1",
      liveState: "voting",
      voteState: "open",
      displayState: "question",
      participantsLimit: 10,
      participantsUsed: 7,
    },
    null,
    null,
  );
  assert.equal(payload.participantsUsed, 7);
  assert.equal(payload.participantsLimit, 10);
  // Après un vote OK : event_live_updated systématique (Live + Libre-service).
  assert.match(
    server,
    /schedulePollUpdatedAfterVote\(io, pollId\);\s*\n\s*\/\/ Live \+ Libre-service[\s\S]{0,280}emitEventLiveUpdated\(io, pollEvt\.eventId\)/,
  );
});

test("Modal Terminer : une seule confirmation AVOTE, plus de TERMINER", () => {
  assert.match(page, /RegieFinishEventModal/);
  assert.match(page, /finishModalOpen/);
  assert.match(modal, /Terminer l&apos;événement \?|Terminer l'événement \?/);
  assert.match(modal, /Cette action est irréversible/);
  assert.match(modal, /Terminer l'événement/);
  assert.match(modal, /Annuler/);
  assert.doesNotMatch(page, /tapez TERMINER/);
  assert.doesNotMatch(telecommande, /TERMINER/);
});

test("Type modifiable avant 1er vote, verrouillé après", () => {
  const open = getRegiePollEditGuardState({
    isLocked: false,
    isLiveConsumed: true,
    voteCount: 0,
    isQuiz: false,
    allowsOptionEdit: true,
  });
  assert.equal(open.canChangeType, true);
  const afterVote = getRegiePollEditGuardState({
    isLocked: false,
    isLiveConsumed: true,
    voteCount: 1,
    isQuiz: false,
    allowsOptionEdit: true,
  });
  assert.equal(afterVote.canChangeType, false);
  const locked = getRegiePollEditGuardState({
    isLocked: true,
    voteCount: 0,
  });
  assert.equal(locked.canChangeType, false);

  assert.equal(normalizeRegieChangeablePollType("multiple_choice"), "MULTIPLE_CHOICE");
  assert.equal(normalizeRegieChangeablePollType("OPEN_TEXT"), null);

  const built = buildRegiePollEditPayload({
    poll: { type: "SINGLE_CHOICE", voteCount: 0, options: [] },
    isLocked: false,
    isLiveConsumed: true,
    question: "Nouvelle Q ?",
    draftType: "MULTIPLE_CHOICE",
    optionLabels: ["A", "B"],
  });
  assert.equal(built.ok, true);
  assert.equal(built.payload.type, "MULTIPLE_CHOICE");
  assert.deepEqual(built.payload.options, ["A", "B"]);

  const blocked = buildRegiePollEditPayload({
    poll: { type: "SINGLE_CHOICE", voteCount: 2 },
    isLocked: false,
    question: "Q",
    draftType: "QUIZ",
    optionLabels: ["A", "B"],
  });
  assert.equal(blocked.ok, false);

  const g = evaluatePollPatchGuards({
    isLocked: false,
    isLiveConsumed: true,
    voteCount: 3,
    wantsTypeChange: true,
  });
  assert.equal(g.ok, false);
  assert.equal(g.status, 409);

  assert.match(page, /editDraftType/);
  assert.match(page, /QUESTION_TYPE_META|RegieEditQuestionModal/);
  assert.match(page, /canChangeType|RegieEditQuestionModal/);
  assert.match(patchGuards, /wantsTypeChange/);
  assert.match(server, /normalizeRegieChangeablePollType|wantsTypeChange/);
});

test("UI régie : plus de Type MULTIPLE_CHOICE — non modifiable figé", () => {
  assert.doesNotMatch(
    page,
    /Type\s*:\s*\{\s*editingPoll\.type\s*\}\s*[\s\S]{0,40}non modifiable/,
  );
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll test-regie-lot5-corrections tests passed.");
